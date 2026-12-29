import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getIcon } from './catalog.js';
import type { IconVariant } from './types.js';

export * from './catalog.js';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsRoot = path.join(packageRoot, 'icons');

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

/** Read a packaged SVG as a UTF-8 string (Node). */
export function readIconSvg(slug: string, variant: IconVariant): string {
  return readFileSync(resolveIconPath(slug, variant), 'utf8');
}
