'use client';

import { Field } from '@constructive-io/ui';
import { useBlockField, type BlockProps } from 'blocks-renderer';
import { getFieldBindings } from 'blocks-schema';
import { useId, useState } from 'react';

import { geojsonSrid, isRecord, parseGeometryValue, parseSrid, type Position } from './geometry';
import { checkWgs84, parseGeometryPickerConfig } from './geometry-field';
import { CoordinatePreview, geometryBounds } from './coordinate-preview';

const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground aria-invalid:border-destructive';

function withSpatialMetadata<T extends object>(geometry: T, metadata: { crs?: unknown; srid?: number; wrapped?: boolean }) {
	const geojson = metadata.crs === undefined ? geometry : { ...geometry, crs: metadata.crs };
	return metadata.wrapped || (metadata.srid !== undefined && metadata.srid !== geojsonSrid(geojson))
		? { geojson, ...(metadata.srid === undefined ? {} : { srid: metadata.srid }) }
		: geojson;
}

export function GeometryPickerBlock({ props }: BlockProps) {
	const bindings = getFieldBindings(props);
	const { value, error: fieldError, setValue, mode } = useBlockField(props.name, bindings);
	const id = useId();
	const [draft, setDraft] = useState<{ text: string; value: unknown; srid?: number; wrapped: boolean }>();
	const [editor, setEditor] = useState<'point' | 'geojson'>();
	const config = parseGeometryPickerConfig(props);

	if (props.hidden) return null;

	const parsed = bindings ? undefined : parseGeometryValue(value);
	const wrapper = isRecord(value) && 'geojson' in value ? value : undefined;
	const rawGeometry = parsed?.geojson ?? (wrapper ? wrapper.geojson : value);
	const crs = isRecord(rawGeometry) ? rawGeometry.crs : undefined;
	const rawPoint = isRecord(rawGeometry) && rawGeometry.type === 'Point' && Array.isArray(rawGeometry.coordinates) ? rawGeometry.coordinates : undefined;
	const activeDraft = draft && Object.is(draft.value, value) ? draft : undefined;
	const srid = parsed?.srid ?? parseSrid(wrapper?.srid) ?? geojsonSrid(rawGeometry) ?? activeDraft?.srid;
	const generic = !bindings && config.geometryType === 'Geometry';
	const pointMode = !!bindings || config.geometryType === 'Point' ||
		(generic && (editor === 'point' || (!editor && (parsed?.geojson.type === 'Point' || !!rawPoint))));
	const wgs84 = checkWgs84(config, !!bindings);
	const label = props.label ?? props.name ?? 'Geometry';
	const description = props.description;
	const disabled = Boolean(props.disabled) || mode === 'edit';
	const readOnly = Boolean(props.readOnly);
	const error = fieldError ?? (typeof props.error === 'string' && props.error ? props.error : undefined);
	const controlProps = {
		'aria-describedby': [description && `${id}-description`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
		'aria-invalid': Boolean(error) || undefined,
		disabled, readOnly, required: props.required,
	};

	const coordinates = parsed?.geojson.type === 'Point' ? parsed.geojson.coordinates : rawPoint ?? [];
	const parts = bindings && isRecord(value) ? value : {};
	const lng = bindings ? parts.lng : coordinates[0];
	const lat = bindings ? parts.lat : coordinates[1];
	const additionalAxes = bindings ? [] : config.dimensions === 'ZM' ? ['Elevation', 'Measure']
		: config.dimensions === 'Z' ? ['Elevation'] : config.dimensions === 'M' ? ['Measure'] : [];
	const number = (coordinate: unknown) => typeof coordinate === 'number' && Number.isFinite(coordinate) ? coordinate : null;
	const x = number(lng);
	const y = number(lat);
	const geometry = bindings
		? x !== null && y !== null ? { type: 'Point' as const, coordinates: [x, y] as Position } : undefined
		: parsed?.geojson;

	function setPoint(lng: number | null, lat: number | null, extra = coordinates.slice(2)) {
		if (bindings) setValue({ ...parts, lng, lat });
		else setValue(lng === null && lat === null && extra.slice(0, additionalAxes.length).every((part) => part == null) ? null : withSpatialMetadata(
			{ type: 'Point', coordinates: [lng, lat, ...extra] }, { crs, srid, wrapped: !!wrapper },
		));
	}

	const axes = [
		{ axis: wgs84 ? 'Latitude' : 'Y', value: y, change: (next: number | null) => setPoint(x, next) },
		{ axis: wgs84 ? 'Longitude' : 'X', value: x, change: (next: number | null) => setPoint(next, y) },
		...additionalAxes.map((axis, index) => ({
			axis, value: number(coordinates[index + 2]),
			change(next: number | null) {
				const extra = Array.from({ length: Math.max(coordinates.length - 2, additionalAxes.length) },
					(_, i) => i === index ? next : coordinates[i + 2] ?? null);
				setPoint(x, y, extra);
			},
		})),
	];

	return (
		<Field
			label={label}
			htmlFor={id}
			className={typeof props.className === 'string' ? props.className : undefined}
			description={description}
			descriptionId={`${id}-description`}
			error={error}
			errorId={`${id}-error`}
			required={props.required}
		>
			<div className="space-y-3">
				<div className="flex items-center gap-2 text-xs text-muted-foreground">
					<span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono">SRID {config.srid}</span>
					<span>{pointMode ? 'Point' : parsed?.geojson.type ?? config.geometryType} · {bindings ? 'coordinate columns' : config.columnKind}</span>
					{generic && (
						<button
							className="ml-auto rounded-md border border-border px-2 py-1 text-foreground"
							onClick={() => setEditor(pointMode ? 'geojson' : 'point')}
							type="button"
						>
							{pointMode ? 'Edit GeoJSON' : 'Show coordinate inputs'}
						</button>
					)}
				</div>
				{pointMode ? (
					<div className="grid grid-cols-2 gap-2">
						{axes.map(({ axis, value: coordinate, change }, index) => (
							<label key={axis} className="grid gap-1 text-xs text-muted-foreground" htmlFor={index ? `${id}-${index}` : id}>
								{axis}
								<input {...controlProps}
									aria-label={`${label} ${axis.toLowerCase()}`}
									className={inputClass}
									id={index ? `${id}-${index}` : id}
									onChange={(event) => change(number(event.currentTarget.valueAsNumber))}
									step="any"
									type="number"
									value={coordinate ?? ''}
								/>
							</label>
						))}
					</div>
				) : (
					<textarea {...controlProps}
						className={`${inputClass} min-h-28 font-mono`}
						id={id}
						onChange={(event) => {
							const text = event.currentTarget.value;
							const geometry = parseGeometryValue(text);
							const nextSrid = geometry?.srid ?? srid;
							const wrapped = !!wrapper || !!activeDraft?.wrapped;
							const next = geometry ? (nextSrid !== undefined || wrapped
								? { geojson: geometry.geojson, ...(nextSrid === undefined ? {} : { srid: nextSrid }) }
								: geometry.geojson) : text.trim() ? text : null;
							if (generic) setEditor('geojson');
							setDraft({ text, value: next, srid: nextSrid, wrapped });
							setValue(next);
						}}
						placeholder="Enter GeoJSON geometry"
						spellCheck={false}
						value={activeDraft ? activeDraft.text : parsed ? JSON.stringify(parsed.geojson, null, 2) : typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value, null, 2)}
					/>
				)}
				<div className="overflow-hidden rounded-lg border border-border">
					<CoordinatePreview bounds={geometry && geometryBounds([geometry])} fixedWorld={pointMode && wgs84}
						geometries={geometry ? [geometry] : []}
						label={`${label} coordinate preview`}
						onPick={pointMode && wgs84 && !disabled && !readOnly ? ([lng, lat]) => setPoint(lng, lat) : undefined}
					/>
				</div>
				{pointMode && wgs84 && !disabled && !readOnly && (
					<p className="text-xs text-muted-foreground">Click the grid to place the point, or enter coordinates above.</p>
				)}
			</div>
		</Field>
	);
}
