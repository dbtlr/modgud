# How Sessions share a Service

A chat client can open several MCP Sessions for one connection.
Starting a process for each Session would multiply memory use.
Instead, Modgud groups Sessions by the permission that opened them, called a **Grant**.

The static token represents one Grant. Each OAuth authorization represents a separate Grant.
Replacing an access token through a refresh keeps the same Grant.

```mermaid
flowchart LR
    A["Session 1"] --> G["Grant A"]
    B["Session 2"] --> G
    C["Session 3"] --> H["Grant B"]
    G --> X["Child A"]
    H --> Y["Child B"]
```

For example, if a client opens two Sessions with the same Grant, both use Child A.
A second authorization gets its own process, Child B, even for the same Service.
For HTTP, each Grant gets a separate Link to the same server.

## What a Session remembers

When the first request needs the Service, Modgud starts a Child or Link and sends `initialize`.
It uses the result to answer each Caller's own `initialize`.
The reply includes server information and instructions. Modgud omits tasks and resource subscriptions from the capabilities.

Modgud uses the requested protocol version if it supports that version and the Service version is at least as new.
Otherwise, it uses the Service version.
The Caller sends its Session ID and a valid credential for the same Grant on later requests.

A Child or Link can stop while Sessions remain open.
The next request that needs the Service starts it again.
Modgud ends a Session if the new capabilities differ or the new protocol version is too old for that Session.

A Session also ends on deletion, idle timeout, eviction, loss of authorization, or server shutdown.
Ending a Session cancels its work and closes its streams.
A shared Child or Link can continue to serve other Sessions.

## How replies reach the right client

Two Sessions can both send request `1`.
Modgud assigns unique request IDs and progress tokens before forwarding those messages.
It restores the original values on replies and progress reports. It also translates request IDs when a Caller cancels a request.

Modgud answers `ping` and `logging/setLevel` itself.
It rejects resource subscriptions and task methods with JSON-RPC error `-32601`.
A request with a `task` parameter runs as an ordinary request without that parameter.

## Process Services

A **Child** is a local process that exchanges one JSON-RPC message per line over stdio.
It receives a [limited environment](services.md#process-service).
When a Child exits, requests still waiting for its reply get an error.
In version 0.1.0, Modgud signals only the Child process when it stops the Child.
In later source builds, Modgud stops the whole process group whenever it stops a Child.

## HTTP Services

HTTP Services require a source build after 0.1.0.
A **Link** connects a Grant to an existing loopback server. It owns no process.
When a Link starts, Modgud reads the Service's bearer file.
It requests MCP version `2025-11-25` and sends `notifications/initialized`.
It keeps the initialization result and uses the Service's `Mcp-Session-Id` if the Service supplies one.

Each request gets a separate POST. Modgud supplies its own headers and bearer token.
It forwards no Caller headers, sends no `Origin`, ignores proxy settings, and follows no redirects.
A reply can be JSON or an event stream. Modgud opens no separate GET stream to the Service.

To cancel a request, Modgud posts `notifications/cancelled` and aborts the original POST.
The Service can still finish the work.
When a Link stops, Modgud sends DELETE if it has a Service session ID.
It skips DELETE after a refused token or a missing Service session.

[Limits and errors](limits.md) · [Process design](decisions/0002-each-grant-shares-one-child-identity-enters-through-the-environment.md) · [HTTP design](decisions/0005-an-http-service-is-reached-through-one-link-per-grant.md) · [Documentation](README.md)
