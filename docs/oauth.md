---
description: "Modgud OAuth 2.1 contract for client discovery, registration, approval, tokens, and storage."
---

# OAuth server

Modgud is its own OAuth 2.1 authorization server.
A chat client discovers it from an HTTP 401 response.
A person approves the connection in a browser on the tailnet.
Only the client exchanges the resulting authorization code for tokens.

For setup instructions, see [Connect a client](connect.md).
For the design, see [ADR-0001](decisions/0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md).

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Public listener
    participant B as Browser
    participant A as Admin listener
    C->>P: Request a Service
    P-->>C: 401 and metadata URL
    C->>P: Discover endpoints
    C->>B: Open approval URL
    B->>A: GET /authorize
    A-->>B: Client and destination
    B->>A: Submit Pairing code
    A-->>B: Redirect with code
    B->>C: Authorization code
    C->>P: Code and PKCE verifier
    P-->>C: Access and refresh tokens
    C->>P: Call with access token
```

## Addresses

The [listener settings](configuration.md#listener-addresses) define both HTTPS origins.
Modgud uses their exact configured values. It never derives an OAuth URL from the request's `Host` header.

| Setting | Use |
| --- | --- |
| `public.base_url` | OAuth issuer, only entry in `authorization_servers`, and `iss` in authorization responses |
| `admin.base_url` | Private origin of the `/authorize` page |

Each Service has its own resource URI, `<public.base_url>/<service>/mcp`.
Modgud issues credentials only for `harness.service`.

## Public listener endpoints

Responses carry `Cache-Control: no-store`. Unknown paths return HTTP 404.
The OAuth metadata, registration, and token endpoints return HTTP 405 for unsupported methods.

### Protected-resource metadata

`GET /.well-known/oauth-protected-resource/<service>/mcp` describes one configured Service.
The root form without the Service path returns HTTP 404.

```json
{
  "resource": "<public.base_url>/<service>/mcp",
  "authorization_servers": ["<public.base_url>"],
  "bearer_methods_supported": ["header"]
}
```

### Authorization-server metadata

`GET /.well-known/oauth-authorization-server` returns the following fields.
Modgud supports public clients with PKCE and has no scopes.

```json
{
  "issuer": "<public.base_url>",
  "authorization_endpoint": "<admin.base_url>/authorize",
  "token_endpoint": "<public.base_url>/oauth/token",
  "registration_endpoint": "<public.base_url>/oauth/register",
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "token_endpoint_auth_methods_supported": ["none"],
  "client_id_metadata_document_supported": true,
  "authorization_response_iss_parameter_supported": true
}
```

### Service endpoints

`/<service>/mcp` accepts a [static bearer token](connect.md#use-a-static-token) or an OAuth access token for that Service.
Without a valid credential, the response is HTTP 401 with this header.

```http
WWW-Authenticate: Bearer resource_metadata="<public.base_url>/.well-known/oauth-protected-resource/<service>/mcp"
```

An unknown, expired, revoked, or misdirected bearer token adds `error="invalid_token"`.
An unlisted `Origin` gets HTTP 403 before the credential check.
A valid credential for the same Service but a different Grant gets HTTP 404 on an existing [Session](sessions.md).

### Dynamic client registration

`POST /oauth/register` registers a public client.
A client with a [metadata document](oauth/clients.md#client-id-metadata-documents) can skip registration.
See [registration fields, errors, and limits](oauth/clients.md#dynamic-registration).

### Token endpoint

`POST /oauth/token` exchanges an authorization code or rotates a refresh token.
See [token requests and errors](oauth/tokens.md#requests).

## Admin listener endpoints

The Admin listener serves `/authorize` and the Modgud icons. Modgud checks the configured host and port before routing.
A mismatch returns HTTP 421. Other paths return HTTP 404. Unsupported methods return HTTP 405.

### Icons

Approval and error pages link to the full app icon at `/app.svg` and the smaller `/favicon-16.svg` and `/favicon-32.svg`.
`GET` returns the SVG with `Content-Type: image/svg+xml` and `X-Content-Type-Options: nosniff`.
`HEAD` returns the same headers without a body.
The build embeds the three files from the repository root, so the binary reads no file to serve them.

### Approval page

`GET /authorize` starts the [approval request](oauth/approval.md).
`POST /authorize` accepts a decision from the same browser.

### Client metadata documents

An HTTPS `client_id` names a [Client ID Metadata Document](oauth/clients.md#client-id-metadata-documents).
Modgud can fetch it only during the authorization request.

## Tokens and authorizations

One approval creates one Authorization. Pairing a second client leaves the first Authorization intact.
[Token lifetimes and replay rules](oauth/tokens.md#lifetimes) apply separately to each Authorization.

## Store

One [SQLite database](oauth/tokens.md#storage) holds registrations and credentials.
Pending browser requests live only in memory.

## Logging

The [server log](operations.md#read-the-log) records successful registrations, approvals, denials, failed Pairing code attempts, throttling, and replay revocations.
Token issue events say whether the client supplied `resource`.
The log identifies registered clients and Authorizations by short ID prefixes and metadata clients by host.

Session events include the Caller, origin, and requested protocol version.
Child and Link events include the Service, Grant label, and reason for stopping.
Modgud skips refused registrations and logs refused origins only for valid credentials.
Unexpected errors return plain HTTP 500. The log records the error without a stack trace.

OAuth events omit codes, tokens, refresh families, and the `Authorization` and `Location` headers.
Revocation commands report the count to the operator.

## Commands

[Pair or revoke clients](connect.md) with the same account, configuration, and store as the server.
Revocation or expiry ends affected Sessions and their streams and stops the Child or Link within 10 seconds.

## Limitations

- A tailnet address range alone cannot identify the correct interface. A loopback forward can also expose the wrong network.
  See [Admin listener settings](configuration.md#admin).
- Browser-based MCP clients need CORS headers. Modgud serves none. A browser can still open the Approval page.
- Clients that require scopes or send a nonempty `scope` cannot connect.
- The global registration limit can block new registrations from all sources. Clients with metadata documents can still connect.
- The tailnet shares one failed-code limit. Repeated failures can pause pairing for up to 10 minutes.
- Top-level navigations from another page can consume pending request slots and the metadata fetch allowance.
- Concurrent refreshes or a retry after a lost response can revoke the connection. The client must pair again.

## Observed client behavior

On 2026-11-07, claude.ai and ChatGPT in developer mode both paired through the tunnel and called a tool.
Both used metadata documents, opened the private page in the browser, and sent `resource` at code exchange.
Both requested MCP revision `2025-11-25` without an `Origin` header. The default empty origin list worked.

In five minutes, neither client closed a Session.
Claude opened two on connection. ChatGPT opened five in about a minute, in groups of two, two, and one.
At the time, each Session held a Child for up to 30 idle minutes. The server had a global limit of 16 Sessions.
This observation led to [one Child per Grant](sessions.md).
The test did not cover refresh retries or recovery after a server restart.

## Standards

The contract follows the [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization), OAuth 2.1, and the [Client ID Metadata Document draft](https://datatracker.ietf.org/doc/draft-ietf-oauth-client-id-metadata-document/).
It uses RFCs 8414 and 9728 for metadata, 7591 for registration, 7636 for PKCE, and 8707 for resources.
RFCs 9207, 8252, and 9700 cover issuer identification, loopback redirects, and security practices.
Where Modgud sets a stricter limit, the rules on these pages apply.

[Documentation](README.md)
