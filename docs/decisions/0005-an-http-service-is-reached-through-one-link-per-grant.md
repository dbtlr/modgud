---
type: adr
title: ADR-0005 - An HTTP Service is reached through one Link per Grant, behind the same Sessions as a Child
description: "Each Grant uses one Link to reach a local HTTP Service. Sessions follow the same rules as for a Child."
status: proposed
created: 2026-11-20
modified: 2026-12-17
---

# An HTTP Service is reached through one Link per Grant, behind the same Sessions as a Child

Each Grant uses one Link to reach a local HTTP Service. Sessions follow the same rules as for a Child.
See [HTTP Service settings](../services.md#http-service) for current builds. The tool-list freshness rules apply when Modgud enforces Selectors.

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

[ADR-0002](0002-each-grant-shares-one-child-identity-enters-through-the-environment.md) covers processes. Norn provided a use case for a separate HTTP server.
At the time of this decision, Norn had specified the following behavior for its planned endpoint. The proposal relied on that specification. No test observations were available.

- The server binds loopback and serves Streamable HTTP at `/mcp`. It rejects requests with an `Origin` header.
- Each request requires `Authorization: Bearer <secret>`. Norn reads `<config_dir>/tokens.toml` on every request. Each `[tokens.<label>]` table holds a `secret`.
- The server supports `2025-11-25` through `initialize` and stateless `2026-07-28`. It issues no `Mcp-Session-Id`.
- GET and DELETE return HTTP 405. Each POST gets one JSON reply. The server sends no requests or notifications of its own.
- Norn needs no Caller Identity.

Everything Modgud does for Callers lives in its Sessions: binding to a Grant, eviction, request limits, renumbering, stream bounds, and, from Phase 2, Selector enforcement. Callers such as claude.ai and ChatGPT still expect a 2025-era Session.

## Decision

### HTTP Services and Links

- **A Service is a process Service or an HTTP Service.** A process Service is configured with `command`, and Modgud runs it as a Child under ADR-0002. An HTTP Service is configured with `url` instead, and Modgud reaches it over Streamable HTTP. A Service names exactly one of the two, and a Service that names both, or neither, is a configuration error.
- **One Link per Grant, in the Child's place.** For an HTTP Service, each Grant has one Link: the `initialize` result and tool list Modgud holds for that Grant, and the Grant's requests in flight on the Service. A Link owns no process. One Link never serves two Grants. Every rule ADR-0002 states for a Grant's Child, under Sessions and Messages, applies to a Grant's Link unless this decision says otherwise. That covers Session binding, the Session and request limits, eviction, renumbering of request ids and progress tokens, the requests Modgud answers itself, generic errors, unresumable and bounded streams, and a Session outliving what serves it. So do [ADR-0001](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md)'s Selectors and visible tool list.
- **Modgud builds the HTTP request.** It forwards no Caller headers, cookies, or query. It connects directly to the configured address, bypasses all proxy settings, and follows no redirects. A proxy could otherwise receive the bearer. Requests omit `Origin`.

The Link sets the following headers for JSON requests.

```http
Authorization: Bearer <secret>
Content-Type: application/json
Accept: application/json, text/event-stream
Accept-Encoding: identity
```

After initialization, `MCP-Protocol-Version` comes from the Service's initialization result. It never comes from a later message.
The Link also sends any `Mcp-Session-Id` that the Service issued.
HTTP and Bun's `fetch` supply `Host`, `Content-Length`, `Connection`, and a `User-Agent` that names Modgud.

### Configuration

- **Loopback URL.** The `url` scheme must be `http`. Its host must normalize to `127.0.0.1` or `[::1]`. The path, including `/`, names the MCP endpoint. For example, `http://127.0.0.1:28472/mcp` is valid. User information, queries, and fragments are invalid. Modgud also rejects hostnames. Bun can resolve `localhost` to `::1` before `127.0.0.1`, even if the Service listens only on IPv4. The bearer travels over plain HTTP and must stay on the host.
- **Bearer file.** The `bearer_file` path must be absolute or start with `~/`. Modgud expands the home directory as it does for `store.path`. The file must be a regular file of at most 64 KiB. This excludes devices, pipes, and large inputs that could block startup or exhaust memory. By default, Modgud trims surrounding whitespace and uses the entire file. With `bearer_key` it reads a TOML string at a dotted path such as `tokens.default.secret`. Each dot separates keys, so a key cannot contain a dot. This supports Norn's `tokens.<label>.secret` layout. Both forms require a nonempty token of visible ASCII characters.
- **Modgud reads the bearer when a Link starts.** It does not read it at startup, so Modgud starts even when the Service has not yet created its token file. A missing or unreadable file, a file that is not valid TOML when `bearer_key` is set, a path that names no string, or an invalid secret makes that start fail. Modgud logs a warning that names the Service, the file, and which of these happened, never the parser's message, which can quote the file's contents. Modgud never logs the secret.
- **`tool_list_max_age_seconds`** sets how old the stored tool list may be when a `tools/call` is checked against it: 60 by default, from 1 to 3600.
- **`idle_timeout_minutes` keeps its meaning,** with the same default and range as for a process Service. An HTTP Service takes none of `args`, `command`, `cwd`, `env`, or `identity_env`.

### The Link's life

A Link starts when a Caller needs an initialization result or a forwarded request and the Grant has no running Link.
All startup steps share a 30-second deadline and the usual request limits.

1. Read the bearer.
2. POST `initialize` for `2025-11-25` with Modgud's client information and no client capabilities.
3. POST `notifications/initialized`.
4. Once Phase 2 enforces Selectors, fetch every page of `tools/list` as ADR-0001 requires.

The start fails on timeout, an unreadable bearer, a bad reply, or a response that would stop a running Link.
This includes HTTP 404 on the session ID.
Initialization must succeed with a supported 2025 protocol revision and a valid result.
Capabilities and server information cannot exceed 64 levels of nesting.

A failed start triggers ADR-0002's retry delay. Waiting initialization requests get HTTP 502. Requests on open Sessions get JSON-RPC errors.
A successful start replaces the previous result. Modgud checks existing Sessions for compatibility as specified in ADR-0002.

- **Modgud speaks the 2025-era protocol to every HTTP Service.** It asks for `2025-11-25`, never probes 2026-07-28, and never sends `server/discover`. Whether Modgud speaks 2026-07-28 to a Service that supports it is settled with the design for 2026-07-28 Callers (ADR-0002, MCP revision 2026-07-28), for Children and Links alike.

### Requests and responses

- **A Service's `Mcp-Session-Id` binds the Link.** When the Service answers `initialize` with an `Mcp-Session-Id`, Modgud sends it on every later request of that Link and on no other Link. When a Link with a session id stops, other than for a 401 or a 404 on that id, Modgud sends the Service one DELETE with that id and the bearer the Link started with. Its answer, whatever it is, is ignored and stops nothing.
- **One POST per request.** The answer can be one `application/json` message or a `text/event-stream`. Each event's data holds one JSON-RPC message. Modgud ignores empty data, comments, and `id` and `retry` fields. It routes progress and the response as for a Child. It stops reading after the response. An early stream closure fails the request because Modgud never resumes the stream. Each outgoing notification or reply, including a reply to `ping`, uses its own POST. The expected answer is HTTP 202 without a body.
- **Other traffic.** Outside startup, each notification, response, or DELETE has two seconds. A Link can have 64 cancellations, one DELETE, and 64 answers to Service requests in progress at once. Separate limits keep cancellations from blocking replies to `ping`. Modgud drops and logs excess cancellations and replies. It still aborts the POST if it drops a cancellation. A Service with a session ID then learns about cancellation only when its session ends. Shutdown waits up to two seconds for these messages.
- **A message is at most 10 MiB,** the same bound as a Child's message, counted after any decoding. An event counts toward the bound as Modgud reads it, whether or not it has ended. A larger message is a bad answer to its request.
- **Messages the Service sends outside a response follow ADR-0002.** `notifications/tools/list_changed` and the other list-change notifications go to every Session of the Grant, and a tool list change makes Modgud fetch the tool list again. A logging notification goes to Modgud's log. A request from the Service gets ADR-0002's answer, POSTed back to the Service. Modgud opens no GET stream on the Service, so it sees only the messages the Service sends on a POST's stream.

### Tool list freshness

Once Modgud enforces Selectors, it can check a call only against a fresh tool list.
The fetch must have started within `tool_list_max_age_seconds`. No `notifications/tools/list_changed` may have arrived since it started.

If the list is stale, calls wait for one shared fetch of every page.
A change notification during that fetch triggers another fetch when it ends. This prevents an older reply from replacing a newer list.
Each fetch has 30 seconds. A late or bad reply leaves the old list in place and fails the waiting calls.

Each call also has a total wait of 30 seconds, starting after any Link startup.
It uses the first list that meets both conditions when the call leaves the queue.
A slow fetch can therefore produce an already stale list. Modgud fails the call when the wait expires.
A Child only changes its list after a notification or process replacement.
An HTTP Service can change without either event.

### Cancellation and recovery

- **Cancelling a request aborts its POST.** For a Caller's `notifications/cancelled`, or a request of a Session that ends, Modgud POSTs the renumbered `notifications/cancelled` to the Service and then aborts that request's POST. A Service without a session id cannot match a cancellation sent in another POST to its request, so for such a Service, Norn included, the abort is the only cancellation it can see. Either way, stopping the work is up to the Service, which may still finish a cancelled request. Because it may keep working, a cancelled request keeps counting against the Grant's request limit for 60 seconds after it was cancelled. ADR-0002 also releases a Child's cancelled request when the Child answers it or stops, because a stopped Child's work stops with it; a Link has no such signal.
- **A Link stops when idle.** The idle clock starts once the Link has started. A Link stops once its Service's idle timeout passes with no message in either direction between Modgud and the Service. A request in flight does not hold it open, as for a Child.
- **Link failures.** A refused TCP connection, HTTP 401 on a POST, or HTTP 404 on a POST with the Service's session ID stops a running Link. A DELETE response never stops it. A refused connection or 401 triggers ADR-0002's delay. A 404 allows an immediate new session. The next request or initialization starts a fresh Link without the old session ID. A failure during that start counts toward the delay. Each start reads the bearer again, so a rotated token takes effect after one 401.
- **Other failures.** An unexpected status, redirect, connection reset, early close, invalid body, wrong response ID, or oversized message fails only that request. The Caller receives a generic error. Bun reports several connection errors alike, including a stale keepalive connection. None of these errors alone stops the Link. Modgud logs and drops a bad reply to a notification unless the reply stops the Link.
- **Work at shutdown.** When a Link stops, Modgud fails active requests immediately with JSON-RPC errors. Sessions stay open unless the Grant ends or Modgud shuts down. Requests still count for 60 seconds because work can continue on the Service. Modgud sends cancellations and aborts the POSTs. After a refused connection, HTTP 401, or session ID 404, it only aborts them. Late replies, including replies to cancellations and DELETE, cannot stop a new Link or affect the retry delay. A replacement need not wait for a process exit. Grant end stops the Link as in ADR-0002. During shutdown, Modgud sends cancellations and the applicable DELETE. It aborts Caller POSTs immediately and waits up to two seconds for its own messages.

### Identity

- **An HTTP Service receives no Identity in v1.** The Service configuration has no Identity field for it, and in Phase 2 Modgud refuses to create or change a Grant that carries an Identity for an HTTP Service. How an Identity would reach an HTTP Service is settled once a Service needs one, because the receiving side is not yet designed.

## Considered options

- Pass a Caller's request through to the Service with its bearer swapped, and let 2026-07-28 Callers through untranslated. Rejected: Modgud would still need its own Sessions for 2025-era Callers and would still parse every message to filter tools, so it would grow a second, thinner Session model and apply Selectors in two places. Translating 2026-07-28 Callers belongs to the design ADR-0002 sets out for them, for both kinds of Service.
- One Link per Service, shared by its Grants. Rejected for v1: per-Grant request limits and a Grant's end would have to be tracked inside a shared object, and one Grant could affect another. A raw tool list can still be cached per Service later without changing this decision.
- Speak 2026-07-28 to a Service that supports it, or probe for it. Deferred to the design for 2026-07-28 Callers: it adds a second Service-side protocol path, and ADR-0002 speaks the 2025-era protocol to every Child.
- Read Norn's token file format only (`token_file` with `token_label`). Rejected: it builds one tool's file format into a proxy meant to front tools outside the fleet.
- A file that holds only the secret. Rejected as the only form: the operator would copy Norn's secret into a second file, which goes stale when the token rotates.
- Stop the Link on any bad answer, as a Child is stopped for unreadable output. Rejected: a Child's stream cannot be resynchronized after unreadable output, while one bad HTTP answer says nothing about the Service's other requests.
- Stop the Link on a reset or closed connection as well as a refused one. Rejected: Bun reports an ordinary keep-alive race, and one handler failing mid-stream, the same way as a reset, so each would fail every request of the Grant and back off.
- Keep the stored tool list until a notification or a new start. Rejected: under steady use a Link could keep a tool's old hints and Groups indefinitely after the Service is upgraded.
- Fetch the tool list again before every `tools/call`. Rejected in favor of a maximum age: it adds a round trip to every call, while the maximum age bounds the window at a fraction of the cost.
- Allow `localhost` in `url`. Rejected: name resolution can reach an address the Service does not bind.
- Deliver the Grant's Identity in `_meta` on each request. Deferred: Norn needs none, and no Service has designed how it would receive one.

## Consequences

Norn's two checks hold by construction: Modgud sends no `Origin` header and uses no proxy, and it opens with a 2025-11-25 `initialize`, which Norn serves. A Bun `fetch` sends no `Origin` header of its own, and the implementation pins that with a test.
Sessions, limits, renumbering, and Selector enforcement stay one code path for both kinds of Service.
An HTTP Service's tool list changes reach Modgud through a list-change notification on a POST's stream, a new start, or the maximum age. For up to `tool_list_max_age_seconds` after a Service changes a tool's hints or Groups without notifying, Selectors apply the old ones, so an `allow hint:readOnly` or a `deny group:` Selector can let through a call that the new values would refuse. A Child has no such window.
Plain HTTP on loopback authenticates neither side. Any local process that can read the bearer file can call the Service directly, bypassing Modgud's Selectors. Any local account that binds the Service's address while the Service is down receives the bearer at Modgud's next start, and can answer as the Service. An HTTP Service is therefore trusted only as far as every account on the host, which is broader than ADR-0002's trust in the one OS account that runs Modgud and its Children.
Each Grant pays its own `initialize`, and from Phase 2 its own tool list fetches, over loopback. While a Service is down, each Grant backs off on its own.
Bun's `fetch` holds at most 256 requests in flight across the whole process by default, so the Grants of every HTTP Service share that bound. Once the Grants' requests and Modgud's own POSTs together pass 256, which four Grants at their limit of 64 already reach, requests queue, and an `initialize` that queues past its deadline fails its start.
A Caller that retries after a Link stops, or after cancelling, may run a tool call twice, because the first call may still finish on the Service. After a Link stops with many requests in flight, the Grant can sit at its request limit for up to 60 seconds.
A tool call that runs longer than the Service's idle timeout without any message in either direction is cut off when the Link stops, as for a Child.
A Service that ends its streams early and expects clients to resume them is not supported.
The behavior in Context came from Norn's stated contract.
The original decision requires a check against a running Norn server once its `/mcp` endpoint is available.

## Changelog

- 2026-11-20: Proposed. It becomes accepted as the code it governs lands.
- 2026-11-20: Clarified that shutdown aborts Caller requests' POSTs at once and gives Modgud's own cancellations and DELETE their 2 seconds, which Bun needs to dispatch them.
- 2026-11-20: Links implemented (MDG-27), sharing one per-Grant core with Children. The tool list fetch and its maximum age land with Phase 2's Selector enforcement.
- 2026-11-22: Addendum. A start fails too when the Service's initialize result is malformed or its capabilities or server information nest deeper than 64 levels, as ADR-0002 now stops a Child.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
