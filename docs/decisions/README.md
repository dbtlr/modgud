---
description: "Architecture decisions, their status, and the current guides for each topic."
---

# Architecture decisions

An architecture decision record (ADR) explains a design choice and its consequences.
An ADR can cover work in several phases. Its status applies to the whole decision.
For behavior you can use today, follow the guide in the last column.

## Index

| Record | Status | Decision | Current guide |
| --- | --- | --- | --- |
| [ADR-0001](0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md) | Proposed | A Grant covers one Service. Modgud issues OAuth tokens. | [Client access](../connect.md) |
| [ADR-0002](0002-each-grant-shares-one-child-identity-enters-through-the-environment.md) | Proposed | Sessions share one Child per Grant. The environment carries Identity. | [Session sharing](../sessions.md) |
| [ADR-0003](0003-two-listeners-anything-a-person-clicks-lives-on-the-tailnet.md) | Accepted | Public traffic and private approvals use separate listeners. | [Network routes](../setup.md#1-plan-two-routes) |
| [ADR-0004](0004-the-admin-listener-may-bind-loopback-behind-a-tailnet-forward.md) | Accepted | A private forward can reach the Admin listener on loopback. | [Admin settings](../configuration.md#admin) |
| [ADR-0005](0005-an-http-service-is-reached-through-one-link-per-grant.md) | Proposed | One Link per Grant connects to an HTTP Service. | [HTTP settings](../services.md#http-service) |
| [ADR-0006](0006-each-grant-sends-a-bounded-number-of-tool-calls-per-minute.md) | Proposed | Each Grant has a tool-call limit. Refusals include a retry delay. | [Tool-call limits](../limits.md#tool-calls) |

ADR-0004 changes only the address rule in ADR-0003. The split between public and private traffic still applies.

## Status

The `status` field at the top of each record sets its authority.

- **Accepted** — Follow the decision. A new ADR must supersede it to change the rule.
- **Proposed** — Discuss a conflicting change before proceeding. The proposal does not bind the implementation yet.
- **Superseded** — Follow the record in `superseded_by`. The old record remains for history.
- **Deprecated** — The decision no longer applies.

## Phases in the records

The original design grouped work into four phases. These labels describe the plan.
For available features, see the [current guides](../README.md).

| Phase | Scope in the original design |
| --- | --- |
| Phase 1 | Serve Norn over Streamable HTTP and test OAuth with claude.ai and ChatGPT. |
| Phase 2 | Store and revoke Grants. Add Selectors, the admin API and CLI, and the audit log. |
| Phase 3 | Pass the Grant's Identity to Mimir. |
| Phase 4 | Provide a private admin panel for Grants, pairing, live Sessions, and the audit log. |

[Glossary](../glossary.md) · [Documentation](../README.md)
