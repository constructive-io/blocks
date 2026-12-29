import { isSignedStorageUrl, type StorageFileProjection, type StorageTransport } from '@constructive-io/data';
import type { StorageObject } from '@constructive-io/ui/storage';

import { readAvatarRef, resolveImageUrls, toError } from './avatar-ref';

const DEFAULT_PREVIEW_WIDTH = 192;

/**
 * What the field stores. `fileId` never expires, works for private buckets and
 * resolves to a thumbnail when read. `url` is the file's permanent address, for
 * columns other code reads as a link; it needs a public bucket.
 */
export type AvatarValueFormat = 'fileId' | 'url';

export interface ConstructiveAvatarUploadOptions {
	/** Transport for the dedicated `storage` API, e.g. `createSdkStorageTransport` from `@constructive-io/ui/connected`. */
	transport: StorageTransport;
	databaseId: string;
	/** Bucket uploads go to. Default: the default bucket chosen by `isPublic`. */
	bucketKey?: string;
	/** Which default bucket to use when no `bucketKey` is set. Default true. */
	isPublic?: boolean;
	/** Default `fileId`. */
	valueFormat?: AvatarValueFormat;
	/** Width of the preview, in device pixels. Default 192. */
	previewWidth?: number;
	/** How long to wait for the server to confirm a new file, when its URL or projection is stored. Default 120 000 ms. */
	confirmTimeoutMs?: number;
	/** Called when a stored avatar cannot be resolved. Upload errors show in the field. */
	onError?: (error: Error) => void;
}

/** What the field stores for a file, with the projection an image or upload column stores. */
export interface StoredAvatar {
	url: string;
	file: StorageFileProjection;
}

export interface StoreAvatarOptions {
	/** Wait until the server has confirmed the file. Image and upload columns refuse a projection before that. */
	untilConfirmed?: boolean;
}

export interface ConstructiveAvatarUploadAdapter {
	readonly transport: StorageTransport;
	readonly databaseId: string;
	readonly bucketKey?: string;
	/** Upload a new file. */
	upload(file: File, options?: StoreAvatarOptions): Promise<StoredAvatar>;
	/** Use a file that is already in storage. */
	select(object: StorageObject, options?: StoreAvatarOptions): Promise<StoredAvatar>;
	/** Turn a stored value into an image URL. */
	resolveUrl(value: string): string | null | Promise<string | null>;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Wires `AvatarUploadField` to the Storage API. Create it once, outside render or memoized. */
export function createConstructiveAvatarUploadAdapter({
	transport,
	databaseId,
	bucketKey,
	isPublic = true,
	valueFormat = 'fileId',
	previewWidth = DEFAULT_PREVIEW_WIDTH,
	confirmTimeoutMs = 120_000,
	onError,
}: ConstructiveAvatarUploadOptions): ConstructiveAvatarUploadAdapter {
	// The server hands out no URL until it has confirmed an upload, so new files are shown from the page.
	const localPreviews = new Map<string, string>();

	async function confirmedUrl(fileId: string): Promise<string> {
		const started = Date.now();
		for (let delay = 1_000; ; delay = Math.min(delay * 2, 8_000)) {
			const url = await transport.getDownloadUrl(fileId);
			if (url) return url;
			if (Date.now() - started + delay > confirmTimeoutMs) {
				throw new Error('The file is still being processed. Try again in a moment.');
			}
			await wait(delay);
		}
	}

	async function store(file: StorageFileProjection, untilConfirmed: boolean): Promise<StoredAvatar> {
		const url = untilConfirmed || valueFormat === 'url' ? await confirmedUrl(file.id) : null;
		if (valueFormat === 'fileId') return { url: file.id, file };
		if (!url || isSignedStorageUrl(url)) {
			throw new Error('This avatar is stored as a link, so it needs a public bucket.');
		}
		return { url, file };
	}

	return {
		transport,
		databaseId,
		bucketKey,

		async upload(file, { untilConfirmed = false } = {}) {
			const payload = await transport.uploadObject({
				databaseId,
				file,
				...(bucketKey ? { bucketKey } : { isPublic }),
			});
			const stored = await store(payload.file, untilConfirmed);
			if (valueFormat === 'fileId' && !localPreviews.has(stored.url)) {
				localPreviews.set(stored.url, URL.createObjectURL(file));
			}
			return stored;
		},

		select: (object, { untilConfirmed = false } = {}) =>
			store({
				id: object.id,
				key: object.key,
				bucket_id: object.bucketId,
				mime: object.mimeType,
				size: object.size,
				...(object.filename ? { filename: object.filename } : {}),
			}, untilConfirmed),

		resolveUrl(value) {
			const ref = readAvatarRef(value);
			if (!ref) return null;
			if ('url' in ref) return ref.url;
			const { fileId } = ref;
			const local = localPreviews.get(fileId);
			if (local) return local;
			return resolveImageUrls(transport, [fileId], previewWidth).then(
				(urls) => urls.get(fileId) ?? null,
				(error: unknown) => {
					onError?.(toError(error));
					return null;
				},
			);
		},
	};
}
