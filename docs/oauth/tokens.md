# OAuth tokens and storage

One [approval](approval.md) creates an Authorization for a client, redirect URI, and Service resource URI.
An authorization code lets that client obtain tokens. A Pairing code works only on the Approval page.

## Requests

`POST /oauth/token` accepts an `application/x-www-form-urlencoded` body of at most 16 KiB.
Repeated parameters are invalid. Empty values count as absent.
All clients are public. Modgud ignores `client_secret`, `client_assertion`, and `client_assertion_type`.

### Exchange an authorization code

| Field | Rule |
| --- | --- |
| `grant_type` | `authorization_code` |
| `client_id` | The client that received the code |
| `code` | An unused, unexpired authorization code |
| `code_verifier` | 43 to 128 unreserved characters from RFC 7636. The S256 challenge must match the original request. |
| `redirect_uri` | Required if present in the authorization request. The value must match that request exactly, including the port. |
| `resource` | Optional. Must match the code's resource URI. |

### Refresh tokens

For `grant_type=refresh_token`, the client supplies `client_id` and the current `refresh_token`.
An optional `resource` must match the Authorization's resource URI.
Each refresh issues a new access token and rotates the refresh token.
The old refresh token stops working in the same transaction.
Earlier access tokens remain subject to their [expiry and retention limits](#lifetimes).

### Responses

A successful request returns HTTP 200. The following example abbreviates both tokens.
The `expires_in` value is in seconds and decreases if the Authorization expires sooner.

```json
{
  "access_token": "mdg_at_…",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "mdg_rt_….…"
}
```

Errors use HTTP 400 with an RFC 6749 JSON `error` field.

| Error | Meaning |
| --- | --- |
| `invalid_request` | A required parameter is missing or malformed, a parameter repeats, or the body is invalid. |
| `unsupported_grant_type` | The requested grant type is unsupported. |
| `invalid_client` | The ID names neither a known registration nor a valid metadata URL. |
| `invalid_grant` | The code or token is unknown, spent, expired, revoked, or belongs to another client. A verifier or redirect mismatch also produces this error. |
| `invalid_target` | The resource URI does not match. |

## Lifetimes

The current `harness.max_token_lifetime_days` applies from the time of approval.
All tokens expire with the Authorization at the latest.
An Authorization also stops working if its resource URI no longer matches the configured Service URI.

| Credential | Lifetime and retention |
| --- | --- |
| Authorization code | One use within 60 seconds |
| Access token | Up to one hour. At most the five newest tokens per Authorization remain valid. |
| Refresh token | One current token per Authorization. Each use rotates it. |

An access token starts with `mdg_at_`.
A refresh token has the form `mdg_rt_<family>.<secret>` and is 94 characters long.
The family identifies one Authorization. Each family and secret uses 32 random bytes encoded as unpadded base64url.
Authorization codes, access token secrets, generated client IDs, pending request IDs, and cookie values use the same random size and encoding.

### Replay

Reusing a spent authorization code revokes its Authorization and all derived tokens.
A well-formed refresh token in a known family must match the current token for that family.
If the correct client presents a different token from that family, Modgud revokes the Authorization.
Both cases return `invalid_grant`. A different client ID cannot trigger a refresh replay revocation.

Strict rotation follows RFC 9700 section 4.14.2.
Modgud cannot distinguish theft from a retry after a lost response.
Two concurrent refreshes can therefore force the client to pair again.

## Storage

Modgud keeps registrations, unspent Pairing codes, Authorizations, authorization codes, and tokens in one SQLite database at `store.path`.
It stores codes and tokens as SHA-256 hashes. It also keeps the family identifier in plain form and only the current refresh token hash.
Spent authorization codes stay until their Authorization ends so Modgud can detect replay.
The server runs expiry cleanup hourly.

Each single-use operation is atomic, even when requests overlap.
A token remains valid only while its Authorization exists.
[Pairing and revocation](../connect.md) take effect on the next relevant request without a restart.
The database survives restarts. Pending browser requests do not.

### Permissions

Modgud creates a missing store directory with mode `0700`.
It refuses a directory owned by another account or writable by group or others.
The database path cannot be a symbolic link.

Modgud creates the database with mode `0600`.
It removes wider group or other access from the database and its `-wal`, `-shm`, and `-journal` files.
It logs a warning when it narrows permissions and fails if it cannot secure the files.

[OAuth server](../oauth.md) · [Documentation](../README.md)
