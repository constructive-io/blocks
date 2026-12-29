import { applyMonoColor } from './catalog.js';
import {
  chunkIndexBySlug,
  loadColorChunk,
  loadMonoChunk,
} from './chunks.generated/index.js';
import type { IconVariant } from './types.js';

export * from './catalog.js';

const svgCache = new Map<string, string>();
const dataUriCache = new Map<string, string>();
const inFlightChunks = new Map<string, Promise<Record<string, string>>>();

function cacheKey(slug: string, variant: IconVariant): string {
  return `${variant}:${slug}`;
}

function dataUriKey(slug: string, variant: IconVariant, monoColor?: string): string {
  return monoColor ? `${variant}:${monoColor}:${slug}` : `${variant}:${slug}`;
}

function loadChunk(variant: IconVariant, chunkIndex: number): Promise<Record<string, string>> {
  const key = `${variant}:${chunkIndex}`;
  const existing = inFlightChunks.get(key);
  if (existing) return existing;

  const promise = (variant === 'mono' ? loadMonoChunk(chunkIndex) : loadColorChunk(chunkIndex)).then(
    (mod) => {
      for (const [slug, svg] of Object.entries(mod.svgs)) {
        svgCache.set(cacheKey(slug, variant), svg);
      }
      return mod.svgs;
    },
  );
  inFlightChunks.set(key, promise);
  return promise;
}

/** Synchronously return a previously loaded SVG string, if cached. */
export function getCachedIconSvg(slug: string, variant: IconVariant = 'color'): string | undefined {
  return svgCache.get(cacheKey(slug, variant));
}

/** Lazily load only the small chunk containing `slug` and return its SVG string. */
export async function loadIconSvg(slug: string, variant: IconVariant = 'color'): Promise<string | undefined> {
  const cached = svgCache.get(cacheKey(slug, variant));
  if (cached !== undefined) return cached;

  const chunkIndex = chunkIndexBySlug[slug];
  if (chunkIndex === undefined) return undefined;

  const svgs = await loadChunk(variant, chunkIndex);
  return svgs[slug];
}

/** Encode an SVG string as a UTF-8 `data:image/svg+xml` URI for crisp `<img>` rendering. */
export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export type LoadIconDataUriOptions = {
  variant?: IconVariant;
  /** When set with `variant: 'mono'`, replaces `currentColor` with a concrete fill color. */
  monoColor?: string;
};

/** Synchronously return a cached `data:image/svg+xml` URI, if its SVG has already been loaded. */
export function getCachedIconDataUri(slug: string, options: LoadIconDataUriOptions = {}): string | undefined {
  const variant = options.variant ?? 'color';
  const key = dataUriKey(slug, variant, options.monoColor);
  const existing = dataUriCache.get(key);
  if (existing !== undefined) return existing;

  const svg = svgCache.get(cacheKey(slug, variant));
  if (svg === undefined) return undefined;

  const resolved = options.monoColor && variant === 'mono' ? applyMonoColor(svg, options.monoColor) : svg;
  const uri = svgToDataUri(resolved);
  dataUriCache.set(key, uri);
  return uri;
}

/** Lazily load an icon SVG and return its cached `data:image/svg+xml` URI. */
export async function loadIconDataUri(
  slug: string,
  options: LoadIconDataUriOptions = {},
): Promise<string | undefined> {
  const cached = getCachedIconDataUri(slug, options);
  if (cached !== undefined) return cached;

  const variant = options.variant ?? 'color';
  const svg = await loadIconSvg(slug, variant);
  if (svg === undefined) return undefined;

  return getCachedIconDataUri(slug, options);
}
