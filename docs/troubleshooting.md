# Troubleshoot a connection

Start with the symptom. Check the [server log](operations.md#read-the-log) for the same time and Service.

## Modgud does not start

- **Invalid configuration.** Check the path in the error. Compare the setting with the [configuration reference](configuration.md).
  If you installed 0.1.0, omit HTTP Service settings and `max_tool_calls_per_minute`.
- **Cannot open the store.** Check the directory owner and permissions. Check that the file is a regular file.
  Preserve the database. Deleting it loses authorizations.
- **Cannot listen.** Check for a foreground server or another service on the same address and port.
  Give the loopback listeners different ports.

If Modgud reports a group-writable store directory, check the path in the error.
For the default directory that your account owns and uses only for Modgud, restore private access.

```sh
chmod 700 "$HOME/.local/state/modgud"
```

## The connector cannot reach Modgud

1. Repeat the [local and public metadata checks](setup.md#4-check-the-listeners).
2. If only the public check fails, check the tunnel destination and HTTPS certificate.
3. If both succeed, compare the connector URL with `public.base_url`, `harness.service`, and the final `/mcp` path.

A Service can return HTTP 401 on the first request. The response tells the client where to find OAuth metadata.

## Approval fails

| Symptom | What to check |
| --- | --- |
| The Approval page does not open | Connect the browser device to the tailnet. Check that the private forward targets the exact Admin address and port. |
| HTTP 421 | Preserve the configured host and port in the proxy's `Host` header. |
| HTTP 403 on approval | Open a new request from the client. Check the browser's origin and whether it accepts the pending request cookie. |
| Unknown client | Remove the connector in the client. Add it again so the client can register. |
| Pairing code refused | Check the store path and account. A code expires and works only once. After five failures, start a new request. |
| All Pairing codes refused | Wait for the [failed-code limit](oauth/approval.md#submit-a-decision) to clear before you try again. |

## A tool call fails

| Response | What to do |
| --- | --- |
| HTTP 401 after connection | Check the Service and token. If the authorization expired or a refresh token was reused, [pair again](connect.md). |
| HTTP 403 on MCP | Compare the request's `Origin` with `public.allowed_origins`. Browser-based MCP clients need CORS, which Modgud does not provide. |
| HTTP 404 on an existing Session | Check the Service path and credential. Initialize a new Session if the old one ended. |
| HTTP 502 during initialization | Check the tool's executable and working directory. For HTTP, check the loopback server and [bearer file](services.md#http-service). |
| HTTP 503 during initialization | Check for shutdown or too many Sessions opening at once. Follow `Retry-After` if present. |
| A tool result has `isError` and a retry delay | Wait for the [tool-call window](limits.md#tool-calls) to admit another call. |

If a stream closes before the result arrives, the tool can still finish.
Before you repeat a call that changes data, check whether it succeeded.

[Documentation](README.md)
