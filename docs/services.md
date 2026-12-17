# Service settings

Each Service uses one transport. A `command` starts a process. A `url` connects to a server that already runs on this host.
Both examples replace the entire `[services.norn]` table in the [setup guide](setup.md).

## Process Service

A process Service exchanges MCP messages over standard input and output.
The 0.1.0 prerelease supports this transport. For that version, omit `max_tool_calls_per_minute`.

```toml
[services.norn]
command = "/absolute/path/to/norn"
args = ["mcp", "-C", "/path/to/vault"]
cwd = "/path/to/vault"
env = { NORN_ROOT = "/path/to/vault" }
idle_timeout_minutes = 30
max_tool_calls_per_minute = 120
```

| Key | Meaning |
| --- | --- |
| `command` | Required executable. An absolute path also works with a service manager's limited `PATH`. |
| `args` | List of arguments. The default is an empty list. |
| `cwd` | Optional working directory for the process. |
| `env` | Map of environment variable names to strings. The default is an empty map. |
| `identity_env` | Optional variable reserved for a Grant's Identity. Current Grants have no Identity, so this variable stays unset. |

The process inherits only `HOME`, `LANG`, `LC_ALL`, `LOGNAME`, `PATH`, `TMPDIR`, `TZ`, and `USER` when present.
Values in `env` override inherited values. Modgud removes the reserved variable from both sources.
Variable names start with an ASCII letter or underscore. Later characters can also be digits.

## HTTP Service

**Build from source for this transport.** An HTTP Service already speaks Streamable HTTP on loopback.
Modgud uses its own bearer token for this connection. The client's credential stays with Modgud.

```toml
[services.norn]
url = "http://127.0.0.1:28472/mcp"
bearer_file = "~/.config/norn/tokens.toml"
bearer_key = "tokens.default.secret"
tool_list_max_age_seconds = 60
idle_timeout_minutes = 30
max_tool_calls_per_minute = 120
```

| Key | Meaning |
| --- | --- |
| `url` | Required HTTP endpoint on `127.0.0.1` or `[::1]`. Hostnames, including `localhost`, are invalid. No credentials, query, or fragment. |
| `bearer_file` | Required regular file of at most 64 KiB. Its path is absolute or starts with `~/`. |
| `bearer_key` | Optional dotted path to a TOML string. Each dot separates keys. |
| `tool_list_max_age_seconds` | Integer from 1 to 3600, default `60`. Reserved for tool filtering. It has no effect yet. |

Without `bearer_key`, Modgud trims whitespace around the whole file and uses the result.
With the key, it uses the TOML string as written.
In either case, the token must contain at least one visible ASCII character and no spaces or control characters.

Modgud reads the file when each [Link](sessions.md#http-services) starts.
A missing file can therefore cause the first call to fail after a successful server start.
An HTTP Service accepts none of the process settings. It receives no Identity.

## Shared limits

| Key | Default | Range and effect |
| --- | --- | --- |
| `idle_timeout_minutes` | `30` | Greater than 0 and at most 10080. Stops a Child or Link after no traffic in either direction. |
| `max_tool_calls_per_minute` | `120` | Integer from 1 to 6000. Counts calls per Grant in any 60 seconds. Available in source builds after 0.1.0. |

[Configuration](configuration.md) · [Limits and errors](limits.md) · [Documentation](README.md)
