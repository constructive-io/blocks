'use client';

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { QueryClientContext, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Film, Link2 } from 'lucide-react';
import type { ColumnModel, StorageTransport } from '@constructive-io/data';
import { Button } from '@constructive-io/ui/button';
import { useOptionalCardStack, type CardStackApi } from '@constructive-io/ui/stack';
import {
	ExternalLinkForm,
	StorageFilePickerDrawer,
	type ExternalLink,
	type ExternalLinkMode,
	type FilePickerDrawerView,
	type FilePickerGridVariant,
	type StorageFilePickerDrawerProps,
	type StorageFilePickerProps,
	type StorageObject,
} from '@constructive-io/ui/storage';

import { SheetsContext, type SheetsContextValue } from '../context/sheets-context';
import { SheetsReadOnlyProvider, useSheetsReadOnlyReason } from '../context/sheets-read-only';
import { beginStorageObjectDrag, endFileDrag } from '../uploads/storage-drag';
import { CONSTRUCTIVE_STORAGE_OBJECT_MIME } from '../uploads/storage-object';
import { createSheetsStorageTransport } from '../uploads/storage-transport';

export { CONSTRUCTIVE_STORAGE_OBJECT_MIME } from '../uploads/storage-object';

function setStorageDragGhost(object: StorageObject, event: React.DragEvent<HTMLElement>): void {
	if (typeof document === 'undefined' || typeof event.dataTransfer?.setDragImage !== 'function') return;
	const ghost = document.createElement('div');
	ghost.setAttribute('data-slot', 'storage-drag-ghost');
	ghost.style.position = 'fixed';
	ghost.style.top = '-9999px';
	ghost.style.left = '-9999px';
	ghost.style.pointerEvents = 'none';
	ghost.style.display = 'flex';
	ghost.style.alignItems = 'center';
	ghost.style.gap = '8px';
	ghost.style.maxWidth = '240px';
	ghost.style.padding = '5px 10px 5px 5px';
	ghost.style.borderRadius = '10px';
	ghost.style.border = '1px solid var(--border, rgba(128,128,128,0.35))';
	ghost.style.background = 'var(--card, #ffffff)';
	ghost.style.color = 'var(--card-foreground, #111827)';
	ghost.style.boxShadow = '0 10px 24px -6px rgba(0, 0, 0, 0.28)';
	ghost.style.fontSize = '12px';
	ghost.style.fontWeight = '500';
	ghost.style.lineHeight = '1.2';

	const sourceImg = event.currentTarget.querySelector<HTMLImageElement>('img');
	if (sourceImg?.currentSrc || sourceImg?.src) {
		const thumb = document.createElement('img');
		thumb.src = sourceImg.currentSrc || sourceImg.src;
		thumb.alt = '';
		thumb.style.width = '28px';
		thumb.style.height = '28px';
		thumb.style.borderRadius = '6px';
		thumb.style.objectFit = 'cover';
		thumb.style.flexShrink = '0';
		ghost.appendChild(thumb);
	}

	const label = document.createElement('span');
	label.textContent = object.filename || object.key.split('/').pop() || 'File';
	label.style.overflow = 'hidden';
	label.style.textOverflow = 'ellipsis';
	label.style.whiteSpace = 'nowrap';
	ghost.appendChild(label);

	document.body.appendChild(ghost);
	event.dataTransfer.setDragImage(ghost, 18, 18);
	const cleanup = () => ghost.remove();
	if (typeof requestAnimationFrame === 'function') {
		requestAnimationFrame(cleanup);
	} else {
		setTimeout(cleanup, 0);
	}
}

function toDrawerView(variant?: FilePickerGridVariant): FilePickerDrawerView {
	if (variant === 'captioned') return 'captioned';
	if (variant === 'masonry') return 'masonry';
	return 'gallery';
}

function toGridVariant(view: FilePickerDrawerView): FilePickerGridVariant | null {
	if (view === 'gallery') return 'overlay';
	if (view === 'captioned' || view === 'masonry') return view;
	return null;
}

