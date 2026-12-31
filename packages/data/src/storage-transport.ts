// Shared headless storage transport and presigned upload protocol for
// Constructive's dedicated `storage` API.
//
// Used by both `@constructive-io/ui` (`ConstructiveStorageBrowser`,
// `StorageFilePicker`) and `@constructive-io/sheets` (file cell uploads,
// bucket browsing, download URLs). Targets an explicit storage transport
// (never derived or guessed from another API hostname).

import { createError } from './error-handler';

// ============================================================================
// Upload progress & PUT transport primitives
// ============================================================================

/** Bytes of an upload sent so far. */
export interface StorageUploadProgress {
	loaded: number;
	total: number;
	percentage: number;
}

export interface StoragePutOptions {
	/** Exactly the headers the upload payload names. The URL is signed over them. */
	headers: Record<string, string>;
	onProgress?: (progress: StorageUploadProgress) => void;
	signal?: AbortSignal;
}

/** The answer to a presigned PUT, whatever its HTTP status. */
export interface StoragePutResponse {
	status: number;
	statusText?: string;
	body: string;
}

/**
 * Sends a file's bytes to its presigned URL. Resolves with the answer, whatever
 * its status. Rejects only when no answer came: a network failure, or an abort
 * (with an error named `AbortError`).
 */
export type StoragePutFn = (url: string, body: Blob, options: StoragePutOptions) => Promise<StoragePutResponse>;

// ============================================================================
// Upload payload & file projection
// ============================================================================

/**
 * The file projection the upload mutation returns: what an image or upload
 * column stores. The server may add keys (image `versions`); they are kept as returned.
 */
export interface StorageFileProjection {
	id: string;
	key: string;
	bucket_id?: string;
	mime?: string;
	size?: number;
	filename?: string;
}

/** The upload mutation's answer, normalized. */
export interface StorageUploadPayload {
	uploadUrl: string | null;
	/** Headers the PUT must send unchanged, or null on a server that does not return them. */
	uploadHeaders: Record<string, string> | null;
	fileId: string;
	key: string;
	deduplicated: boolean;
	/** When the upload URL expires (ISO time), or null. */
	expiresAt: string | null;
	file: StorageFileProjection;
}

/** Payload fields the client selects when the payload type has them. */
export const UPLOAD_PAYLOAD_FIELDS = ['uploadUrl', 'uploadHeaders', 'fileId', 'key', 'deduplicated', 'expiresAt', 'file'] as const;

function headersOf(value: unknown): Record<string, string> | null {
	let parsed = value;
	if (typeof parsed === 'string') {
		try {
			parsed = JSON.parse(parsed) as unknown;
		} catch {
			return null;
		}
	}
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
	const entries = Object.entries(parsed as Record<string, unknown>);
	if (!entries.every(([, header]) => typeof header === 'string')) return null;
	return Object.fromEntries(entries) as Record<string, string>;
}

function isFileProjection(value: Record<string, unknown>): value is Record<string, unknown> & StorageFileProjection {
	return typeof value.id === 'string' && typeof value.key === 'string';
}

function projectionOf(value: unknown): StorageFileProjection | null {
	let parsed = value;
	if (typeof parsed === 'string') {
		try {
			parsed = JSON.parse(parsed) as unknown;
		} catch {
			return null;
		}
	}
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
	const projection = parsed as Record<string, unknown>;
	return isFileProjection(projection) ? projection : null;
}

// ============================================================================
// Unfinished uploads
// ============================================================================

/**
 * The file row the storage service created for an upload that did not finish
 * (a refused or blocked PUT, a cancel, an answer without an upload URL).
 */
export interface UnfinishedStorageUpload {
	/** Id of the files table row. */
	fileId: string;
	/** GraphQL type name of the files table, or null when the upload path does not know it. */
	filesType: string | null;
	/** `TableModel.key` of the files table, or null when the upload path does not know it. */
	filesTableKey: string | null;
}

const UNFINISHED_UPLOAD = 'unfinishedUpload';

