export const STORAGE_IMAGE_URI_PREFIX = 'storage://';

export const DEFAULT_IMAGE_SIZES = '(max-width: 768px) 100vw, 720px';

/** One adaptive image variant (width-sorted for `srcset` generation). */
export interface MarkdownImageVariant {
	url: string;
	width?: number;
	height?: number;
	format?: string;
	mimeType?: string;
	size?: number;
	name?: string;
}

/** Resolved display metadata for an image referenced in Markdown. */
export interface MarkdownResolvedImage {
	src: string;
	variants?: MarkdownImageVariant[];
	width?: number;
	height?: number;
	alt?: string;
	sizes?: string;
	filename?: string;
	mimeType?: string;
}

/**
 * Resolves a `storage://<file-id>` reference into displayable image metadata
 * (source URL + optional adaptive variants). May be synchronous (companion
 * metadata) or asynchronous (dedicated Storage API lookup).
 */
export type MarkdownImageResolver = (
	fileId: string,
	context?: { signal?: AbortSignal },
) => MarkdownResolvedImage | string | null | Promise<MarkdownResolvedImage | string | null>;

/** Companion metadata map keyed by raw `fileId` or `storage://<file-id>`. */
export type MarkdownImageMetadataMap = Record<string, MarkdownResolvedImage | string>;

/** Result of choosing an image from `FilePickerDrawer` or uploading directly to Storage. */
export interface MarkdownImageSelection {
	/** Storage file ID. Always serialized as `storage://<fileId>` so Markdown never embeds signed URLs. */
	fileId?: string;
	/** Explicit `storage://<fileId>` URI or safe non-expiring image URL when `fileId` is omitted. */
	src?: string;
	alt?: string;
	title?: string;
	/** Optional immediate preview (e.g. local blob URL or pre-resolved variants) for instant editor rendering. */
	resolved?: MarkdownResolvedImage;
}

export interface AdaptiveImageProps {
	src: string;
	srcSet?: string;
	sizes?: string;
	width?: number;
	height?: number;
}

const SAFE_STORAGE_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/;

/** Format a Storage file ID into its portable Markdown URI (`storage://<file-id>`). */
export function formatStorageImageUri(fileId: string): string {
	const trimmed = fileId.trim().replace(/^storage:\/\//i, '');
	return `${STORAGE_IMAGE_URI_PREFIX}${trimmed}`;
}

/**
 * Parse a `storage://<file-id>` URI and return the file ID, or `null` when the
 * input is not a valid portable Storage image URI.
 */
export function parseStorageImageUri(uri: string | null | undefined): string | null {
	if (typeof uri !== 'string') return null;
	const trimmed = uri.trim();
	if (!trimmed.toLowerCase().startsWith(STORAGE_IMAGE_URI_PREFIX)) return null;
	const rawId = trimmed.slice(STORAGE_IMAGE_URI_PREFIX.length).trim();
	if (!rawId || rawId.includes('..') || !SAFE_STORAGE_ID.test(rawId)) return null;
	return rawId;
}

/** True when `uri` is a valid `storage://<file-id>` reference. */
export function isStorageImageUri(uri: string | null | undefined): boolean {
	return parseStorageImageUri(uri) !== null;
}

/** Extract all unique `fileId`s referenced as `storage://<file-id>` in a Markdown document. */
export function extractStorageImageIds(markdown: string): string[] {
	if (!markdown) return [];
	const ids = new Set<string>();
	const pattern = /storage:\/\/([A-Za-z0-9][A-Za-z0-9._:/-]*)/gi;
	let match: RegExpExecArray | null;
	while ((match = pattern.exec(markdown)) !== null) {
		const id = parseStorageImageUri(match[0]);
		if (id) ids.add(id);
	}
	return [...ids];
}

/** Validate a display image URL, allowing `https:`, `http:`, `blob:`, `data:image/`, and relative `/` paths. */
export function safeImageUrl(value: string | null | undefined): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	if (/^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml);base64,/i.test(trimmed)) return trimmed;
	if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
	try {
		const protocol = new URL(trimmed).protocol;
		if (protocol === 'https:' || protocol === 'http:' || protocol === 'blob:') return trimmed;
	} catch {
		return null;
	}
	return null;
}

