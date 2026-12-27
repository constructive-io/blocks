'use client';

// The record detail panel: a side sheet beside the grid (not modal, so the grid stays
// usable and a click on another row's expand control switches the record). It shows
// one record, a linked record stacked above it (Back returns), or a new-record form.
// Escape or the close button closes it, and focus returns to the grid.
//
// Host workspace apps can supply `renderRecordDrawer` to render the record & linked
// record stack inside their own container (for example `CardStackProvider` /
// `Stack` / `ProgressiveCardStack`) with zero hacks.
//
// The built-in panel opens and closes at once, with no slide: people open it from the
// keyboard and move through records many times in a row, so it must not lag behind them
// (Craft: Hover Restraint). Surfaces inside it (menus, dialogs) keep their own motion.

import { useCallback, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

import { Sheet, SheetContent } from '@constructive-io/ui/sheet';

import type { CellTypeRegistry } from '../cell-types/cell-type-registry';
import {
	SheetsOpenRecordContext,
	SheetsOpenTableContext,
	type SheetsOpenRecordRequest,
	type SheetsOpenTableHandler,
} from '../relations/relation-navigation';
import { RecordCreateView } from './record-create-view';
import type { RecordRelationSectionComponent } from './record-relation-section';
import type { RecordPanelEntry, RecordPanelRecordEntry } from './record-target';
import { RecordView, type RecordNavigation } from './record-view';
import type { RecordPanelController } from './use-record-panel-state';

/** Stable identifier for a record or new-record panel entry (usable as a React key or card stack id). */
export function recordPanelEntryId(entry: RecordPanelEntry): string {
	if (entry.kind === 'new') return `${entry.tableKey}:new`;
	return `${entry.tableKey}:${JSON.stringify(Object.entries(entry.key).sort(([a], [b]) => a.localeCompare(b)))}`;
}

/** Props passed to a host `renderRecordDrawer` hook on `<Sheets />`. */
export interface RecordDrawerRenderProps {
	/** Whether a record or new-record panel is currently open. */
	open: boolean;
	/** The currently active entry (root or top linked record), or null when closed. */
	entry: RecordPanelEntry | null;
	/** Full stack of open entries, bottom (root) to top (linked records). Empty when closed. */
	entries: readonly RecordPanelEntry[];
	/** Panel controller (`openRecord`, `pushRecord`, `back`, `popTo`, `openNew`, `replaceCurrent`, `close`). */
	controller: RecordPanelController;
	/**
	 * Render the record or create view for any entry in `entries` (default: `entry`),
	 * wrapped in `SheetsOpenTableContext` and `SheetsOpenRecordContext` and using plain
	 * semantic HTML (no Base UI Sheet/Dialog context required).
	 */
	renderEntry: (target?: RecordPanelEntry | null) => ReactNode;
	/** Pre-rendered body for the active `entry` (shorthand for `renderEntry(entry)`). */
	children: ReactNode;
	/** Close the entire record panel. */
	close: () => void;
	/** Element that should receive focus when the panel closes (the grid). */
	returnFocus: () => HTMLElement | null;
}

export interface RecordPanelProps {
	controller: RecordPanelController;
	registry: CellTypeRegistry;
	/** Host cell-type overrides (`SheetsConfig.fieldTypeOverrides`). */
	typeOverrides?: Readonly<Record<string, string>>;
	/** Why files cannot be changed here (no storage endpoint), as in the grid; null when they can. */
	mediaReason?: string | null;
	/** Previous/next for a record of the grid's table, from the grid's rows. */
	navigationFor: (entry: RecordPanelRecordEntry) => RecordNavigation;
	/** A write changed rows the grid may show. */
	onGridInvalidate: () => void;
	/** The host's handler for "Open {table}" (impure links), passed to the linked-record sections. */
	onOpenTable?: SheetsOpenTableHandler | null;
	/** The element that takes focus when the panel closes (the grid). */
	returnFocus: () => HTMLElement | null;
	/** Linked-record sections, or null to list a relation's key fields as plain fields. */
	RelationSection?: RecordRelationSectionComponent | null;
	/** Optional host drawer/stack renderer; overrides the built-in right-side `<Sheet>`. */
	renderRecordDrawer?: (props: RecordDrawerRenderProps) => ReactNode;
}

export function RecordPanel({
	controller,
	registry,
	typeOverrides,
	mediaReason = null,
	navigationFor,
	onGridInvalidate,
	onOpenTable,
	returnFocus,
	RelationSection = null,
	renderRecordDrawer,
}: RecordPanelProps) {
	const entry = controller.current;
	const { pushRecord, back, close, replaceCurrent } = controller;

	const openLinked = useCallback(
		(request: SheetsOpenRecordRequest) =>
			pushRecord({ kind: 'record', tableKey: request.tableKey, tableName: request.tableName, key: request.key, label: request.label }),
		[pushRecord],
	);

	const renderSurfaceEntry = useCallback(
		(target: RecordPanelEntry | null | undefined, surface: 'sheet' | 'embedded'): ReactNode => {
			if (!target) return null;
			const targetIsRoot = target === controller.root;
			const targetIndex = controller.entries.indexOf(target);
			const showBack = surface === 'sheet' ? controller.canGoBack : targetIndex > 0;
			const handleBack = surface === 'sheet' ? back : () => controller.popTo(targetIndex - 1);
			return (
				<SheetsOpenTableContext.Provider value={onOpenTable ?? null}>
					<SheetsOpenRecordContext.Provider value={openLinked}>
						<div
							className='contents'
							onKeyDown={(event) => {
								if (surface === 'sheet' && event.key === 'Escape' && !event.defaultPrevented) {
									event.preventDefault();
									close();
								}
							}}
						>
							{target.kind === 'record' ? (
								<RecordView
									key={recordPanelEntryId(target)}
									entry={target}
									registry={registry}
									typeOverrides={typeOverrides}
									mediaReason={mediaReason}
									navigation={targetIsRoot ? navigationFor(target) : undefined}
									onBack={showBack ? handleBack : undefined}
									onOpenRecord={openLinked}
									onDeleted={() => {
										onGridInvalidate();
										const next = targetIsRoot ? navigationFor(target).next : null;
										if (next) next();
										else replaceCurrent(null);
									}}
									onInvalidate={onGridInvalidate}
									RelationSection={RelationSection}
									surface={surface}
								/>
							) : (
								<RecordCreateView
									key={recordPanelEntryId(target)}
									entry={target}
									registry={registry}
									typeOverrides={typeOverrides}
									mediaReason={mediaReason}
									onCreated={(created) => replaceCurrent(created)}
									onCancel={close}
									onInvalidate={onGridInvalidate}
									onOpenRecord={openLinked}
									RelationSection={RelationSection}
									surface={surface}
								/>
							)}
						</div>
					</SheetsOpenRecordContext.Provider>
				</SheetsOpenTableContext.Provider>
			);
		},
		[
			RelationSection,
			back,
			close,
			controller,
			mediaReason,
			navigationFor,
			onGridInvalidate,
			onOpenTable,
			openLinked,
			registry,
			replaceCurrent,
			typeOverrides,
		],
	);

	const renderEmbeddedEntry = useCallback(
		(target?: RecordPanelEntry | null) => renderSurfaceEntry(target === undefined ? entry : target, 'embedded'),
		[entry, renderSurfaceEntry],
	);

	if (renderRecordDrawer) {
		return (
			<>
				{renderRecordDrawer({
					open: entry !== null,
					entry,
					entries: controller.entries,
					controller,
					renderEntry: renderEmbeddedEntry,
					children: renderEmbeddedEntry(entry),
					close,
					returnFocus,
				})}
			</>
		);
	}

	return (
		<MotionConfig skipAnimations>
			<Sheet
				open={entry !== null}
				onOpenChange={(open) => {
					if (!open) close();
				}}
				modal={false}
				disablePointerDismissal
			>
				<SheetContent
					side='right'
					overlay={false}
					data-slot='record-panel'
					className='w-full gap-0 sm:max-w-xl'
					finalFocus={() => returnFocus() ?? true}
				>
					<MotionConfig skipAnimations={false}>{renderSurfaceEntry(entry, 'sheet')}</MotionConfig>
				</SheetContent>
			</Sheet>
		</MotionConfig>
	);
}
