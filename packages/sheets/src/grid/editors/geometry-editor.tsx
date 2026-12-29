import React, { useCallback, useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, ChevronRight, FileText, Map, Maximize2, Plus, Trash2 } from 'lucide-react';

import { Button } from '@constructive-io/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@constructive-io/ui/tabs';
import { Textarea } from '@constructive-io/ui/textarea';

import { shapeKindName } from '../../cell-types/shape-kind';
import { cn } from '../../utils/cn';
import {
	DEFAULT_SRID,
	formatGeometryReadout,
	geojsonToWkt,
	parseGeoJSONValue,
	parseGeometryValue,
	prettyGeoJson,
	wktToGeojson,
	type GeoJSONGeometry,
	type GeometryValue,
} from '../../utils/geometry-format';
import { MapPicker } from '../../utils/map-picker';
import { useMapSettings } from '../../utils/map-settings';
import { sheetsLogger } from '../../utils/sheets-logger';
import { EditorFocusTrap } from './editor-focus-trap';
import { EditorFooter, EditorHeader, editorClear, modifierKeyLabel } from './editor-frame';
import { MapLoadBoundary } from './map-load-boundary';
import { OVERLAY } from './overlay-presets';
import { OverlayMeasureContext } from './overlay-viewport-guard';

const GEOMETRY_PLACEHOLDERS: Record<string, unknown> = {
	Point: { type: 'Point', coordinates: [0, 0] },
	Polygon: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] },
	LineString: { type: 'LineString', coordinates: [[0, 0], [1, 1], [2, 0]] },
	MultiPoint: { type: 'MultiPoint', coordinates: [[0, 0], [1, 1]] },
	MultiPolygon: { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] },
	MultiLineString: { type: 'MultiLineString', coordinates: [[[0, 0], [1, 1]], [[2, 2], [3, 3]]] },
	GeometryCollection: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 0] }] },
};

interface GeometryEditorProps {
	value: unknown;
	onFinishedEditing: (next?: unknown) => void;
	onDraftChange?: () => void;
	expectedType?: string;
	defaultSrid?: number;
	title?: string;
	nullable?: boolean;
	variant?: 'popover' | 'card';
	readOnly?: boolean;
	initialTextDraft?: GeometryTextDraft;
	onExpandToCard?: (draftValue: unknown, textDraft?: GeometryTextDraft) => void;
	onEditPart?: (part: GeometryPartEditor) => void;
	requireGeometry?: boolean;
}

type TextFormat = 'json' | 'wkt';
type GeometryTab = 'map' | TextFormat;
export type GeometryTextDraft = { format: TextFormat; text: string };

export interface GeometryPartEditor {
	index: number;
	value?: GeometryValue;
	expectedType?: 'Polygon' | 'LineString';
	srid: number;
	commit: (value: GeoJSONGeometry) => boolean;
}

function multipartGeometry(geometry: GeoJSONGeometry | undefined, expectedType?: string) {
	if (geometry) {
		if (geometry.type === 'MultiPolygon' || geometry.type === 'GeometryCollection') return geometry;
		if (geometry.type === 'MultiLineString') return { type: geometry.type, coordinates: geometry.coordinates } as const;
		return undefined;
	}
	if (expectedType === 'MultiPolygon' || expectedType === 'MultiLineString') return { type: expectedType, coordinates: [] } as const;
	if (expectedType === 'GeometryCollection') return { type: expectedType, geometries: [] } as const;
}