/** Normalize a resolver return value (URL string or resolved object) into a `MarkdownResolvedImage`. */
export function normalizeResolvedImage(
	value: MarkdownResolvedImage | string | null | undefined,
): MarkdownResolvedImage | null {
	if (!value) return null;
	if (typeof value === 'string') {
		const src = safeImageUrl(value);
		return src ? { src } : null;
	}
	const src = safeImageUrl(value.src);
	const variants = (Array.isArray(value.variants) ? value.variants : [])
		.flatMap((variant) => {
			const url = safeImageUrl(variant?.url);
			if (!url) return [];
			if (variant.mimeType && !variant.mimeType.toLowerCase().startsWith('image/')) return [];
			return [{ ...variant, url }];
		})
		.sort((a, b) => (a.width ?? Infinity) - (b.width ?? Infinity));
	const resolvedSrc = src ?? variants[variants.length - 1]?.url ?? null;
	if (!resolvedSrc) return null;
	return {
		...value,
		src: resolvedSrc,
		...(variants.length > 0 ? { variants } : {}),
	};
}

/** Look up a `fileId` in companion image metadata (matches either raw `fileId` or `storage://<fileId>`). */
export function resolveCompanionImage(
	fileId: string,
	metadata?: MarkdownImageMetadataMap,
): MarkdownResolvedImage | null {
	if (!metadata) return null;
	const direct = metadata[fileId] ?? metadata[formatStorageImageUri(fileId)];
	return normalizeResolvedImage(direct);
}

/**
 * Convert resolved image metadata into `<img>` props (`src`, `srcSet`, `sizes`,
 * `width`, `height`) using width-sorted adaptive variants when available.
 */
export function buildAdaptiveImageProps(
	resolved: MarkdownResolvedImage,
	options?: { defaultSizes?: string },
): AdaptiveImageProps | null {
	const normalized = normalizeResolvedImage(resolved);
	if (!normalized) return null;

	const seenWidths = new Set<number>();
	const srcSetEntries: string[] = [];
	for (const variant of normalized.variants ?? []) {
		if (typeof variant.width === 'number' && Number.isInteger(variant.width) && variant.width > 0) {
			if (seenWidths.has(variant.width)) continue;
			seenWidths.add(variant.width);
			srcSetEntries.push(`${variant.url} ${variant.width}w`);
		}
	}

	const srcSet = srcSetEntries.length > 0 ? srcSetEntries.join(', ') : undefined;
	const sizes = srcSet ? (normalized.sizes ?? options?.defaultSizes ?? DEFAULT_IMAGE_SIZES) : undefined;
	const widest = normalized.variants?.[normalized.variants.length - 1];
	const width = normalized.width ?? widest?.width;
	const height = normalized.height ?? widest?.height;

	return {
		src: normalized.src,
		...(srcSet ? { srcSet, sizes } : {}),
		...(typeof width === 'number' && width > 0 ? { width } : {}),
		...(typeof height === 'number' && height > 0 ? { height } : {}),
	};
}

/**
 * Determine the portable Markdown `src` to persist for an image selection.
 * Always produces `storage://<fileId>` when `fileId` is provided so expiring
 * signed URLs are never written into Markdown.
 */
export function resolveImageSelectionUri(selection: MarkdownImageSelection): string | null {
	if (selection.fileId && selection.fileId.trim().length > 0) {
		const uri = formatStorageImageUri(selection.fileId);
		return parseStorageImageUri(uri) ? uri : null;
	}
	if (selection.src) {
		if (isStorageImageUri(selection.src)) return selection.src.trim();
		return safeImageUrl(selection.src);
	}
	return null;
}
