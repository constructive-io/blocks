// Storage refusals in plain words. The storage service names a refused upload
// with a code (`BUCKET_NOT_FOUND`); the user reads what failed and what to do.

import { getErrorCode } from '@constructive-io/data';

const CODE = /^[A-Z][A-Z0-9_]+$/;

const KNOWN = new Set(['BUCKET_NOT_FOUND', 'STORAGE_BUCKET_NOT_RECONCILED', 'INVALID_CONTENT_HASH_FORMAT', 'FORBIDDEN']);

/** The storage service's code for a refused upload: a known code, or a message that is nothing but a code. */
function storageCode(error: unknown): string | null {
	const message = error instanceof Error ? error.message.trim() : '';
	if (CODE.test(message)) return message;
	const code = getErrorCode(error);
	return code && KNOWN.has(code) ? code : null;
}

/** A refused upload in plain words with a next step, or null when the error carries no storage code. */
export function storageErrorMessage(error: unknown, bucketKey: string | null): string | null {
	const code = storageCode(error);
	switch (code) {
		case null:
			return null;
		case 'BUCKET_NOT_FOUND':
			return bucketKey
				? `Storage has no bucket named “${bucketKey}” for this record. Check that the record’s owner has this bucket, or ask the app’s builder to check this column’s storage.`
				: 'Storage has no default bucket for this record. Ask the app’s builder to bind this column to a bucket.';
		case 'STORAGE_BUCKET_NOT_RECONCILED':
			return 'Storage is still setting up this bucket. Try again in a minute.';
		case 'INVALID_CONTENT_HASH_FORMAT':
			return 'The file could not be checked before the upload. Try again.';
		case 'FORBIDDEN':
			return 'You don’t have permission to upload files here. Ask an owner for access.';
		default:
			return `Storage refused the file. Try again, and if it keeps failing, tell the app’s builder. Error code: ${code}.`;
	}
}