/** The file row an upload error left on the storage service, or null when the server issued none. */
export function unfinishedUploadOf(error: unknown): UnfinishedStorageUpload | null {
	const value = error && typeof error === 'object' ? (error as Record<string, unknown>)[UNFINISHED_UPLOAD] : null;
	return value && typeof value === 'object' ? (value as UnfinishedStorageUpload) : null;
}

/**
 * Record on `error` the file row its upload left. An id already recorded is kept
 * (it is the newest one); a files table is filled in when the error has none. An
 * error without a file id is returned unchanged.
 */
export function withUnfinishedUpload(error: unknown, upload: Partial<UnfinishedStorageUpload>): unknown {
	if (!error || typeof error !== 'object') return error;
	const recorded = unfinishedUploadOf(error);
	const fileId = recorded?.fileId ?? upload.fileId;
	if (!fileId) return error;
	const value: UnfinishedStorageUpload = {
		fileId,
		filesType: recorded?.filesType ?? upload.filesType ?? null,
		filesTableKey: recorded?.filesTableKey ?? upload.filesTableKey ?? null,
	};
	Object.defineProperty(error, UNFINISHED_UPLOAD, { value, enumerable: false, configurable: true, writable: true });
	return error;
}

/** Normalize a raw upload payload. Throws when it cannot be used. */
export function readUploadPayload(raw: unknown): StorageUploadPayload {
	if (!raw || typeof raw !== 'object') {
		throw createError.badRequest('Upload failed: the storage service returned no answer.');
	}
	const payload = raw as Record<string, unknown>;
	const file = projectionOf(payload.file);
	if (!file) {
		throw createError.badRequest('Upload failed: the server returned an invalid file projection.');
	}
	const deduplicated = payload.deduplicated === true;
	const uploadUrl = typeof payload.uploadUrl === 'string' && payload.uploadUrl ? payload.uploadUrl : null;
	if (!deduplicated && !uploadUrl) {
		throw withUnfinishedUpload(createError.badRequest('Upload failed: the server returned no uploadUrl for a new file.'), {
			fileId: typeof payload.fileId === 'string' ? payload.fileId : file.id,
		});
	}
	return {
		uploadUrl,
		uploadHeaders: headersOf(payload.uploadHeaders),
		fileId: typeof payload.fileId === 'string' ? payload.fileId : file.id,
		key: typeof payload.key === 'string' ? payload.key : file.key,
		deduplicated,
		expiresAt: typeof payload.expiresAt === 'string' ? payload.expiresAt : null,
		file,
	};
}

// ============================================================================
// SHA-256 (Web Crypto)
// ============================================================================

/** Largest file the browser hashes via Web Crypto (non-streaming digest). */
export const MAX_HASHED_FILE_BYTES = 512 * 1024 * 1024;

function hex(digest: ArrayBuffer): string {
	const bytes = new Uint8Array(digest);
	let out = '';
	for (let i = 0; i < bytes.length; i++) out += bytes[i]!.toString(16).padStart(2, '0');
	return out;
}

function requireSubtle(): SubtleCrypto {
	if (!globalThis.crypto?.subtle) {
		throw createError.badRequest('This browser cannot hash files (Web Crypto is unavailable), so it cannot upload them.');
	}
	return globalThis.crypto.subtle;
}

/** Lowercase hex SHA-256 of an already-read buffer (64 chars, as the server expects). */
export async function sha256HexFromBuffer(buffer: ArrayBuffer): Promise<string> {
	return hex(await requireSubtle().digest('SHA-256', buffer));
}

function readBytes(file: Blob): Promise<ArrayBuffer> {
	if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as ArrayBuffer);
		reader.onerror = () => reject(reader.error ?? new Error('The file could not be read.'));
		reader.readAsArrayBuffer(file);
	});
}

/** Lowercase hex SHA-256 of a file. Refuses files above {@link MAX_HASHED_FILE_BYTES}. */
export async function sha256HexOfFile(file: Blob): Promise<string> {
	if (file.size > MAX_HASHED_FILE_BYTES) {
		throw createError.badRequest(
			`This file is too large to upload from the browser (the limit is ${MAX_HASHED_FILE_BYTES / (1024 * 1024)} MB).`,
		);
	}
	const subtle = requireSubtle();
	return hex(await subtle.digest('SHA-256', await readBytes(file)));
}

