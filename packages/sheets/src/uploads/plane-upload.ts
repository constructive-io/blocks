// Upload into one storage plane through the model: the plane's upload mutation
// as the storage schema declares it, the bucket's limits checked first, then the
// shared transfer (hash, request, PUT with the returned headers, one renewal of
// an expired URL). Both the grid's file columns and `uploadToFilesTable` use it.
// A file row an unfinished upload leaves is never deleted here; the error names
// it and its files table (`unfinishedUploadOf`), and the storage service expires it.

import { createError, isRequiredInput, uploadOwner } from '@constructive-io/data';

import type { SheetsBackendAdapter } from '../adapter/sheets-adapter';
import { fieldLabel } from '../cell-types/field-label';
import type { SheetsStorageTransport } from '../context/sheets-context';
import { transferFile, unfinishedUploadOf, withUnfinishedUpload, type TransferOptions, type UploadPayload } from '../context/sheets-upload-presigned';
import { bucketLimitsFor, bucketRefusal, rememberLandedBucket } from './bucket-limits';
import type { PlaneDetails, UploadOperation } from './storage-catalog';
import { storageErrorMessage } from './storage-errors';
import { createUploadRoute, uploadOperationProblem, type UploadRequestContext } from './upload-request';

export interface PlaneSendOptions extends TransferOptions {
	/** The row the file is for. Its owner field supplies the upload's owner, over the host's. */
	row?: Readonly<Record<string, unknown>> | null;
}

export type PlaneUpload =
	| { status: 'ready'; send: (file: File, options?: PlaneSendOptions) => Promise<UploadPayload> }
	| { status: 'unavailable'; reason: string };

/** The context of one upload, with its owner: the row's, else the host's. */
function contextForRow(context: UploadRequestContext, ownerInput: UploadOperation['inputFields'][number] | undefined, row: PlaneSendOptions['row']): UploadRequestContext {
	const field = context.ownerField;
	if (!ownerInput) return context;
	const ownerId = uploadOwner(field ? row?.[field] : null, context.choices.ownerId);
	if (ownerId) return { ...context, choices: { ...context.choices, ownerId } };
	if (!field || !isRequiredInput(ownerInput)) return context;
	const label = fieldLabel(field.replace(/Id$/, ''));
	if (!row) throw createError.badRequest(`The upload needs the record it is for, to read its ${label.toLowerCase()}.`);
	throw createError.badRequest(`Set this record's ${label.toLowerCase()} first, then add the file.`);
}

const NOT_ENABLED_REASON = 'Uploads are not enabled for this storage service.';

/** The plane's uploader with these choices, or why it cannot upload. Never throws. */
export function planeUpload(
	storage: SheetsStorageTransport,
	adapter: Pick<SheetsBackendAdapter, 'listRows'>,
	details: PlaneDetails,
	context: UploadRequestContext,
): PlaneUpload {
	const op = details.upload;
	if (!op) return { status: 'unavailable', reason: details.uploadReason ?? NOT_ENABLED_REASON };
	const problem = uploadOperationProblem(op, context);
	if (problem) return { status: 'unavailable', reason: problem };

	const ownerInput = op.inputFields.find((field) => field.name === 'ownerId');
	const send = async (file: File, options?: PlaneSendOptions): Promise<UploadPayload> => {
		const upload = contextForRow(context, ownerInput, options?.row);
		const refusal = bucketRefusal(file, await bucketLimitsFor(storage, adapter, details, upload.choices, Boolean(ownerInput)));
		if (refusal) throw createError.badRequest(refusal);
		let payload: UploadPayload;
		try {
			payload = await transferFile(file, createUploadRoute(storage, op, upload), options);
		} catch (error) {
			const plain = storageErrorMessage(error, upload.choices.bucketKey);
			// Name the files table beside the file id the error may carry.
			throw withUnfinishedUpload(plain ? createError.badRequest(plain) : error, {
				fileId: unfinishedUploadOf(error)?.fileId,
				filesType: details.plane.filesType,
				filesTableKey: details.plane.filesTableKey,
			});
		}
		rememberLandedBucket(storage, details, upload.choices, payload.file.bucket_id);
		return payload;
	};
	return { status: 'ready', send };
}
