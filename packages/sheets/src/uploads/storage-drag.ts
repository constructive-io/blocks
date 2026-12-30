import { useSyncExternalStore } from 'react';
import type { ColumnFileModel } from '@constructive-io/data';
import type { StorageObject } from '@constructive-io/ui/storage';

import { CONSTRUCTIVE_STORAGE_OBJECT_MIME } from './storage-object';

export type ActiveFileDrag =
	| { kind: 'storage-object'; object: StorageObject }
	| { kind: 'external-files'; mimeTypes: readonly string[] };

const IMAGE_EXTENSION_RE = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i;

let currentDrag: ActiveFileDrag | null = null;
const listeners = new Set<() => void>();

function notify() {
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function noopSubscribe() {
	return () => {};
}

function getSnapshot(): ActiveFileDrag | null {
	return currentDrag;
}

function getNullSnapshot(): ActiveFileDrag | null {
	return null;
}

export function extractTransferMimeTypes(transfer: DataTransfer | null | undefined): string[] {
	if (!transfer) return [];
	const mimes: string[] = [];
	const items = transfer.items;
	if (items && items.length > 0) {
		for (let index = 0; index < items.length; index += 1) {
			const item = items[index];
			if (item && item.kind === 'file' && item.type) {
				mimes.push(item.type);
			}
		}
	}
	if (mimes.length === 0 && transfer.files && transfer.files.length > 0) {
		for (let index = 0; index < transfer.files.length; index += 1) {
			const file = transfer.files[index];
			if (file?.type) mimes.push(file.type);
		}
	}
	return mimes;
}

export function hasFileDragPayload(transfer: DataTransfer | null | undefined): boolean {
	if (!transfer) return false;
	const types = transfer.types ? Array.from(transfer.types) : [];
	return (
		types.includes(CONSTRUCTIVE_STORAGE_OBJECT_MIME) ||
		types.includes('Files') ||
		(transfer.files?.length ?? 0) > 0
	);
}

export function beginStorageObjectDrag(object: StorageObject): void {
	currentDrag = { kind: 'storage-object', object };
	notify();
}

export function beginExternalFileDrag(transfer: DataTransfer | null | undefined): void {
	if (currentDrag?.kind === 'storage-object') return;
	const mimeTypes = extractTransferMimeTypes(transfer);
	if (
		currentDrag?.kind === 'external-files' &&
		currentDrag.mimeTypes.length === mimeTypes.length &&
		currentDrag.mimeTypes.every((value, index) => value === mimeTypes[index])
	) {
		return;
	}
	currentDrag = { kind: 'external-files', mimeTypes };
	notify();
}

export function endFileDrag(): void {
	if (currentDrag === null) return;
	currentDrag = null;
	notify();
}

export function getActiveFileDrag(): ActiveFileDrag | null {
	return currentDrag;
}

/**
 * Subscribe to the active file drag only when `enabled` is true, so non-file
 * cells never re-render when a drag starts or ends.
 */
export function useActiveFileDrag(enabled: boolean): ActiveFileDrag | null {
	return useSyncExternalStore(
		enabled ? subscribe : noopSubscribe,
		enabled ? getSnapshot : getNullSnapshot,
		getNullSnapshot,
	);
}

export function isImageFileCandidate(file: File): boolean {
	if (file.type) return file.type.startsWith('image/');
	return IMAGE_EXTENSION_RE.test(file.name);
}

export function isFileDropCompatible(
	model: ColumnFileModel | null | undefined,
	drag: ActiveFileDrag | null,
	transfer?: DataTransfer | null,
): boolean {
	if (!model) return false;
	if (drag?.kind === 'storage-object') {
		if (model.kind === 'image' && drag.object.mimeType && !drag.object.mimeType.startsWith('image/')) {
			return false;
		}
		if (model.kind === 'attachment' && !drag.object.isPublic) {
			return false;
		}
		return true;
	}
	const mimeTypes = drag?.kind === 'external-files' ? drag.mimeTypes : extractTransferMimeTypes(transfer);
	const relevantMimes = model.multiple ? mimeTypes : mimeTypes.slice(0, 1);
	if (model.kind === 'image' && relevantMimes.length > 0 && relevantMimes.some((mime) => mime && !mime.startsWith('image/'))) {
		return false;
	}
	return true;
}
