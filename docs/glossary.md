# Modgud glossary

These terms describe who can use a tool and how a request reaches it.

## Access

**Caller**

An MCP client that requests a Service through Modgud. A chat application or CLI agent can be a Caller.

_Avoid_ “user” for the client.

**Grant**

Permission to reach one Service. Callers that use the same static token share one Grant and its limits.
Each approved OAuth connection has its own Grant.

_Avoid_ “token” and “API key” for the permission.

**Authorization**

One approved OAuth connection between a client and a Service, with a specific redirect URI.
The Authorization lasts until it expires or Modgud revokes it.

_Avoid_ “login” and “consent”.

**Pairing code**

A short-lived code that a person can use once to approve a client.

_Avoid_ “invite” and “password”.

**Approval page**

The private page that shows the client, redirect URI, and Service before a person approves or denies access.

_Avoid_ “login page” and “consent screen”.

## Services and Sessions

**Service**

A local MCP server that Modgud makes available at its own path. A process Service runs as a Child.

_Avoid_ “backend” and “upstream” for the Service.

**HTTP Service**

A Service that already accepts Streamable HTTP on loopback and requires a bearer token.

_Avoid_ “remote Service”.

**Session**

An MCP session between a Caller and a Service under one Grant. A Session can outlive the Child or Link that serves it.

_Avoid_ “connection” and “conversation”.

**Child**

The process that Modgud starts on demand for one Grant. The Grant's Sessions share it.

_Avoid_ “worker” and “instance”.

**Link**

The state Modgud keeps for one Grant to use an HTTP Service. A Link can outlive individual HTTP connections.

_Avoid_ “connection” and “Child”.

## Listeners

**Public listener**

The loopback listener behind the public tunnel. It serves MCP and the OAuth endpoints that client programs call.

_Avoid_ “frontend” and “gateway”.

**Admin listener**

The private listener for the Approval page. It binds a tailnet address or loopback behind a private forward.

_Avoid_ “backend” and “private port”.

## Terms in the proposed Grant design

[ADR-0001](decisions/0001-callers-reach-services-through-grants-modgud-is-its-own-oauth-server.md) describes the following terms.
Current Grants do not filter tools or supply an Identity.

**Selector**

An entry in a Grant's allow or deny list. It matches tools by name, standard hint, or Group.

_Avoid_ “rule” and “filter”.

**Group**

A label that a Service declares for related tools so one Selector can match them together.

_Avoid_ “category” and “tag”.

**Identity**

A value that tells the Service who the Caller acts for. The Service decides what that Identity permits.

_Avoid_ “user token” and “credential”.

[Documentation](README.md)
