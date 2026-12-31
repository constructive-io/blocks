import {
	abortError,
	readUploadPayload,
	transferStorageFile,
	type ListStorageBucketsInput,
	type ListStorageObjectsInput,
	type StorageBucketSummary,
	type StorageBucketVisibility,
	type StorageImageUrlOptions,
	type StorageImageVariant,
	type StorageImageVariantsOptions,
	type StorageObjectSort,
	type StorageObjectStatus,
	type StorageObjectSummary,
	type StoragePutFn,
	type StorageResolvedImage,
	type StorageTransport,
	type UploadStorageObjectInput,
} from '@constructive-io/data';
import { storage as storageSdk } from '@constructive-io/react';

export interface CreateSdkStorageTransportOptions {
	/** Generated `@constructive-io/react` storage ORM client targeting the dedicated `storage` API. */
	client: storageSdk.OrmClientInstance;
	/** Default database ID when a transport call omits `databaseId`. */
	databaseId?: string | null;
	/** Optional explicit storage API endpoint URL for diagnostics/inspection. */
	endpoint?: string;
	/** Optional host PUT override (e.g. desktop proxy); defaults to XHR with progress + abort. */
	put?: StoragePutFn;
}

function toBucketVisibility(type?: string | null, isPublic?: boolean | null): StorageBucketVisibility {
	if (type === 'public' || type === 'private' || type === 'temp') return type;
	return isPublic ? 'public' : 'private';
}

function toObjectStatus(status?: string | null): StorageObjectStatus {
	if (status === 'requested' || status === 'uploaded' || status === 'processed') {
		return status;
	}
	return 'uploaded';
}

function toFileOrderBy(sort?: StorageObjectSort): storageSdk.FileOrderBy[] {
	const column = sort?.column ?? 'createdAt';
	const dir = (sort?.direction ?? 'desc') === 'asc' ? 'ASC' : 'DESC';
	switch (column) {
		case 'filename':
			return [`FILENAME_${dir}` as storageSdk.FileOrderBy];
		case 'size':
			return [`SIZE_${dir}` as storageSdk.FileOrderBy];
		case 'mimeType':
			return [`MIME_TYPE_${dir}` as storageSdk.FileOrderBy];
		case 'createdAt':
		default:
			return [`CREATED_AT_${dir}` as storageSdk.FileOrderBy];
	}
}

function filterObjectsByQuery(objects: StorageObjectSummary[], query?: string): StorageObjectSummary[] {
	const normalized = query?.trim().toLowerCase();
	if (!normalized) return objects;
	return objects.filter((obj) => {
		const haystack = `${obj.filename ?? ''} ${obj.key} ${obj.mimeType ?? ''}`.toLowerCase();
		return haystack.includes(normalized);
	});
}

/**
 * Create a headless `StorageTransport` backed by `@constructive-io/react`'s
 * generated `storage` SDK client (fixed storage schema on the dedicated `storage` API).
 *
 * Uses `@constructive-io/data`'s `transferStorageFile` for SHA-256 hashing,
 * presigned PUT with real XHR upload progress, `AbortSignal` cancellation,
 * and automatic one-time renewal of expired presigned URLs.
 */
