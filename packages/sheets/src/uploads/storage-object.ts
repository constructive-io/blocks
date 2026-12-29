import type { StorageObject } from '@constructive-io/ui/storage';
import type { ColumnModel } from '@constructive-io/data';

import type { FileProjection } from '../context/sheets-upload-presigned';
import { cellElementFor } from '../hooks/use-sheets-upload';
import { LINK_NEEDS_PUBLIC_MESSAGE } from './file-cell-write';
import type { LinkOf } from './column-storage';

export const CONSTRUCTIVE_STORAGE_OBJECT_MIME = 'application/x-constructive-storage-object';

export function storageObjectProjection(object: StorageObject): FileProjection {
	return {
		id: object.id,
		key: object.key,
		bucket_id: object.bucketId,
		mime: object.mimeType,
		size: object.size,
		...(object.filename ? { filename: object.filename } : {}),
	};
}

export async function storedFileElements(
	column: ColumnModel,
	objects: readonly StorageObject[],
	resolveUpload: () => Promise<{ linkOf?: LinkOf }>,
): Promise<unknown[]> {
	const model = column.value.file;
	if (model?.kind === 'image' && objects.some((object) => !object.mimeType.startsWith('image/'))) {
		throw new Error('Please select an image file.');
	}
	if (model?.kind === 'attachment' && objects.some((object) => !object.isPublic)) {
		throw new Error(LINK_NEEDS_PUBLIC_MESSAGE);
	}
	const upload = model?.kind === 'attachment' ? await resolveUpload() : {};
	const chosen = model?.multiple ? objects : objects.slice(0, 1);
	return Promise.all(chosen.map((object) => cellElementFor(column, storageObjectProjection(object), upload)));
}

export function appendFileElements(column: ColumnModel, current: unknown, elements: readonly unknown[]): unknown {
	return column.value.file?.multiple ? [...(Array.isArray(current) ? current : []), ...elements] : elements[0];
}

export function readStorageObject(payload: string): StorageObject | null {
	try {
		const object: StorageObject = JSON.parse(payload);
		if (!object || !object.id || typeof object.id !== 'string' ||
			!object.bucketId || typeof object.bucketId !== 'string' ||
			!object.key || typeof object.key !== 'string' ||
			typeof object.mimeType !== 'string' || (object.filename !== null && typeof object.filename !== 'string') ||
			!Number.isFinite(object.size) || object.size < 0 || typeof object.isPublic !== 'boolean' ||
			typeof object.createdAt !== 'string' || (object.kind !== undefined && object.kind !== 'file')) return null;
		return object;
	} catch {
		return null;
	}
}
