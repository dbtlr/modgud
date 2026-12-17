# Configuration

The [setup guide](setup.md) has a complete example. This page lists settings for the current source tree.

## Files and overrides

The server, pairing command, and revocation command use the same configuration.
The `--config` flag takes precedence over `MODGUD_CONFIG`. The default is `~/.config/modgud/modgud.toml`.

```sh
modgud serve --config ./modgud.toml
```

The default Linux paths are shown below. The log location can change with [environment settings](operations.md#read-the-log).

```text
~/
|-- .config/modgud/
|   `-- modgud.toml       # Listeners, access, and Services
`-- .local/state/modgud/
    |-- modgud.sqlite     # OAuth registrations and credentials
    `-- modgud.jsonl      # One log record per line
```

Modgud reads TOML at startup. It rejects unknown settings.
Changes to the file take effect after a restart.

## Harness

The required `[harness]` table controls access.
The static token and each OAuth authorization count as separate [Grants](glossary.md#access).
All of them reach the same Service.

| Key | Required or default | Meaning |
| --- | --- | --- |
| `service` | Required | Name of a configured Service, such as `norn`. |
| `bearer_token_sha256` | Required | SHA-256 hash of the static token, in 64 lowercase hexadecimal digits. |
| `max_token_lifetime_days` | `30` | Lifetime of an OAuth authorization from approval, in whole days from 1 to 365. The current value also applies to existing authorizations. |

The static token has no automatic expiry.
Modgud still uses this temporary access model. There is no store of individually managed Grants.

## Listener addresses

Both `base_url` values must be HTTPS origins with a lowercase ASCII host.
International domain names use Punycode. An explicit nondefault port is valid.
The URL cannot include credentials, `:443`, a path, a trailing slash, a query, or a fragment.
Modgud uses these exact strings in [OAuth metadata](oauth.md#addresses).

Both ports accept integers from 0 to 65535. Port `0` asks the operating system for a free port.

## Public

The required `[public]` table defines the listener behind the tunnel.

| Key | Required or default | Meaning |
| --- | --- | --- |
| `base_url` | Required | Public HTTPS origin and OAuth issuer. |
| `host` | `"127.0.0.1"` | Loopback only. Also accepts `::1` and `localhost`. |
| `port` | `8470` | Local HTTP port. |
| `allowed_origins` | `[]` | Allowed URL origins for MCP requests with an `Origin` header. Requests without the header pass this check. |
| `max_sessions_per_grant` | `64` | Positive integer. Includes Sessions that are still opening. |
| `session_idle_timeout_minutes` | `1440` | Minutes without Session activity. Greater than 0 and at most 10080. |

The retired `max_sessions` setting produces a warning. Modgud ignores its value.
Allowing an origin does not enable CORS. See [Session limits](limits.md).

## Admin

The required `[admin]` table defines the private listener for the Approval page.

| Key | Required or default | Meaning |
| --- | --- | --- |
| `base_url` | Required | Private HTTPS origin. The proxy must preserve its host and port. |
| `host` | Required | The host's tailnet address or a loopback address behind a private forward. |
| `port` | `8471` | Local HTTP port. On loopback the listeners need different fixed ports. |

The tailnet ranges are `100.64.0.0/10` and `fd7a:115c:a1e0::/48`.
Some carriers also use the IPv4 range. An address in that range alone does not prove that the interface is private.

The loopback options are `127.0.0.1`, `::1`, and `localhost`.
The forward must target the address that Modgud binds. The first address for `localhost` can be `::1`.

## Store

In the optional `[store]` table, `path` selects the SQLite database.
The default is `~/.local/state/modgud/modgud.sqlite` on both Linux and macOS.
The path must be absolute or start with `~/`. A symbolic link for the file is invalid.

The account that runs Modgud must own the directory. Group and other users must have no write access to it.
See [store permissions and retention](oauth/tokens.md#storage).

## Services

At least one `[services.<name>]` table is required. Each name starts with a lowercase ASCII letter.
Other characters can be lowercase ASCII letters, digits, or hyphens.
Each Service has a path of the form `/<name>/mcp`. Only `harness.service` accepts the current credentials.

[Process and HTTP settings](services.md) · [Documentation](README.md)