export function createSdkStorageTransport({
	client,
	databaseId: defaultDatabaseId,
	endpoint,
	put,
}: CreateSdkStorageTransportOptions): StorageTransport {
	const resolveDatabaseId = (databaseId?: string | null): string => {
		const resolved = databaseId ?? defaultDatabaseId ?? '';
		if (!resolved) {
			throw new Error('Storage transport requires a `databaseId`.');
		}
		return resolved;
	};

	return {
		endpoint,

		async listBuckets(input?: ListStorageBucketsInput): Promise<StorageBucketSummary[]> {
			if (input?.signal?.aborted) throw abortError('Storage request was cancelled.');
			const databaseId = resolveDatabaseId(input?.databaseId);
			const result = await client.bucket
				.findMany({
					select: {
						id: true,
						key: true,
						type: true,
						isPublic: true,
						allowCustomKeys: true,
						allowedMimeTypes: true,
						maxFileSize: true,
						allowedOrigins: true,
						description: true,
						createdAt: true,
					},
					where: { databaseId: { equalTo: databaseId } },
					orderBy: ['KEY_ASC'],
					first: 100,
				})
				.unwrap();
			if (input?.signal?.aborted) throw abortError('Storage request was cancelled.');
			const nodes = result?.buckets?.nodes ?? [];
			return nodes.map((bucket) => ({
				id: bucket.id,
				key: bucket.key ?? bucket.id,
				visibility: toBucketVisibility(bucket.type, bucket.isPublic),
				isPublic: Boolean(bucket.isPublic),
				allowCustomKeys: Boolean(bucket.allowCustomKeys),
				allowedMimeTypes: Array.isArray(bucket.allowedMimeTypes)
					? bucket.allowedMimeTypes.filter((v): v is string => typeof v === 'string')
					: [],
				maxFileSize: bucket.maxFileSize != null ? Number(bucket.maxFileSize) : null,
				allowedOrigins: Array.isArray(bucket.allowedOrigins)
					? bucket.allowedOrigins.filter((v): v is string => typeof v === 'string')
					: [],
				description: bucket.description ?? null,
				createdAt: bucket.createdAt ?? undefined,
			}));
		},

		async listObjects(input: ListStorageObjectsInput): Promise<StorageObjectSummary[]> {
			if (input.signal?.aborted) throw abortError('Storage request was cancelled.');
			const databaseId = resolveDatabaseId(input.databaseId);
			const result = await client.file
				.findMany({
					select: {
						id: true,
						bucketId: true,
						key: true,
						filename: true,
						mimeType: true,
						size: true,
						status: true,
						isPublic: true,
						createdAt: true,
						updatedAt: true,
					},
					where: {
						databaseId: { equalTo: databaseId },
						bucketId: { equalTo: input.bucketId },
					},
					orderBy: toFileOrderBy(input.sort),
					first: input.limit ?? 200,
				})
				.unwrap();
			if (input.signal?.aborted) throw abortError('Storage request was cancelled.');
			const nodes = result?.files?.nodes ?? [];
			const mapped: StorageObjectSummary[] = nodes.map((file) => ({
				id: file.id,
				bucketId: file.bucketId ?? input.bucketId,
				key: file.key ?? file.id,
				filename: file.filename ?? null,
				mimeType: file.mimeType ?? 'application/octet-stream',
				size: file.size != null ? Number(file.size) : 0,
				status: toObjectStatus(file.status),
				isPublic: Boolean(file.isPublic),
				createdAt: file.createdAt ?? new Date().toISOString(),
				updatedAt: file.updatedAt ?? file.createdAt ?? new Date().toISOString(),
			}));
			return filterObjectsByQuery(mapped, input.query);
		},

		async uploadObject(input: UploadStorageObjectInput) {
			const databaseId = resolveDatabaseId(input.databaseId);
			return transferStorageFile(
				input.file,
				{
					put,
					request: async (req, signal) => {
						if (signal?.aborted) throw abortError();
						const response = await client.mutation
							.uploadFile(
								{
									input: {
										databaseId,
										bucketKey: input.bucketKey ?? undefined,
										contentHash: req.contentHash,
										contentType: req.contentType,
										filename: req.filename,
										size: req.size,
										...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
									},
								},
								{
									select: {
										fileId: true,
										key: true,
										uploadUrl: true,
										uploadHeaders: true,
										deduplicated: true,
										expiresAt: true,
										file: true,
									},
								},
							)
							.unwrap();
						const raw = response?.uploadFile;
						if (raw && !raw.file && raw.fileId && raw.key) {
							return readUploadPayload({
								...raw,
								file: {
									id: raw.fileId,
									key: raw.key,
									mime: req.contentType,
									size: req.size,
									filename: req.filename,
								},
							});
						}
						return readUploadPayload(raw);
					},
				},
				{
					onProgress: input.onProgress,
					onStatus: input.onStatus,
					signal: input.signal,
				},
			);
		},

		async getDownloadUrl(fileId: string, signal?: AbortSignal): Promise<string | null> {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			const result = await client.file
				.findOne({
					id: fileId,
					select: {
						id: true,
						downloadUrl: { args: {} },
					},
				})
				.unwrap();
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			const url = result?.file?.downloadUrl;
			return typeof url === 'string' && url.length > 0 ? url : null;
		},

		async getImageUrls(fileIds: readonly string[], { width, signal }: StorageImageUrlOptions = {}) {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			const urls = new Map<string, string>();
			if (fileIds.length === 0) return urls;
			const result = await client.file
				.findMany({
					select: {
						id: true,
						downloadUrl: { args: {} },
						uploadUrl: { args: { width } },
					},
					where: { id: { in: [...fileIds] } },
					first: fileIds.length,
				})
				.unwrap();
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			for (const file of result?.files?.nodes ?? []) {
				// `uploadUrl` stays null until processing has filled the file's `upload` column.
				const url = file.uploadUrl || file.downloadUrl;
				if (url) urls.set(file.id, url);
			}
			return urls;
		},

		async getImageVariants(fileIds: readonly string[], { signal }: StorageImageVariantsOptions = {}) {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			const images = new Map<string, StorageResolvedImage>();
			const uniqueIds = [...new Set(fileIds)];
			if (uniqueIds.length === 0) return images;
			const result = await client.file
				.findMany({
					select: {
						id: true,
						filename: true,
						mimeType: true,
						downloadUrl: { args: {} },
						uploadVersions: {
							select: {
								url: true,
								width: true,
								height: true,
								format: true,
								name: true,
								size: true,
							},
						},
					},
					where: { id: { in: uniqueIds } },
					first: uniqueIds.length,
				})
				.unwrap();
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			for (const file of result?.files?.nodes ?? []) {
				const rawVersions = Array.isArray(file.uploadVersions) ? file.uploadVersions : [];
				const variants: StorageImageVariant[] = rawVersions
					.filter((v): v is NonNullable<typeof v> & { url: string } => Boolean(v && typeof v.url === 'string' && v.url.length > 0))
					.map((v) => ({
						url: v.url,
						...(typeof v.width === 'number' && v.width > 0 ? { width: v.width } : {}),
						...(typeof v.height === 'number' && v.height > 0 ? { height: v.height } : {}),
						...(typeof v.format === 'string' && v.format ? { format: v.format } : {}),
						...(typeof v.name === 'string' && v.name ? { name: v.name } : {}),
						...(typeof v.size === 'number' && v.size >= 0 ? { size: v.size } : {}),
					}))
					.sort((a, b) => (a.width ?? Infinity) - (b.width ?? Infinity));
				const src = file.downloadUrl || variants[variants.length - 1]?.url;
				if (!src) continue;
				const widest = variants[variants.length - 1];
				images.set(file.id, {
					src,
					...(variants.length > 0 ? { variants } : {}),
					...(widest?.width ? { width: widest.width } : {}),
					...(widest?.height ? { height: widest.height } : {}),
					...(file.filename ? { filename: file.filename } : {}),
					...(file.mimeType ? { mimeType: file.mimeType } : {}),
				});
			}
			return images;
		},

		async deleteObject(fileId: string, signal?: AbortSignal): Promise<void> {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			await client.file
				.delete({
					where: { id: fileId },
					select: { id: true },
				})
				.unwrap();
		},
	};
}
