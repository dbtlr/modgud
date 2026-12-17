# Rebuild Modgud with a replacement Bun runtime

Modgud uses the MIT license. You may replace or modify the bundled runtime and rebuild the application.
The application places no restriction on reverse engineering to debug library modifications.

## Check the inputs

Use the component manifest and `SHA256SUMS` to verify the supplied source archives, Cargo crates, and build recipes.
The rebuild archive includes the component inventory. You also need the compilers, SDKs, system libraries, and build tools in Bun's instructions.

| Component | Pinned source |
| --- | --- |
| Bun 1.4.4 | `38afee6c84fcf48c0edb2466aa4b27d287a59c30` |
| WebKit | `d6375c72affe0f70222cdcb45012b10f0bf3a9d5` |
| ICU 78.3 | WebKit's `icu/source.json`. The 74.2 files in `Source/WTF/icu` are compatibility headers. |

The inputs include the ICU data recipes and patch, plus the build scripts from `shell/` and `.github/`.

## Build the runtime

Follow the pinned Bun [license and build instructions](https://github.com/oven-sh/bun/blob/38afee6c84fcf48c0edb2466aa4b27d287a59c30/LICENSE.md) and its `CONTRIBUTING.md`.
From the Bun source directory, use the upstream build route.

```sh
bun sync-webkit-source
bun run build:local
```

This route rebuilds JavaScriptCore and Bun's bindings.
For library changes, use local build mode in `scripts/build/deps/webkit.ts` with the pinned WebKit sources.

## Compile Modgud

From the extracted Modgud source, provide the rebuilt Linux x64 Bun executable and the desired output path.

```sh
bun install --frozen-lockfile
python3 release/relink.py \
  --runtime /absolute/path/to/rebuilt/bun \
  --out /absolute/path/to/modgud
/absolute/path/to/modgud --version
```

The script obtains release metadata from the locked Loom build tool through `--define`.
It supplies your runtime to the [Bun compiler](https://bun.com/docs/bundler) through `--compile-executable-path`.
The current source locks Loom 0.20.0. The original prerelease used Loom 0.18.0.

For a standard Linux x64 release build with the default runtime, use the workspace build.

```sh
bun run build
```

## Scope of verification

The test with an unmodified Bun 1.4.4 Linux executable produced this result.

```text
modgud v0.1.0
```

The test confirms that the compiler accepts a supplied local runtime.
It did not include a full WebKit compilation or a build with a modified library.
