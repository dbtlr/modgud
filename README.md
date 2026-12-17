# <a name="modgud"></a>![Modgud](docs/images/modgud.svg)

Modgud is an **authenticated MCP proxy**. It lets Claude, ChatGPT, and other remote clients call tools on your machine.

You’re on the train when a build fails. You ask Claude on your phone, “Which tests failed?”
Modgud checks Claude’s credentials and forwards the call to your local build tool.
The tool reads the log. Modgud relays the result.

Your [Model Context Protocol (MCP) server](docs/services.md) can keep using standard input and output (stdio) or HTTP on loopback.
Modgud provides Streamable HTTP and handles [OAuth 2.1](docs/oauth.md).

For remote access, put only the [public endpoint](docs/setup.md#1-plan-two-routes) behind an HTTPS tunnel.
[Approve a chat client](docs/connect.md#pair-a-chat-client) with a one-time code on your private Tailscale network.

**Current limits.** All credentials grant access to the same [Service](docs/glossary.md#services-and-sessions) and every tool it exposes.
Modgud has no per-tool permissions or admin panel yet.

## Try it locally

Use Git and [Bun](https://bun.sh/) 1.4.4 to call the built-in `echo` tool.
You can run this example without a tunnel or a chat account.

```sh
git clone https://github.com/dbtlr/modgud.git
cd modgud
bun install --frozen-lockfile
bun packages/modgud/scripts/bench-overhead.ts \
  --tool echo --arguments '{"text":"hello"}' --warmup 2 --calls 10 \
  -- bun packages/modgud/src/testing/stub-service.ts
```

The example calls `echo` directly, then through Modgud on loopback.
Compare the `direct` and `proxied` columns.
The `added` column shows the difference for the connection, the median call, and the 95th percentile call.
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

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Modgud uses the [MIT license](LICENSE). Binary distributions also include [runtime notices](release/NOTICE-AUDIT.md).
