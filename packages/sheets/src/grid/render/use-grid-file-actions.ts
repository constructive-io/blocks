import { useCallback, useRef } from 'react';
import type { TableModel } from '@constructive-io/data';
import type { StorageObject } from '@constructive-io/ui/storage';
import { toast } from '@constructive-io/ui/toast';

import { useSheetsContext } from '../../context/sheets-context';
import type { SheetsCellResolution } from '../../grid-dom/use-sheets-content';
import { cellElementFor, rowKeyOfRow, useFileCellWriter, useResolveColumnUpload } from '../../hooks/use-sheets-upload';
import { filePickerTransport, useOpenFilePickerCard } from '../../record/card-stack-file-picker-card';
import { externalLinkElement } from '../../uploads/external-link-value';
import { fileWriteMessage } from '../../uploads/file-cell-write';
import { pendingWriteKey, setPendingFileWrite } from '../../uploads/pending-file-writes';
import { endFileDrag, isImageFileCandidate, normalizeDroppedFile } from '../../uploads/storage-drag';
import { appendFileElements, CONSTRUCTIVE_STORAGE_OBJECT_MIME, readStorageObject, storedFileElements } from '../../uploads/storage-object';
import { incompleteDraftMessage } from '../draft-guidance';
import type { DraftSubmitResult } from '../draft-types';
import { useOptionalFeedback } from '../feedback/feedback-context';
import { getDraftMeta, type SheetsRow } from '../row-model';

interface GridFileActionsInput {
	table: TableModel | null | undefined;
	rows: readonly SheetsRow[];
	getRowId: (row: SheetsRow, index: number) => string;
	resolveCell: (rowIndex: number, colKey: string) => SheetsCellResolution;
	submitDraft: (id: string) => Promise<DraftSubmitResult>;
}

