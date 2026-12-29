'use client';

// Bridges `<Sheets renderRecordDrawer={...} />` with the CardStack
// `CardStackProvider` / `Stack` / `ProgressiveCardStack` so root records and linked
// records push as native sliding peek cards with two-way sync and zero hacks.

import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { QueryClientProvider, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useCardStack, type CardInjectedProps } from '@constructive-io/ui/stack';

import { SheetsContext, type SheetsContextValue } from '../context/sheets-context';
import { SheetsReadOnlyProvider, useSheetsReadOnlyReason } from '../context/sheets-read-only';
import { RecordDisplayOptionsProvider, useRecordDisplayOptions, type RecordDisplayOptions } from './record-display-options';
import { recordPanelEntryId, type RecordDrawerRenderProps } from './record-panel';
import type { RecordPanelEntry } from './record-target';

export interface CardStackRecordDrawerOptions extends RecordDisplayOptions {
	/** Preferred width in pixels for pushed record peek cards. Default: 440. */
	width?: number;
	/** Prefix for card IDs pushed into `CardStackProvider`. Default: `'sheets-record'`. */
	cardIdPrefix?: string;
}

export interface CardStackRecordDrawerProps extends RecordDrawerRenderProps, CardStackRecordDrawerOptions {}

interface RecordStackCardProps extends CardInjectedProps {
	entryIndex: number;
	entryId: string;
	renderAt: (index: number, entryId: string) => ReactNode;
	sheetsContext: SheetsContextValue | null;
	readOnlyReason: string | null;
	queryClient: QueryClient;
	displayOptions: RecordDisplayOptions;
}

function SheetsRecordStackCard({
	entryIndex,
	entryId,
	renderAt,
	sheetsContext,
	readOnlyReason,
	queryClient,
	displayOptions,
}: RecordStackCardProps) {
	const content = (
		<RecordDisplayOptionsProvider {...displayOptions} inStackCard>
			<div data-slot='sheets-record-stack-card' className='flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5'>
				{renderAt(entryIndex, entryId)}
			</div>
		</RecordDisplayOptionsProvider>
	);
	const wrapped = sheetsContext ? (
		<SheetsContext.Provider value={sheetsContext}>{content}</SheetsContext.Provider>
	) : (
		content
	);
	return (
		<QueryClientProvider client={queryClient}>
			<SheetsReadOnlyProvider readOnly={readOnlyReason ?? false}>{wrapped}</SheetsReadOnlyProvider>
		</QueryClientProvider>
	);
}

function titleOfEntry(entry: RecordPanelEntry): string {
	if (entry.kind === 'new') return `New ${entry.tableName}`;
	return entry.label || entry.tableName;
}

/**
 * Syncs `<Sheets />` record & linked-record entries into the nearest
 * `<CardStackProvider>`.
 *
 * Each entry in `entries` maps 1-to-1 to a peek card: clicking a linked record
 * pushes a new card onto the stack, and dismissing a card in the stack pops the
 * corresponding entry in Sheets (keeping `onRecordOpenChange` in sync).
 */
