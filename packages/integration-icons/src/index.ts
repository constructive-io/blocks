import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { icons } from './icons.generated.js';
import type { IconDefinition, IconVariant, ListIconsOptions } from './types.js';

export type { IconDefinition, IconVariant, ListIconsOptions } from './types.js';
export type { GeneratedIconSlug as IconSlug } from './icons.generated.js';
export { icons };

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsRoot = path.join(packageRoot, 'icons');

const bySlug = new Map<string, (typeof icons)[number]>(icons.map((icon) => [icon.slug, icon]));

/** Absolute path to the package `icons/` directory (contains `color/`, `mono/`, `manifest.json`). */
export function getIconsRoot(): string {
  return iconsRoot;
}

/** Absolute path to a packaged SVG file. */
export function resolveIconPath(slug: string, variant: IconVariant): string {
  const icon = getIcon(slug);
  if (!icon) {
    throw new Error(`Unknown integration icon slug: ${slug}`);
  }
  return path.join(iconsRoot, icon[variant]);
}

export function getIcon(slug: string): IconDefinition | undefined {
  return bySlug.get(slug);
}

export function listIcons(options: ListIconsOptions = {}): IconDefinition[] {
  const slugFilter = options.slug
    ? new Set(typeof options.slug === 'string' ? [options.slug] : options.slug)
    : null;

  return icons.filter((icon) => {
    if (slugFilter && !slugFilter.has(icon.slug)) return false;
    if (options.category && icon.category !== options.category) return false;
    // Every catalog entry ships both variants; the filter is reserved for callers
    // that want an explicit color/mono/both selection API.
    if (options.variant === 'color' || options.variant === 'mono' || options.variant === 'both') {
      return true;
    }
    return true;
  });
}

/** Unique category names in catalog order of first appearance. */
export function categories(): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const icon of icons) {
    if (seen.has(icon.category)) continue;
    seen.add(icon.category);
    result.push(icon.category);
  }
  return result;
}

/** Read a packaged SVG as a UTF-8 string (Node). */
export function readIconSvg(slug: string, variant: IconVariant): string {
  return readFileSync(resolveIconPath(slug, variant), 'utf8');
}

/**
 * Replace `currentColor` in a mono SVG so the exported file uses a concrete fill.
 * Leaves white knockout fills untouched.
 */
export function applyMonoColor(svg: string, color: string): string {
  return svg.replaceAll('currentColor', color);
}
