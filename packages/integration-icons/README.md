# `@constructive-io/integration-icons`

Constructive integration brand icons for product UI: **463** full-color SVGs and **463** monochrome SVGs (`currentColor`, with white knockout areas kept), plus a typed catalog and a small export CLI.

The artwork is exported from Constructive’s brand Figma file and checked in as SVGO-optimized SVGs. Do not redraw or re-optimize in a way that changes appearance.

## Install

```bash
pnpm add @constructive-io/integration-icons
```

## Usage

```ts
import {
  categories,
  getIcon,
  listIcons,
  readIconSvg,
  resolveIconPath,
} from '@constructive-io/integration-icons';

const mailgun = getIcon('mailgun');
// { slug, name, category, group, color, mono, envVar? }

const email = listIcons({ category: 'Email & communications' });
const cats = categories();

// Node: read packaged SVG text (paths are under the package `icons/` directory)
const colorSvg = readIconSvg('twilio', 'color');
const monoPath = resolveIconPath('twilio', 'mono');
```

Import raw files from the package when your bundler supports package subpath assets:

```ts
import mailgunColorUrl from '@constructive-io/integration-icons/icons/color/mailgun.svg';
```

Monochrome icons use `currentColor`. Inline the SVG (or use a component that injects it) and set CSS `color` on a parent for light/dark themes. An `<img>` tag does not inherit CSS color.

Credential (`cred-*`) and Cloudflare product entries may include an `envVar` hint for common secret / config names.

## CLI

The package ships a bin named `integration-icons` (also available via package scripts after build):

```bash
# Dump every color + mono SVG and a review HTML sheet
pnpm --filter @constructive-io/integration-icons export -- --out ./icons-dump --contact-sheet

# Filter by slug / category / variant
integration-icons export --out ./mail --slug mailgun,twilio --variant color
integration-icons export --out ./mono --variant mono --mono-color '#0f172a' --contact-sheet

# Contact sheet only (still copies the referenced SVGs next to the HTML)
integration-icons export --out ./preview --html-only --contact-sheet

# Catalog helpers
integration-icons list --category 'Cloudflare ecosystem'
integration-icons categories
```

When `--contact-sheet` is set and `--mono-color` is omitted, dumped mono SVGs use a light fill so `currentColor` glyphs stay visible on the sheet’s dark mono tiles (images do not inherit CSS color).

PNG rasterization is intentionally omitted: this repo does not already depend on a lightweight rasterizer, and pulling in something like `sharp` only for dumps would be heavy for an icon dump tool.

## Categories

Categories come from the Figma export `group` / `category` fields (examples):

- Core integrations
- Cloudflare ecosystem
- Credentials and protocols
- Email & communications
- Cloud providers, Observability, Identity, AI, …

Run `integration-icons categories` for the full list.

## Trademarks

Logos and brand names belong to their respective owners. Use them only to identify supported integrations; do not imply endorsement or partnership. Preserve proportions and required clear space. Prefer the full-color asset when a brand’s rules conflict with recoloring.

Notable restrictions called out in the source manifests:

- **Twilio** — most logo uses require Twilio’s express written permission. See [Twilio trademark guidelines](https://www.twilio.com/legal/trademark).
- **Salesforce** — Salesforce trademarks require permission for uses beyond nominative reference.

Traced or third-party-sourced artwork in this set:

| Brand | Note |
| --- | --- |
| SMTP2GO | Traced from an official PNG; no official vector found |
| Ethereal | Traced from an official PNG; no official vector found |
| WeatherAPI | Traced from an official PNG; no official vector found |
| ZeroBounce | Vector from a public GitHub copy; matches the official PNG |
| ipstack | Symbol SVG from a public GitHub copy; matches the official PNG |

## Layout

```
packages/integration-icons/
  icons/
    color/<slug>.svg
    mono/<slug>.svg
    manifest.json
  src/
    icons.generated.ts   # generated from manifest.json
    index.ts             # getIcon / listIcons / categories
    cli.ts
  scripts/generate.ts
```

## Regenerate from Figma

Source of truth:

- Figma file key: `wlIHR16GMJxypbaI5Sn9Ub`
- Integrations section node: `59031:2`

Export color and mono SVGs (SVGO-optimized) into `icons/color` and `icons/mono`, refresh `icons/manifest.json` (slug, display name, group/category, paths, optional `envVar`), then:

```bash
pnpm --filter @constructive-io/integration-icons generate
pnpm --filter @constructive-io/integration-icons build
pnpm --filter @constructive-io/integration-icons test
```

Commit the SVG files, `manifest.json`, and regenerated `src/icons.generated.ts` together.