export function useGridFileActions(input: GridFileActionsInput) {
	const context = useSheetsContext();
	const openPicker = useOpenFilePickerCard();
	const resolveUpload = useResolveColumnUpload();
	const write = useFileCellWriter();
	const trackWrite = useOptionalFeedback()?.trackWrite;
	const inputRef = useRef(input);
	inputRef.current = input;
	const scopeRef = useRef(context.scopeKey);
	scopeRef.current = context.scopeKey;
	const saving = useRef(new Set<string>());

	const getTarget = useCallback((rowIndex: number, colKey: string, rowId: string) => {
		const { table, rows, getRowId, resolveCell, submitDraft } = inputRef.current;
		const row = rows[rowIndex];
		if (!table || !row || getRowId(row, rowIndex) !== rowId) return null;
		const { cell, column, rowIdentifier, readOnlyReason } = resolveCell(rowIndex, colKey);
		const model = column?.value.file;
		const draft = getDraftMeta(row);
		if (!column || !model || readOnlyReason || cell.readonly || (!draft && rowIdentifier == null)) return null;
		return { table, column, model, row, rowIndex, rowId, rowIdentifier, draft, submitDraft, colKey };
	}, []);

	type Target = NonNullable<ReturnType<typeof getTarget>>;
	const save = useCallback(async (
		target: Target,
		prepare: (row: Readonly<Record<string, unknown>>, rowKey: NonNullable<Target['rowIdentifier']>, writeRowId: string) => Promise<unknown[]>,
	) => {
		const { table, column, rowId, colKey } = target;
		if (scopeRef.current !== context.scopeKey || inputRef.current.table?.key !== table.key) {
			throw new Error('This file cell is no longer available.');
		}
		const key = JSON.stringify([table.key, rowId, colKey]);
		if (saving.current.has(key)) throw new Error('A file is already being saved to this cell.');
		saving.current.add(key);
		try {
			const run = async () => {
				const current = inputRef.current;
				if (target.draft) {
					const result = await target.submitDraft(target.draft.draftRowId);
					if (result.missing?.length) throw new Error(incompleteDraftMessage(result.missing));
					if (!result.createdRow) throw new Error('Save the row before adding a file.');
					target.row = result.createdRow as SheetsRow;
					target.rowIdentifier = rowKeyOfRow(table, target.row);
					target.rowId = current.getRowId(target.row, target.rowIndex);
					target.draft = undefined;
				}
				const row = inputRef.current.rows.find((candidate, index) =>
					inputRef.current.getRowId(candidate, index) === target.rowId) ?? target.row;
				const { rowIdentifier: rowKey, rowId: writeRowId } = target;
				if (rowKey == null) throw new Error('The row could not be identified.');
				const elements = await prepare(row, rowKey, writeRowId);
				const value = appendFileElements(column, row[colKey], elements);
				await write({ table, column, rowKey, rowId: writeRowId, value });
			};
			if (trackWrite) await trackWrite('update', 1, run, { saved: 'File saved', failed: 'File not saved' });
			else await run();
			return true;
		} finally {
			saving.current.delete(key);
		}
	}, [context.scopeKey, trackWrite, write]);

	const pick = useCallback((rowIndex: number, colKey: string, rowId: string) => {
		const target = getTarget(rowIndex, colKey, rowId);
		if (!target || !openPicker) return;
		const { column, model, table } = target;
		const transport = filePickerTransport(context, model);
		if (!transport) return;
		openPicker({
			transport,
			initialBucketKey: model.bucketKey,
			lockedBucketKey: model.bucketKey,
			multiple: model.multiple,
			accept: model.kind === 'image' ? 'image/*' : undefined,
			onCommit: (objects) => objects.length
				? save(target, () => storedFileElements(column, objects, () => resolveUpload(table, column)))
				: false,
			onCommitLink: (link) => {
				// A refused link throws here, before a draft row is saved.
				const element = externalLinkElement(column, link);
				return save(target, async () => [element]);
			},
		});
	}, [context, getTarget, openPicker, resolveUpload, save]);

	const drop = useCallback(async (rowIndex: number, colKey: string, rowId: string, transfer: DataTransfer) => {
		endFileDrag();
		const target = getTarget(rowIndex, colKey, rowId);
		if (!target) return;
		const { column, model, table } = target;
		try {
			if (transfer.types.includes(CONSTRUCTIVE_STORAGE_OBJECT_MIME)) {
				const object: StorageObject | null = readStorageObject(transfer.getData(CONSTRUCTIVE_STORAGE_OBJECT_MIME));
				if (!object) throw new Error('The dropped storage file could not be read.');
				if (model.kind === 'image' && object.mimeType && !object.mimeType.startsWith('image/')) {
					throw new Error('Please drop an image file.');
				}
				if (model.kind === 'attachment' && !object.isPublic) {
					throw new Error('This column only accepts public files.');
				}
				if (model.bucketKey && object.bucketId !== model.bucketKey) {
					const buckets = await filePickerTransport(context, model)?.listBuckets();
					if (!buckets?.some((bucket) => bucket.id === object.bucketId && bucket.key === model.bucketKey)) {
						throw new Error('This column keeps its files in a different bucket.');
					}
				}
				const elements = await storedFileElements(column, [object], () => resolveUpload(table, column));
				await save(target, async () => elements);
				return;
			}
			const files = Array.from(transfer.files);
			if (!files.length) return;
			const chosen = (model.multiple ? files : files.slice(0, 1)).map(normalizeDroppedFile);
			if (model.kind === 'image' && chosen.some((file) => !isImageFileCandidate(file))) {
				throw new Error('Please drop an image file.');
			}
			const upload = await resolveUpload(table, column);
			await save(target, async (row, rowKey, writeRowId) => {
				const key = pendingWriteKey(table.key, writeRowId, colKey);
				const progress = (percentage: number) => setPendingFileWrite(context.scopeKey, key, { status: 'uploading', percentage });
				progress(0);
				try {
					const elements = [];
					for (const [index, file] of chosen.entries()) {
						const projection = await upload.send(file, {
							row,
							recordId: typeof rowKey !== 'object' ? rowKey : undefined,
							onProgress: ({ percentage }) => progress(Math.round((index * 100 + percentage) / chosen.length)),
						});
						elements.push(await cellElementFor(column, projection, upload, file));
					}
					return elements;
				} catch (error) {
					context.config.onError?.(error, { source: 'upload', tableName: table.name });
					throw error;
				} finally {
					setPendingFileWrite(context.scopeKey, key, null);
				}
			});
		} catch (error) {
			toast.error({ message: fileWriteMessage(error) });
		}
	}, [context, getTarget, resolveUpload, save]);

	return { pickFile: openPicker && context.storage ? pick : undefined, dropFile: drop };
}