function describePart(part: GeoJSONGeometry, collection: boolean) {
	if (collection) return shapeKindName(part.type);
	const count = (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`;
	if (part.type === 'LineString') return count(part.coordinates.length, 'vertex', 'vertices');
	if (part.type === 'Polygon') {
		const vertices = part.coordinates.reduce((total, ring) => total + Math.max(0, ring.length - 1), 0);
		return `${count(vertices, 'vertex', 'vertices')} · ${count(part.coordinates.length, 'ring', 'rings')}`;
	}
}

const SWITCH_TRACK = 'h-7 p-0.5';
const SWITCH_TAB =
	'h-6 min-h-0 min-w-0 gap-1.5 ps-2 pe-2.5 text-xs pointer-coarse:min-h-0 focus-visible:ring-2 focus-visible:ring-inset [&_svg]:size-3';

function geojsonInput({ geojson, srid }: GeometryValue, includeDefaultSrid = false) {
	const { crs: _crs, ...shape } = geojson as typeof geojson & { crs?: unknown };
	return srid === undefined || (srid === DEFAULT_SRID && !includeDefaultSrid)
		? shape
		: { ...shape, crs: { type: 'name', properties: { name: `EPSG:${srid}` } } };
}

function parseText(text: string, format: TextFormat): { value?: GeometryValue; error?: string } {
	if (!text.trim()) return {};
	if (format === 'wkt') {
		const next = wktToGeojson(text);
		return next ? { value: next } : { error: 'Invalid WKT geometry.' };
	}
	try {
		const raw = JSON.parse(text);
		const next = parseGeoJSONValue(raw);
		if (next) return { value: next };
		const type = (raw?.geojson ?? raw)?.type;
		if (type === 'Feature') return { error: 'Feature type is not supported by PostGIS. Extract the geometry property first.' };
		if (type === 'FeatureCollection') return { error: 'FeatureCollection type is not supported by PostGIS. Extract individual geometries first.' };
		return { error: 'Invalid geometry. Expected GeoJSON (e.g., {"type": "Point", "coordinates": [0, 0]}).' };
	} catch {
		return { error: 'Invalid JSON format' };
	}
}

export function GeometryEditor({
	value,
	onFinishedEditing,
	onDraftChange,
	expectedType,
	defaultSrid = DEFAULT_SRID,
	title = 'Shape',
	nullable = false,
	variant = 'popover',
	readOnly = false,
	initialTextDraft,
	onExpandToCard,
	onEditPart,
	requireGeometry,
}: GeometryEditorProps) {
	const inCard = variant === 'card';
	const editorId = useId();
	const mapSettings = useMapSettings();
	const [geometry, setGeometry] = useState(() => parseGeometryValue(value) ?? undefined);
	const [srid, setSrid] = useState(() => geometry?.srid ?? defaultSrid);
	const [textDraft, setTextDraft] = useState<(GeometryTextDraft & { error?: string }) | null>(() => {
		if (initialTextDraft) return { ...initialTextDraft, error: parseText(initialTextDraft.text, initialTextDraft.format).error };
		if (geometry || value == null || value === '') return null;
		const text = typeof value === 'string' ? value : prettyGeoJson(value);
		return { format: 'json', text, error: parseText(text, 'json').error };
	});
	const [mapError, setMapError] = useState<string | null>(null);
	const [mapUnavailable, setMapUnavailable] = useState(false);
	const showMap = mapSettings.tiles !== null && !mapUnavailable;
	const [tab, setTab] = useState<GeometryTab>(() => textDraft?.format ?? (showMap ? 'map' : 'json'));
	const activeTab = tab === 'map' && !showMap ? 'json' : tab;
	const [mapVisited, setMapVisited] = useState(activeTab === 'map');
	const [mapVersion, setMapVersion] = useState(0);
	const [highlightedPart, setHighlightedPart] = useState<number>();
	const overview = inCard && onEditPart ? multipartGeometry(geometry?.geojson, expectedType) : undefined;
	const partsBlocked = Boolean(textDraft?.error);
	const parts: readonly GeoJSONGeometry[] = overview?.type === 'GeometryCollection' ? overview.geometries
		: overview?.type === 'MultiPolygon' ? overview.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }))
		: overview?.type === 'MultiLineString' ? overview.coordinates.map((coordinates) => ({ type: 'LineString', coordinates }))
		: [];

	function writeParts(next: GeoJSONGeometry[]) {
		if (!overview || readOnly || partsBlocked) return false;
		let geojson: GeoJSONGeometry;
		if (overview.type === 'GeometryCollection') {
			geojson = { type: overview.type, geometries: next };
		} else if (overview.type === 'MultiPolygon') {
			geojson = { type: overview.type, coordinates: next.flatMap((part) => part.type === 'Polygon' ? [part.coordinates] : []) };
		} else {
			geojson = { type: overview.type, coordinates: next.flatMap((part) => part.type === 'LineString' ? [part.coordinates] : []) };
		}
		onDraftChange?.();
		setGeometry({ geojson, srid });
		setTextDraft(null);
		setMapError(null);
		setHighlightedPart(undefined);
		return true;
	}

	function editPart(index: number) {
		if (!overview || !onEditPart || partsBlocked) return;
		const part = parts[index];
		const kind = overview.type === 'MultiPolygon' ? 'Polygon' : overview.type === 'MultiLineString' ? 'LineString' : undefined;
		onEditPart({
			index,
			value: part ? { geojson: part, srid } : undefined,
			expectedType: kind,
			srid,
			commit: (value) => {
				if (kind && kind !== value.type) return false;
				const next = parts.slice();
				next[index] = value;
				return writeParts(next);
			},
		});
	}

	function partsList() {
		if (!overview) return null;
		return (
			<section aria-label='Geometry parts' className='shrink-0 rounded-lg border'>
				<div className='flex items-center justify-between gap-2 px-2.5 py-1.5'>
					<h3 className='text-sm font-medium'>Parts <span className='text-muted-foreground font-normal'>{parts.length}</span></h3>
					{!readOnly && <Button type='button' size='xs' variant='outline' disabled={partsBlocked} onClick={() => editPart(parts.length)}>
						<Plus aria-hidden /> Add part
					</Button>}
				</div>
				{parts.length === 0 ? <p className='text-muted-foreground border-t px-2.5 py-2 text-xs'>No parts yet.</p> : (
					<ol className='max-h-40 overflow-y-auto border-t'>
						{parts.map((part, index) => (
							<li key={index} className={cn('flex items-center gap-1 border-b px-1 last:border-b-0', highlightedPart === index && 'bg-accent')}
								onMouseEnter={() => setHighlightedPart(index)} onMouseLeave={() => setHighlightedPart(undefined)}>
								<Button type='button' size='xs' variant='ghost' aria-label={`Part ${index + 1}`} className='flex h-9 min-w-0 flex-1 justify-start gap-3'
									disabled={partsBlocked} onFocus={() => setHighlightedPart(index)} onBlur={() => setHighlightedPart(undefined)} onClick={() => editPart(index)}>
									<span className='shrink-0'>Part {index + 1}</span>
									<span className='text-muted-foreground truncate font-normal'>{describePart(part, overview.type === 'GeometryCollection')}</span>
									<ChevronRight aria-hidden className='text-muted-foreground ms-auto' />
								</Button>
								{!readOnly && <Button type='button' size='icon-xs' variant='ghost' aria-label={`Remove Part ${index + 1}`} disabled={partsBlocked}
									onClick={() => writeParts(parts.filter((_, partIndex) => index !== partIndex))}>
									<Trash2 aria-hidden />
								</Button>}
							</li>
						))}
					</ol>
				)}
			</section>
		);
	}

	const handleMapUnavailable = useCallback((error: unknown) => {
		sheetsLogger().warn('The map editor could not load; editing the shape as GeoJSON.', error);
		setMapUnavailable(true);
		setTab('json');
	}, []);

	function changeTab(next: GeometryTab) {
		setTab(next);
		if (next === 'map') setMapVisited(true);
	}

	function changeText(text: string, format: TextFormat) {
		onDraftChange?.();
		const result = parseText(text, format);
		setTextDraft({ format, text, error: result.error });
		if (!result.error) {
			setGeometry(result.value);
			setSrid((current) => result.value?.srid ?? (requireGeometry ? defaultSrid : current));
			if (mapError) {
				setMapVersion((version) => version + 1);
				setMapError(null);
			}
		}
	}

	const actualType = geometry?.geojson.type;
	const typeError = expectedType && actualType && actualType !== expectedType
		? `Column expects ${expectedType} but got ${actualType}.`
		: undefined;
	const partSridError = requireGeometry && srid !== defaultSrid ? `This part must use SRID ${defaultSrid}.` : undefined;
	const validationError = textDraft?.error ?? mapError ?? typeError ?? partSridError;
	const missingPart = requireGeometry && (!geometry || (expectedType && 'coordinates' in geometry.geojson && !geometry.geojson.coordinates.length));
	const saveBlockedReason = validationError ?? (missingPart ? 'Draw or enter a geometry for this part.' : undefined);

	function serializeDraft(includeDefaultSrid = false) {
		return geometry ? JSON.stringify(geojsonInput({ ...geometry, srid }, includeDefaultSrid)) : '';
	}

	function save() {
		if (!readOnly && !saveBlockedReason) onFinishedEditing(serializeDraft());
	}

	function handleEditorKeyDown(event: React.KeyboardEvent) {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			save();
		}
	}

	const { maxHeight: overlayMaxHeight } = useContext(OverlayMeasureContext);
	const editorRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const [scrollBudget, setScrollBudget] = useState<number | undefined>();

	useLayoutEffect(() => {
		const editor = editorRef.current;
		const content = contentRef.current;
		if (inCard || !editor || !content || overlayMaxHeight <= 0) return;
		const fixedUI = editor.scrollHeight - content.scrollHeight;
		setScrollBudget(Math.max(0, overlayMaxHeight - fixedUI));
	}, [inCard, overlayMaxHeight]);

	function textPanel(format: TextFormat) {
		const isJson = format === 'json';
		const example = parseGeoJSONValue(GEOMETRY_PLACEHOLDERS[expectedType ?? ''] ?? GEOMETRY_PLACEHOLDERS.Point)!;
		const preview = geometry
			? isJson ? prettyGeoJson(geojsonInput({ ...geometry, srid })) : geojsonToWkt(geometry.geojson, srid)
			: '';
		return (
			<TabsContent value={format} className={cn('mt-0 p-3', inCard && activeTab === format ? 'flex min-h-0 flex-col gap-3' : 'space-y-3')}>
				{isJson && mapUnavailable && (
					<p role='status' className='text-muted-foreground text-xs'>
						The map is not available here. {readOnly ? 'View' : 'Edit'} the shape as GeoJSON.
					</p>
				)}
				<Textarea
					id={inCard ? `${editorId}-${format}` : `geometry-${format}`}
					aria-label={isJson ? 'GeoJSON' : 'WKT'}
					value={textDraft?.format === format ? textDraft.text : preview}
					onChange={(event) => changeText(event.target.value, format)}
					readOnly={readOnly}
					className={cn('min-h-[200px] resize-none font-mono text-sm', inCard && 'flex-1', validationError && 'border-destructive')}
					placeholder={isJson ? prettyGeoJson(example.geojson) : geojsonToWkt(example.geojson)}
					autoFocus={activeTab === format}
				/>
				<p className='text-muted-foreground text-xs'>{formatGeometryReadout(geometry?.geojson, srid)}</p>
			</TabsContent>
		);
	}

	return (
		<EditorFocusTrap
			onEscape={() => onFinishedEditing()}
			className={inCard ? 'flex h-full min-h-0 flex-1 flex-col' : `bg-popover flex w-full ${OVERLAY.xl} flex-col overflow-hidden rounded-lg border shadow-lg`}
		>
			<div ref={editorRef} onKeyDown={handleEditorKeyDown} className='flex min-h-0 flex-1 flex-col'>
				<Tabs value={activeTab} onValueChange={(next) => changeTab(next as GeometryTab)} className='flex min-h-0 flex-1 flex-col'>
					<EditorHeader title={inCard ? undefined : title} chip={expectedType ? shapeKindName(expectedType) : null} className='px-3 pt-3 pb-2'>
						<div className='flex shrink-0 items-center gap-1'>
							<TabsList aria-label='Geometry format' className={SWITCH_TRACK}>
								{showMap && <TabsTrigger value='map' className={SWITCH_TAB}><Map aria-hidden />Map</TabsTrigger>}
								<TabsTrigger value='json' className={SWITCH_TAB}><FileText aria-hidden />GeoJSON</TabsTrigger>
								<TabsTrigger value='wkt' className={SWITCH_TAB}>WKT</TabsTrigger>
							</TabsList>
							{!inCard && onExpandToCard && (
								<Button
									size='icon-xs'
									variant='ghost'
									aria-label='Open in card'
									disabled={Boolean(mapError)}
									focusableWhenDisabled
									title={mapError ?? 'Open in card'}
									data-slot='geometry-expand-card'
									onClick={() => onExpandToCard(
										serializeDraft(defaultSrid !== DEFAULT_SRID),
										textDraft && (textDraft.error || textDraft.format === activeTab) ? textDraft : undefined,
									)}
								>
									<Maximize2 aria-hidden />
								</Button>
							)}
						</div>
					</EditorHeader>
					<div ref={contentRef} className={cn('min-h-0 flex-1 overflow-y-auto border-t', inCard && 'flex flex-col')} style={{ maxHeight: inCard ? undefined : scrollBudget }}>
						{!showMap && overview && <div className='px-3 pt-3'>{partsList()}</div>}
						{showMap && mapVisited && mapSettings.tiles && (
							<TabsContent value='map' keepMounted className={cn('mt-0 p-3', inCard && activeTab === 'map' && 'flex min-h-0 flex-col')}>
								<MapLoadBoundary onUnavailable={handleMapUnavailable}>
									<MapPicker
										key={mapVersion}
										value={geometry}
										srid={srid}
										active={activeTab === 'map'}
										expectedType={expectedType}
										onDraftError={(error) => {
											onDraftChange?.();
											setMapError(error);
										}}
										onChange={(next) => {
											setGeometry(next);
											setTextDraft(null);
										}}
										height={inCard ? 'full' : 280}
										disabled={readOnly}
										placeholder='Search for a location or click on the map...'
										tiles={mapSettings.tiles}
										placeSearch={mapSettings.placeSearch}
										overview={overview ? { highlightedPart, onHighlightPart: setHighlightedPart, onEditPart: editPart } : undefined}
									/>
								</MapLoadBoundary>
								{overview && <div className='mt-3'>{partsList()}</div>}
							</TabsContent>
						)}
						{textPanel('json')}
						{textPanel('wkt')}
					</div>
					{validationError && (
						<p role='alert' className='text-destructive flex items-center gap-2 px-3 pb-2 text-xs'>
							<AlertCircle className='h-4 w-4 shrink-0' />
							{validationError}
						</p>
					)}
					<EditorFooter
						className='px-3 py-2'
						onSave={readOnly ? undefined : save}
						onCancel={inCard ? () => onFinishedEditing() : undefined}
						saveShortcut={`${modifierKeyLabel()} Enter`}
						saveBlockedReason={saveBlockedReason}
						clear={readOnly || requireGeometry ? undefined : editorClear(nullable, () => onFinishedEditing(null))}
					/>
				</Tabs>
			</div>
		</EditorFocusTrap>
	);
}
