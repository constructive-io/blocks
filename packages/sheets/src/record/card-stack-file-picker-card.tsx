'use client';

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClientContext, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ColumnModel, StorageTransport } from '@constructive-io/data';
import { Button } from '@constructive-io/ui/button';
import { useOptionalCardStack, type CardStackApi } from '@constructive-io/ui/stack';
import { ExternalLinkForm, StorageFilePicker, type ExternalLink, type StorageFilePickerProps, type StorageObject } from '@constructive-io/ui/storage';

import { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';
import { SheetsContext, type SheetsContextValue } from '../context/sheets-context';
import { SheetsReadOnlyProvider, useSheetsReadOnlyReason } from '../context/sheets-read-only';
import { CONSTRUCTIVE_STORAGE_OBJECT_MIME } from '../uploads/storage-object';
import { createSheetsStorageTransport } from '../uploads/storage-transport';

export { CONSTRUCTIVE_STORAGE_OBJECT_MIME } from '../uploads/storage-object';

const defaultSheetsAdapter = createPostGraphileAdapter();

export interface SheetsFilePickerStackCardProps extends Pick<StorageFilePickerProps,
	'databaseId' | 'initialBucketKey' | 'lockedBucketKey' | 'multiple' | 'accept' | 'title' | 'description' | 'confirmLabel'> {
	transport?: StorageTransport;
	readOnlyReason?: string | null;
	sheetsContext?: SheetsContextValue | null;
	queryClient?: QueryClient;
	/** Return or resolve false to keep the card open with the current selection. */
	onCommit: (objects: StorageObject[]) => boolean | Promise<boolean> | void;
	/** Offers "Use external link". Same contract as `onCommit`. */
	onCommitLink?: (link: ExternalLink) => boolean | Promise<boolean> | void;
	onOpenExternalLink?: () => void;
	onCancel: () => void;
}

export function filePickerTransport(
	context: SheetsContextValue | null | undefined,
	file?: ColumnModel['value']['file'],
): StorageTransport | undefined {
	if (!context?.storage) return undefined;
	return createSheetsStorageTransport({
		storage: context.storage,
		adapter: context.config.adapter ?? defaultSheetsAdapter,
		databaseId: context.config.databaseId,
		filesType: file?.filesType ?? undefined,
		defaultBucketKey: file?.bucketKey ?? undefined,
	});
}

export function SheetsFilePickerStackCard({
	transport,
	sheetsContext,
	queryClient,
	readOnlyReason,
	onCommit,
	onCommitLink,
	onOpenExternalLink,
	onCancel,
	title = 'File Picker',
	description = 'Select a file, or drag it onto a record field or sheet cell.',
	...pickerProps
}: SheetsFilePickerStackCardProps) {
	const resolvedTransport = useMemo(() => transport ?? filePickerTransport(sheetsContext), [transport, sheetsContext]);
	const [saveError, setSaveError] = useState<string | null>(null);
	const saving = useRef(false);
	const restoreDropSurface = useRef<(() => void) | null>(null);
	const finishDrag = useCallback(() => {
		restoreDropSurface.current?.();
		restoreDropSurface.current = null;
	}, []);
	useEffect(() => finishDrag, [finishDrag]);

	const startDrag: NonNullable<StorageFilePickerProps['onObjectDragStart']> = (object, event) => {
		event.dataTransfer.setData(CONSTRUCTIVE_STORAGE_OBJECT_MIME, JSON.stringify(object));
		event.dataTransfer.effectAllowed = 'copy';
		// Keep the backdrop and card peeks visible without intercepting the drag.
		const viewport = event.currentTarget.closest<HTMLElement>('[data-slot="stack-viewport"]');
		if (viewport) {
			finishDrag();
			const surfaces = [viewport, ...viewport.querySelectorAll<HTMLElement>('[data-slot="stack-backdrop"], [data-slot="peek-zone"]')];
			const original = surfaces.map((surface) => surface.style.pointerEvents);
			surfaces.forEach((surface) => { surface.style.pointerEvents = 'none'; });
			restoreDropSurface.current = () => {
				surfaces.forEach((surface, index) => { surface.style.pointerEvents = original[index]!; });
			};
		}
	};

	const commit = async (save: () => boolean | Promise<boolean> | void) => {
		if (saving.current) return;
		saving.current = true;
		setSaveError(null);
		try {
			if (await save() !== false) return;
			setSaveError('Could not save the selection. Check the field requirements or try again.');
		} catch (error) {
			setSaveError(error instanceof Error ? error.message : 'Could not save the selection.');
		} finally {
			saving.current = false;
		}
	};

	const content = (
		<SheetsReadOnlyProvider readOnly={readOnlyReason}>
			<SheetsContext.Provider value={sheetsContext ?? null}>
				<div data-slot='sheets-file-picker-stack-card' className='flex h-full min-h-0 flex-col' onDragEnd={finishDrag}>
					{resolvedTransport && !readOnlyReason ? (
						<>
							{description && <p className='text-muted-foreground shrink-0 px-3 pt-3 text-sm'>{description}</p>}
							<StorageFilePicker
								{...pickerProps}
								title={title}
								transport={resolvedTransport}
								inline
								open
								onOpenChange={() => {}}
								keepSelectionOnConfirm
								defaultView='grid'
								onObjectDragStart={startDrag}
								onSelect={(objects) => void commit(() => onCommit(objects))}
								onSelectLink={onCommitLink && ((link) => void commit(() => onCommitLink(link)))}
								onOpenExternalLink={onOpenExternalLink}
								onCancel={onCancel}
								className='p-3'
							/>
						</>
					) : (
						<p role='status' className='text-muted-foreground p-3 text-sm'>
							{readOnlyReason ?? 'Storage is not available.'}
						</p>
					)}
					{saveError && <p role='alert' className='text-destructive shrink-0 px-3 pb-2 text-xs'>{saveError}</p>}
				</div>
			</SheetsContext.Provider>
		</SheetsReadOnlyProvider>
	);
	return queryClient ? <QueryClientProvider client={queryClient}>{content}</QueryClientProvider> : content;
}

function ExternalLinkStackCard({ onCommit, onCancel }: {
	onCommit: NonNullable<SheetsFilePickerStackCardProps['onCommitLink']>;
	onCancel: () => void;
}) {
	const [saveError, setSaveError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const pending = useRef(false);
	const submit = async (link: ExternalLink) => {
		if (pending.current) return;
		pending.current = true;
		setSaving(true);
		setSaveError(null);
		try {
			if (await onCommit(link) === false) {
				setSaveError('Could not save the selection. Check the field requirements or try again.');
			}
		} catch (error) {
			setSaveError(error instanceof Error ? error.message : 'Could not save the selection.');
		} finally {
			pending.current = false;
			setSaving(false);
		}
	};
	return (
		<div data-slot='sheets-external-link-stack-card' className='flex flex-col gap-3 p-4'>
			<ExternalLinkForm onSubmit={submit} disabled={saving} />
			{saveError && <p role='alert' className='text-destructive text-xs'>{saveError}</p>}
			<div className='flex justify-end'>
				<Button type='button' variant='outline' size='sm' disabled={saving} onClick={onCancel}>Cancel</Button>
			</div>
		</div>
	);
}

export interface OpenFilePickerCardOptions extends Omit<SheetsFilePickerStackCardProps, 'onCancel' | 'onOpenExternalLink'> {
	/** Preferred width in pixels. Defaults to 920, room for the buckets, thumbnails and details side by side. */
	width?: number;
}

let nextId = 0;

export function openFilePickerCard(stack: CardStackApi, { width, onCommit, onCommitLink, ...options }: OpenFilePickerCardOptions) {
	const id = `sheets-file-picker:${++nextId}`;
	const linkId = `${id}:external-link`;
	const closeLink = () => stack.dismiss(linkId, { cascade: false });
	const close = () => {
		closeLink();
		stack.dismiss(id, { cascade: false });
	};
	const openLink = onCommitLink && (() => stack.push({
		id: linkId,
		title: 'External Link',
		width: 440,
		Component: ExternalLinkStackCard,
		props: {
			onCancel: closeLink,
			onCommit: async (link: ExternalLink) => {
				if (await onCommitLink(link) === false) return false;
				close();
				return true;
			},
		},
	}));
	const closing = <T,>(save: (value: T) => boolean | Promise<boolean> | void) => async (value: T) => {
		const result = await save(value);
		if (result !== false) close();
		return result !== false;
	};
	return stack.push({
		id,
		title: options.title ?? 'File Picker',
		width: width ?? 920,
		Component: SheetsFilePickerStackCard,
		props: {
			...options,
			onCommit: closing(onCommit),
			onOpenExternalLink: openLink,
			onCancel: close,
		},
	});
}

type ContextualFilePickerOptions = Omit<OpenFilePickerCardOptions, 'sheetsContext' | 'queryClient'>;

export function useOpenFilePickerCard() {
	const stack = useOptionalCardStack();
	const sheetsContext = useContext(SheetsContext);
	const queryClient = useContext(QueryClientContext);
	const readOnlyReason = useSheetsReadOnlyReason();
	const open = useCallback((options: ContextualFilePickerOptions) => {
		if (!stack) return;
		return openFilePickerCard(stack, {
			...options,
			sheetsContext,
			queryClient,
			readOnlyReason: options.readOnlyReason ?? readOnlyReason,
		});
	}, [stack, sheetsContext, queryClient, readOnlyReason]);
	return stack ? open : null;
}
