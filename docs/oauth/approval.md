# OAuth approval

The Admin listener serves the Approval page at `/authorize`.
The browser must reach the private hostname. The Public listener does not serve this page.

## Open the page

`GET /authorize` accepts a query of at most 8 KiB.
A larger request gets HTTP 414. Repeated parameters are invalid. Empty values count as absent.

| Parameter | Rule |
| --- | --- |
| `client_id` | Required. Identifies a [registration or metadata document](clients.md). |
| `redirect_uri` | Required unless the client has exactly one registered URI. |
| `response_type` | Must be `code`. |
| `code_challenge` | Required. A 43-character base64url value. |
| `code_challenge_method` | Must be `S256`. |
| `resource` | Defaults to `<public.base_url>/<harness.service>/mcp`. If present, it must match that URI. |
| `state` | Optional. At most 1024 characters. |
| `scope` | Absent or empty. |

Modgud accepts a top-level browser navigation with `Sec-Fetch-Mode: navigate` and `Sec-Fetch-Dest: document`.
It also accepts requests without any `Sec-Fetch-` headers for older browsers.
Other requests cannot start an approval or trigger a metadata fetch.

### Redirect checks

Modgud resolves the client and matches the redirect URI first.
The URI must match exactly. RFC 8252 allows one exception for HTTP loopback redirects.
On `127.0.0.1`, `[::1]`, or `localhost`, only the port can differ from the registered URI.

If the client or destination is invalid, Modgud shows an error without a redirect.
For an unknown registration, the page tells the person to remove the connector and add it again.
A failed metadata fetch returns HTTP 502.

If a later check fails, the page names the destination host and offers a return link.
Modgud never redirects automatically on this error.
The link carries `iss`, valid `state` if supplied, and one of `unsupported_response_type`, `invalid_request`, `invalid_scope`, or `invalid_target`.

### Pending requests

Modgud keeps up to 50 pending requests in memory for 10 minutes each.
A new request at capacity removes the oldest.

The page shows the destination host, exact redirect URI, Service, and client-supplied name.
For a metadata document, it shows the document host and warns if the redirect host differs.
For a loopback redirect, it warns that a local program receives the authorization code.
Each warning has its own condition, so a page can show both. Warnings appear under the destination host.

The form identifies the pending request with a random ID.
A separate cookie binds the browser to that request. The name is `__Host-modgud-pending-` plus the first eight ID characters.
Separate requests can coexist in different tabs.
The cookie has a random value, no `Domain`, and the following attributes.

```text
Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=600
```

## Submit a decision

`POST /authorize` accepts an `application/x-www-form-urlencoded` body of at most 4 KiB.
The fields are `request`, `action`, and, for approval, `pairing_code`.
The `Origin` must match `admin.base_url`. The cookie must match the pending request.
A failed origin or cookie check returns HTTP 403. An expired or missing request returns HTTP 400.
None of these errors counts as a wrong code.

| Action | Result |
| --- | --- |
| **Deny** | End the request and redirect with `error=access_denied`. |
| **Approve** with a valid code | Spend the Pairing code, create the Authorization, and issue an authorization code in one transaction. Redirect with `code`. |
| **Approve** with a wrong, spent, or expired code | Show an error and mark the code field invalid. The fifth failure ends the request. |

Both redirects return HTTP 303 with `iss` and any supplied `state`.
The browser follows with GET, so the form body stays private.
The client can now [exchange an authorization code](tokens.md).

After 20 failed codes across all requests in any 10 minutes, approval attempts return HTTP 429.
Modgud skips the code check until fewer than 20 failures remain in the window.
An attempt during this pause adds no failure. The page shows an error but does not mark the code field invalid.

A [Pairing code](../connect.md#pair-a-chat-client) contains 40 random bits in eight Crockford base32 characters.
Case, spaces, and hyphens do not matter. Modgud reads `I` and `L` as `1` and `O` as `0`.

## Browser protections

Modgud escapes client values for HTML and removes control and bidirectional formatting characters from displayed values.
It shows international hostnames in ASCII Punycode.

Approval pages use the following headers. The redirect origin allows the browser to follow the form response.
For an IP address, the policy omits `form-action` because CSP cannot express that host.
The pages run no script. They load only the [icons](../oauth.md#icons) from the Admin listener, so `img-src` allows only that origin.
The referrer policy preserves the form's `Origin` and keeps the referrer from the client.

```http
Cache-Control: no-store
Referrer-Policy: same-origin
Content-Security-Policy: default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self' <redirect-origin>; frame-ancestors 'none'
```

[OAuth server](../oauth.md) · [Documentation](../README.md)
