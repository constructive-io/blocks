// Headless `StorageTransport` implementation for `@constructive-io/sheets` over
// the dedicated `storage` API's `_meta` contract (`@constructive-io/data` 2026-07).
//
// Targets ONLY the explicit `SheetsStorageTransport` (never the main `api`
// endpoint and never a guessed hostname).

import {
	abortError,
	createError,
	type ListStorageBucketsInput,
	type ListStorageObjectsInput,
	type SortSpec,
	type StorageBucketSummary,
	type StorageBucketVisibility,
	type StorageObjectSort,
	type StorageObjectStatus,
	type StorageObjectSummary,
	type StorageTransport,
	type TableModel,
	type UploadStorageObjectInput,
} from '@constructive-io/data';

import type { SheetsBackendAdapter } from '../adapter/sheets-adapter';
import type { SheetsStorageTransport } from '../context/sheets-context';
import { downloadUrlSourceOf, fetchDownloadUrls } from './download-urls';
import { planeUpload } from './plane-upload';
import { loadPlaneDetails, loadStorageCatalog, type PlaneDetails } from './storage-catalog';

export interface CreateSheetsStorageTransportOptions {
	/** Explicit storage transport targeting the dedicated `storage` API. */
	storage: SheetsStorageTransport;
	/** Sheets backend adapter (`createPostGraphileAdapter()` or host adapter). */
	adapter: SheetsBackendAdapter;
	/** Optional files table GraphQL type name (or `TableModel.key`) to select a specific storage plane. */
	filesType?: string | null;
	/** Default database ID when a transport call omits `databaseId`. */
	databaseId?: string | null;
	/** Default owner ID for owner-scoped storage planes. */
	ownerId?: string | null;
	/** Default bucket key when uploading without an explicit `bucketKey`. */
	defaultBucketKey?: string | null;
}

function toBucketVisibility(type?: unknown, isPublic?: unknown): StorageBucketVisibility {
	const normalized = typeof type === 'string' ? type.toLowerCase() : null;
	if (normalized === 'public' || normalized === 'private' || normalized === 'temp') return normalized;
	return isPublic === true ? 'public' : 'private';
}

function toObjectStatus(status?: unknown): StorageObjectStatus {
	const normalized = typeof status === 'string' ? status.toLowerCase() : null;
	if (normalized === 'requested' || normalized === 'uploaded' || normalized === 'processed') {
		return normalized;
	}
	return 'uploaded';
}

function asString(value: unknown): string | null {
	return typeof value === 'string' && value.length > 0 ? value : null;
}

