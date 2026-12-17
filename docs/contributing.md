# Contribute to Modgud

Use Git and Bun 1.4.4. The release checks also use Python 3.
Run the commands from the repository root.

## Find the relevant files

The main development paths are grouped by purpose.

```text
modgud/
|-- docs/
|   |-- README.md          # Guides and references
|   |-- decisions/         # Architecture decisions and their status
|   `-- oauth/             # OAuth client, approval, and token rules
|-- packages/modgud/
|   |-- install.sh         # Versioned Linux installer
|   |-- scripts/           # Tool-call benchmark
|   `-- src/               # TypeScript and tests
|       `-- testing/       # Local MCP test servers and helpers
|-- release/               # Packaging scripts and distribution documents
`-- mise.toml              # Pinned Bun version
```

To see every tracked path, list the files in Git.

```sh
git ls-files
```

Check the [glossary](glossary.md) and [architecture decisions](decisions/README.md) for the terms and constraints that apply to your change.

## Run the checks

Install the locked dependencies.

```sh
bun install --frozen-lockfile
```

For a behavior change, write a focused test next to the module.
Run it before and after the change. For example, this suite exercises OAuth through the local listeners.

```sh
bun test packages/modgud/src/oauth-flow.test.ts
```

Run formatting checks, lint, type checks, and the full Bun test suite.

```sh
bun run verify
```

For installer or distribution changes, run the release tests too.

```sh
python3 release/test-installer.py
python3 release/test-package.py
```

## Build a binary

Use Bun 1.4.4. From the repository root, install the locked dependencies before you build either target.

```sh
bun install --frozen-lockfile
```

### Build for your computer

Use the native target to run Modgud on your development host.

```sh
mkdir -p dist/native
bun run --cwd packages/modgud loom build --release --out ../../dist/native/modgud
./dist/native/modgud --version
```

To follow the [setup guide](setup.md), add the native directory to your current shell's search path.

```sh
export PATH="$PWD/dist/native:$PATH"
```

Before you install a user service, put the native binary in a stable location.

### Build for Linux x64

The workspace build writes a Linux x64 executable to `dist/modgud`, even on macOS.
It leaves the native executable in `dist/native/` intact.

```sh
bun run build
```

## Measure tool-call overhead

Use the [local example](../README.md#try-it-locally) or replace the test server with your own stdio tool.
The benchmark runs the tool both directly and through Modgud. Choose a read-only tool and disposable input.

```sh
bun packages/modgud/scripts/bench-overhead.ts \
  --tool vault.count --warmup 5 --calls 50 \
  -- norn mcp -C /path/to/test-vault
```

Everything after `--` is the Service command and its arguments.
Keep warm-up and measured calls within the [tool-call limit](limits.md#tool-calls).
Otherwise the timings can include refusals.

## Open a pull request

Describe the problem, the change, and the checks you ran.
Update affected guides and link them from the [documentation index](README.md).
Check examples against the version they describe. Keep passwords, local configuration, and store files out of the change.

[Package a release](packaging.md) · [Documentation](README.md)
