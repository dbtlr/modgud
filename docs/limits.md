# Limits and errors

Limits apply separately to each [Grant](sessions.md). A Session, a request, and a tool call each use a different counter.
The values below describe current source builds.

## Sessions and requests

| Limit | Default | What happens at the limit |
| --- | --- | --- |
| Sessions per Grant | 64, including those opening | A new Session ends the least recently active open Session. If all are opening, initialization gets HTTP 503 with `Retry-After: 30`. |
| Session idle time | 1440 minutes | Modgud ends the Session. Later requests for it get HTTP 404. |
| Open requests per Grant | 64 | A new request for the Service gets JSON-RPC error `-32000`. Modgud does not forward it. |
| Child or Link idle time | 30 minutes | Modgud stops the Child or Link. The Sessions stay open. |
| Startup time | 30 seconds | A failed start during Session initialization returns HTTP 502. |

A request on the Session, its reply, or a progress report counts as Session activity.
A notification to all Sessions does not. Traffic in either direction resets the Child or Link idle timer.

The request limit includes queued work and requests in progress.
If Modgud already forwarded a request, it still counts for up to 60 seconds after cancellation.
For a Child, an answer or process exit releases the slot sooner.
For a Link, the full 60 seconds apply, including for requests in progress when the Link stops.

## Tool calls

By default, each Grant can send 120 `tools/call` requests in any 60 seconds.
The counter advances when Modgud hands the call to a Child or Link.
Restarting that Child or Link keeps the count. Restarting Modgud clears it.

A call above the limit never reaches the Service. The Caller gets a tool result with a retry delay.
For example, a client that needs to wait 12 seconds receives this result.

```json
{
  "isError": true,
  "content": [
    {
      "type": "text",
      "text": "Rate limit reached: the limit is 120 tool calls per minute. Try again in 12 seconds."
    }
  ],
  "_meta": { "com.dbtlr.modgud/retryAfterSeconds": 12 }
}
```

The request and tool-call limits each log a warning on the first refusal.
After 60 seconds without a refusal, the next admission logs the total refused.
The count also goes to the log when the Grant ends or Modgud stops.

## Startup and recovery

After a failed start or unexpected Child exit, the retry delay starts at 1 second.
It doubles after each failure, up to 60 seconds. During the delay, requests that need a start fail immediately.

For an active Link, a refused connection or HTTP 401 also stops the Link and starts the delay.
A 404 for the Service's session ID stops the Link without the delay.
The next start reads the bearer file again.
Other bad replies, including connection resets, fail only the affected request.

## Messages and streams

| Condition | Result |
| --- | --- |
| A Child writes a line over 10 MiB | Modgud stops the Child. |
| A Child writes a shorter line that is invalid JSON | Modgud skips the line. It logs and skips JSON that is invalid JSON-RPC. |
| An HTTP Service sends a message over 10 MiB | The reply fails. |
| A result or error exceeds 64 levels of nesting | The Caller gets JSON-RPC error `-32603`. For notification parameters over the limit, Modgud logs and drops the notification. |
| A Child writes to standard error | Modgud logs up to 2000 code points per line. It also records logging notifications. |

A stream can hold 1 MiB of output plus one message while it waits for the HTTP connection.
If more output arrives while the queue exceeds 1 MiB, Modgud closes the stream and logs a warning.
The Session stays open. The stream cannot resume, and a pending call can still complete.

If a Caller stops reading, the socket buffers can still accept output until they fill.
After 60 seconds without progress on a full connection, Modgud closes the connection and all its streams.

[Listener settings](configuration.md#public) · [Service settings](services.md#shared-limits) · [Tool-call design](decisions/0006-each-grant-sends-a-bounded-number-of-tool-calls-per-minute.md) · [Documentation](README.md)