function asStringArray(value: unknown): string[] {
	return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function asNumber(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

function fieldName(model: TableModel, candidates: readonly string[]): string | null {
	for (const name of candidates) {
		if (model.columns.some((col) => col.name === name)) return name;
	}
	return null;
}

function toOrderBy(model: TableModel, sort?: StorageObjectSort): SortSpec[] | undefined {
	const direction = sort?.direction ?? 'desc';
	const column = sort?.column ?? 'createdAt';
	const candidates: Record<StorageObjectSort['column'], readonly string[]> = {
		filename: ['filename', 'name', 'key'],
		size: ['size', 'bytes'],
		mimeType: ['mimeType', 'mime_type', 'contentType'],
		createdAt: ['createdAt', 'created_at', 'updatedAt'],
	};
	const matched = fieldName(model, candidates[column]);
	if (!matched) return undefined;
	const col = model.columns.find((c) => c.name === matched);
	if (!col?.sort) return undefined;
	return [{ field: matched, direction }];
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
 * Create a headless `StorageTransport` over `@constructive-io/sheets`'s
 * `_meta`-driven storage catalog on the dedicated `storage` API.
 */
export function createSheetsStorageTransport({
	storage,
	adapter,
	filesType,
	databaseId: defaultDatabaseId,
	ownerId: defaultOwnerId,
	defaultBucketKey,
}: CreateSheetsStorageTransportOptions): StorageTransport {
	const resolvePlaneDetails = async (): Promise<PlaneDetails> => {
		const catalog = await loadStorageCatalog(storage, adapter);
		if (catalog.source !== 'meta' || catalog.planes.length === 0) {
			throw createError.badRequest('The storage service does not expose a `_meta` storage plane.');
		}
		const plane = filesType
			? catalog.planes.find((p) => p.filesType === filesType || p.filesTableKey === filesType)
			: catalog.planes[0];
		if (!plane) {
			throw createError.badRequest(`No storage plane found for files type "${filesType}".`);
		}
		return loadPlaneDetails(storage, adapter, catalog, plane);
	};

	// Lookups made in the same tick (a grid of thumbnails) share one request per 100 ids.
	let pendingUrls: { ids: string[]; urls: Promise<Map<string, string>> } | null = null;
	const batchedDownloadUrl = async (fileId: string): Promise<string | null> => {
		if (!pendingUrls || pendingUrls.ids.length >= 100) {
			const ids: string[] = [];
			const urls = new Promise((resolve) => setTimeout(resolve, 0)).then(async () => {
				if (pendingUrls?.ids === ids) pendingUrls = null;
				const source = downloadUrlSourceOf(storage, await resolvePlaneDetails());
				return source ? fetchDownloadUrls(source, ids) : new Map<string, string>();
			});
			pendingUrls = { ids, urls };
		}
		const batch = pendingUrls;
		batch.ids.push(fileId);
		return (await batch.urls).get(fileId) ?? null;
	};

	return {
		endpoint: storage.endpoint,

		async listBuckets(input?: ListStorageBucketsInput): Promise<StorageBucketSummary[]> {
			if (input?.signal?.aborted) throw abortError('Storage request was cancelled.');
			const details = await resolvePlaneDetails();
			if (!details.buckets) return [];
			const model = details.buckets;
			const databaseId = input?.databaseId ?? defaultDatabaseId ?? null;
			const dbField = databaseId ? fieldName(model, ['databaseId', 'database_id']) : null;
			const where = dbField && databaseId ? { [dbField]: { equalTo: databaseId } } : undefined;
			const keySortField = fieldName(model, ['key', 'name']);
			const keySortCol = keySortField ? model.columns.find((c) => c.name === keySortField) : null;
			const orderBy = keySortCol?.sort ? [{ field: keySortCol.name, direction: 'asc' as const }] : undefined;

			const { rows } = await adapter.listRows(
				{ model, tableName: model.key },
				{
					where,
					orderBy,
					limit: 100,
					relations: 'none',
					includeTotalCount: false,
					signal: input?.signal,
				},
				storage.execute,
			);

			return rows
				.map((row): StorageBucketSummary | null => {
					const id = asString(row.id) ?? asString(row[model.primaryKey[0] ?? 'id']);
					if (!id) return null;
					const key = asString(row.key) ?? asString(row.name) ?? id;
					const isPublic = row.isPublic === true || row.is_public === true;
					return {
						id,
						key,
						name: asString(row.name),
						visibility: toBucketVisibility(row.type, isPublic),
						isPublic,
						allowCustomKeys: Boolean(row.allowCustomKeys ?? row.allow_custom_keys),
						allowedMimeTypes: asStringArray(row.allowedMimeTypes ?? row.allowed_mime_types),
						maxFileSize: asNumber(row.maxFileSize ?? row.max_file_size),
						allowedOrigins: asStringArray(row.allowedOrigins ?? row.allowed_origins),
						description: asString(row.description),
						createdAt: asString(row.createdAt ?? row.created_at) ?? undefined,
					};
				})
				.filter((bucket): bucket is StorageBucketSummary => bucket !== null);
		},

		async listObjects(input: ListStorageObjectsInput): Promise<StorageObjectSummary[]> {
			if (input.signal?.aborted) throw abortError('Storage request was cancelled.');
			const details = await resolvePlaneDetails();
			if (!details.files) return [];
			const model = details.files;
			const where: Record<string, unknown> = {};
			const bucketField = fieldName(model, ['bucketId', 'bucket_id']);
			if (bucketField && input.bucketId) {
				where[bucketField] = { equalTo: input.bucketId };
			}
			const databaseId = input.databaseId ?? defaultDatabaseId ?? null;
			const dbField = databaseId ? fieldName(model, ['databaseId', 'database_id']) : null;
			if (dbField && databaseId) {
				where[dbField] = { equalTo: databaseId };
			}
			const trimmedQuery = input.query?.trim();
			let filteredServerSide = false;
			if (trimmedQuery) {
				const searchFields = [
					fieldName(model, ['filename', 'name']),
					fieldName(model, ['key']),
				].filter((name): name is string => Boolean(name));
				const searchable = searchFields.filter((name) => {
					const col = model.columns.find((c) => c.name === name);
					return Boolean(col?.filter?.operators.some((op) => op.name === 'includesInsensitive'));
				});
				const supportsOr = Boolean(model.operations.list?.logicalOperators.includes('or'));
				if (searchable.length > 1 && supportsOr) {
					where.or = searchable.map((name) => ({ [name]: { includesInsensitive: trimmedQuery } }));
					filteredServerSide = true;
				} else if (searchable.length > 0) {
					where[searchable[0]!] = { includesInsensitive: trimmedQuery };
					filteredServerSide = true;
				}
			}

			const { rows } = await adapter.listRows(
				{ model, tableName: model.key },
				{
					where: Object.keys(where).length > 0 ? where : undefined,
					orderBy: toOrderBy(model, input.sort),
					limit: input.limit ?? 200,
					relations: 'none',
					includeTotalCount: false,
					signal: input.signal,
				},
				storage.execute,
			);

			const mapped = rows
				.map((row): StorageObjectSummary | null => {
					const id = asString(row.id) ?? asString(row[model.primaryKey[0] ?? 'id']);
					if (!id) return null;
					const key = asString(row.key) ?? id;
					const createdAt = asString(row.createdAt ?? row.created_at) ?? new Date().toISOString();
					return {
						id,
						bucketId: asString(row.bucketId ?? row.bucket_id) ?? input.bucketId,
						key,
						filename: asString(row.filename ?? row.name),
						mimeType: asString(row.mimeType ?? row.mime_type ?? row.contentType) ?? 'application/octet-stream',
						size: asNumber(row.size ?? row.bytes) ?? 0,
						status: toObjectStatus(row.status),
						isPublic: row.isPublic === true || row.is_public === true,
						createdAt,
						updatedAt: asString(row.updatedAt ?? row.updated_at) ?? createdAt,
					};
				})
				.filter((obj): obj is StorageObjectSummary => obj !== null);

			return filteredServerSide ? mapped : filterObjectsByQuery(mapped, input.query);
		},

		async uploadObject(input: UploadStorageObjectInput) {
			const details = await resolvePlaneDetails();
			const uploader = planeUpload(storage, adapter, details, {
				databaseId: input.databaseId ?? defaultDatabaseId ?? null,
				choices: {
					filesType: details.plane.filesType,
					defaultFilesType: null,
					bucketKey: input.bucketKey ?? defaultBucketKey ?? null,
					ownerId: defaultOwnerId ?? null,
					isPublic: input.isPublic ?? false,
				},
				ownerField: null,
			});
			if (uploader.status !== 'ready') {
				throw createError.badRequest(uploader.reason);
			}
			return uploader.send(input.file, {
				onProgress: input.onProgress,
				signal: input.signal,
			});
		},

		async getDownloadUrl(fileId: string, signal?: AbortSignal): Promise<string | null> {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			// A cancellable lookup sends its own request.
			if (!signal) return batchedDownloadUrl(fileId);
			const details = await resolvePlaneDetails();
			const source = downloadUrlSourceOf(storage, details);
			if (!source) return null;
			const urls = await fetchDownloadUrls(source, [fileId], signal);
			return urls.get(fileId) ?? null;
		},

		async deleteObject(fileId: string, signal?: AbortSignal): Promise<void> {
			if (signal?.aborted) throw abortError('Storage request was cancelled.');
			const details = await resolvePlaneDetails();
			if (!details.files) {
				throw createError.badRequest('Storage service files table model is unavailable for delete.');
			}
			await adapter.deleteRow(
				{ model: details.files, tableName: details.files.key },
				fileId,
				storage.execute,
			);
		},
	};
}