export interface SheetsFilePickerStackCardProps extends Pick<StorageFilePickerProps,
	'databaseId' | 'initialBucketKey' | 'lockedBucketKey' | 'multiple' | 'accept' | 'title' | 'description' | 'confirmLabel' | 'gridVariant' | 'defaultGridVariant' | 'onGridVariantChange' | 'showGridVariantToggle'> {
	transport?: StorageTransport;
	readOnlyReason?: string | null;
	sheetsContext?: SheetsContextValue | null;
	queryClient?: QueryClient;
	/** Return or resolve false to keep the card open with the current selection. */
	onCommit: (objects: StorageObject[]) => boolean | Promise<boolean> | void;
	/** Offers "Use external link" and "Add video link". Same contract as `onCommit`. */
	onCommitLink?: (link: ExternalLink) => boolean | Promise<boolean> | void;
	onOpenExternalLink?: () => void;
	onOpenVideoLink?: () => void;
	onCancel: () => void;
}

export function filePickerTransport(
	context: SheetsContextValue | null | undefined,
	file?: ColumnModel['value']['file'],
): StorageTransport | undefined {
	if (!context?.storage || !context.config.adapter) return undefined;
	return createSheetsStorageTransport({
		storage: context.storage,
		adapter: context.config.adapter,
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
	onOpenVideoLink,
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
		endFileDrag();
	}, []);
	useEffect(() => finishDrag, [finishDrag]);

	const startDrag: NonNullable<StorageFilePickerDrawerProps['onObjectDragStart']> = (object, event) => {
		finishDrag();
		beginStorageObjectDrag(object);
		event.dataTransfer.setData(CONSTRUCTIVE_STORAGE_OBJECT_MIME, JSON.stringify(object));
		event.dataTransfer.effectAllowed = 'copy';
		setStorageDragGhost(object, event);

		// Slide only the file picker card ~80% aside while dragging so the spreadsheet cells and any
		// underlying record drawer fields remain exposed and interactive drop targets.
		// Deferred by one animation frame so the browser snapshots the native drag image first.
		const cleanups: Array<() => void> = [];
		const viewport = event.currentTarget.closest<HTMLElement>('[data-slot="stack-viewport"]');
		const pickerCard = event.currentTarget.closest<HTMLElement>('[data-slot="stack-card"]');
		if (viewport) {
			let rafId: number | null = null;
			let applied = false;
			const cards = pickerCard ? [pickerCard] : [];
			const surfaces = [
				viewport,
				...cards,
				...viewport.querySelectorAll<HTMLElement>('[data-slot="stack-backdrop"], [data-slot="peek-zone"]'),
			];
			const backdrops = Array.from(viewport.querySelectorAll<HTMLElement>('[data-slot="stack-backdrop"]'));

			const originalPointerEvents = surfaces.map((surface) => surface.style.pointerEvents);
			const originalOpacity = backdrops.map((backdrop) => backdrop.style.opacity);
			const originalBackdropTransition = backdrops.map((backdrop) => backdrop.style.transition);
			const originalCardTranslate = cards.map((card) => card.style.translate);
			const originalCardTransition = cards.map((card) => card.style.transition);

			const applyDragAside = () => {
				rafId = null;
				applied = true;
				surfaces.forEach((surface) => { surface.style.pointerEvents = 'none'; });
				backdrops.forEach((backdrop) => {
					backdrop.style.transition = 'opacity 200ms ease';
					backdrop.style.opacity = '0';
				});
				cards.forEach((card) => {
					card.style.transition = 'translate 220ms cubic-bezier(0.22, 1, 0.36, 1)';
					card.style.translate = '80% 0';
				});
			};

			if (typeof requestAnimationFrame === 'function') {
				rafId = requestAnimationFrame(applyDragAside);
			} else {
				applyDragAside();
			}

			cleanups.push(() => {
				if (rafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
				if (!applied) return;
				surfaces.forEach((surface, index) => { surface.style.pointerEvents = originalPointerEvents[index]!; });
				backdrops.forEach((backdrop, index) => {
					backdrop.style.opacity = originalOpacity[index]!;
					backdrop.style.transition = originalBackdropTransition[index]!;
				});
				cards.forEach((card, index) => {
					card.style.translate = originalCardTranslate[index]!;
					const restoreTransition = () => {
						card.style.transition = originalCardTransition[index]!;
					};
					if (typeof setTimeout === 'function') {
						setTimeout(restoreTransition, 240);
					} else {
						restoreTransition();
					}
				});
			});
		}

		if (typeof window !== 'undefined') {
			const handleWindowDragEnd = () => finishDrag();
			window.addEventListener('dragend', handleWindowDragEnd, true);
			window.addEventListener('drop', handleWindowDragEnd, false);
			cleanups.push(() => {
				window.removeEventListener('dragend', handleWindowDragEnd, true);
				window.removeEventListener('drop', handleWindowDragEnd, false);
			});
		}

		restoreDropSurface.current = () => {
			for (const cleanup of cleanups) cleanup();
		};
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

	const resolvedDefaultView = toDrawerView(pickerProps.gridVariant ?? pickerProps.defaultGridVariant);
	const content = (
		<SheetsReadOnlyProvider readOnly={readOnlyReason}>
			<SheetsContext.Provider value={sheetsContext ?? null}>
				<div data-slot='sheets-file-picker-stack-card' className='flex h-full min-h-0 flex-col' onDragEnd={finishDrag}>
					{resolvedTransport && !readOnlyReason ? (
						<StorageFilePickerDrawer
							transport={resolvedTransport}
							databaseId={pickerProps.databaseId ?? sheetsContext?.config.databaseId ?? ''}
							initialBucketKey={pickerProps.initialBucketKey ?? undefined}
							lockedBucketKey={pickerProps.lockedBucketKey ?? undefined}
							multiple={pickerProps.multiple}
							accept={pickerProps.accept}
							confirmLabel={pickerProps.confirmLabel}
							title={title}
							description={description}
							hideHeader
							allowDelete={false}
							defaultView={resolvedDefaultView}
							showViewSwitcher={pickerProps.showGridVariantToggle}
							onViewChange={pickerProps.onGridVariantChange ? (nextView) => {
								const nextVariant = toGridVariant(nextView);
								if (nextVariant) pickerProps.onGridVariantChange?.(nextVariant);
							} : undefined}
							onObjectDragStart={startDrag}
							onObjectDragEnd={finishDrag}
							onSelect={(objects) => void commit(() => onCommit(objects))}
							onSelectLink={onCommitLink && ((link) => void commit(() => onCommitLink(link)))}
							onOpenExternalLink={onOpenExternalLink}
							onOpenVideoLink={onOpenVideoLink}
							onClose={onCancel}
							onCancel={onCancel}
							className='h-full flex-1'
						/>
					) : (
						<p role='status' className='text-muted-foreground p-6 text-sm'>
							{readOnlyReason ?? 'Storage is not available.'}
						</p>
					)}
					{saveError && <p role='alert' className='text-destructive shrink-0 px-4 pb-3 text-xs'>{saveError}</p>}
				</div>
			</SheetsContext.Provider>
		</SheetsReadOnlyProvider>
	);
	return queryClient ? <QueryClientProvider client={queryClient}>{content}</QueryClientProvider> : content;
}

function ExternalLinkStackCard({ onCommit, onCancel, mode = 'any' }: {
	onCommit: NonNullable<SheetsFilePickerStackCardProps['onCommitLink']>;
	onCancel: () => void;
	mode?: ExternalLinkMode;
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
		<div data-slot='sheets-external-link-stack-card' data-mode={mode} className='flex flex-col gap-4 px-6 py-5'>
			<ExternalLinkForm mode={mode} onSubmit={submit} disabled={saving} />
			{saveError && <p role='alert' className='text-destructive text-xs'>{saveError}</p>}
			<div className='flex justify-end'>
				<Button type='button' variant='outline' size='sm' disabled={saving} onClick={onCancel}>Cancel</Button>
			</div>
		</div>
	);
}

export interface OpenExternalLinkCardOptions {
	/** `'video'` pre-focuses the form on Vimeo, Vimeo Pro, YouTube, and direct video URLs. Default: `'any'`. */
	mode?: ExternalLinkMode;
	title?: string;
	/** Preferred width in pixels. Defaults to 440 (standard card width). */
	width?: number;
	onCommit: NonNullable<SheetsFilePickerStackCardProps['onCommitLink']>;
}

export interface OpenFilePickerCardOptions extends Omit<SheetsFilePickerStackCardProps, 'onCancel' | 'onOpenExternalLink' | 'onOpenVideoLink'> {
	/** Preferred width in pixels. Defaults to 920, room for the buckets, thumbnails and details side by side. */
	width?: number;
}

export type { ExternalLinkMode, FilePickerGridVariant };

let nextId = 0;

export function openExternalLinkCard(stack: CardStackApi, { mode = 'any', title, width, onCommit }: OpenExternalLinkCardOptions) {
	const id = `sheets-external-link:${++nextId}`;
	const close = () => stack.dismiss(id, { cascade: false });
	return stack.push({
		id,
		title: title ?? (mode === 'video' ? 'Add Video Link' : 'External Link'),
		description: mode === 'video' ? 'Paste a Vimeo, Vimeo Pro, YouTube, or direct video URL.' : 'Paste a Vimeo, YouTube, or direct file URL.',
		icon: mode === 'video' ? <Film className='size-5' /> : <Link2 className='size-5' />,
		headerSize: 'lg',
		width: width ?? 440,
		Component: ExternalLinkStackCard,
		props: {
			mode,
			onCancel: close,
			onCommit: async (link: ExternalLink) => {
				if (await onCommit(link) === false) return false;
				close();
				return true;
			},
		},
	});
}

export function openFilePickerCard(stack: CardStackApi, { width, onCommit, onCommitLink, ...options }: OpenFilePickerCardOptions) {
	const id = `sheets-file-picker:${++nextId}`;
	const linkId = `${id}:external-link`;
	const closeLink = () => stack.dismiss(linkId, { cascade: false });
	const close = () => {
		closeLink();
		stack.dismiss(id, { cascade: false });
	};
	const pushLinkCard = (mode: ExternalLinkMode) => stack.push({
		id: linkId,
		title: mode === 'video' ? 'Add Video Link' : 'External Link',
		description: mode === 'video' ? 'Paste a Vimeo, Vimeo Pro, YouTube, or direct video URL.' : 'Paste a Vimeo, YouTube, or direct file URL.',
		icon: mode === 'video' ? <Film className='size-5' /> : <Link2 className='size-5' />,
		headerSize: 'lg',
		width: 440,
		Component: ExternalLinkStackCard,
		props: {
			mode,
			onCancel: closeLink,
			onCommit: async (link: ExternalLink) => {
				if (await onCommitLink!(link) === false) return false;
				close();
				return true;
			},
		},
	});
	const openLink = onCommitLink && (() => pushLinkCard('any'));
	const openVideoLink = onCommitLink && (() => pushLinkCard('video'));
	const closing = <T,>(save: (value: T) => boolean | Promise<boolean> | void) => async (value: T) => {
		const result = await save(value);
		if (result !== false) close();
		return result !== false;
	};
	return stack.push({
		id,
		title: options.title ?? 'File Picker',
		hideHeader: true,
		width: width ?? 960,
		Component: SheetsFilePickerStackCard,
		props: {
			...options,
			onCommit: closing(onCommit),
			onOpenExternalLink: openLink,
			onOpenVideoLink: openVideoLink,
			onCancel: close,
		},
	});
}

type ContextualFilePickerOptions = Omit<OpenFilePickerCardOptions, 'sheetsContext' | 'queryClient'>;

export function useOpenExternalLinkCard() {
	const stack = useOptionalCardStack();
	const open = useCallback((options: OpenExternalLinkCardOptions) => {
		if (!stack) return;
		return openExternalLinkCard(stack, options);
	}, [stack]);
	return stack ? open : null;
}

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
