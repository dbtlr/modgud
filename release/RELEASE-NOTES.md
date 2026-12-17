# Modgud 0.1.0 prerelease

This release provides a Linux x64 binary for hosts with glibc.
It runs local stdio MCP servers. Each Grant shares one Child across its Sessions.

## Install or update

Use the [pinned installer](INSTALLING.md) for a specific version.
It verifies the executable and notices before it replaces the installed files.
Restart the user service after an update. Its identifier remains `com.dbtlr.modgud`.

Use `public.max_sessions_per_grant` to set the Session limit.
Modgud warns about the retired `public.max_sessions` setting and ignores it.

The release keeps the authorization and Session algorithms, store schema, issuer, resource URIs, and locked dependencies from its source baseline.
MCP client metadata uses the package version.

## Validation

The release checks covered these cases.

- Linux and macOS test suites with isolated logs and checks for immediate and asynchronous process start failures
- Installer failures and preservation of existing files
- Native service interfaces and 59 synthetic OAuth checks across versions on the release executable
- Compilation with a supplied, unmodified Bun runtime

The checks did not cover a modified WebKit build.
Service activation, transfer of unit ownership, and continuity for paired clients still need checks on the target host.

Keep the executable with its [notices](NOTICE-AUDIT.md) and [rebuild inputs](RELINKING.md).
