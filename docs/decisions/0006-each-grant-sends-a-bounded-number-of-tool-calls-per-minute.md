---
type: adr
title: ADR-0006 - Each Grant sends a bounded number of tool calls per minute, and a refused call gets a tool error the model can read
description: "Each Grant has a limit on tool calls in any 60 seconds. A refused call returns a tool error with a retry delay."
status: proposed
created: 2026-11-20
modified: 2026-12-17
---

# Each Grant sends a bounded number of tool calls per minute, and a refused call gets a tool error the model can read

Each Grant has a limit on tool calls in any 60 seconds. A refused call returns a tool error with a retry delay.
See [limits and errors](../limits.md#tool-calls) for current behavior. Per-Grant overrides belong to the proposed design.

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

Both MCP revisions Modgud tracks, 2025-11-25 and 2026-07-28, list "Rate limit tool invocations" among what servers MUST do (server/tools, Security Considerations). Neither says how a server refuses a call. Norn's `/mcp` declares that requirement unmet on its own side: it is a single-user loopback server behind a bearer, and remote Callers reach it only through Modgud. The deployed path meets the requirement only if Modgud limits tool calls, for every Service, whatever each tool does itself.

[ADR-0002](0002-each-grant-shares-one-child-identity-enters-through-the-environment.md) already bounds each Grant to 64 requests open at once. That bounds how much a Grant holds at one time, not how many calls it makes over time: a Caller whose calls finish quickly can make them without end.

The spec defines two ways to fail a tool call, and tells clients how to treat each. A tool result with `isError: true` is a tool execution error, and clients SHOULD give it to the language model "to enable self-correction". A JSON-RPC error is a protocol error, which clients MAY give to the model, though it is "less likely to result in successful recovery". The transport says nothing about HTTP 429.

## Decision

### Which calls count

The sliding window counts only `tools/call` requests that Modgud hands to a Child or Link. Each Grant has one window across all its Sessions. A Service restart, idle stop, or new Link preserves the count.

Modgud checks the window immediately before it hands over a call. A sent call counts even if the POST fails, the Child exits before reading it, or the Caller cancels it.
A call that does not fit stays out of the window and never reaches the Service.

A call that Modgud answers locally does not count. This includes refusals under ADR-0002's request limit and the proposed [Selector checks](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md).
A Session or Grant ending before handoff, or a Child or Link failing to start, also leaves the count unchanged.

### Response to a refused call

The response is a `CallToolResult` on the request stream with `isError` set to `true` and one text block.
It has no `structuredContent`. The `_meta` field `com.dbtlr.modgud/retryAfterSeconds` gives the wait until another call fits.
Modgud rounds up to whole seconds, with a minimum of one.

```text
Rate limit reached: the limit is <limit> tool calls per minute. Try again in <seconds> seconds.
```

Modgud uses the singular `tool call` or `second` when the corresponding value is one.
The two numbers are the only variable details. This exception to ADR-0002's generic errors reveals no Service details.
A future translation for `2026-07-28` Callers must preserve this tool result. A retry is a new call subject to the same limit.

### Configuration

- **The limit is `max_tool_calls_per_minute`, set per Service.** It is an integer from 1 to 6000, 120 by default, and applies to both process and HTTP Services. A value outside that range is a configuration error, and Modgud does not start. There is no setting that turns the limit off.
- **In Phase 1, each harness credential is its own Grant.** The static token and each harness Authorization each count against their own window, at their Service's limit, as ADR-0001 already treats them for Session binding.
- **Phase 2 override.** A Grant can specify `max_tool_calls_per_minute` in the same range. Without an override, the Service setting applies. A Grant change takes effect with its other record changes and preserves calls already counted. Service configuration changes take effect on restart.

### Logging and retention

The first refusal starts an episode and logs a warning with the Grant and limit.
After 60 seconds without a refusal, the next call sent to the Service ends the episode.
Grant end or shutdown also ends it. Modgud then logs the total refused, including the first, at `info` level.
Calls answered for other reasons have no effect.
Each episode produces two log entries. Consecutive episodes for a continuing Grant start at least 60 seconds apart.

Modgud keeps the episode and window in memory from the Grant's first request until the Grant ends or Modgud stops. The window stores only timestamps, at most 6000. At the next check, Modgud removes entries outside the 60-second window. A restart clears every window.

- **Registration and Pairing limits are unchanged.** This decision covers tool calls by Callers that hold a valid credential. ADR-0001's open item on abuse limits for client registration, Pairing code entry, and metadata fetches stays as it is.

## Considered options

- Answer a refused call with HTTP 429 and `Retry-After`. Rejected: the refusal arrives before any MCP message, so a client's MCP layer reports a transport failure, the model sees at most a generic error, and some clients may take the whole connector for broken.
- Answer it with a JSON-RPC error, like ADR-0002's request limit. Rejected: clients only MAY show a protocol error to the model, so whether a Caller can recover would depend on the client. ADR-0002's request limit keeps its JSON-RPC error, because it is a different condition that clears as the Grant's open requests finish.
- Count every request Modgud forwards. Rejected: only `tools/call` can be refused with a tool error, so other methods would need a second refusal shape, and the burst of list requests a chat client sends when it opens Sessions would spend the limit before any tool runs. Other methods stay bounded only in how many are open at once, by ADR-0002's request limit.
- A token bucket with a burst size and a refill rate. Rejected: it is a second rate-limiting mechanism beside the sliding window Modgud already uses for registration, Pairing codes, and metadata fetches, and a second setting, for a limit meant as a safety bound rather than a quota.
- Two windows, one for bursts and one for sustained use. Rejected for v1: two settings and a refusal that reports the longer wait, for no need yet seen.
- Limits per tool as well as per Grant. Deferred: no Service has a tool that needs its own limit yet. The count is internal, so a per-tool limit can be added later as a new setting and a finer key without changing this decision.
- A global setting instead of a per-Service one. Rejected: what a call costs depends on the Service, from a Norn query that takes milliseconds to a Mimir call.
- Log every refusal, as ADR-0002's request limit does today. Rejected: a Caller that loops on the limit could fill the log.
- Log one warning at the first refusal and the count at the next call sent. Rejected: a Caller whose counted calls are spread across the window, and that calls without pause, is refused and then sent a call each time a timestamp leaves the window, which would log two lines per call sent.

## Consequences

The deployed path meets the MCP requirement to rate-limit tool calls for every Service behind Modgud, and Norn need not limit its own `/mcp`.
A model that reads the refusal can wait, tell the person, or move on, if its client shows tool errors to the model as the spec asks. How claude.ai and ChatGPT present the refusal is checked on the deployed path, and this decision stays proposed until that check reports.
A Caller can spend its whole minute at once and then waits for its oldest call to leave the window.
A Caller that cancels a call it sent cannot win it back, and a burst of calls that waited for a Child or Link to start can be partly refused when they are all sent at once.
A refused call to a tool that declares an `outputSchema` carries no `structuredContent`. The spec says servers MUST provide structured results that conform to the schema. The MCP TypeScript SDK's client checks that only for results whose `isError` is not `true`; a client that also validates error results against the schema would report a validation error instead of the refusal.
A restart of Modgud resets every Grant's count, so a Caller can make up to twice its limit across a restart within one minute.
The limit bounds tool calls per Grant, not across Grants: a Service behind many busy Grants can still receive many calls, each Grant within its own limit.

## Changelog

- 2026-11-20: Proposed. It becomes accepted once the limit is implemented and the refusal is checked against claude.ai and ChatGPT on the deployed path.
- 2026-11-24: Addendum. ADR-0002's request limit, which logged every refusal when this decision was written, now logs its refusals as episodes through the same mechanism as this limit.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
