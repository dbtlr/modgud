# Modgud documentation

[Try the local example](../README.md#try-it-locally) to see how Modgud calls a tool.
For remote access, start with installation.

## Set up Modgud

1. [Install or update the Linux prerelease](../release/INSTALLING.md) or [build a binary](contributing.md#build-a-binary).
2. [Configure a local tool and start Modgud](setup.md).
3. [Connect a client](connect.md) and check the tools it can use.
4. [Run Modgud as a user service](operations.md) after the foreground check succeeds.

## Operate a server

| I need to… | Read |
| --- | --- |
| Look up defaults, paths, and valid addresses | [Configuration](configuration.md) |
| Choose between a process and an HTTP server | [Service settings](services.md) |
| Remove access or replace a token | [Revoke access](connect.md#revoke-access) |
| Read the log or restart Modgud | [Operations](operations.md) |
| Diagnose a failed request | [Troubleshooting](troubleshooting.md) |
| Check a timeout or a refused call | [Limits and errors](limits.md) |
| Restore a working binary | [Update recovery](../release/INSTALLING.md#recover-from-a-failed-update) |

## Understand the system

- [Sessions and Services](sessions.md) explains why several Sessions can share one process.
- [OAuth server](oauth.md) follows a request from discovery to approval and token renewal.
  - [Client registration and metadata](oauth/clients.md) covers how Modgud identifies clients.
  - [Approval](oauth/approval.md) explains redirect checks and Pairing codes.
  - [Tokens and storage](oauth/tokens.md) covers renewal, expiry, and the SQLite store.
- [Glossary](glossary.md) defines the terms in the guides and design records.
- [Architecture decisions](decisions/README.md) explain the design choices and their status.

## Contribute or distribute a build

- [Development guide](contributing.md) covers the source tree, checks, builds, and benchmarks.
- [Packaging guide](packaging.md) lists the inputs and outputs for a release.
- [Release notes](../release/RELEASE-NOTES.md) describe the 0.1.0 prerelease.
- [Runtime notices](../release/NOTICE-AUDIT.md) and [runtime rebuilds](../release/RELINKING.md) cover the bundled software.

[Back to the project](../README.md)
