---
type: adr
title: ADR-0002 - Each Grant shares one on-demand child process across its MCP Sessions, and the Grant's Identity enters through its environment
description: "Sessions under one Grant share one Child. A Session can outlive that process."
status: proposed
created: 2026-11-05
modified: 2026-12-17
---

# Each Grant shares one on-demand child process across its MCP Sessions, and the Grant's Identity enters through its environment

Sessions under one Grant share one Child. A Session can outlive that process.
The [Session guide](../sessions.md) describes current behavior. The Identity rules define the proposed trust boundary for process Services.

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

A stdio server speaks to one client. Modgud accepts requests from many Callers. Some Services, such as Mimir, also need to know who a Caller acts for. The design must specify which Sessions share a process, how the Service receives an Identity, and when it can trust that value.

The first design gave each Session a Child. In the [client test](../oauth.md#observed-client-behavior), ChatGPT opened five Sessions in about a minute. Neither client closed a Session during the test. At that rate, waiting for the idle timeout would exhaust the Session limit within minutes. MCP revision 2026-07-28 also removes Sessions from the protocol.

## Decision

### Children

- **One Child per Grant, shared by its Sessions.** Modgud runs at most one Child for each Grant. Every Session the Grant opens uses it. One Child never serves two Grants, so one process never serves two Identities. The number of Grants bounds the number of Children.
- **Start on demand.** A Caller's `initialize` or a request that needs forwarding can start a Child. Requests wait while the Child starts. Once Modgud decides to stop a Child, it sends that Child no more messages, including cancellations. Requests that arrive during shutdown of the Child wait for the next Child. The next Child starts only after the previous one stops.
- **Stop the process group.** Each Child leads a group that includes processes started by a shell wrapper. Modgud sends SIGTERM to the group. After two seconds, it kills the remaining members. A process that leaves the group, such as a daemon, can survive.
- **Initialization.** Modgud sends one `initialize` with protocol version `2025-11-25`, its own client information, and no client capabilities. The Child has 30 seconds to answer. Modgud stops it on timeout, error, malformed result, or a version outside the supported 2025 revisions. It also rejects capabilities or server information nested more than 64 levels deep. On success, Modgud sends `notifications/initialized` and replaces any previous initialization result. It releases queued requests only for active Sessions and Grants.
- **A Child stops when idle.** The idle clock starts once the Child has answered `initialize`. A Child stops once its Service's idle timeout passes with no message in either direction between Modgud and the Child. A request in flight does not hold it open, because a Child sends no response to a request that was cancelled.
- **Restart.** An idle stop, process exit, or unreadable output leaves the Grant's Sessions open. Each request in progress gets a JSON-RPC error. The next request starts a new Child. Before forwarding queued work, Modgud checks the new result against each Session. It ends a Session if the Session's version is newer than the Child's or the capabilities offered to that Session would change.
- **Retry delay.** A failed launch, failed initialization, missed deadline, unreadable output, or unexpected exit counts as a failure. The wait starts at one second and doubles after consecutive failures up to 60 seconds. A Child that runs for 60 seconds resets the count. Requests waiting on a failed start and requests during the delay fail immediately. Initialization gets HTTP 502. Requests on open Sessions get JSON-RPC errors.
- **A Grant's end ends its Sessions and its Child.** Revoking or expiring a Grant ends its Sessions and stops its Child at once, not at idle timeout. Modgud checks each Grant that has a Child running or starting, not only each Grant with Sessions. A start still under way for an ended Grant is abandoned: its process is stopped, and every request waiting for it fails without being forwarded. A change to a Grant's Identity stops its Child the same way.

### Sessions

- **A Session is bound to the Grant that opened it.** Every request on a Session (POST, GET, or DELETE) carries a credential that is currently valid and derives from the same Grant that opened the Session. A request with no valid credential gets the 401 that [ADR-0001](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md) requires. A credential for another Service is not valid here and gets that 401 too. A valid credential for this Service that derives from another Grant gets the same HTTP 404 as an unknown session id, so it learns nothing about the Session. Modgud never routes either request to a Child.
- **Modgud answers `initialize` from the Child's result.** A Caller's `initialize` gets the Child's server information and instructions, and the Child's capabilities without `tasks` and without `resources.subscribe`. Its protocol version is the one the Caller requested when Modgud supports it and it is no newer than the Child's; otherwise it is the Child's. Modgud consumes the Caller's `notifications/initialized` and does not forward it. A later request whose `MCP-Protocol-Version` header names a version Modgud does not support gets HTTP 400.
- **A Session ends on delete, idle, eviction, a changed Child, its Grant's end, or shutdown.** A Session ends when the Caller deletes it, when `public.session_idle_timeout_minutes` (1440, one day, by default) passes with no activity on it, when it is evicted, when a new Child no longer matches what it was given, when its Grant ends, or when Modgud shuts down. A Child stopping does not otherwise end it. Later requests on an ended Session's id get the MCP "session not found" response, HTTP 404.
- **A Session's activity is its Caller's.** Activity is an HTTP request on the Session, or a message that answers or reports on one of its requests. A notification that goes to every Session of the Grant is not activity.
- **A Grant holds a bounded number of Sessions.** Each Grant holds at most `public.max_sessions_per_grant` Sessions, 64 by default, counting those still opening. A Session is opening until Modgud answers its `initialize`. An `initialize` that arrives at the limit first ends the Grant's least recently active open Session as evicted, so a new Session is not refused for the limit. When every Session of the Grant is still opening, the `initialize` gets HTTP 503.
- **Open requests.** Each Grant can have 64 requests waiting for the Child or in progress. Modgud returns a JSON-RPC error for additional requests without forwarding them. [ADR-0006](0006-each-grant-sends-a-bounded-number-of-tool-calls-per-minute.md) sets a separate limit on tool calls over time.
- **Cancellation.** A forwarded request still counts after cancellation or Session closure. The slot becomes free when the Child answers, stops, or 60 seconds pass. A Service that ignores cancellation can still have more work in progress.
- **Refusal logs.** The first refusal produces a warning. After 60 seconds without a refusal, the next admission records the total. Grant end or shutdown also records the total. Each limit tracks its own decisions. A request can end a request-limit episode even if the tool-call limit then refuses it.
- **An ended Session cancels its work.** When a Session ends, its requests still waiting for a Child are dropped and never forwarded. For each of its requests in flight, Modgud sends the Child `notifications/cancelled`. Each of its requests still open gets a JSON-RPC error response, and Modgud closes every stream the Session has open. Either way, Modgud releases the request's ids and tokens for routing.
- **Shutdown fails waiting work.** On shutdown, Modgud stops every Child, including those starting. A waiting `initialize` gets HTTP 503, and every other waiting request a JSON-RPC error response.
- **Streams are not resumable.** Modgud keeps no event store, so a stream's events carry no ids and a Caller cannot resume one with `Last-Event-ID`. When a Caller's stream closes before its request is answered, the request keeps running on the Child, and its response is dropped when it arrives. A notification that goes to every Session of the Grant is dropped for a Session with no GET stream open. Responses and progress notifications go on the stream of the request they belong to, whether or not a GET stream is open.
- **Stream buffer.** Each stream can hold 1 MiB plus one message before the HTTP connection accepts the output. If another message or keepalive arrives while the queue exceeds 1 MiB, Modgud discards the queue, closes the stream, and logs a warning. The Session stays open and the Caller can open a new GET stream. Work in progress continues and its reply is discarded. A Child message can reach 10 MiB. The queue therefore holds about 11 MiB at most, in addition to the connection's own buffers. A reader can still receive a single message larger than 1 MiB.
- **Stalled connections.** A connection can accept output until the socket buffers at both ends fill. When the connection accepts no output for 60 seconds, the Public listener closes it, even with output waiting. The HTTP server discards buffered output. All streams on that connection end early. A keepalive every 15 seconds keeps an otherwise quiet stream open while the Caller reads.

### Messages

- **Request IDs and progress tokens.** Modgud assigns a unique ID to each forwarded request. It also assigns a unique value to each progress token. It never reuses either during the Child's lifetime. It restores the original values on replies and translates `requestId` on `notifications/cancelled`. A cancellation must name a pending request of the same Session. A cancelled queued request never reaches the Child. Modgud removes the routing entries at once and drops later messages for them. The request can still count against the limit. Other fields pass through unchanged.
- **Modgud answers some Caller requests itself.** Modgud answers a Caller's `ping` and `logging/setLevel` with an empty result, without forwarding them and without starting a Child. It answers `resources/subscribe`, `resources/unsubscribe`, and every `tasks/` method with JSON-RPC error -32601, method not found. From a request that asks to run as a task, Modgud removes the `task` parameter and forwards it as an ordinary request, as the protocol requires of a receiver that declares no task support.
- **Messages from the Child reach their owner.** A response goes to the Session and request whose id it carries. A progress notification goes to the request whose token it names. `notifications/tools/list_changed`, `notifications/prompts/list_changed`, and `notifications/resources/list_changed` go to every Session of the Grant, on its GET stream when one is open. Any other message that belongs to no single request, such as a logging notification, goes to Modgud's log, escaped and truncated, and is not forwarded.
- **Nesting depth.** Modgud limits results, errors, and notification parameters to 64 levels to prevent stack overflow during serialization. The value itself counts as level one. A deeper reply produces JSON-RPC error `-32603` with the message `The Service answered with a value nested too deeply`. Modgud drops a deeper notification, including progress, without dropping the request's result. It logs each refusal for both Children and Links.
- **Modgud answers a Child's requests itself.** Modgud answers a Child's `ping` with an empty result, and any other request from a Child, such as sampling, elicitation, or `roots/list`, with JSON-RPC error -32601, method not found. The Child sees no client capabilities, so a conforming Service sends none of these. A Child's `notifications/cancelled` names one of these requests, which Modgud has already answered, so it is dropped.
- **Modgud drops Caller messages that have no Child counterpart.** Caller notifications other than `notifications/cancelled` and Caller responses go nowhere, because the Child sent the Caller no requests.
- **Modgud's own errors are generic.** Each error Modgud answers in place of a Child carries a fixed message. Exit statuses, stderr, and other detail go only to Modgud's log.
- **Tool definitions pass through unchanged.** Modgud removes filtered tools ([ADR-0001](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md)) but never rewrites a schema or injects an argument, so the Identity never travels in tool arguments.

### Environment and Identity

- **A Child's environment comes from configuration and a fixed base.** Modgud builds it from the Service's configured environment plus a fixed allowlist of base variables copied from Modgud's environment: `HOME`, `LANG`, `LC_ALL`, `LOGNAME`, `PATH`, `TMPDIR`, `TZ`, and `USER`. A configured value overrides a base value. Nothing else from Modgud's environment reaches the Child.
- **Only the Grant sets the Identity variable.** The environment variable that the Service's configuration names for Identity is reserved. Modgud removes any value for it from the configured environment and the base, then sets it only from the Grant. When the Grant has no Identity, the variable is absent. A Service without an Identity variable receives none.
- **This is the contract Services build against.**
  - Trust comes from the channel: Modgud starts the Child and sets the Identity in its environment.
  - Modgud forwards no tool-level credential.
  - Any process under the same OS account can start the Service with any Identity in its environment. An Identity asserted through the environment is therefore trusted only as far as the OS account that runs Modgud and the Service. It adds no protection against local processes under that account, and a Service must not treat it as stronger.
  - The Service decides what the Identity may do in its own domain; Modgud only asserts it.
  - A Service serves every Session of one Grant from one process, may be stopped when idle and started again at any time, and must not rely on state that only one client's `initialize` sets up.
  - Norn receives no Identity.
- **Each non-blank line a Child writes to stderr goes to Modgud's log,** escaped, truncated, and tagged with its Service and Grant. A log line carries at most the first 2000 code points of a stderr line, and Modgud holds no more than that: when a line reaches that length before its newline, Modgud logs it at once and drops the rest of the line up to the next newline.

### MCP revision 2026-07-28

Modgud serves the 2025-era Streamable HTTP transport. It answers a 2026-07-28 probe as a 2025-era server does, so Callers that negotiate fall back to `initialize`. When Modgud serves 2026-07-28 Callers, it translates their stateless requests onto the same Child of the same Grant: it answers `server/discover` from the Child's initialize result and renumbers ids as above. Modgud speaks the 2025-era protocol to every Child, whichever era its Callers speak.

## Considered options

- One Child per Session, as this decision first said. Rejected: chat clients never end Sessions, so Children pile up until the idle timeout, and the Session limit binds within minutes of ordinary use. Evicting the oldest Session at the limit would keep that model working, but every new conversation would still pay the Child's startup.
- One shared Child per Service. Rejected: it mixes Callers' Identities in one process, and revoking one Grant could not stop its Child.
- **A Child per call.** Rejected because each call would repeat the startup delay. On the test host, Mimir took about 400 ms and Norn took about 45 ms to start in MCP mode.
- A Child always running for every Grant. Rejected: it holds a process per Grant even when nobody uses it, while a stopped Child costs only one startup on the next request.
- Speaking 2026-07-28 to a Child that supports it. Deferred: Mimir speaks only the 2025-era protocol, and one code path serves every current Service.

## Consequences

Each Child's Identity is fixed for its life, and one process never serves two Identities or two Grants.
A credential stolen from one Grant cannot ride on another Grant's Session, and a revoked Grant leaves no Child running.
A Grant's Sessions share whatever state the Service keeps in its process, and lose it when the Child stops.
A Child's requests to the Caller, sampling, elicitation, and roots, are not supported. Neither are resource subscriptions or tasks, whose state would be shared across the Grant's Sessions and lost with the Child. Neither Mimir nor Norn uses any of them, and MCP revision 2026-07-28 drops server-to-client requests.
Logging notifications from a Child go to Modgud's log, not to a Caller.
A Caller whose stream drops during a long tool call loses that call's response.
A Caller whose stream backs up by more than 1 MiB beyond what its HTTP connection has already accepted loses that stream, and any response still due on it.
A Caller that stops reading keeps its connection until its socket buffers fill, which at keepalive rates can take weeks, and loses it, with every stream on it, 60 seconds after that.
A connection that ends with output still unsent leaves that output in the operating system's socket send buffer, up to the host's maximum TCP send buffer (`net.ipv4.tcp_wmem` on Linux), until the peer reads it or goes away. Modgud cannot release that memory through its HTTP server; the kernel's own TCP memory limits bound it.
A Session's first request after its Child idled out pays the Child's startup, about 400 ms for Mimir.
A process Service that receives an Identity must be willing to take it from its environment. Mimir needs to accept an asserted user from the environment and run without a clone binding.
A tool call that runs longer than its Service's idle timeout without any message in either direction is cut off when the Child stops.
Groups and hints are trusted because the Service declares them: configuring a Service means trusting the Groups it declares under its Group key, the default or a configured `group_key` ([ADR-0001](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md)). The configurable key lets Modgud read the Groups a third-party tool already declares in its own `_meta`. Assigning Groups in proxy configuration to a tool that declares none is out of scope for v1.
HTTP Services are settled in [ADR-0005](0005-an-http-service-is-reached-through-one-link-per-grant.md): a Grant's Link takes its Child's place under this decision's Sessions and Messages rules, and an HTTP Service receives no Identity in v1.

## Changelog

- 2026-11-05: Proposed. It becomes accepted as the code it governs lands.
- 2026-11-05: Addendum. Settled the base environment allowlist, the Session limits, and how messages from a Child reach the Caller request they belong to, as the Phase 1 code landed. Recorded that the decision assumes the 2025-era session handshake. It stays proposed until the Child model for MCP revision 2026-07-28 is settled.
- 2026-11-06: Addendum. A revocation made by another process, such as `modgud revoke`, reaches the server through the store, so "at once" means within 10 seconds for those Sessions.
- 2026-11-07: Addendum. The end-to-end proof measured Session churn ([observed client behavior](../oauth.md#observed-client-behavior)). Neither claude.ai nor ChatGPT ended a Session during the five minutes observed, and ChatGPT opened five within about a minute.
- 2026-11-07: Revised. One Child per Session became one on-demand Child per Grant, shared by the Grant's Sessions, with Sessions that outlive their Child. The global limit of 16 Sessions with HTTP 503 became a per-Grant limit of 64 that evicts the least recently active Session, and a Session now idles out after one day instead of with its Child. Modgud initializes the Child itself, renumbers request ids and progress tokens, answers a Child's requests to the Caller itself, and hides tasks and resource subscriptions. A Grant holds at most 64 requests at once, failed starts back off, and streams are not resumable. MCP revision 2026-07-28 Callers will be translated onto the same Child. Renamed from "Each MCP session gets its own child process".
- 2026-11-09: Addendum. Bounded what Modgud holds for each Caller stream to 1 MiB not yet handed to the HTTP connection plus one message, and for a Child's stderr line to the 2000 code points a log line carries. This replaces the declared limitation that output buffered for a Caller was unbounded.
- 2026-11-09: Addendum. Stated that the Public listener ends a connection that takes none of Modgud's output for 60 seconds once its socket buffers are full, which releases what the HTTP server held for a Caller that stops reading, and recorded that the operating system's send buffer for such a connection is outside Modgud's reach.
- 2026-11-19: Addendum. Trusting a Service's Groups follows from configuring the Service, under the default Group key or a configured one, and a configured key lets Modgud read the Groups a third-party tool declares, under ADR-0001's Group schema.
- 2026-11-20: Addendum. HTTP Services, which this decision left as a future extension, are settled in [ADR-0005](0005-an-http-service-is-reached-through-one-link-per-grant.md), which applies this decision's Sessions and Messages rules to a Grant's Link.
- 2026-11-20: Addendum. The request limit bounds requests open at once; [ADR-0006](0006-each-grant-sends-a-bounded-number-of-tool-calls-per-minute.md) bounds the tool calls a Grant sends per minute, and its refusal text carries two numbers, as an exception to the rule that Modgud's own errors carry a fixed message.
- 2026-11-22: Addendum. A Child whose initialize result is malformed, or whose capabilities or server information nest deeper than 64 levels, is stopped like one that answers with an error. Comparing capabilities and answering a Caller's `initialize` recurse over those values, so a deeper one from a Service could overflow the stack.
- 2026-11-24: Addendum. A Service response or notification nested deeper than 64 levels is refused, for Children and Links: the response is replaced by a fixed error and the notification is dropped, so the Caller is answered instead of losing the answer to a serialization overflow.
- 2026-11-24: Addendum. Refusals at the request limit are logged as episodes, as [ADR-0006](0006-each-grant-sends-a-bounded-number-of-tool-calls-per-minute.md) logs tool call refusals, instead of one warning each, which let a Caller fill the log at HTTP rate. One warning starts an episode, and one line with the count ends it, at the first request the limit admits after a quiet minute, or when the Grant ends or Modgud shuts down.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
