# Install or update Modgud in user scope

The 0.1.0 prerelease runs on Linux x64 with glibc.
Use the account that will run Modgud. You need a reviewed source archive, a shell, and either curl or GNU Wget.
The installer checks SHA-256 with `sha256sum` or `shasum`.

## Install a pinned binary

Choose the install directory. The example uses the default.
For a custom location, set `bin_dir` to its absolute path.
Use the same value for all commands in this guide, including after you open a new shell.

```sh
bin_dir="$HOME/.local/bin"
```

From the extracted source directory, install an explicit version.

```sh
sh packages/modgud/install.sh --dir "$bin_dir" 0.1.0
"$bin_dir/modgud" --version
```

Check the version output.

```text
modgud v0.1.0
```

The installer downloads `modgud-linux-x64`, `modgud-NOTICES.txt`, and `SHA256SUMS` from the [versioned release](https://github.com/dbtlr/modgud/releases/tag/v0.1.0).
It checks both files before it replaces either installed file.
It installs the notices first, then renames the executable in the destination directory.
It records the installation in the application's state directory.

```text
~/.local/bin/
|-- modgud               # Executable
`-- modgud.NOTICES.txt   # Notices for this executable
```

The installer leaves configuration, the OAuth store, the user service, and tunnel routing alone.
For an update, repeat the install command with the reviewed version.
Modgud has no self-update command.

## Run the user service

Set `bin_dir` to the [install directory](#install-a-pinned-binary) if you opened a new shell.
Before the first start, create `~/.config/modgud/modgud.toml`.
See the [setup guide](https://github.com/dbtlr/modgud/blob/main/docs/setup.md) in the source repository.
Version 0.1.0 runs stdio processes. Use absolute executable paths or set `PATH` in the Service's `env`.
The systemd user manager can have a limited search path.

Only one manager can own `com.dbtlr.modgud.service`.
If another manager owns the unit, remove its declaration through a reviewed change before installation.
Keep the credentials, issuer, resource URIs, tunnel routes, and store path unchanged.
The default store is `~/.local/state/modgud/modgud.sqlite`.

For a new service, install the unit and check the reported state.

```sh
"$bin_dir/modgud" service install
"$bin_dir/modgud" service status
```

Installation writes a unit with an absolute executable path and the account's home as its working directory.
It reloads systemd, enables the unit, and starts Modgud.

After an update to the same executable path, restart the installed unit.

```sh
"$bin_dir/modgud" service restart
"$bin_dir/modgud" service status
```

Check for a running service and a successful tool call.
The status command can exit with zero when Modgud is stopped.
Keep pairing and revocation separate from service startup and shutdown.

To inspect the last 100 log records, read the JSONL file directly.

```sh
tail -n 100 "${XDG_STATE_HOME:-$HOME/.local/state}/modgud/modgud.jsonl"
```

The log rotates at 10 MB and keeps five copies.
Check service persistence across user sessions and client continuity on the target host.

## Recover from a failed update

- If a download or checksum fails, the previous executable and notices remain in place. Correct the error and retry.
- If the final rename fails, the installer restores the previous notices. If recovery fails, the error names the retained recovery file.
- If the installed binary fails checks, stop the update. Keep the OAuth store intact.
  Reinstall the previous reviewed version and its notices with the pinned installer. Restart the unit and check the service again.

A binary rollback does not guarantee that an older version can read current state.
The backward compatibility test used a separate, consistent copy of synthetic data.
Never delete, reset, or replace the OAuth store to repair an installer failure.

To remove the service definition and stop Modgud, use the uninstall command.
It preserves your configuration and store.

```sh
"$bin_dir/modgud" service uninstall
```

## Distribution files

For manual extraction, use the runtime archive. Keep its license and notices with the executable.
The raw executable alone lacks the required notices.
The notice file covers Modgud, npm packages, Bun components, and relinking.
Distribute the matching rebuild inputs with the runtime and source archives.
The inputs include pinned sources and build recipes. Future source hosting is not guaranteed.

[Runtime notice coverage](NOTICE-AUDIT.md) · [Packaging guide](https://github.com/dbtlr/modgud/blob/main/docs/packaging.md)
