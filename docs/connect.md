# Connect a client

Start with a [running server](setup.md).
Use the public URL of the Service named in `harness.service`.
For the sample configuration, the URL is `https://mcp.example.com/norn/mcp`.

Choose OAuth for a chat client. For a program that can send an HTTP header, you can use the static token.
Both methods give access to every tool that the Service exposes.

## Pair a chat client

1. Connect the device that runs your browser to the tailnet.
2. Add the public Service URL as an MCP connector in your client.
3. On the private **Approval** page, check the Service and the exact redirect URI.
   The client chooses its own display name. If you do not recognize the destination, select **Deny**.
4. On the Modgud host, use the same account and configuration as the server.

   ```sh
   modgud pair
   ```

5. Enter the Pairing code on the Approval page.
6. Select **Approve**.
7. In the client, list the available tools.
8. Try a read-only tool with test data.

The code works once and expires after 10 minutes.
For a different lifetime, set `--minutes` to a whole number from 1 to 60.

```sh
modgud pair --minutes 5
```

An approval request also expires after 10 minutes. A longer code lifetime does not extend the request.
If the page expires, start again from the client.
Pairing another client leaves existing connections active.

## Use a static token

Configure the client to send the original token from [setup](setup.md#2-make-a-token) on each request.
Keep the hash in the server configuration. Use the following header format.

```http
Authorization: Bearer <token>
```

Use HTTPS for remote requests. Keep the token out of URLs, shell history, and logs.
All clients that use this token share one [Grant and its limits](limits.md).

## Revoke access

**The following command affects every OAuth client in the selected store.**
It also cancels all unused Pairing codes.
If you use a custom configuration, specify the same `--config` file that the server uses.

```sh
modgud revoke
```

Check the number of revoked authorizations in the output.
Modgud removes their tokens and authorization codes. It keeps client registrations.
The server ends the affected Sessions and stops their Children or Links within 10 seconds.
To reconnect a client, pair it again.

The static token stays valid. To replace it, [generate a new token](setup.md#2-make-a-token).
Update `harness.bearer_token_sha256` and [restart Modgud](operations.md#restart-after-a-change).
Give the new token only to clients that still need access.

[OAuth flow](oauth.md) · [Troubleshooting](troubleshooting.md) · [Documentation](README.md)