// ============================================================================
// Presigned PUT (XHR with real progress + AbortSignal, fetch fallback)
// ============================================================================

/** Header a checksum-bound presigned PUT carries (base64 of the raw digest). */
export const CHECKSUM_SHA256_HEADER = 'x-amz-checksum-sha256';
/** Header a row-bound presigned PUT carries (the file row id). */
export const UPLOAD_ID_HEADER = 'x-amz-meta-upload-id';

/** Hex SHA-256 to base64 of the raw digest, the encoding `x-amz-checksum-sha256` carries. */
export function sha256HexToBase64(contentHash: string): string {
	const pairs = contentHash.match(/.{2}/g) ?? [];
	let binary = '';
	for (const pair of pairs) binary += String.fromCharCode(parseInt(pair, 16));
	return btoa(binary);
}

/** Headers for a server that signs the checksum and row id without returning `uploadHeaders`. */
export function fallbackPutHeaders(contentType: string, contentHash?: string, uploadId?: string): Record<string, string> {
	return {
		'Content-Type': contentType,
		...(contentHash ? { [CHECKSUM_SHA256_HEADER]: sha256HexToBase64(contentHash) } : {}),
		...(uploadId ? { [UPLOAD_ID_HEADER]: uploadId } : {}),
	};
}

export const STORAGE_UPLOAD_BLOCKED_MESSAGE =
	"Upload failed: file storage didn't accept uploads from this site, or the connection dropped. If it keeps failing, ask an admin to allow this site in the storage settings.";

const PUT_RESPONSE = 'putResponse';

function putRejected(status: number, statusText: string, body: string) {
	const error = createError.badRequest(`Upload failed: ${status} ${statusText}${body ? ` — ${body}` : ''}`);
	Object.defineProperty(error, PUT_RESPONSE, { value: { status, body }, enumerable: false });
	return error;
}

/** The status and body of a rejected PUT, or null for any other error. */
export function putResponseOf(error: unknown): { status: number; body: string } | null {
	const response = error && typeof error === 'object' ? (error as Record<string, unknown>)[PUT_RESPONSE] : null;
	return response && typeof response === 'object' ? (response as { status: number; body: string }) : null;
}

/** What a cancelled upload or request rejects with: an error named `AbortError`. */
export function abortError(message = 'The upload was cancelled.'): Error {
	return typeof DOMException === 'function'
		? new DOMException(message, 'AbortError')
		: Object.assign(new Error(message), { name: 'AbortError' });
}

/** True for the error a cancelled upload or request rejects with. */
export function isAbortError(error: unknown): boolean {
	return Boolean(error && typeof error === 'object' && (error as { name?: unknown }).name === 'AbortError');
}

function blockedError() {
	return createError.graphql(STORAGE_UPLOAD_BLOCKED_MESSAGE, 'STORAGE_UPLOAD_BLOCKED');
}

type PutBytes = (url: string, body: Blob | ArrayBuffer, options: StoragePutOptions) => Promise<StoragePutResponse>;

const pagePut: PutBytes = (url, body, options) =>
	options.onProgress && typeof XMLHttpRequest !== 'undefined' ? putWithXhr(url, body, options) : putWithFetch(url, body, options);

const hostPut = (put: StoragePutFn): PutBytes => (url, body, options) =>
	put(url, body instanceof ArrayBuffer ? new Blob([body]) : body, options);

