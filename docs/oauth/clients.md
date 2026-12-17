# OAuth client registration and metadata

A client can register with Modgud or publish an HTTPS document that describes itself.
Neither method grants access to a Service. Both require [approval](approval.md).

## Dynamic registration

`POST /oauth/register` accepts an RFC 7591 JSON object with `Content-Type: application/json`.
The body limit is 16 KiB.

| Field | Rule |
| --- | --- |
| `redirect_uris` | Required list of 1 to 10 absolute URIs, each at most 2048 characters. |
| `client_name` | Optional string of at most 100 characters. The client chooses this name. |
| `grant_types` | If present, includes `authorization_code`. |
| `response_types` | If present, includes `code`. |
| `token_endpoint_auth_method` | Any requested value becomes `none`. |

Modgud ignores `scope` and other fields. It does not echo them.

Each redirect URI uses visible ASCII and excludes backslashes, fragments, and user information.
An HTTPS redirect needs a domain name. Its labels contain letters, digits, or hyphens and have at most 63 characters each.
Labels cannot start or end with a hyphen. The host cannot end with a dot.
An HTTP redirect is valid only for `127.0.0.1`, `[::1]`, or `localhost`.

### Responses

HTTP 201 returns `client_id`, `client_id_issued_at`, `redirect_uris`, and `client_name` if present.
The response also contains these fixed fields. Modgud issues no client secret.

```json
{
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

An invalid request returns HTTP 400 with `invalid_redirect_uri` or `invalid_client_metadata`.

### Registration limits

Modgud counts successful registrations over any 10 minutes.
The limits are 10 per source and 100 in total. Exceeding either returns HTTP 429 with `Retry-After` in seconds.
The source is `CF-Connecting-IP` from cloudflared, or the peer address if the header is absent or empty.
IPv6 sources share a limit by /64 prefix.

The store holds up to 500 registrations.
At capacity, Modgud evicts the oldest registration without a live Authorization. Never-approved registrations go first.
If all 500 have live Authorizations, the endpoint returns HTTP 503.

An unused registration expires after one hour.
Once approved, a registration remains available for pairing until Modgud evicts it.

## Client ID Metadata Documents

An HTTPS `client_id` can point to a JSON document.
The URL must match the URL parser's canonical form, with a lowercase scheme and host.
It uses port 443 implicitly. An explicit `:443` is invalid.
The path must differ from `/`. User information, queries, fragments, and `.` or `..` path segments are invalid.

The JSON object's `client_id` must equal the URL exactly.
The [registration rules](#dynamic-registration) apply to the name, redirect URIs, grant types, and response types.
The document cannot contain `client_secret`.
If `token_endpoint_auth_methods_supported` is present, it must include `none`.
Otherwise, `token_endpoint_auth_method` must be absent or `none`.

### Fetch and cache limits

Modgud fetches a document only for `GET /authorize`.
The request uses `Accept: application/json` and bypasses environment proxy settings.

- Every resolved address must be public unicast and outside the host's own interfaces.
- Modgud excludes special-use ranges, including the unspecified, loopback, private, link-local, shared, unique-local, multicast, documentation, and benchmark ranges.
  This includes `100.64.0.0/10` and `fc00::/7`.
- Modgud also excludes NAT64 prefixes `64:ff9b::/96` and `64:ff9b:1::/48` and IPv4-mapped or compatible forms of refused addresses.
- The connection uses an address that passed the check. It keeps the URL host for TLS and `Host` without another DNS lookup.
- Only HTTP 200 succeeds. Modgud follows no redirects. The limits are 5 seconds, 10 KiB, and 30 fetches per minute across all clients.

A failure shows a generic error and leaves no cache entry.
The cache holds up to 100 valid documents.
The lifetime comes from `Cache-Control` `max-age`, with a minimum of 5 minutes and a maximum of 24 hours.
Without that value, the lifetime is one hour.

[OAuth server](../oauth.md) · [Documentation](../README.md)
