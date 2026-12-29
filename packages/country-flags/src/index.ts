import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getCountry } from './catalog.js';

export * from './catalog.js';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flagsRoot = path.join(packageRoot, 'flags');

/** Absolute path to the package `flags/` directory (contains `3x2/` and `manifest.json`). */
export function getFlagsRoot(): string {
  return flagsRoot;
}

/** Absolute path to a packaged 3:2 SVG flag file. */
export function resolveFlagPath(code: string): string {
  const country = getCountry(code);
  if (!country) {
    throw new Error(`Unknown ISO 3166-1 alpha-2 country code: ${code}`);
  }
  return path.join(flagsRoot, country.svg);
}

/** Read a packaged 3:2 flag SVG as a UTF-8 string (Node). */
export function readFlagSvg(code: string): string {
  return readFileSync(resolveFlagPath(code), 'utf8');
}
