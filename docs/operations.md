# Run Modgud as a user service

First, [check Modgud in the foreground](setup.md#4-check-the-listeners).
Use a compiled binary in a stable location. The examples assume that directory is on your `PATH`.

## Install and check the service

1. Stop the foreground server with **Ctrl+C**.
2. Check that no other manager owns `com.dbtlr.modgud`.
3. Put the configuration in `~/.config/modgud/modgud.toml`.

   The service starts in your home directory with no custom flags or environment overrides.
   If a tool is outside the service manager's `PATH`, set an absolute `command` or add `PATH` to its `env`.

4. Install the service under the account that owns the configuration.

   ```sh
   modgud service install
   ```

5. Check the reported state.

   ```sh
   modgud service status
   ```

Installation starts a systemd user unit on Linux or a launchd agent on macOS.
The status command can exit successfully when the service is stopped.
Check that it reports a running service. Then repeat the [metadata check](setup.md#4-check-the-listeners) and a tool call.

## Restart after a change

A restart ends every MCP Session. Clients must initialize again.
The OAuth store persists. A pending approval in a browser does not survive the restart.

```sh
modgud service restart
modgud service status
```

For a foreground server, use **Ctrl+C** to stop it. Then start it with the same configuration.

```sh
modgud serve
```

## Stop or start the service

To stop Modgud without removing the service definition, run the stop command.

```sh
modgud service stop
```

To start the installed service again, run the start command.

```sh
modgud service start
```

On `SIGTERM` or `SIGINT`, Modgud ends Sessions, stops Children and Links, closes both listeners, and closes the store.

## Read the log

On Linux, read the last 100 records from the state directory.

```sh
tail -n 100 "${XDG_STATE_HOME:-$HOME/.local/state}/modgud/modgud.jsonl"
```

On macOS, use the account's log directory.

```sh
tail -n 100 "$HOME/Library/Logs/modgud/modgud.jsonl"
```

Each line is one JSON record. Modgud rotates the file at 10 MB and keeps five copies.
The default level is `info`. `MODGUD_LOG_LEVEL` accepts `trace`, `debug`, `info`, `warn`, or `error`.
`MODGUD_LOG_FILE` selects a different file.

In current source builds, `message` is a template. Look in `fields` for values such as `service`, `grant`, `session`, `client`, and `upstream`.
The `upstream` value is `child` or `link`. The prerelease uses an earlier log format.

If the log is empty, check standard error. Modgud reports a log write failure there once.
Configuration and store warnings go to both destinations.
Protect the log because a local tool can write sensitive data to standard error.

## Remove the service

The uninstall command stops Modgud and removes the service definition.
It preserves the configuration and OAuth store.

```sh
modgud service uninstall
```

[Update or recover the binary](../release/INSTALLING.md) · [Troubleshooting](troubleshooting.md) · [Documentation](README.md)
