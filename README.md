# Modgud

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Modgud lets remote clients such as Claude and ChatGPT use local Model Context Protocol (MCP) tools.
It checks each request and forwards it to a local process or HTTP server.
Your tools can keep their existing interfaces. Modgud provides Streamable HTTP and an OAuth 2.1 server.

```mermaid
flowchart LR
    C["MCP client"] -->|HTTPS| T["Public tunnel"]
    T --> M["Modgud"]
    M -->|stdio| P["Local process"]
    M -->|HTTP| H["Loopback server"]
```

For remote access, put only the public endpoint behind the tunnel.
You approve chat clients on a separate page on your private Tailscale network (tailnet).

**Current limits.** All credentials open one configured service. Each caller can use all the tools that service exposes.
Modgud has no per-tool permissions or admin panel yet.

## Try it locally

With [Bun](https://bun.sh/) 1.4.4 and Git, you can call the built-in test tool without a tunnel or a chat account.

```sh
git clone https://github.com/dbtlr/modgud.git
cd modgud
bun install --frozen-lockfile
bun packages/modgud/scripts/bench-overhead.ts \
  --tool echo --arguments '{"text":"hello"}' --warmup 2 --calls 10 \
  -- bun packages/modgud/src/testing/stub-service.ts
```

The example calls `echo` directly, then through Modgud on loopback.
The table shows the connection time and the median and 95th percentile call times.
Both processes stop when the example finishes.

## Connect your own tools

1. [Install the Linux x64 prerelease](release/INSTALLING.md) or [build from source](docs/contributing.md#build-a-binary).
   Version 0.1.0 supports local processes. For HTTP services and tool-call limits, build from source.
2. [Set up a service and the two listeners](docs/setup.md).
3. [Connect a chat client or use a static token](docs/connect.md).

## Documentation

[Browse the guides](docs/README.md) · [Configuration](docs/configuration.md) · [Run as a user service](docs/operations.md) · [Troubleshooting](docs/troubleshooting.md) · [OAuth](docs/oauth.md)

## Contribute

[Build and test Modgud](docs/contributing.md) before you open a pull request.
For changes to how Modgud works, check the [architecture decisions](docs/decisions/README.md).

## License

Modgud uses the [MIT license](LICENSE). Binary distributions also include [runtime notices](release/NOTICE-AUDIT.md).
