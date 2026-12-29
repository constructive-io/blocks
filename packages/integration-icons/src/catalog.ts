import { icons } from './icons.generated.js';
import type { IconDefinition, IconVariant, ListIconsOptions } from './types.js';

export type { IconDefinition, IconVariant, ListIconsOptions } from './types.js';
export type { GeneratedIconSlug as IconSlug } from './icons.generated.js';
export { icons };

const bySlug = new Map<string, (typeof icons)[number]>(icons.map((icon) => [icon.slug, icon]));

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

/**
 * Replace `currentColor` in a mono SVG so the exported file uses a concrete fill.
 * Leaves white knockout fills untouched.
 */
export function applyMonoColor(svg: string, color: string): string {
  return svg.replaceAll('currentColor', color);
}
