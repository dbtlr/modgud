# Set up a local MCP tool

This guide connects one local MCP server to Modgud.
It uses Norn as an example. You can substitute another MCP server that uses standard input and output (stdio).

Use the account that will run Modgud. Start with an [installed binary](../release/INSTALLING.md) or a [local build](contributing.md#build-a-binary).
The commands below assume `modgud` is on your `PATH`.

## 1. Plan two routes

Modgud listens for plain HTTP. Your tunnel and private proxy provide HTTPS.
Use different hostnames for the two routes.

```mermaid
flowchart TB
    C["Chat client server"] -->|HTTPS| T["Public tunnel"]
    T -->|HTTP| P["Public listener · 8470"]
    P --> S["MCP and OAuth endpoints"]
    B["Your browser on the tailnet"] -->|HTTPS| R["Private proxy"]
    R -->|HTTP| A["Admin listener · 8471"]
    A --> F["Approval page"]
```

- Route your public hostname to `http://127.0.0.1:8470` through a tunnel such as Cloudflare Tunnel.
- Route your private hostname to `http://127.0.0.1:8471` through a tailnet-only forward on the same host.
  Preserve the original `Host` header, including any nonstandard port.

**Keep the Admin listener off the public tunnel.** Modgud cannot verify that a forward is private.
For a proxy on another tailnet host, see [Admin listener addresses](configuration.md#admin).

## 2. Make a token

Modgud requires a static token hash even if you use only OAuth.
Generate a random token and calculate its SHA-256 hash.

```sh
token=$(openssl rand -hex 32)
printf '%s' "$token" | openssl dgst -sha256
```

Copy only the 64 lowercase hexadecimal digits from the output.
Keep the original token in a secret manager if a client needs it. The shell variable `token` holds that value.
Modgud cannot recover the token from its hash.

## 3. Create the configuration

Create private directories for the configuration and the default OAuth store.

```sh
mkdir -p -m 700 "$HOME/.config/modgud" "$HOME/.local/state/modgud"
```

Save the following example as `~/.config/modgud/modgud.toml`.
Replace the hash, both HTTPS addresses, the executable path, and the data directory.
Use a directory that the tool can safely expose to every approved client.

```toml
[harness]
service = "norn"
bearer_token_sha256 = "REPLACE_WITH_SHA256"

[public]
base_url = "https://mcp.example.com"

[admin]
base_url = "https://approve.example.com"
host = "127.0.0.1"

[services.norn]
command = "/absolute/path/to/norn"
args = ["mcp", "-C", "/path/to/vault"]
```

For a different tool, change the `command` and `args` values.
If you rename `[services.norn]`, also change `harness.service` and the endpoint path.
If your server already listens on loopback, replace the last table with the [HTTP Service example](services.md#http-service).

## 4. Check the listeners

Start Modgud in the foreground.

```sh
modgud serve
```

Look for two lines that start with `Listening on`.
Check that the first lists `/norn/mcp` and the second lists your private approval URL.

In a second terminal, request the public metadata from the local listener.

```sh
curl -fsS http://127.0.0.1:8470/.well-known/oauth-authorization-server
```

The JSON should show your public `issuer` and private `authorization_endpoint`.
To check the tunnel, replace the example hostname with your public hostname.

```sh
curl -fsS https://mcp.example.com/.well-known/oauth-authorization-server
```

This checks the routes to the Public listener. Modgud starts the tool only when a client needs it.
[Connect a client](connect.md) to test a tool call.
If either check fails, see [Troubleshooting](troubleshooting.md).

[Documentation](README.md) · [All settings](configuration.md)
