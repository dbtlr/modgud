---
type: adr
title: ADR-0003 - Two listeners split the public surface from everything a person clicks
description: "The Public listener serves MCP and OAuth requests from programs. The Admin listener keeps browser approval on the tailnet."
status: accepted
created: 2026-11-05
modified: 2026-12-17
---

# Two listeners split the public surface from everything a person clicks

The Public listener serves MCP and OAuth requests from programs. The Admin listener keeps browser approval on the tailnet.
See [network routes](../setup.md#1-plan-two-routes) for the current setup. ADR-0004 extends the original address rule.

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

Chat client servers need public access through a Cloudflare Tunnel. Administrative functions must remain private. Limiting the public routes reduces the chance that a fault will expose a tool.

Anthropic documents an `authorization_endpoint` on a different host from the issuer. The [tunnel OAuth guide](https://claude.com/docs/connectors/mcp-tunnels/oauth) says the person's browser must be able to load that URL. Anthropic's servers must reach the metadata and token endpoints. At the time of the decision, ChatGPT's redirect flow suggested the same split. The [client test](../oauth.md#observed-client-behavior) later confirmed it.

## Decision

- **Public listener.** It binds loopback behind cloudflared. It serves `/<service>/mcp` over Streamable HTTP, both types of OAuth metadata, dynamic client registration, and the token endpoint.
- **Admin listener.** The original rule required a tailnet address. [ADR-0004](0004-the-admin-listener-may-bind-loopback-behind-a-tailnet-forward.md) also permits loopback behind a private forward. This listener serves the Approval page at the OAuth `authorization_endpoint`. The design reserves the admin API and panel for this listener too.
- **Private proxy.** The proxy terminates TLS at `admin.base_url` and forwards plain HTTP over the tailnet. It can run on another tailnet host. It must preserve `Host`. The listener rejects any other host to prevent a page from rebinding its own name to the listener address.
- **Configured addresses.** Modgud uses `public.base_url` for the issuer, resource URIs, and metadata URLs. It uses `admin.base_url` for the authorization endpoint. Neither value comes from a request header.
- **Private pages.** Anything a person clicks lives on the tailnet. The Public listener serves only endpoints that chat-client servers call. It does not serve the Admin listener's routes. A person needs tailnet access to approve a connection.

## Considered options

- One listener serving everything behind the tunnel. Rejected: the Approval page and admin API would be reachable from the internet, guarded only by application checks.
- Put an identity provider in front of the whole proxy, as Cloudflare MCP Portals and Pomerium do. Rejected: those products put an identity provider in front but cannot run stdio tools.

## Consequences

An approver must be on the tailnet to pair a chat client. Pairing from a phone off the tailnet does not work.
The original decision required a redesign before work on Grants if either claude.ai or ChatGPT rejected the separate approval host.
The [Phase 1 test](../oauth.md#observed-client-behavior) confirmed that both clients opened the private approval URL in the browser.
The proposed admin API and panel require separate authentication on the tailnet. The Phase 2 design calls for a Tailscale account allowlist based on `whois` for the panel and an admin token for the CLI. The CLI would read the admin URL from configuration so an agent on another tailnet host could manage Grants.
The Phase 4 panel design covers Grants, pairing, live Sessions, and the audit log.
The Admin listener's TLS depends on the proxy in front of it, and the hop from that proxy to Modgud is protected by the tailnet's own encryption.

## Changelog

- 2026-11-05: Proposed. It becomes accepted as the code it governs lands.
- 2026-11-06: Addendum and accepted. The listener split landed with the Approval page, the Admin listener's first route; the admin API and panel arrive under this decision later. The Admin listener binds a tailnet address behind a TLS-terminating proxy on the tailnet, and both listeners take their public addresses from configuration.
- 2026-11-07: The rule that the Admin listener binds a tailnet address only is replaced by [ADR-0004](0004-the-admin-listener-may-bind-loopback-behind-a-tailnet-forward.md), which also allows loopback behind a tailnet forward. The rest of this decision stands.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
