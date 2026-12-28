'use client';

// Small form for values made of named fields: records (composite values), plain x/y
// points and durations. The fields come from the column's write input
// (`column.value.input.fields`), so the form matches what the API accepts. The whole
// value is checked by `parseColumnInput` before it is committed; a problem shows in
// the form and nothing is written.

import { useMemo, useState } from 'react';
import { Map, Maximize2 } from 'lucide-react';

import type { ColumnModel, InputFieldModel } from '@constructive-io/data';
import { Button } from '@constructive-io/ui/button';

import { EditorFooter, EditorHeader, editorClear, modifierKeyLabel } from '../../grid/editors/editor-frame';
import { IntervalPresets, formatIntervalPreview } from '../../grid/editors/interval-editor';
import { MapLoadBoundary } from '../../grid/editors/map-load-boundary';
import { OVERLAY_SM } from '../../grid/editors/overlay-presets';
import { parseColumnInput } from '../../cell-types/column-value';
import { fieldLabel } from '../../cell-types/field-label';
import type { GeometryTextDraft } from '../../grid/editors/geometry-editor';
import { useOpenGeometryMapCard } from '../../record/card-stack-map-card';
import { cn } from '../../utils/cn';
import { parseGeometryValue } from '../../utils/geometry-format';
import { MapPicker } from '../../utils/map-picker';
import { useMapSettings } from '../../utils/map-settings';
import type { EditorProps } from './editor-props';

