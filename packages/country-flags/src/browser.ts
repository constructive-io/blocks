import { normalizeCountryCode } from './catalog.js';
import { chunkIndexByCode, loadFlagChunk } from './chunks.generated/index.js';

export * from './catalog.js';

const svgCache = new Map<string, string>();
const dataUriCache = new Map<string, string>();
const inFlightChunks = new Map<number, Promise<Record<string, string>>>();

function loadChunk(chunkIndex: number): Promise<Record<string, string>> {
  const existing = inFlightChunks.get(chunkIndex);
  if (existing) return existing;

  const promise = loadFlagChunk(chunkIndex).then((mod) => {
    for (const [code, svg] of Object.entries(mod.svgs)) {
      svgCache.set(code, svg);
    }
    return mod.svgs;
  });
  inFlightChunks.set(chunkIndex, promise);
  return promise;
}

/** Synchronously return a previously loaded SVG string for an ISO alpha-2 code, if cached. */
export function getCachedFlagSvg(code: string): string | undefined {
  return svgCache.get(normalizeCountryCode(code));
}

/** Lazily load only the small chunk containing `code` and return its 3:2 SVG string. */
export async function loadFlagSvg(code: string): Promise<string | undefined> {
  const normalized = normalizeCountryCode(code);
  const cached = svgCache.get(normalized);
  if (cached !== undefined) return cached;

  const chunkIndex = chunkIndexByCode[normalized];
  if (chunkIndex === undefined) return undefined;

  const svgs = await loadChunk(chunkIndex);
  return svgs[normalized];
}

/** Encode an SVG string as a UTF-8 `data:image/svg+xml` URI for crisp `<img>` rendering. */
export function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Synchronously return a cached `data:image/svg+xml` URI for `code`, if its SVG is loaded. */
export function getCachedFlagDataUri(code: string): string | undefined {
  const normalized = normalizeCountryCode(code);
  const existing = dataUriCache.get(normalized);
  if (existing !== undefined) return existing;

  const svg = svgCache.get(normalized);
  if (svg === undefined) return undefined;

  const uri = svgToDataUri(svg);
  dataUriCache.set(normalized, uri);
  return uri;
}

/** Lazily load a country flag SVG and return its cached `data:image/svg+xml` URI. */
export async function loadFlagDataUri(code: string): Promise<string | undefined> {
  const cached = getCachedFlagDataUri(code);
  if (cached !== undefined) return cached;

  const svg = await loadFlagSvg(code);
  if (svg === undefined) return undefined;

  return getCachedFlagDataUri(code);
}

/** Preload the chunks for a list of ISO alpha-2 country codes in parallel. */
export async function preloadFlags(codes: readonly string[]): Promise<void> {
  const chunkIndices = new Set<number>();
  for (const code of codes) {
    const idx = chunkIndexByCode[normalizeCountryCode(code)];
    if (idx !== undefined) chunkIndices.add(idx);
  }
  await Promise.all([...chunkIndices].map((idx) => loadChunk(idx)));
}
