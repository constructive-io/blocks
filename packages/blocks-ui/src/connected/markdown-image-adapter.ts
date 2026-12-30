import type {
	StorageFileProjection,
	StorageResolvedImage,
	StorageTransport,
} from '@constructive-io/data';
import type { StorageObject } from '@constructive-io/ui/storage';

import { toError } from './avatar-ref';

export interface ConstructiveMarkdownImageOptions {
	/** Transport for the dedicated `storage` API, e.g. `createSdkStorageTransport` from `@constructive-io/ui/connected`. */
	transport: StorageTransport;
	databaseId: string;
	/** Bucket uploads go to. Default: the default bucket chosen by `isPublic`. */
	bucketKey?: string;
	/** Which default bucket to use when no `bucketKey` is set. Default true. */
	isPublic?: boolean;
	/** Optional companion image metadata map (keyed by `fileId` or `storage://<fileId>`) checked before querying Storage. */
	metadata?: Record<string, StorageResolvedImage | string>;
	/** Called when resolving a `storage://<file-id>` image fails. */
	onError?: (error: Error) => void;
}

/** Portable Storage-backed image reference returned by upload or file picker selection. */
export interface StoredMarkdownImage {
	fileId: string;
	storageUri: string;
	alt?: string;
	file: StorageFileProjection;
	resolved?: StorageResolvedImage;
}

export interface ConstructiveMarkdownImageAdapter {
	readonly transport: StorageTransport;
	readonly databaseId: string;
	readonly bucketKey?: string;
	/** Upload an image file directly to the dedicated Storage API and return a portable `storage://<fileId>` reference. */
	upload(file: File): Promise<StoredMarkdownImage>;
	/** Turn an existing Storage object picked from `FilePickerDrawer` into a portable `storage://<fileId>` reference. */
	select(object: StorageObject): Promise<StoredMarkdownImage>;
	/** Resolve a `fileId` into display URL + adaptive `variants` (from companion metadata, local preview, or Storage API). */
	resolveImage(
		fileId: string,
		options?: { signal?: AbortSignal },
	): StorageResolvedImage | null | Promise<StorageResolvedImage | null>;
	/** Revoke any local `blob:` preview URLs created during uploads. */
	dispose(): void;
}

function normalizeMetadataEntry(entry: StorageResolvedImage | string | undefined): StorageResolvedImage | null {
	if (!entry) return null;
	if (typeof entry === 'string') return entry.trim() ? { src: entry.trim() } : null;
	return entry.src ? entry : null;
}

function stripExtension(name: string | null | undefined): string | undefined {
	if (!name) return undefined;
	const cleaned = name.replace(/\.[^.]+$/, '').trim();
	return cleaned || undefined;
}

/**
 * Wires Markdown image insertion and `storage://<file-id>` resolution to the
 * dedicated Constructive `storage` API. Create once, outside render or memoized.
 */
export function createConstructiveMarkdownImageAdapter({
	transport,
	databaseId,
	bucketKey,
	isPublic = true,
	metadata,
	onError,
}: ConstructiveMarkdownImageOptions): ConstructiveMarkdownImageAdapter {
	const localPreviews = new Map<string, StorageResolvedImage>();
	const resolvedCache = new Map<string, StorageResolvedImage>();
	const inFlight = new Map<string, Promise<StorageResolvedImage | null>>();
	const objectUrls = new Set<string>();

	async function fetchFromStorage(fileId: string, signal?: AbortSignal): Promise<StorageResolvedImage | null> {
		if (transport.getImageVariants) {
			const map = await transport.getImageVariants([fileId], { signal });
			return map.get(fileId) ?? null;
		}
		if (transport.getImageUrls) {
			const map = await transport.getImageUrls([fileId], { signal });
			const url = map.get(fileId);
			return url ? { src: url } : null;
		}
		const url = await transport.getDownloadUrl(fileId, signal);
		return url ? { src: url } : null;
	}

	return {
		transport,
		databaseId,
		bucketKey,

		async upload(file) {
			const payload = await transport.uploadObject({
				databaseId,
				file,
				...(bucketKey ? { bucketKey } : { isPublic }),
			});
			const fileId = payload.file.id;
			let resolved: StorageResolvedImage | undefined = localPreviews.get(fileId);
			if (!resolved && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
				const blobUrl = URL.createObjectURL(file);
				objectUrls.add(blobUrl);
				resolved = {
					src: blobUrl,
					filename: file.name,
					mimeType: file.type || undefined,
				};
				localPreviews.set(fileId, resolved);
			}
			return {
				fileId,
				storageUri: `storage://${fileId}`,
				alt: stripExtension(file.name),
				file: payload.file,
				...(resolved ? { resolved } : {}),
			};
		},

		async select(object) {
			const file: StorageFileProjection = {
				id: object.id,
				key: object.key,
				bucket_id: object.bucketId,
				mime: object.mimeType,
				size: object.size,
				...(object.filename ? { filename: object.filename } : {}),
			};
			let resolved: StorageResolvedImage | undefined =
				resolvedCache.get(object.id) ??
				localPreviews.get(object.id) ??
				normalizeMetadataEntry(metadata?.[object.id] ?? metadata?.[`storage://${object.id}`]) ??
				undefined;
			if (!resolved && object.downloadUrl) {
				resolved = {
					src: object.downloadUrl,
					filename: object.filename ?? undefined,
					mimeType: object.mimeType,
				};
			}
			return {
				fileId: object.id,
				storageUri: `storage://${object.id}`,
				alt: stripExtension(object.filename ?? object.key),
				file,
				...(resolved ? { resolved } : {}),
			};
		},

		resolveImage(fileId, options) {
			const fromMeta = normalizeMetadataEntry(metadata?.[fileId] ?? metadata?.[`storage://${fileId}`]);
			if (fromMeta) return fromMeta;

			const cached = resolvedCache.get(fileId);
			if (cached) return cached;

			const local = localPreviews.get(fileId);
			if (local) return local;

			const existing = inFlight.get(fileId);
			if (existing) return existing;

			const request = fetchFromStorage(fileId, options?.signal)
				.then((result) => {
					if (result) resolvedCache.set(fileId, result);
					return result;
				})
				.catch((error: unknown) => {
					if ((error as { name?: string })?.name !== 'AbortError') {
						onError?.(toError(error));
					}
					return null;
				})
				.finally(() => {
					inFlight.delete(fileId);
				});

			inFlight.set(fileId, request);
			return request;
		},

		dispose() {
			if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
				for (const url of objectUrls) URL.revokeObjectURL(url);
			}
			objectUrls.clear();
			localPreviews.clear();
		},
	};
}