function fieldText(value: unknown): string {
	if (value === null || value === undefined) return '';
	return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function seedFields(fields: readonly InputFieldModel[], value: unknown): Record<string, string> {
	const record = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
	return Object.fromEntries(fields.map((field) => [field.name, fieldText(record[field.name])]));
}

/** Plain-language hint for a field's value, from its standard GraphQL type. */
function fieldHint(field: InputFieldModel): string | undefined {
	switch (field.value.typeName) {
		case 'Int':
		case 'BigInt':
			return 'Whole number';
		case 'Float':
		case 'BigFloat':
			return 'Number';
		case 'Date':
			return 'Date, for example 2024-01-31';
		case 'Datetime':
			return 'Date and time';
		default:
			return undefined;
	}
}

interface RecordFormProps {
	column: ColumnModel;
	value: unknown;
	title: string;
	onCommit: (next: unknown) => void;
	onCancel?: () => void;
	onExpandToCard?: (value: unknown, initialTextDraft?: GeometryTextDraft) => void;
	/** Field names in the order to show them; fields not listed follow in the API's order. */
	fieldOrder?: readonly string[];
}

function orderFields(fields: readonly InputFieldModel[], order: readonly string[] | undefined): readonly InputFieldModel[] {
	if (!order) return fields;
	const rank = (name: string) => {
		const index = order.indexOf(name);
		return index === -1 ? order.length : index;
	};
	return [...fields].sort((a, b) => rank(a.name) - rank(b.name));
}

const NUMERIC_TYPES = new Set(['Float', 'BigFloat', 'Int', 'BigInt']);

/** The form itself, for a column whose write input lists its fields. */
export function RecordForm({ column, value, title, onCommit, onCancel, onExpandToCard, fieldOrder }: RecordFormProps) {
	const fields = useMemo(() => orderFields(column.value.input?.fields ?? [], fieldOrder), [column, fieldOrder]);
	const isPoint = column.value.kind === 'point' || (
		fields.length === 2 && ['x', 'y'].every((name) => fields.some((field) => field.name === name && NUMERIC_TYPES.has(field.value.typeName)))
	);
	const isInterval = column.value.kind === 'interval';
	const focusField = isInterval && fields.some((field) => field.name === 'days') ? 'days' : fields[0]?.name;
	const [texts, setTexts] = useState<Record<string, string>>(() => {
		const shape = isPoint ? parseGeometryValue(value)?.geojson : undefined;
		if (shape?.type === 'Point') return seedFields(fields, { x: shape.coordinates[0], y: shape.coordinates[1] });
		return seedFields(fields, value);
	});
	const [error, setError] = useState<string | null>(null);
	const [showMap, setShowMap] = useState(false);
	const [mapUnavailable, setMapUnavailable] = useState(false);
	const { tiles, placeSearch } = useMapSettings();
	const mapValue = useMemo(() => {
		const x = texts.x?.trim();
		const y = texts.y?.trim();
		return x && y ? { x: Number(x), y: Number(y) } : undefined;
	}, [texts.x, texts.y]);

	function expandToCard() {
		const incomplete = !parseGeometryValue(mapValue) && Boolean(texts.x?.trim() || texts.y?.trim());
		onExpandToCard?.(mapValue, incomplete
			? { format: 'wkt', text: `POINT (${texts.x ?? ''} ${texts.y ?? ''})` }
			: undefined);
	}

	function save() {
		const draft: Record<string, unknown> = {};
		for (const field of fields) {
			const text = texts[field.name] ?? '';
			draft[field.name] = text.trim() === '' ? null : field.value.typeName === 'Boolean' ? text === 'true' : text;
		}
		const parsed = parseColumnInput(column, draft);
		if (parsed.ok === false) {
			setError(parsed.reason);
			return;
		}
		onCommit(parsed.value);
	}

	function handleKeyDown(e: React.KeyboardEvent) {
		if (e.key === 'Escape' && onCancel) {
			e.preventDefault();
			e.stopPropagation();
			onCancel();
		} else if (e.key === 'Enter' && !e.shiftKey && (e.ctrlKey || e.metaKey || (e.target instanceof HTMLInputElement && e.target.hasAttribute('data-record-field')))) {
			e.preventDefault();
			save();
		}
	}

	return (
		<div
			data-slot='record-editor'
			className={cn('bg-popover flex flex-col gap-3 rounded-lg border p-3 shadow-lg', OVERLAY_SM)}
			onKeyDown={handleKeyDown}
		>
			<EditorHeader title={title} chip={isPoint ? 'Point' : isInterval ? formatIntervalPreview(texts) : `${fields.length} ${fields.length === 1 ? 'field' : 'fields'}`}>
				{isPoint && (
					<div className='flex shrink-0 items-center gap-1'>
						{tiles && !mapUnavailable && (
							<Button type='button' variant='outline' size='xs' aria-expanded={showMap} onClick={() => setShowMap(!showMap)}>
								<Map aria-hidden /> Map
							</Button>
						)}
						{onExpandToCard && (
							<Button size='icon-xs' variant='ghost' aria-label='Open in card' title='Open in card'
								data-slot='geometry-expand-card' onClick={expandToCard}>
								<Maximize2 aria-hidden />
							</Button>
						)}
					</div>
				)}
			</EditorHeader>
			<div className='grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2'>
				{fields.map((field) => {
					const id = `record-field-${column.name}-${field.name}`;
					const hint = fieldHint(field);
					return (
						<div key={field.name} className='contents'>
							<label htmlFor={id} className='text-muted-foreground text-xs'>
								{fieldLabel(field.name)}
								{field.required ? <span aria-hidden> *</span> : null}
							</label>
							{field.value.typeName === 'Boolean' ? (
								<input
									id={id}
									data-record-field=''
									type='checkbox'
									autoFocus={field.name === focusField}
									checked={texts[field.name] === 'true'}
									onChange={(e) => setTexts((current) => ({ ...current, [field.name]: String(e.target.checked) }))}
									className='justify-self-start'
								/>
							) : (
								<input
									id={id}
									data-record-field=''
									value={texts[field.name] ?? ''}
									placeholder={hint}
									onChange={(e) => {
										setError(null);
										setTexts((current) => ({ ...current, [field.name]: e.target.value }));
									}}
									spellCheck={false}
									autoFocus={field.name === focusField}
									className='bg-muted/40 border-border/40 min-w-0 rounded-md border px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring/60 focus-visible:ring-[3px] focus-visible:ring-ring/35'
								/>
							)}
						</div>
					);
				})}
			</div>
			{isInterval && (
				<IntervalPresets fields={fields.map((field) => field.name)} onPick={(unit, amount) => {
					setError(null);
					setTexts(Object.fromEntries(fields.map((field) => [field.name, field.name === unit ? String(amount) : ''])));
				}} />
			)}
			{isPoint && showMap && tiles && !mapUnavailable && (
				<MapLoadBoundary onUnavailable={() => setMapUnavailable(true)}>
					<MapPicker
						value={mapValue}
						onChange={(next) => {
							setError(null);
							setTexts((current) => ({ ...current, x: next ? String(next.x) : '', y: next ? String(next.y) : '' }));
						}}
						expectedType='Point'
						height={220}
						tiles={tiles}
						placeSearch={placeSearch}
					/>
				</MapLoadBoundary>
			)}
			{mapUnavailable && <p role='status' className='text-muted-foreground text-xs'>The map is not available here.</p>}
			{error ? (
				<p role='alert' className='text-destructive text-xs'>
					{error}
				</p>
			) : null}
			<EditorFooter onSave={save} saveShortcut={`${modifierKeyLabel()} Enter`} clear={editorClear(column.nullable, () => onCommit(null))} />
		</div>
	);
}

/** Overlay editor for record, point and duration cells. */
export function RecordEditorDom({ value, column, colKey, onCancel, onCommit, readOnlyReason }: EditorProps) {
	const openMapCard = useOpenGeometryMapCard();
	if (!column?.value.input?.fields?.length) {
		// Routing makes such a cell read-only; this guards a consumer that routes here anyway.
		return (
			<div data-slot='record-editor' className={cn('bg-popover flex flex-col gap-2 rounded-lg border p-3 text-sm shadow-lg', OVERLAY_SM)}>
				<p>The parts of this value are not known, so it cannot be changed here.</p>
				<div className='flex justify-end'>
					<Button size='xs' variant='outline' onClick={onCancel}>
						Close
					</Button>
				</div>
			</div>
		);
	}
	const title = fieldLabel(column.name ?? colKey);
	return (
		<RecordForm
			column={column}
			value={value}
			title={title}
			onCommit={onCommit}
			onCancel={onCancel}
			onExpandToCard={openMapCard && column.value.kind === 'point' ? (draftValue, initialTextDraft) => {
				onCancel();
				openMapCard({ value: draftValue, initialTextDraft, title, nativePoint: true, nullable: column.nullable, readOnlyReason, onCommit });
			} : undefined}
		/>
	);
}
