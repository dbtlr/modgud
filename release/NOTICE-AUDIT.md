# Runtime notice coverage

Modgud retains its MIT license. The installer includes the MIT attribution for the code derived from Loom 0.18.0.
This record covers the 0.1.0 distribution and the [Loom update](#loom-0200) in the source tree.

## Files that accompany the binary

The [installer](INSTALLING.md) verifies `modgud-NOTICES.txt` before activation.
It installs the file beside the executable as `modgud.NOTICES.txt`.
A failed download or checksum leaves both installed files in place.
The runtime archive contains the full notice collection.

Updates use the same pinned installer and a service restart.
Raw executables for release metadata also need notices and rebuild inputs.

## Application packages

| Evidence | Coverage |
| --- | --- |
| `app-runtime-closure.json` | Ten packages reachable through production dependency declarations |
| `bundled-npm-modules.json` | Six packages with modules in the compiled application |
| npm notice collection | Full licenses, copyrights, and additional Loom attribution files |

Four declared dependencies contribute no modules to the compiled application.
The wider collection covers 109 packages, including build tools.
Eleven build-only tarballs lack notice files. Those omissions do not establish a gap in the six distributed packages.

## Bun and native libraries

The binary contains Bun 1.4.4, revision `38afee6c8`.
Bun's `LICENSE.md` lists linked libraries and embedded components.
The npm inventory does not cover these components.

The rebuild inputs retain the following evidence.

- `bun-components.json` records the native dependency revisions and checksums from Bun's pinned build recipes.
- The archive includes Bun sources, collected native dependencies, and all 180 registry archives verified against `Cargo.lock` checksums.
- Collected licenses and source copyright headers accompany the inputs. The collection also retains Windows-only libuv sources.
- Bun's source archive includes its SQLite amalgamation, library bindings, uSockets, uWebSockets, polyfills, and attribution.

## WebKit and ICU

The WebKit archive retains the pinned JSCOnly library trees and all of `Tools` with the original symbolic links.
The input manifest and `webkit-coverage.json` record the exact coverage and archive checksum.
The collection includes JavaScriptCore `COPYING.LIB` and the LGPL texts for Bun's WebCore-derived code.

```text
WebKit/
|-- Source/WTF/
|   |-- icu/LICENSE                        # ICU notices for the compatibility files
|   `-- wtf/simdutf/LICENSE-simdutf.txt     # simdutf notice
|-- icu/source.json                        # Release ICU source pin
|-- shell/                                 # Build scripts
`-- .github/                               # Release scripts and patches
```

The release uses ICU 78.3. The compatibility headers are version 74.2.
ICU 78.3 matches SHA-256 `3a2e7a47604ba702f345878308e6fefeca612ee895cf4a5f222e7955fabfe0c0`.
The runtime notices include its full licenses. The rebuild sources include the ICU recipes and patches.

The source archive's `release/RELINKING.md` describes the upstream build and the tested compilation with a supplied runtime.
The audit provides technical evidence only. It makes no legal certification or commitment to future source hosting.
The checks did not include a modified WebKit build or independent reproduction of Bun's release binary.

## Loom 0.20.0

The 0.1.0 notice collection used Loom 0.18.0.
The source now locks all five `@loomcli` packages at 0.20.0.
Each tarball matches its `bun.lock` integrity. No other dependency version or integrity changed.

The runtime still has ten declared packages. Only its three Loom entries changed version.
The compiled application still includes `@loomcli/core`, `@loomcli/plugins`, `@modelcontextprotocol/core`, `@modelcontextprotocol/server`, `valibot`, and `zod`.
The core package now contributes one bundled module, `dist/index.js`.

| Package | Change from 0.18.0 |
| --- | --- |
| `@loomcli/core` | `NOTICE` now names source modules and describes their retained license headers in `dist`. `LICENSE` and `licenses/` are unchanged. |
| `@loomcli/plugins` | The same notice change also covers shell completion scripts. `LICENSE` and `licenses/cobra-LICENSE.txt` are unchanged. |
| `@loomcli/loom` | The build-only license expression drops `BSD-3-Clause` and becomes `MIT AND ISC AND Unicode-3.0`. The license file is unchanged. |
| `@loomcli/testing` and `@loomcli/validators` | The license files and expressions are unchanged. |

The license expressions for core and plugins are also unchanged.
A release with Loom 0.20.0 needs notices from the locked tarballs and matching versions of `npm-manifest.json`, `app-runtime-closure.json`, and `bundled-npm-modules.json`.