export function CardStackRecordDrawer({
	entries,
	controller,
	renderEntry,
	returnFocus,
	width = 440,
	cardIdPrefix = 'sheets-record',
	mediaVariant,
	avatarVariant,
	filePickerGridVariant,
	showMediaVariantToggle,
	showGridVariantToggle,
	onMediaVariantChange,
	onFilePickerGridVariantChange,
}: CardStackRecordDrawerProps): null {
	const stack = useCardStack();
	const sheetsContext = useContext(SheetsContext);
	const readOnlyReason = useSheetsReadOnlyReason();
	const queryClient = useQueryClient();
	const parentDisplayOptions = useRecordDisplayOptions();
	const displayOptions: RecordDisplayOptions = {
		mediaVariant: mediaVariant ?? avatarVariant ?? parentDisplayOptions.mediaVariant ?? parentDisplayOptions.avatarVariant,
		avatarVariant: avatarVariant ?? mediaVariant ?? parentDisplayOptions.avatarVariant ?? parentDisplayOptions.mediaVariant,
		filePickerGridVariant: filePickerGridVariant ?? parentDisplayOptions.filePickerGridVariant,
		showMediaVariantToggle: showMediaVariantToggle ?? parentDisplayOptions.showMediaVariantToggle,
		showGridVariantToggle: showGridVariantToggle ?? parentDisplayOptions.showGridVariantToggle,
		onMediaVariantChange: onMediaVariantChange ?? parentDisplayOptions.onMediaVariantChange,
		onFilePickerGridVariantChange: onFilePickerGridVariantChange ?? parentDisplayOptions.onFilePickerGridVariantChange,
	};
	const entriesRef = useRef(entries);
	const renderEntryRef = useRef(renderEntry);
	const controllerRef = useRef(controller);
	const returnFocusRef = useRef(returnFocus);
	entriesRef.current = entries;
	renderEntryRef.current = renderEntry;
	controllerRef.current = controller;
	returnFocusRef.current = returnFocus;

	// Ordered list of `{ entryId, cardId }` currently pushed by this bridge.
	const pushedRef = useRef<Array<{ entryId: string; cardId: string }>>([]);
	const syncingRef = useRef(false);

	useEffect(() => {
		const desiredIds = entries.map(recordPanelEntryId);
		const current = pushedRef.current;

		// Find longest common prefix between currently pushed cards and desired entries.
		let common = 0;
		while (common < current.length && common < desiredIds.length && current[common]!.entryId === desiredIds[common]) {
			common += 1;
		}

		syncingRef.current = true;
		try {
			// Dismiss cards above the common prefix (top-down) without cascading unrelated host cards.
			for (let i = current.length - 1; i >= common; i -= 1) {
				stack.dismiss(current[i]!.cardId, { cascade: false });
			}
			const nextPushed = current.slice(0, common);

			const renderAt = (index: number, id: string) => {
				const direct = entriesRef.current[index];
				if (direct && recordPanelEntryId(direct) === id) {
					return renderEntryRef.current(direct);
				}
				const fallback = entriesRef.current.find((candidate) => recordPanelEntryId(candidate) === id) ?? null;
				return renderEntryRef.current(fallback);
			};

			// Push newly added entries with depth-scoped card IDs so revisited records don't collide.
			for (let i = common; i < entries.length; i += 1) {
				const item = entries[i]!;
				const entryId = desiredIds[i]!;
				const cardId = `${cardIdPrefix}:${i}:${entryId}`;
				stack.push({
					id: cardId,
					title: titleOfEntry(item),
					description: item.kind === 'new' ? 'Create a new record' : 'Inspect and edit record fields',
					icon: <FileText className='size-5' />,
					headerSize: 'lg',
					width,
					Component: SheetsRecordStackCard,
					props: {
						entryIndex: i,
						entryId,
						sheetsContext,
						readOnlyReason,
						queryClient,
						displayOptions,
						renderAt,
					},
					onClose: () => {
						if (syncingRef.current) return;
						const index = pushedRef.current.findIndex((entry) => entry.cardId === cardId);
						if (index < 0) return;
						pushedRef.current = pushedRef.current.slice(0, index);
						controllerRef.current.popTo(index - 1);
						if (index === 0) {
							returnFocusRef.current()?.focus();
						}
					},
				});
				nextPushed.push({ entryId, cardId });
			}

			// Refresh props on retained cards so they re-render with updated data/callbacks.
			for (let i = 0; i < common; i += 1) {
				const { entryId, cardId } = nextPushed[i]!;
				const item = entries[i]!;
				stack.setTitle(cardId, titleOfEntry(item));
				stack.updateProps(cardId, {
					entryIndex: i,
					entryId,
					sheetsContext,
					readOnlyReason,
					queryClient,
					displayOptions,
					renderAt,
				});
			}

			pushedRef.current = nextPushed;
		} finally {
			syncingRef.current = false;
		}
	}, [
		cardIdPrefix,
		displayOptions.avatarVariant,
		displayOptions.filePickerGridVariant,
		displayOptions.mediaVariant,
		displayOptions.onFilePickerGridVariantChange,
		displayOptions.onMediaVariantChange,
		displayOptions.showGridVariantToggle,
		displayOptions.showMediaVariantToggle,
		entries,
		queryClient,
		readOnlyReason,
		sheetsContext,
		stack,
		width,
	]);

	useEffect(() => {
		return () => {
			syncingRef.current = true;
			try {
				for (let i = pushedRef.current.length - 1; i >= 0; i -= 1) {
					stack.dismiss(pushedRef.current[i]!.cardId, { cascade: false });
				}
				pushedRef.current = [];
			} finally {
				syncingRef.current = false;
			}
		};
	}, [stack]);

	return null;
}

/**
 * Convenience factory for `<Sheets renderRecordDrawer={renderCardStackRecordDrawer()} />`
 * inside a `<CardStackProvider>`.
 */
export function renderCardStackRecordDrawer(options?: CardStackRecordDrawerOptions) {
	return (props: RecordDrawerRenderProps) => <CardStackRecordDrawer {...props} {...options} />;
}
