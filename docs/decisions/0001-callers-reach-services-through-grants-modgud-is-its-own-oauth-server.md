---
type: adr
title: ADR-0001 - Callers reach a Service through a Grant, and Modgud is its own OAuth 2.1 authorization server
description: "A Grant covers one Caller and one Service. Modgud issues credentials and hosts its own OAuth 2.1 server."
status: proposed
created: 2026-11-05
modified: 2026-12-17
---

# Callers reach a Service through a Grant, and Modgud is its own OAuth 2.1 authorization server

A Grant covers one Caller and one Service. Modgud issues credentials and hosts its own OAuth 2.1 server.
The [current server](../oauth.md) uses a temporary access model. Managed Grants, Selectors, and Identity belong to the proposed design.

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

Modgud connects remote MCP clients to local tools. The original client survey identified these constraints.

- Claude custom connectors use OAuth with Dynamic Client Registration (DCR) or Client ID Metadata Documents (CIMD). Static request headers are beta, and one Anthropic page still says pasted bearer tokens are unsupported ([authentication](https://claude.com/docs/connectors/building/authentication), [custom connectors](https://claude.com/docs/connectors/custom)).
- ChatGPT developer mode lists OAuth, no authentication, or both. An API-key field appears only in some releases ([developer mode](https://developers.openai.com/api/docs/guides/developer-mode)).
- Muninn's `/mcp` takes static `art_` keys. Those serve Claude Code and Codex but not chat clients.

A static token could carry the Service, expiry, and deny list for an agent. Chat clients need OAuth. Both need a common record of access.

The survey on 2026-11-04 found no product with all four features.
We needed an OAuth server that claude.ai and ChatGPT accept, Grants, Identity support, and a tool deny list.

- [mcp-stdio](https://github.com/shigechika/mcp-stdio) supported resource metadata, DCR, CIMD, PKCE, and static tokens. Each instance served one backend. It lacked Grants, a deny list, and an admin CLI.
- ContextForge and Bifrost supported access control and filtering. The survey could not confirm that Claude could register with either as an OAuth server.
- Cloudflare MCP Portals and Pomerium could not run stdio tools.
- supergateway and sparfenyuk/mcp-proxy only connected different transports.

## Decision

### Grants and credentials

- **A Grant records access.** An admin manages a label, one Caller, one Service, `expires_at`, allow and deny Selectors, an optional Identity, and `revoked_at`. Each approved Authorization records its client and redirect URI. All credentials expire with the Grant. Revocation ends them all.
- **Credentials derive from the Grant.** A static bearer token is a random secret shown once and stored only as a hash. OAuth tokens are issued by Modgud to a chat client for one Grant.
- **Modgud is its own OAuth 2.1 authorization server.** It serves authorization-server metadata, DCR and CIMD client registration, a token endpoint, and PKCE S256. Access tokens last about one hour, refresh tokens rotate, and the Grant's expiry caps both. Modgud borrows `mcp-stdio`'s OAuth design as a reference and does not fork it.
- **Modgud implements what the MCP authorization spec requires.** A request to a Service without a valid credential gets a 401 whose `WWW-Authenticate` header carries `resource_metadata`. The token endpoint accepts form-urlencoded bodies.
- **Each Service is its own protected resource.** A Service's canonical resource URI is its public `/<service>/mcp` URL, and each Service has its own protected-resource metadata. A `resource` in the authorization request, the code exchange, or a refresh must equal the Grant's Service URI, or Modgud refuses the request. An absent `resource` means that URI. The token's audience is that URI, and Modgud refuses a token presented at another Service's path.

### Client approval

- **An authorization belongs to one Grant, not to a client registration.** A client registration (a DCR or CIMD `client_id`) identifies an application, and one registration can be reused across Grants. Each approved authorization, with the authorization code and the token family that come from it, belongs to the one Grant whose Pairing code approved it. In v1, every authorization request requires a Pairing code.
- **A Pairing code approves one authorization.** An admin mints a single-use code from the Grant, with a lifetime of minutes. The person enters it on the Approval page, which is the `authorization_endpoint`. The page lives on the tailnet-only Admin listener ([ADR-0003](0003-two-listeners-anything-a-person-clicks-lives-on-the-tailnet.md)), so approving a connection requires being on the tailnet. Re-pairing takes a new code.
- **Redirects match exactly, and the Approval page shows them.** Modgud compares `redirect_uri` to the registration's redirect URIs by exact match. The one exception is RFC 8252's loopback rule: an `http` redirect URI on a loopback host matches a registered one that differs only in its port. Registration is open to the internet, and whoever registers a client chooses its name. The Approval page therefore shows the client name and the redirect URI the authorization code will be sent to, before the person enters a Pairing code. That is the `redirect_uri` the request names or, when the request omits it, the client's single registered redirect URI.

### Tool selection

An allow list admits only matching tools. Without an allow list, all tools pass this step.
The deny list then removes matches. A deny always wins.
Modgud applies the list to both `tools/list` and `tools/call` because a client can call a tool by name.
It preserves tool definitions and never injects arguments.

Valid Selectors are `tool:<name>`, `group:<name>`, and the four hints below.
When an admin creates or edits a Grant, Modgud rejects unknown forms, empty tool names, and invalid Group names.
Otherwise a typo in a deny list could silently permit a tool.

| Selector | MCP ToolAnnotations field |
| --- | --- |
| `hint:readOnly` | `readOnlyHint` |
| `hint:destructive` | `destructiveHint` |
| `hint:idempotent` | `idempotentHint` |
| `hint:openWorld` | `openWorldHint` |

Missing fields take the MCP defaults. A read-only tool never matches the destructive or idempotent hints.
An unannotated tool counts as destructive and open-world.

### Group declarations

A tool declares its Groups in its `_meta` object. For example, this fragment assigns the tool to the `read` Group.

```json
{
  "_meta": {
    "com.dbtlr.modgud/groups": ["read"]
  }
}
```

The default key is `com.dbtlr.modgud/groups`.
A Service can select its existing key with `group_key`, for example `modgud/groups` or `com.dbtlr.norn/groups`.
Modgud compares keys exactly. It ignores other metadata keys and never renames labels.
The value must always follow the same schema.

The key uses MCP's `_meta` syntax with these additional requirements.

- Use ASCII throughout. Separate the required prefix and name with `/`.
- The prefix contains one or more dot-separated labels. Each starts with a letter and ends with a letter or digit. Only letters, digits, and hyphens are valid.
- A second label of `modelcontextprotocol` or `mcp` in any ASCII case is reserved.
- The name starts and ends with a letter or digit. It can also contain hyphens, underscores, and dots.

An empty or invalid key prevents startup.
The following rules apply to the value.

- Each Group name has 1 to 64 ASCII characters. It starts with a lowercase letter. Only lowercase letters, digits, and hyphens are valid. Names compare exactly.
- The array holds at most 32 entries, including repeats. A duplicate adds no Group. An absent key or empty array gives the tool no Groups.
- A non-object `_meta`, a non-array value including `null`, an oversized array, or one invalid entry voids the entire declaration. Modgud assigns no Groups and logs the Service and tool when it reads the list. No `group:` Selector matches.
- Modgud uses the latest tool list. If Groups change while a Child runs, the Service must declare `tools.listChanged` and send `notifications/tools/list_changed`.

### Visible tools

Modgud returns the same error for an absent tool and a tool hidden from the Grant. Neither call reaches the Child.
Once Phase 2 enforces Selectors, Modgud builds the visible list from the current Child and the Grant's Selectors.
It fetches every page of `tools/list` after initialization and on each `notifications/tools/list_changed` before forwarding tool calls.
The Caller's last list does not determine access.

The first fetch shares the Child's 30-second initialization deadline.
A failed or late first fetch counts as a failed start under [ADR-0002](0002-each-grant-shares-one-child-identity-enters-through-the-environment.md).

### Deployment and the temporary access model

Modgud and its Services run on one host. One instance uses one SQLite store for Grants. There is no coordination across hosts. Service definitions stay in configuration in v1.

Phase 1 uses one configured static bearer token. The [pairing command](../connect.md#pair-a-chat-client) puts single-use codes in the store.
Pairing codes never appear in configuration.
Each OAuth Authorization and the static token count as separate Grants for Session binding.
An Authorization expires at the configured maximum lifetime. Pairing another client leaves existing Authorizations intact.

The [revocation command](../connect.md#revoke-access) removes all OAuth Authorizations.
Changing the configured hash and restarting replaces the static token.
Revocation or expiry ends the affected Sessions.
The [OAuth contract](../oauth.md) specifies the temporary model. Phase 2 introduces managed Grants.

## Considered options

- Static bearer tokens alone, each declaring its Service, expiry, and deny list. Rejected: chat clients cannot use them.
- Adopt `mcp-stdio` or another surveyed product. Rejected: none combines an OAuth server that chat clients accept, Grants, Identity passthrough, and tool filtering. `mcp-stdio` is also Python and limited to one backend.
- Put an identity provider in front, as Cloudflare MCP Portals and Pomerium do. Rejected: they cannot run stdio tools.
- Build authentication into each tool, one decision at a time, as Muninn did. Rejected: each tool would own caller authentication itself, instead of every tool sitting behind one guarded proxy.

## Consequences

Every CLI-based MCP tool becomes reachable from every chat client without owning caller authentication.
Modgud is security-sensitive code: an OAuth server, credential storage, and a public endpoint. A bug exposes tools to the internet.
Its value depends on chat clients keeping their current OAuth behavior, and Modgud must track MCP authorization spec revisions and client quirks. The Phase 1 end-to-end connection from claude.ai and ChatGPT is kept as a repeatable check.
Static bearer tokens for agents are independently justified even if chat-client OAuth never works.
One client registration can hold authorizations for several Grants, and revoking one Grant ends only the tokens that came from that Grant's authorization.
`deny hint:destructive` removes every tool that is not marked `readOnlyHint: true` and does not set `destructiveHint` to `false`, including every unannotated tool.
A malformed declaration cannot match a Group. A Group allow rule then grants nothing, but a Group deny rule removes nothing.
Other Selectors still apply. A typo, renamed Group, or wrong metadata key can also defeat a deny rule.
Modgud cannot verify names when it saves a Grant because the Service can change them later.
An allow list is safer for tools the Grant must never reach.
Keys whose prefix is not reverse DNS, such as `modgud/groups`, depart from the MCP spec's advice that `_meta` prefixes use reverse DNS; the default key follows it, and `group_key` lets a Service that already ships another key keep it.
One bad entry voids a whole Group declaration, so a later Modgud release that loosens the Group name syntax must be deployed before any Service declares the looser names.

### Questions at the time of the proposal

The original plan called for checks of Claude's use of only the first `authorization_servers` entry and the 10-second limit for discovery, registration, and token calls.
It also called for checks of ChatGPT's redirect URI (`https://chatgpt.com/connector_platform_oauth_redirect` or a per-connector URL), private browser access, and both clients' `Origin` headers.
The [client observations](../oauth.md#observed-client-behavior) record which behaviors the test confirmed.

- Can an approved client authorize again without another Pairing code?
- How should Phase 2 limit open registration, code attempts, and client metadata fetches? The current [OAuth contract](../oauth.md) sets limits on rate, size, time, code entropy, and registration retention. Metadata fetches require HTTPS, a checked public address, and no redirects.
- How should Grants with Selectors handle `resources/*` and `prompts/*`? Phase 2 must settle this before shipping tool filters.
- How many credentials can a Grant hold? Phase 2 must cover static token rotation, a token alongside OAuth, and repeated approval.
- How should the admin API and panel authenticate on the tailnet? Options include a Tailscale account allowlist for the panel and an admin token for the CLI.
- Do Claude Duet, ChatGPT Dot, Grokbot, and Meta Muse support the required authentication? Their support remains unverified.

## Changelog

- 2026-11-05: Proposed. It becomes accepted as the code it governs lands.
- 2026-11-06: Addendum. Settled the Phase 1 harness as the OAuth server landed: `modgud pair` mints Pairing codes into the store instead of configuration, `modgud revoke` revokes OAuth authorizations, loopback redirect URIs match on any port, and a client metadata fetch never follows a redirect, each harness authorization binds its own Sessions, and an absent `resource` defaults to the Grant's Service URI. It stays proposed until Phase 2's Grants land.
- 2026-11-19: Settled the Group declaration before Services adopt it: a per-Service Group key that defaults to `com.dbtlr.modgud/groups`, an array of at most 32 entries of ASCII lowercase Group names, the rule that one bad entry voids the declaration, `notifications/tools/list_changed` for a change of Groups, and the refusal of a Selector in no known form, a `tool:` Selector with an empty name, or a `group:` Selector with an invalid Group name. It stays proposed until Phase 2's Grants land.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
