'use client';

// One field of the record panel. It uses the grid's own pieces: the cell type and
// read-only reason from the model routing, the cell factories for the shown value,
// the edit intent and the editor components (built-in or a host override), and
// `parseColumnInput` for every value. Simple values edit in place (text, numbers,
// booleans); every other kind opens the same editor the grid opens, inline below the
// field. A field that cannot be changed shows why.

import { useContext, useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import { Check, ChevronDown, Circle, Copy, Eye, FolderOpen, Lock, Maximize2, Pencil, RectangleHorizontal, Square } from 'lucide-react';

import type { ColumnModel, TableModel } from '@constructive-io/data';
import { pageContext } from '@constructive-io/data/page-context';
import { Button } from '@constructive-io/ui/button';
import type { StorageObject } from '@constructive-io/ui/storage';
import { toast } from '@constructive-io/ui/toast';

import type { CellTypeRegistry } from '../cell-types/cell-type-registry';
import { readArrayValue } from '../cell-types/array-value';
import { TABULAR_TEXT_TYPES } from '../cell-types/cell-type-groups';
import { choiceLabel } from '../cell-types/column-value';
import { GeometryCellView } from '../cell-model/views/geometry-view';
import { ImageCellView } from '../cell-model/views/image-view';
import type { CellProps } from '../cell-model/cell-props';
import type { SheetsCell } from '../cell-model/sheets-cell';
import { uriCellHref } from '../cell-model/uri-link';
import type { CellType } from '../cell-types/types';
import { SheetsContext } from '../context/sheets-context';
import { EditorFocusTrap } from '../grid/editors/editor-focus-trap';
import { OverlayMeasureContext } from '../grid/editors/overlay-viewport-guard';
import { resolveEditIntent } from '../grid-dom/editors/edit-intent';
import { useFileCellWriter, useResolveColumnUpload } from '../hooks/use-sheets-upload';
import type { SheetsRowIdentifier } from '../row-identity';
import { appendFileElements, CONSTRUCTIVE_STORAGE_OBJECT_MIME, readStorageObject, storedFileElements } from '../uploads/storage-object';
import { cn } from '../utils/cn';
import { isImageFile, storedFilesOf } from '../utils/file.utils';
import { formatCompactUuid, isCompactUuidField, isUuidString } from '../utils/uuid.utils';
import { filePickerTransport, useOpenExternalLinkCard, useOpenFilePickerCard } from './card-stack-file-picker-card';
import { externalLinkElement } from '../uploads/external-link-value';
import { useOpenGeometryMapCard } from './card-stack-map-card';
import { useRecordDisplayOptions, type RecordMediaVariant } from './record-display-options';
import { RecordMediaField } from './record-media-field';
import { StatusPill } from './status-pill';

/** Editors render inline in the panel; this bounds their own scroll areas. */
const EDITOR_MAX_HEIGHT = 420;
const EDITOR_MEASURE = { maxHeight: EDITOR_MAX_HEIGHT, shouldFlip: false };
const noop = () => {};
const MEDIA_VARIANT_ITEMS: { value: RecordMediaVariant; label: string; Icon: typeof RectangleHorizontal }[] = [
	{ value: 'banner', label: 'Banner', Icon: RectangleHorizontal },
	{ value: 'square', label: 'Square', Icon: Square },
	{ value: 'circle', label: 'Circle', Icon: Circle },
];

export interface RecordFieldProps {
	/** Field name. */
	name: string;
	/** Readable label. */
	label: string;
	/** Column comment, or null. */
	description: string | null;
	column: ColumnModel;
	/** The routed cell type key (built-in or host override). */
	cellType: string;
	/** Why the field cannot be changed here, or null. */
	readOnlyReason: string | null;
	/** A value must be given (shown with a marker). */
	required: boolean;
	/** What an empty value reads as, when not "Empty" (a field a new record gets filled in). */
	emptyText?: string | null;
	/** The stored (or entered) value. */
	value: unknown;
	/** The neutral cell for the value (from the grid's cell factories). */
	cell: SheetsCell;
	/** A save of this field is in flight. */
	saving: boolean;
	/** The last problem with this field, or null. */
	error: string | null;
	registry: CellTypeRegistry;
	table: TableModel;
	/** The record (saved values, or the values of a new record). */
	row: Readonly<Record<string, unknown>> | null;
	/** The saved record's identifier, or null for a new record. */
	rowIdentifier: SheetsRowIdentifier | null;
	/** A stable id of the record entry (an editor's `rowId`). */
	recordId: string;
	/** Save a value. `fromText` is true for typed text. Resolves true when it was kept. */
	onSave: (value: unknown, fromText: boolean) => Promise<boolean> | boolean;
	/** A self-committing editor (files) changed several fields. */
	onCommitPatch: (patch: Record<string, unknown>) => void;
	/** A self-committing editor wrote to the server. */
	onInvalidate: () => void;
	/** Optional layout variant override for single-image / Avatar media fields. */
	mediaVariant?: RecordMediaVariant;
}

function seedText(value: unknown): string {
	if (value === null || value === undefined) return '';
	return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** The shown value, laid out for a panel (no grid roles). */
function FieldValue({
	cell,
	value,
	name,
	recordId,
	readOnlyReason,
	emptyText,
}: {
	cell: SheetsCell;
	value: unknown;
	name: string;
	recordId: string;
	readOnlyReason: string | null;
	/** What an empty value reads as. */
	emptyText: string;
}) {
	const props: CellProps = {
		cell,
		value,
		colKey: name,
		rowId: recordId,
		rowIndex: -1,
		column: { key: name, name, cellType: (cell.meta?.cellType ?? 'unknown') as CellType },
		isEditing: false,
		onStartEdit: noop,
		disabled: true,
		readOnlyReason: readOnlyReason ?? undefined,
	};
	if (cell.styleHint?.unreadable) return <p className='text-muted-foreground text-sm italic'>{cell.displayData}</p>;
	switch (cell.kind) {
		case 'image':
			return <div className='h-9'><ImageCellView {...props} /></div>;
		case 'geometry':
			return <div className='h-9'><GeometryCellView {...props} /></div>;
		case 'badges': {
			const items = Array.isArray(cell.data) ? (cell.data as string[]) : [];
			if (items.length === 0) return <p className='text-muted-foreground text-sm'>{emptyText}</p>;
			return (
				<ul className='flex flex-wrap gap-1'>
					{items.map((item, index) => (
						<li key={`${index}-${item}`} className='bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs font-medium tabular-nums'>
							{item}
						</li>
					))}
				</ul>
			);
		}
		case 'uri': {
			if (!cell.displayData) return <p className='text-muted-foreground text-sm'>{emptyText}</p>;
			// Only an address that may open is a link (the grid's rule); other text stays text.
			const href = uriCellHref(cell);
			return href ? (
				<a
					href={href}
					target={href.startsWith('mailto:') ? undefined : '_blank'}
					rel='noreferrer'
					className='text-foreground text-sm break-all underline decoration-muted-foreground/45 underline-offset-3 transition-colors hover:decoration-foreground'
				>
					{cell.displayData}
				</a>
			) : (
				<p className='text-sm break-all'>{cell.displayData}</p>
			);
		}
		default: {
			if (!cell.displayData) return <p className='text-muted-foreground text-sm'>{emptyText}</p>;
			const compactUuid = isCompactUuidField(cell.meta?.cellType, name) && isUuidString(cell.displayData);
			const shown = compactUuid ? formatCompactUuid(cell.displayData) : cell.displayData;
			const exactTitle = typeof cell.meta?.title === 'string' && cell.meta.title !== shown
				? cell.meta.title
				: compactUuid
					? cell.displayData
					: undefined;
			return (
				<p
					className={cn(
						'text-sm break-words whitespace-pre-wrap',
						(compactUuid || cell.kind === 'number' || TABULAR_TEXT_TYPES.has(cell.meta?.cellType ?? '')) && 'tabular-nums',
						compactUuid && 'font-mono text-xs',
					)}
					// A date, time, range, or compact UUID shown differently from its stored text carries the exact text here, as in the grid.
					title={exactTitle}
				>
					{shown}
				</p>
			);
		}
	}
}

export function CopyValueButton({ text, label, className }: { text: string; label: string; className?: string }) {
	const [copied, setCopied] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
	const copy = () => {
		if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return;
		void navigator.clipboard.writeText(text).then(() => {
			setCopied(true);
			if (timer.current) clearTimeout(timer.current);
			timer.current = setTimeout(() => setCopied(false), 1500);
		}, () => {});
	};
	return (
		<button
			type='button'
			aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
			title={copied ? 'Copied' : `Copy ${label}`}
			onClick={copy}
			className={cn(
				'text-muted-foreground hover:text-foreground hover:bg-muted/70 flex size-6 shrink-0 items-center justify-center rounded-md transition-opacity',
				className,
			)}
		>
			{copied ? <Check className='size-3.5 text-emerald-600 dark:text-emerald-400' aria-hidden /> : <Copy className='size-3.5' aria-hidden />}
		</button>
	);
}

/** Text and numbers edit in place: saved on blur or Enter (Ctrl/Cmd+Enter in multi-line text), Escape restores. */
function TextValue({ id, label, column, value, numeric, describedBy, placeholder, onSave }: {
	id: string;
	label: string;
	column: ColumnModel;
	value: unknown;
	numeric: boolean;
	describedBy: string | undefined;
	placeholder: string | undefined;
	onSave: (value: unknown, fromText: boolean) => Promise<boolean> | boolean;
}) {
	const seed = seedText(value);
	const [text, setText] = useState(seed);
	const [dirty, setDirty] = useState(false);
	// A saved or refetched value replaces the text unless the user is still typing.
	useEffect(() => {
		if (!dirty) setText(seed);
	}, [seed, dirty]);

	const multiline = column.value.kind === 'text' && !column.value.options;
	const savingRef = useRef(false);

	async function save() {
		if (!dirty || savingRef.current) return;
		savingRef.current = true;
		const kept = await onSave(text, true);
		savingRef.current = false;
		if (kept) setDirty(false);
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
		if (e.key === 'Escape') {
			if (!dirty) return;
			// Restore the stored value; the panel stays open.
			e.preventDefault();
			e.stopPropagation();
			setText(seed);
			setDirty(false);
			return;
		}
		if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			void save();
		}
	}

	const canCopy = !multiline && text.length > 0;
	const shared = {
		id,
		value: text,
		'aria-describedby': describedBy,
		placeholder,
		onBlur: (): void => void save(),
		onKeyDown: handleKeyDown,
		spellCheck: false,
		className: cn(
			'placeholder:text-subtle-foreground bg-background border-input hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-ring/25 dark:bg-input/32 min-h-9 w-full rounded-lg border px-3 py-1.5 text-sm leading-5 shadow-2xs outline-none transition-[border-color,box-shadow] focus-visible:ring-2',
			numeric && 'tabular-nums',
			canCopy && 'pe-8',
		),
	};
	return multiline ? (
		<textarea
			{...shared}
			className={cn(shared.className, 'block resize-none')}
			rows={Math.min(8, Math.max(1, text.split('\n').length))}
			onChange={(e) => {
				setDirty(true);
				setText(e.target.value);
			}}
		/>
	) : (
		<div className='group/input relative'>
			<input
				{...shared}
				inputMode={numeric ? 'decimal' : undefined}
				onChange={(e) => {
					setDirty(true);
					setText(e.target.value);
				}}
			/>
			{canCopy ? (
				<CopyValueButton
					text={text}
					label={label}
					className='absolute end-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/input:opacity-100 focus-visible:opacity-100'
				/>
			) : null}
		</div>
	);
}

/** A boolean is a choice of Yes, No and (when the field accepts no value) Empty, so no value never reads as No. */
function BooleanValue({ name, column, value, describedBy, onSave }: {
	name: string;
	column: ColumnModel;
	value: unknown;
	describedBy: string | undefined;
	onSave: (value: unknown, fromText: boolean) => Promise<boolean> | boolean;
}) {
	const groupName = useId();
	const choices: { label: string; value: boolean | null }[] = [
		{ label: 'Yes', value: true },
		{ label: 'No', value: false },
		...(column.nullable ? [{ label: 'Empty', value: null }] : []),
	];
	const current = value === true || value === false ? value : null;
	return (
		<div
			role='radiogroup'
			aria-label={name}
			aria-describedby={describedBy}
			className='border-input bg-muted/40 inline-flex min-h-9 w-fit items-center gap-0.5 rounded-lg border p-0.5 shadow-2xs'
		>
			{choices.map((choice) => {
				const selected = current === choice.value;
				return (
					<label
						key={choice.label}
						className={cn(
							'flex h-7.5 cursor-pointer items-center justify-center rounded-md px-3 text-xs font-medium transition-colors select-none focus-within:ring-2 focus-within:ring-ring/40 has-[:focus-visible]:forced-colors:outline-2 has-[:focus-visible]:forced-colors:outline-offset-1 has-[:focus-visible]:forced-colors:outline-[Highlight]',
							selected
								? 'bg-background text-foreground ring-border/60 shadow-xs ring-1 forced-colors:border forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						<input
							type='radio'
							name={groupName}
							checked={selected}
							onChange={() => void onSave(choice.value, false)}
							className='sr-only'
						/>
						{choice.label}
					</label>
				);
			})}
		</div>
	);
}

function useRecordFileActions(field: RecordFieldProps) {
	const context = useContext(SheetsContext);
	const displayOptions = useRecordDisplayOptions();
	const open = useOpenFilePickerCard();
	const openLink = useOpenExternalLinkCard();
	const resolveUpload = useResolveColumnUpload();
	const write = useFileCellWriter();
	const latestField = useRef(field);
	latestField.current = field;
	const { column, table, cell, readOnlyReason } = field;
	const model = column.value.file;
	const canChoose = open && context?.storage && !readOnlyReason && !cell.readonly && (cell.kind === 'image' || model);
	const save = async (elements: unknown[]) => {
		const { value, rowIdentifier, recordId, onSave, onInvalidate } = latestField.current;
		const next = appendFileElements(column, value, elements);
		if (rowIdentifier == null) return onSave(next, false);
		await write({ table, column, rowId: recordId, rowKey: rowIdentifier, value: next });
		onInvalidate();
		return true;
	};
	const saveObjects = async (objects: StorageObject[]) => objects.length
		? save(await storedFileElements(column, objects, () => resolveUpload(table, column)))
		: false;
	if (!canChoose) return null;
	const isImageOnly = model?.kind === 'image' || (!model && cell.meta?.cellType === 'image');
	const allowsVideoLinkShortcut = !isImageOnly && (Boolean(model?.multiple) || /video/i.test(column.name));
	return {
		choose: () => open({
			transport: filePickerTransport(context, model),
			initialBucketKey: model?.bucketKey,
			lockedBucketKey: model?.bucketKey,
			multiple: model?.multiple,
			accept: isImageOnly ? 'image/*' : undefined,
			defaultGridVariant: displayOptions.filePickerGridVariant,
			onGridVariantChange: displayOptions.onFilePickerGridVariantChange,
			showGridVariantToggle: displayOptions.showGridVariantToggle,
			onCommit: saveObjects,
			onCommitLink: (link) => save([externalLinkElement(column, link)]),
		}),
		openVideoLink: allowsVideoLinkShortcut && openLink
			? () => openLink({
				mode: 'video',
				onCommit: (link) => save([externalLinkElement(column, link)]),
			})
			: undefined,
		drop: async (payload: string) => {
			try {
				const object = readStorageObject(payload);
				if (!object) throw new Error('The dropped storage file could not be read.');
				if (model?.bucketKey && object.bucketId !== model.bucketKey) {
					const buckets = await filePickerTransport(context, model)?.listBuckets();
					if (!buckets?.some((bucket) => bucket.id === object.bucketId && bucket.key === model.bucketKey)) {
						throw new Error('This column keeps its files in a different bucket.');
					}
				}
				await saveObjects([object]);
			} catch (error) {
				toast.error({ message: error instanceof Error ? error.message : 'Could not save the dropped file.' });
			}
		},
	};
}

export function RecordField(props: RecordFieldProps) {
	const { name, label, description, column, cellType, readOnlyReason, required, value, cell, saving, error, registry } = props;
	const displayOptions = useRecordDisplayOptions();
	const mediaVariant = props.mediaVariant ?? displayOptions.mediaVariant ?? displayOptions.avatarVariant ?? 'square';
	const openMapCard = useOpenGeometryMapCard();
	const fileActions = useRecordFileActions(props);
	const [editing, setEditing] = useState(false);
	const [dropTarget, setDropTarget] = useState(false);
	const dropping = useRef(false);
	const canDrop = (event: DragEvent<HTMLDivElement>) =>
		!editing && !saving && !dropping.current && event.dataTransfer.types.includes(CONSTRUCTIVE_STORAGE_OBJECT_MIME);
	const hoverDrop = (event: DragEvent<HTMLDivElement>) => {
		if (!canDrop(event)) return;
		event.preventDefault();
		event.dataTransfer.dropEffect = 'copy';
		setDropTarget(true);
	};
	const emptyText = props.emptyText ?? 'Empty';
	const inputId = useId();
	const noteId = useId();
	const editButtonRef = useRef<HTMLButtonElement>(null);
	// When the editor closes, the Edit button that replaces it takes focus back, so the keyboard
	// stays on this field. The editor and the button that opened it are gone by then: focus is
	// either lost (on the page) or back where it was when Edit was pressed (the focus trap
	// restores that element; a click does not focus a button in every browser).
	const focusBeforeEdit = useRef<Element | null>(null);
	const refocusEditButton = useRef(false);
	const openEditor = () => {
		focusBeforeEdit.current = document.activeElement;
		setDropTarget(false);
		setEditing(true);
	};
	const closeEditor = () => {
		refocusEditButton.current = true;
		setEditing(false);
	};
	useEffect(() => {
		if (editing || !refocusEditButton.current) return;
		refocusEditButton.current = false;
		const active = document.activeElement;
		if (active === null || active === document.body || active === focusBeforeEdit.current) editButtonRef.current?.focus();
	}, [editing]);

	const intent = useMemo(
		() => resolveEditIntent(cellType, { readonly: Boolean(readOnlyReason) }, registry.getEditorComponent),
		[cellType, readOnlyReason, registry],
	);
	const notes = readOnlyReason || error || description ? noteId : undefined;
	const multipleFiles = column.value.isArray || Boolean(column.value.file?.multiple);
	const showMedia = cell.kind === 'image' && !cell.styleHint?.unreadable && column.value.kind === 'file'
		&& column.value.file?.kind !== 'attachment';
	const fileKind = column.value.file?.kind ?? 'upload';
	const isSingleImageMedia = showMedia && !multipleFiles
		&& (fileKind === 'image' || storedFilesOf(value).some((file) => isImageFile(file, fileKind)));
	const showMediaVariantHoverToggle = isSingleImageMedia
		&& Boolean(displayOptions.showMediaVariantToggle && displayOptions.onMediaVariantChange);
	const nativePoint = column.value.kind === 'point' && !column.value.isArray;
	const mapCardButton = (cell.kind === 'geometry' || nativePoint) && openMapCard ? (
		<Button
			size='icon-xs'
			variant='outline'
			aria-label={`Open ${label} in map card`}
			title='Open in card'
			data-slot='record-field-open-map-card'
			onClick={() => openMapCard({
				value,
				title: label,
				expectedType: column.value.geometrySubtype ?? undefined,
				defaultSrid: column.value.srid ?? undefined,
				nullable: column.nullable,
				nativePoint,
				readOnlyReason,
				onCommit: (next) => props.onSave(next, false),
			})}
		>
			<Maximize2 aria-hidden />
		</Button>
	) : null;
	const cardButton = fileActions ? (
		<Button
			type='button'
			size={showMedia && multipleFiles ? 'icon-xs' : 'icon-sm'}
			variant={showMedia && !multipleFiles ? 'ghost' : 'outline'}
			className={showMedia && !multipleFiles ? 'text-muted-foreground hover:text-foreground' : undefined}
			aria-label={`Choose file for ${label}`}
			title={`Choose file for ${label}`}
			data-slot='record-field-open-file-picker-card'
			onClick={fileActions.choose}
		>
			<FolderOpen aria-hidden />
		</Button>
	) : mapCardButton;

	let control: React.ReactNode;
	if (intent.mode === 'inline-edit') {
		control = (
			<TextValue
				id={inputId}
				label={label}
				column={column}
				value={value}
				numeric={cell.kind === 'number'}
				describedBy={notes}
				placeholder={props.emptyText ?? undefined}
				onSave={props.onSave}
			/>
		);
	} else if (intent.mode === 'inline-toggle') {
		control = <BooleanValue name={label} column={column} value={value} describedBy={notes} onSave={props.onSave} />;
	} else if (intent.mode === 'overlay') {
		const Editor = intent.editor;
		const viewing = Boolean(readOnlyReason);
		const actionLabel = `${viewing ? 'View' : 'Edit'} ${label}`;
		const isChoiceField = cellType === 'select' || cellType === 'enum' || cellType === 'multi-select' || Boolean(column.value.options?.length);
		const choiceValues = isChoiceField
			? (column.value.isArray || cellType === 'multi-select'
				? (readArrayValue(value) ?? (typeof value === 'string' ? [value] : [])).filter((entry): entry is string => typeof entry === 'string' && entry !== '')
				: typeof value === 'string' && value !== '' ? [value] : [])
			: [];
		control = editing ? (
			<EditorFocusTrap onEscape={closeEditor} className='relative min-w-0 [&>div>*]:max-w-full! [&>div>*]:min-w-0!'>
				<OverlayMeasureContext.Provider value={EDITOR_MEASURE}>
					<Editor
						value={value}
						cell={cell}
						colKey={name}
						rowId={props.recordId}
						rowIdentifier={props.rowIdentifier}
						row={props.row}
						rowIndex={-1}
						tableName={props.table.name}
						column={column}
						relation={null}
						table={props.table}
						readOnlyReason={readOnlyReason}
						onCommit={(next) => {
							closeEditor();
							void props.onSave(next, false);
						}}
						onCommitPatch={(patch) => {
							closeEditor();
							props.onCommitPatch(patch);
						}}
						onInvalidateData={props.onInvalidate}
						onCancel={closeEditor}
						overlay={{ maxHeight: EDITOR_MAX_HEIGHT, flipped: false }}
					/>
				</OverlayMeasureContext.Provider>
			</EditorFocusTrap>
		) : showMedia ? (
			<RecordMediaField
				column={column}
				table={props.table}
				recordId={props.recordId}
				label={label}
				value={value}
				multiple={multipleFiles}
				readOnly={viewing}
				saving={saving}
				emptyText={emptyText}
				actionRef={editButtonRef}
				describedBy={notes}
				variant={mediaVariant}
				onOpen={openEditor}
				onChooseFile={fileActions?.choose}
				pickerAction={cardButton}
				onOpenVideoLink={fileActions?.openVideoLink}
				onRemove={async (next) => {
					if (await props.onSave(next, false)) props.onInvalidate();
				}}
			/>
		) : isChoiceField ? (
			<button
				ref={editButtonRef}
				type='button'
				aria-label={actionLabel}
				title={actionLabel}
				aria-describedby={[`${inputId}-value`, notes].filter(Boolean).join(' ')}
				onClick={openEditor}
				className='bg-background border-input hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-ring/25 dark:bg-input/32 flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left shadow-2xs outline-none transition-[border-color,box-shadow] focus-visible:ring-2'
			>
				<span id={`${inputId}-value`} className='flex min-w-0 flex-1 flex-wrap items-center gap-1'>
					{choiceValues.length > 0 ? (
						choiceValues.map((entry) => (
							<StatusPill key={entry} value={entry} label={choiceLabel(column, entry)} />
						))
					) : (
						<span className='text-muted-foreground text-sm'>{emptyText}</span>
					)}
				</span>
				<ChevronDown aria-hidden className='text-muted-foreground size-4 shrink-0' />
			</button>
		) : (
			<div className='bg-background border-input hover:border-foreground/25 dark:bg-input/32 flex min-h-9 items-start justify-between gap-2 rounded-lg border py-1 ps-3 pe-1.5 shadow-2xs transition-[border-color,box-shadow]'>
				{/* A one-line value shares the Edit button's center line; a taller value keeps the button at its top. */}
				<div className='flex min-h-7 min-w-0 flex-1 flex-col justify-center'>
					<FieldValue cell={cell} value={value} name={name} recordId={props.recordId} readOnlyReason={readOnlyReason} emptyText={emptyText} />
				</div>
				<div className='flex min-h-7 shrink-0 items-center gap-0.5'>
					<Button
						ref={editButtonRef}
						type='button'
						size='icon-xs'
						variant='ghost'
						className='text-muted-foreground hover:text-foreground'
						aria-label={actionLabel}
						title={actionLabel}
						aria-describedby={notes}
						onClick={openEditor}
					>
						{viewing ? <Eye aria-hidden className='size-3.5' /> : <Pencil aria-hidden className='size-3.5' />}
					</Button>
					{cardButton}
				</div>
			</div>
		);
	} else {
		const field = <FieldValue cell={cell} value={value} name={name} recordId={props.recordId} readOnlyReason={readOnlyReason} emptyText={emptyText} />;
		const copyableText = readOnlyReason && cell.displayData && cell.kind !== 'image' && cell.kind !== 'geometry' ? cell.displayData : null;
		const boxedReadOnly = cell.kind !== 'image' && cell.kind !== 'geometry';
		control = boxedReadOnly ? (
			<div
				className={cn(
					'group/readonly border-border/50 bg-muted/35 flex min-h-9 items-center justify-between gap-2 rounded-lg border py-1.5 ps-3',
					copyableText || cardButton ? 'pe-1.5' : 'pe-3',
				)}
			>
				<div className='flex min-w-0 flex-1 flex-col justify-center'>{field}</div>
				{copyableText ? (
					<CopyValueButton
						text={copyableText}
						label={label}
						className='opacity-65 group-hover/readonly:opacity-100 focus-visible:opacity-100'
					/>
				) : null}
				{cardButton}
			</div>
		) : cardButton ? (
			<div className='group/readonly flex items-center justify-between gap-2'>
				<div className='flex min-h-7 min-w-0 flex-1 flex-col justify-center'>{field}</div>
				{cardButton}
			</div>
		) : field;
	}

	return (
		<div
			data-slot='record-field'
			data-field={name}
			{...(props.rowIdentifier !== null && pageContext.field({ field: name }))}
			className={cn('group/field flex flex-col gap-1.5', fileActions && dropTarget && 'rounded-lg ring-2 ring-foreground/40 ring-offset-2')}
			data-drop-target={fileActions && dropTarget ? 'true' : undefined}
			onDragEnter={fileActions ? hoverDrop : undefined}
			onDragOver={fileActions ? hoverDrop : undefined}
			onDragLeave={fileActions ? (event) => {
				if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDropTarget(false);
			} : undefined}
			onDrop={fileActions ? (event) => {
				setDropTarget(false);
				if (!canDrop(event)) return;
				event.preventDefault();
				event.stopPropagation();
				dropping.current = true;
				void fileActions.drop(event.dataTransfer.getData(CONSTRUCTIVE_STORAGE_OBJECT_MIME)).finally(() => { dropping.current = false; });
			} : undefined}
		>
			<div className='flex min-h-4 items-center justify-between gap-2'>
				<label htmlFor={intent.mode === 'inline-edit' ? inputId : undefined} className='text-foreground/85 flex items-center gap-1 text-xs font-medium leading-4'>
					{label}
					{required ? <span aria-hidden className='text-muted-foreground'>*</span> : null}
				</label>
				{saving ? (
					<span className='text-muted-foreground text-xs font-normal'>Saving…</span>
				) : showMediaVariantHoverToggle ? (
					<div
						role='group'
						aria-label={`${label} display style`}
						data-slot='record-media-variant-toggle'
						className='border-border/70 bg-background/95 pointer-events-none inline-flex items-center gap-0.5 rounded-md border p-0.5 opacity-0 shadow-xs backdrop-blur-xs transition-opacity duration-150 group-hover/field:pointer-events-auto group-hover/field:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100'
					>
						{MEDIA_VARIANT_ITEMS.map(({ value: variantValue, label: variantLabel, Icon }) => {
							const active = mediaVariant === variantValue;
							return (
								<button
									key={variantValue}
									type='button'
									aria-label={`${variantLabel} layout`}
									aria-pressed={active}
									title={`${variantLabel} layout`}
									onClick={() => displayOptions.onMediaVariantChange?.(variantValue)}
									className={cn(
										'flex size-5 items-center justify-center rounded-sm transition-colors',
										active
											? 'bg-foreground text-background'
											: 'text-muted-foreground hover:bg-muted hover:text-foreground',
									)}
								>
									<Icon className='size-3' aria-hidden='true' />
								</button>
							);
						})}
					</div>
				) : null}
			</div>
			{control}
			{notes ? (
				<div id={noteId} className='flex flex-col gap-0.5'>
					{description ? <p className='text-muted-foreground text-xs leading-4'>{description}</p> : null}
					{readOnlyReason ? (
						<p data-slot='record-field-reason' className='text-muted-foreground flex items-start gap-1 text-xs leading-4'>
							<Lock aria-hidden className='mt-0.5 size-3 shrink-0' />
							{readOnlyReason}
						</p>
					) : null}
					{error ? (
						<p role='alert' className='text-destructive text-xs whitespace-pre-wrap'>
							{error}
						</p>
					) : null}
				</div>
			) : null}
		</div>
	);
}