function putWithXhr(url: string, body: Blob | ArrayBuffer, options: StoragePutOptions): Promise<StoragePutResponse> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		const onAbort = () => xhr.abort();
		const done = () => options.signal?.removeEventListener('abort', onAbort);
		xhr.open('PUT', url);
		for (const [name, value] of Object.entries(options.headers)) xhr.setRequestHeader(name, value);
		xhr.upload.addEventListener('progress', (event) => {
			if (!event.lengthComputable || event.total === 0) return;
			options.onProgress?.({ loaded: event.loaded, total: event.total, percentage: Math.round((event.loaded / event.total) * 100) });
		});
		xhr.addEventListener('load', () => {
			done();
			resolve({ status: xhr.status, statusText: xhr.statusText, body: xhr.responseText ?? '' });
		});
		xhr.addEventListener('error', () => {
			done();
			reject(new TypeError('The upload got no answer.'));
		});
		xhr.addEventListener('abort', () => {
			done();
			reject(abortError());
		});
		options.signal?.addEventListener('abort', onAbort, { once: true });
		xhr.send(body);
	});
}

async function putWithFetch(url: string, body: Blob | ArrayBuffer, options: StoragePutOptions): Promise<StoragePutResponse> {
	const response = await fetch(url, {
		method: 'PUT',
		headers: options.headers,
		body,
		...(options.signal ? { signal: options.signal } : {}),
	});
	return { status: response.status, statusText: response.statusText, body: await response.text().catch(() => '') };
}

/**
 * Create a presigned PUT sender over an optional host `put` override (falling
 * back to XHR with upload progress when `onProgress` is set, else `fetch`).
 */
export function createStorageUploadSender(put?: StoragePutFn): (url: string, body: Blob | ArrayBuffer, options: StoragePutOptions) => Promise<void> {
	const send = put ? hostPut(put) : pagePut;
	return async (url, body, options) => {
		if (options.signal?.aborted) throw abortError();
		const total = body instanceof ArrayBuffer ? body.byteLength : body.size;
		let response: StoragePutResponse;
		try {
			response = await send(url, body, options);
		} catch {
			if (options.signal?.aborted) throw abortError();
			throw blockedError();
		}
		if (response.status < 200 || response.status >= 300) {
			throw putRejected(response.status, response.statusText ?? '', response.body);
		}
		options.onProgress?.({ loaded: total, total, percentage: 100 });
	};
}

/** PUT bytes to a presigned URL with exactly the given headers, from the page (XHR when progress is wanted). */
export const putStorageFile = createStorageUploadSender();

// ============================================================================
// Transfer: hash, request presigned URL, PUT, one renewal of an expired URL
// ============================================================================

export interface StorageUploadRequestInput {
	contentHash: string;
	contentType: string;
	size: number;
	filename: string;
}

export type StorageUploadRequester = (input: StorageUploadRequestInput, signal?: AbortSignal) => Promise<StorageUploadPayload>;

export interface StorageUploadRoute {
	request: StorageUploadRequester;
	/** Optional host PUT override; absent uses the page's own XHR/fetch PUT. */
	put?: StoragePutFn;
}

function isExpired(payload: StorageUploadPayload, now = Date.now()): boolean {
	if (!payload.expiresAt) return false;
	const expiry = Date.parse(payload.expiresAt);
	return Number.isFinite(expiry) && expiry <= now;
}

function looksExpired(error: unknown, payload: StorageUploadPayload): boolean {
	const response = putResponseOf(error);
	if (response?.status !== 403) return false;
	return isExpired(payload) || /expired/i.test(response.body);
}

const BUCKET_NOT_RECONCILED_CODE = 'STORAGE_BUCKET_NOT_RECONCILED';
const BUCKET_RECONCILE_TIMEOUT_MS = 20_000;
const BUCKET_RECONCILE_INITIAL_DELAY_MS = 250;
const BUCKET_RECONCILE_MAX_DELAY_MS = 2_000;

export function isBucketNotReconciledError(error: unknown, depth = 0): boolean {
	if (!error || typeof error !== 'object' || depth > 4) return false;
	const candidate = error as {
		code?: unknown;
		extensions?: { code?: unknown } | null;
		errors?: ReadonlyArray<{ code?: unknown; extensions?: { code?: unknown } | null }>;
		cause?: unknown;
	};
	if (candidate.code === BUCKET_NOT_RECONCILED_CODE) return true;
	if (candidate.extensions?.code === BUCKET_NOT_RECONCILED_CODE) return true;
	if (
		Array.isArray(candidate.errors) &&
		candidate.errors.some(
			(item) =>
				item?.code === BUCKET_NOT_RECONCILED_CODE ||
				item?.extensions?.code === BUCKET_NOT_RECONCILED_CODE,
		)
	) {
		return true;
	}
	return candidate.cause ? isBucketNotReconciledError(candidate.cause, depth + 1) : false;
}

