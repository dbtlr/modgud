---
type: adr
title: ADR-0004 - The Admin listener may bind loopback behind a tailnet forward
description: "A private forward can connect the Admin listener to the tailnet through loopback."
status: accepted
created: 2026-11-07
modified: 2026-12-17
---

# The Admin listener may bind loopback behind a tailnet forward

A private forward can connect the Admin listener to the tailnet through loopback.
This changes only the binding rule in [ADR-0003](0003-two-listeners-anything-a-person-clicks-lives-on-the-tailnet.md). See [Admin settings](../configuration.md#admin).

[Decision](#decision) · [Alternatives](#considered-options) · [Consequences](#consequences) · [All records](README.md)

## Context

ADR-0003 originally required the Admin listener to bind a tailnet address. On a shared host, Tailscale Serve can already own that address and port. Services on that host bind loopback. The forward connects a private tailnet port to each local port.

## Decision

- The Admin listener binds a tailnet address (100.64.0.0/10 or fd7a:115c:a1e0::/48) or a loopback address (`127.0.0.1`, `::1`, or `localhost`). Modgud refuses any other.
- If the listener binds loopback, the operator configures a private forward such as Tailscale Serve.
- If the listener binds a tailnet address, a proxy on another tailnet host can reach that address directly.
- In both cases, the proxy for `admin.base_url` terminates TLS and preserves `Host`.
- `localhost` binds only the first address it resolves to, often `::1`, so a forward to `127.0.0.1` would miss it. Configure the exact address the forward targets.
- A loopback Admin listener must not share the Public listener's port, and Modgud refuses to bind a host and port another server holds. Without that, the operating system would split one port's traffic between the two listeners.
- This replaces only ADR-0003's binding rule. Its principle stands: anything a person clicks lives on the tailnet. The two-listener split, the `Host` check, and taking public addresses from configuration are unchanged.

## Considered options

- Keep tailnet-only binding and move the Admin listener to a port no forward holds. Rejected: it works against the host's convention, and the convention's forward must be removed by hand.
- Bind any address. Rejected: a wildcard or LAN address would put the Approval page beyond the tailnet.

## Consequences

The operator must keep the forward private. Modgud cannot check whether it exists or which networks can reach it. Any process on the host can reach the listener, even under another account. This also applies to a listener on the host's tailnet address. The Approval page still checks the configured host and requires a Pairing code for approval.

The Admin listener sees the forward's address as every request's peer. Nothing on it depends on the peer address: the Pairing-code throttle counts failures across all requests.

## Changelog

- 2026-11-07: Accepted, with the configuration change that enforces it.
- 2026-12-17. Restated the decision in simpler English. The rules and status are unchanged.
