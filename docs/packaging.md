# Package a committed revision

Use a checkout with the intended source commit at `HEAD`.
Prepare the [Linux x64 executable](contributing.md#build-a-binary) and a directory of [reviewed notices](../release/NOTICE-AUDIT.md).
Use a new, empty output directory.

## Check the inputs

1. Confirm the commit and package version.

   ```sh
   git rev-parse HEAD
   bun -p "require('./packages/modgud/package.json').version"
   ```

2. Check that the executable came from that revision.
   The packager records the supplied file's checksum. It cannot prove which source produced it.
3. Check the notice directory. Include only reviewed files.
   The packager rejects symbolic links in either input tree and submodules in the source.

## Create the archives

From the checkout root, replace the example paths with your input and output paths.

```sh
python3 release/package.py \
  --source "$PWD" \
  --binary "$PWD/dist/modgud" \
  --notices /absolute/path/to/reviewed-notices \
  --out /absolute/path/to/empty-output
```

The source archive contains committed Git files only.
Uncommitted edits, ignored files, and untracked local state stay out.
The package version determines the archive names. The packager does not create a source diff.

## Check the output

The following tree shows the output for package version 0.1.0.

```text
output/
|-- modgud-0.1.0-source.tar.gz      # Committed sources
|-- modgud-0.1.0-linux-x64.tar.gz   # Runtime, license, guides, and notices
|-- modgud-0.1.0-linux-x64          # Versioned executable
|-- modgud-linux-x64                # Installer download
|-- modgud-NOTICES.txt              # Combined notice file
|-- PROVENANCE.json                 # Commit, target, and binary checksum
|-- source-manifest.json            # Source file sizes and checksums
|-- runtime-manifest.json           # Runtime file sizes and checksums
`-- SHA256SUMS                      # Output checksums
```

On Linux, check the files from the output directory.

```sh
sha256sum -c SHA256SUMS
tar -tzf modgud-0.1.0-linux-x64.tar.gz
```

Compare the source commit and executable checksum in both copies of `PROVENANCE.json`.
One copy is inside the runtime archive. The other is beside it.
The runtime also includes `release/INSTALLING.md` and `release/NOTICE-AUDIT.md` at its root.
Keep those guides usable without the repository.

Supply the matching [runtime rebuild inputs](../release/RELINKING.md) separately with the source and runtime archives.
The packager does not create that archive.

[Release notes](../release/RELEASE-NOTES.md) · [Documentation](README.md)
