# Releasing npm packages

Publishing is intentionally manual. GitHub Actions validates release commits
and tags but has no npm credentials and does not run `npm publish`.

## Prepare versions and tags

1. Start from a clean `main` checkout and run `pnpm check`.
2. Run `pnpm release:version` and select independent package versions.
3. Review the generated changelogs, package versions, lockfile, release commit,
   and Lerna package tags.
4. Run `pnpm pack:check`; package verification must pass before building the
   Pages artifact, because the site must describe the exact package inputs that
   were validated for release.
5. Run `pnpm build:pages`, then push the release commit and tags and wait for
   tag validation to pass. CI enforces the same package-before-Pages sequence.

For the repository cutover, the intended releases are:

- `@constructive-io/ui@0.8.0`
- `@constructive-io/data@0.5.0`
- `@constructive-io/sheets@0.8.0`
- `@constructive-io/command-palette@0.4.0`
- `@constructive-io/schema-builder@0.4.0`

`json-renderer`, `blocks-schema`, `blocks-renderer`, `json-schema-to-blocks`,
`meta-to-blocks`, and `flow-to-blocks` release independently of that cutover set.
`blocks-schema` depends on `json-renderer`, so publish `json-renderer` first.
They are built with `makage` and publish from `dist` (`publishConfig.directory`),
so their entry points are root-level files and consumers get deep imports
(`blocks-schema/compose`, `json-renderer/compose`) without an exports map. `pnpm pack:check` verifies that
layout in an isolated consumer, including packed dependents resolving the packed
schema.

`@constructive-io/blocks-ui` is a React package built with `tsup`, so it keeps
the scoped-package layout (`dist` plus an exports map) rather than publishing
from `dist`. It peer-depends on `@constructive-io/ui`, `blocks-renderer`, and
`blocks-schema`, so publish those first.

## Verify the exact publish inputs

From the validated tag checkout:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm pack:check
```

`pnpm pack:check` builds every package and installs the tarballs into clean
consumers, including an isolated Sheets consumer that checks its runtime icon
dependencies and Tailwind v4 stylesheet export. Before publishing, point a
temporary downstream checkout at the tarballs in `.artifacts/npm`, install from
scratch, and run its typecheck and production build. Do not commit `file:` or
`link:` dependency specifications.

For a downstream lockfile that must keep semver specifications, run
`pnpm local:registry` after `pnpm pack:local`, temporarily point the
`@constructive-io` and `@constructive-forms` npm scopes at
`http://127.0.0.1:4873`, and regenerate the lockfile. The read-only server serves
the five cutover packages plus integration icons and country flags, and proxies
other public packages. Remove the temporary registry settings afterward and
verify the lockfile contains no localhost URLs.

## Publish

Publish `@constructive-forms/country-flags` (`constructive-forms-country-flags-<version>.tgz`)
before `@constructive-io/ui`. The other opt-in form packs also publish manually
under `@constructive-forms`: `markdown`, `postgis`, `latex`, and `3d`.

Publish the tarballs themselves so npm receives the exact files that passed the
local checks:

```bash
npm publish .artifacts/npm/constructive-io-ui-0.8.0.tgz --access public
npm publish .artifacts/npm/constructive-io-data-0.5.0.tgz --access public
npm publish .artifacts/npm/constructive-io-sheets-0.8.0.tgz --access public
npm publish .artifacts/npm/constructive-io-command-palette-0.4.0.tgz --access public
npm publish .artifacts/npm/constructive-io-schema-builder-0.4.0.tgz --access public
```

Verify all five packages with `npm view` and a clean consumer install. Published
versions are immutable; release corrections as a forward patch.

If a maintainer publishes directly with `pnpm exec lerna publish`, Lerna runs
the root `prepublishOnly` script after versioning and before packing. This
builds workspace dependencies even when they are not part of the release and
regenerates the `dist/package.json` manifests with the current versions.
By then Lerna has replaced the `workspace:` specifications with version ranges,
so `build:packages` sets `link-workspace-packages=true` to keep pnpm building
dependencies before their dependents.

If Lerna already committed the versions but publishing failed, retry from a
clean, up-to-date `main` with `pnpm exec lerna publish from-package`. Review
the proposed package list before confirming: this selects versions missing
from npm, rather than creating another set of versions.