function waitForDelay(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(abortError());
			return;
		}
		const timer = setTimeout(() => {
			signal?.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(timer);
			reject(abortError());
		};
		signal?.addEventListener('abort', onAbort, { once: true });
	});
}

export type StorageTransferStatus = 'preparing' | 'uploading';

export interface StorageTransferOptions {
	onProgress?: (progress: StorageUploadProgress) => void;
	onStatus?: (status: StorageTransferStatus) => void;
	signal?: AbortSignal;
}

async function requestWithBucketReconciliation(
	request: () => Promise<StorageUploadPayload>,
	options: { signal?: AbortSignal; onStatus?: (status: StorageTransferStatus) => void },
): Promise<StorageUploadPayload> {
	const deadline = Date.now() + BUCKET_RECONCILE_TIMEOUT_MS;
	let delay = BUCKET_RECONCILE_INITIAL_DELAY_MS;
	let preparing = false;
	for (;;) {
		if (options.signal?.aborted) throw abortError();
		try {
			const payload = await request();
			if (preparing) options.onStatus?.('uploading');
			return payload;
		} catch (error) {
			if (options.signal?.aborted) throw abortError();
			if (!isBucketNotReconciledError(error)) throw error;
			const remaining = deadline - Date.now();
			if (remaining <= 0) throw error;
			if (!preparing) {
				preparing = true;
				options.onStatus?.('preparing');
			}
			await waitForDelay(Math.min(delay, remaining), options.signal);
			delay = Math.min(delay * 2, BUCKET_RECONCILE_MAX_DELAY_MS);
		}
	}
}

/**
 * Upload one file along its route: hash, request a presigned URL (retrying
 * boundedly if the bucket is still reconciling), PUT with the returned headers
 * (real XHR progress + abort), and renew an expired URL once.
 */
export async function transferStorageFile(
	file: File,
	route: StorageUploadRoute,
	options: StorageTransferOptions = {},
): Promise<StorageUploadPayload> {
	const putBytes = createStorageUploadSender(route.put);
	const contentType = file.type || 'application/octet-stream';
	const contentHash = await sha256HexOfFile(file);
	if (options.signal?.aborted) throw abortError();
	const input: StorageUploadRequestInput = { contentHash, contentType, size: file.size, filename: file.name };

	let payload = await requestWithBucketReconciliation(() => route.request(input, options.signal), options);
	const putOrRenew = async (): Promise<StorageUploadPayload> => {
		for (let renewals = 0; ; renewals += 1) {
			if (payload.deduplicated) {
				options.onProgress?.({ loaded: file.size, total: file.size, percentage: 100 });
				return payload;
			}
			if (options.signal?.aborted) throw abortError();
			if (isExpired(payload) && renewals === 0) {
				payload = await requestWithBucketReconciliation(() => route.request(input, options.signal), options);
				continue;
			}
			try {
				await putBytes(payload.uploadUrl!, file, {
					headers: payload.uploadHeaders ?? fallbackPutHeaders(contentType, contentHash, payload.fileId),
					onProgress: options.onProgress,
					signal: options.signal,
				});
				return payload;
			} catch (error) {
				if (renewals > 0 || !looksExpired(error, payload)) throw error;
				payload = await requestWithBucketReconciliation(() => route.request(input, options.signal), options);
			}
		}
	};
	try {
		return await putOrRenew();
	} catch (error) {
		throw withUnfinishedUpload(error, { fileId: payload.fileId });
	}
}

// ============================================================================
// Headless StorageTransport contract
// ============================================================================

export type StorageBucketVisibility = 'public' | 'private' | 'temp';

