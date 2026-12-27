/**
 * Presigned upload protocol re-exported from `@constructive-io/data`'s shared
 * `storage-transport` module so Sheets and the storage browser
 * run the exact same SHA-256, XHR progress, AbortSignal, and expired-URL renewal code.
 */

import {
	fallbackPutHeaders,
	putStorageFile,
	type StorageFileProjection,
	type StoragePutOptions,
	type StorageTransferOptions,
	type StorageUploadPayload,
	type StorageUploadProgress,
	type StorageUploadRequestInput,
	type StorageUploadRequester,
	type StorageUploadRoute,
	type UnfinishedStorageUpload,
} from '@constructive-io/data';

export type UploadProgressEvent = StorageUploadProgress;

export type FileProjection = StorageFileProjection;
export type UploadPayload = StorageUploadPayload;
export type UnfinishedUpload = UnfinishedStorageUpload;
export type PutFileOptions = StoragePutOptions;
export type UploadRequestInput = StorageUploadRequestInput;
export type UploadRequester = StorageUploadRequester;
export type UploadRoute = StorageUploadRoute;
export type TransferOptions = StorageTransferOptions;

export {
	UPLOAD_PAYLOAD_FIELDS,
	MAX_HASHED_FILE_BYTES,
	CHECKSUM_SHA256_HEADER,
	UPLOAD_ID_HEADER,
	STORAGE_UPLOAD_BLOCKED_MESSAGE,
	unfinishedUploadOf,
	withUnfinishedUpload,
	readUploadPayload,
	sha256HexFromBuffer,
	sha256HexOfFile,
	sha256HexToBase64,
	fallbackPutHeaders,
	putResponseOf,
	abortError,
	isAbortError,
	putStorageFile as putFile,
	transferStorageFile as transferFile,
} from '@constructive-io/data';

/** PUT an already-read buffer with fallback checksum/row headers. */
export async function presignedPut(
	url: string,
	buffer: ArrayBuffer,
	contentType: string,
	onProgress?: (progress: UploadProgressEvent) => void,
	contentHash?: string,
	uploadId?: string,
): Promise<void> {
	await putStorageFile(url, buffer, { headers: fallbackPutHeaders(contentType, contentHash, uploadId), onProgress });
}

export {
	__resetUploadCapabilityCache,
	createPresignedSheetsUpload,
	discoverSoleUploadCapability,
	discoverUploadCapability,
	fetchDownloadUrl,
	fetchMediaDownloadUrls,
	requestDiscoveredUpload,
	resolveDownloadUrl,
	resolveUploadCapability,
} from './sheets-upload-discovery';
export type { IntrospectionSchema, UploadCapability } from './sheets-upload-discovery';