export interface StorageBucketSummary {
	id: string;
	key: string;
	name?: string | null;
	visibility: StorageBucketVisibility;
	isPublic: boolean;
	allowCustomKeys: boolean;
	allowedMimeTypes?: string[];
	maxFileSize?: number | null;
	allowedOrigins?: string[];
	description?: string | null;
	objectCount?: number | null;
	createdAt?: string;
}

export type StorageObjectStatus = 'requested' | 'uploaded' | 'processed';

export interface StorageObjectSummary {
	id: string;
	bucketId: string;
	key: string;
	filename: string | null;
	mimeType: string;
	size: number;
	isPublic: boolean;
	status?: StorageObjectStatus;
	createdAt: string;
	updatedAt?: string;
	downloadUrl?: string | null;
}

export type StorageObjectSortColumn = 'filename' | 'size' | 'createdAt' | 'mimeType';

export interface StorageObjectSort {
	column: StorageObjectSortColumn;
	direction: 'asc' | 'desc';
}

export interface ListStorageBucketsInput {
	databaseId?: string | null;
	signal?: AbortSignal;
}

export interface ListStorageObjectsInput {
	databaseId?: string | null;
	bucketId: string;
	query?: string;
	sort?: StorageObjectSort;
	limit?: number;
	signal?: AbortSignal;
}

export interface UploadStorageObjectInput {
	databaseId?: string | null;
	bucketKey?: string | null;
	isPublic?: boolean;
	file: File;
	onProgress?: (progress: StorageUploadProgress) => void;
	onStatus?: (status: StorageTransferStatus) => void;
	signal?: AbortSignal;
}

export interface StorageImageUrlOptions {
	/** Rendered width wanted, in device pixels. */
	width?: number;
	signal?: AbortSignal;
}

/** One rendered image variant returned by the Storage API (`uploadVersions`). */
export interface StorageImageVariant {
	url: string;
	width?: number;
	height?: number;
	format?: string;
	mimeType?: string;
	size?: number;
	name?: string;
}

/** Resolved display URL and adaptive variants for a Storage image file. */
export interface StorageResolvedImage {
	src: string;
	variants?: StorageImageVariant[];
	width?: number;
	height?: number;
	filename?: string;
	mimeType?: string;
}

export interface StorageImageVariantsOptions {
	signal?: AbortSignal;
}

/** True for a URL that carries a storage signature: it expires, so it must not be stored. */
export function isSignedStorageUrl(url: string): boolean {
	try {
		return [...new URL(url).searchParams.keys()].some((name) => /^(x-amz-|x-goog-|signature$|awsaccesskeyid$)/i.test(name));
	} catch {
		return false;
	}
}

/**
 * Shared headless transport for the dedicated Constructive `storage` API.
 * Implementations target an explicit storage endpoint or SDK client — never
 * the main `api` endpoint and never a guessed hostname.
 */
export interface StorageTransport {
	/** Explicit storage API endpoint URL when known. */
	readonly endpoint?: string;
	listBuckets(input?: ListStorageBucketsInput): Promise<StorageBucketSummary[]>;
	listObjects(input: ListStorageObjectsInput): Promise<StorageObjectSummary[]>;
	uploadObject(input: UploadStorageObjectInput): Promise<StorageUploadPayload>;
	getDownloadUrl(fileId: string, signal?: AbortSignal): Promise<string | null>;
	/**
	 * Display URLs by file id: the narrowest rendered version at least `width`
	 * pixels wide, else the source file. Files the reader cannot fetch are left out.
	 */
	getImageUrls?(fileIds: readonly string[], options?: StorageImageUrlOptions): Promise<Map<string, string>>;
	/**
	 * Adaptive image variants and fallback source URLs by file id (from Storage
	 * `uploadVersions` + `downloadUrl`) for responsive `srcset` rendering.
	 */
	getImageVariants?(fileIds: readonly string[], options?: StorageImageVariantsOptions): Promise<Map<string, StorageResolvedImage>>;
	deleteObject(fileId: string, signal?: AbortSignal): Promise<void>;
}
