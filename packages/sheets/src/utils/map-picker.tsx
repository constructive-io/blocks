'use client';

import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LeafletMouseEvent } from 'leaflet';
import { MapPinIcon, SearchIcon, XIcon, Loader2 } from 'lucide-react';

import { cn } from './cn';
import { DEFAULT_SRID, formatGeometryReadout, isEmptyCoordinates, parseGeometryValue, type GeoJSONGeometry, type GeometryKind, type GeometryValue, type Position } from './geometry-format';
import { moduleExports } from './module-interop';
import { DEFAULT_MAP_TILES, DEFAULT_PLACE_SEARCH, type MapSettings, type SheetsMapPlaceSearch } from './map-settings';
import { sheetsLogger } from './sheets-logger';
import { Button } from '@constructive-io/ui/button';
import { Card, CardContent } from '@constructive-io/ui/card';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@constructive-io/ui/input-group';

type MapTiles = NonNullable<MapSettings['tiles']>;
type MapHeight = number | 'full';
type DrawKind = Exclude<GeometryKind, 'GeometryCollection'>;
type MapPickerValue = GeometryValue & { srid: number; x: number; y: number };

interface MapPickerProps {
	value?: unknown;
	onChange?: (value: MapPickerValue | undefined) => void;
	onDraftError?: (error: string | null) => void;
	expectedType?: string;
	srid?: number;
	active?: boolean;
	className?: string;
	placeholder?: string;
	disabled?: boolean;
	height?: MapHeight;
	markerColor?: string;
	tiles?: MapTiles;
	placeSearch?: SheetsMapPlaceSearch | null;
	overview?: PartOverview;
}

interface PartOverview {
	highlightedPart?: number;
	onHighlightPart: (index?: number) => void;
	onEditPart: (index: number) => void;
}

interface SearchResult {
	display_name: string;
	lat: string;
	lon: string;
	place_id: string;
}

const DRAW_KINDS = {
	Point: 'Point', LineString: 'Line', Polygon: 'Polygon',
	MultiPoint: 'MultiPoint', MultiLineString: 'MultiLine', MultiPolygon: 'MultiPolygon',
} satisfies Record<DrawKind, string>;

type Part = Position[][];
type MapShape = { kind: DrawKind; parts: Part[]; emptyGeometry?: GeoJSONGeometry } | { kind: 'GeometryCollection'; geometry?: GeoJSONGeometry };

function isMulti(kind: DrawKind) {
	return kind.startsWith('Multi');
}

function samePosition(a: readonly number[], b: readonly number[]) {
	return a.length === b.length && a.every((coordinate, index) => coordinate === b[index]);
}

function openRing(points: Position[]) {
	return points.length > 1 && samePosition(points[0], points[points.length - 1]) ? points.slice(0, -1) : points;
}

function toShape(geojson: GeoJSONGeometry | undefined, expectedType: string | undefined): MapShape {
	if (!geojson) {
		if (expectedType === 'GeometryCollection') return { kind: expectedType };
		const kind = expectedType && Object.hasOwn(DRAW_KINDS, expectedType) ? expectedType as DrawKind : 'Point';
		return { kind, parts: [[]] };
	}
	if (geojson.type === 'Point') {
		return isEmptyCoordinates(geojson.coordinates)
			? { kind: geojson.type, parts: [[]], emptyGeometry: geojson }
			: { kind: geojson.type, parts: [[[geojson.coordinates]]] };
	}
	if (geojson.type !== 'GeometryCollection' && geojson.coordinates.length === 0) {
		return { kind: geojson.type, parts: [[]], emptyGeometry: geojson };
	}
	switch (geojson.type) {
		case 'MultiPoint': return { kind: geojson.type, parts: geojson.coordinates.map((p) => [[p]]) };
		case 'LineString': return { kind: geojson.type, parts: [[geojson.coordinates]] };
		case 'MultiLineString': return { kind: geojson.type, parts: geojson.coordinates.map((line) => [line]) };
		case 'Polygon': return { kind: geojson.type, parts: [geojson.coordinates.map(openRing)] };
		case 'MultiPolygon': return { kind: geojson.type, parts: geojson.coordinates.map((polygon) => polygon.map(openRing)) };
		case 'GeometryCollection': return { kind: geojson.type, geometry: geojson };
	}
}

function toGeometry(shape: MapShape): { geometry?: GeoJSONGeometry; error?: string } {
	if (shape.kind === 'GeometryCollection') return { geometry: shape.geometry };
	const { kind, parts } = shape;
	const nonempty = parts.filter((part) => part.some((vertices) => vertices.length));
	if (!nonempty.length) return { geometry: shape.emptyGeometry };
	if (kind === 'Point' || kind === 'MultiPoint') {
		const coordinates = nonempty.map((part) => part[0][0]);
		return { geometry: kind === 'Point' ? { type: kind, coordinates: coordinates[0] } : { type: kind, coordinates } };
	}
	if (kind === 'LineString' || kind === 'MultiLineString') {
		if (nonempty.some(([line]) => line.length < 2)) return { error: 'Add at least two vertices to each line.' };
		const coordinates = nonempty.map(([line]) => line);
		return { geometry: kind === 'LineString' ? { type: kind, coordinates: coordinates[0] } : { type: kind, coordinates } };
	}
	if (nonempty.some((polygon) => !polygon[0]?.length || polygon.some((ring) => ring.length > 0 && ring.length < 3))) {
		return { error: 'Add at least three vertices to each ring.' };
	}
	const coordinates = nonempty.map((polygon) => polygon.filter((ring) => ring.length).map((ring) => [...ring, ring[0]]));
	return { geometry: kind === 'Polygon' ? { type: kind, coordinates: coordinates[0] } : { type: kind, coordinates } };
}

type LatLng = [number, number];
const toLatLng = ([x, y]: Position): LatLng => [y, x];

type MapFeature =
	| { kind: 'point'; position: Position; part: number }
	| { kind: 'line' | 'polygon'; sequences: Part; part: number };

function mapFeatures(shape: MapShape): MapFeature[] {
	if (shape.kind === 'GeometryCollection') {
		if (shape.geometry?.type !== 'GeometryCollection') return [];
		return shape.geometry.geometries.flatMap((geometry, part) =>
			mapFeatures(toShape(geometry, undefined)).map((feature) => ({ ...feature, part })),
		);
	}
	const features: MapFeature[] = [];
	shape.parts.forEach((sequences, part) => {
		if (shape.kind === 'Point' || shape.kind === 'MultiPoint') {
			const position = sequences[0]?.[0];
			if (position) features.push({ kind: 'point', position, part });
		} else {
			const kind = shape.kind === 'Polygon' || shape.kind === 'MultiPolygon' ? 'polygon' : 'line';
			if (sequences.some((sequence) => sequence.length)) features.push({ kind, sequences, part });
		}
	});
	return features;
}

interface LeafletMapProps {
	shape: MapShape;
	fitShape: MapShape;
	focus: LatLng | null;
	active: boolean;
	part: number;
	ring: number;
	onInsert: (position: Position) => void;
	onMove: (index: number, position: Position) => void;
	onRemove: (index: number) => void;
	disabled: boolean;
	height: MapHeight;
	markerColor: string;
	tiles: MapTiles;
	projected: boolean;
	overview?: PartOverview;
}

/** Ask the place search endpoint (Nominatim's `/search` form) for up to five places. */
const searchLocation = async (endpoint: string, query: string): Promise<SearchResult[]> => {
	if (!query.trim()) return [];

	try {
		const url = new URL(endpoint);
		url.searchParams.set('format', 'json');
		url.searchParams.set('q', query);
		url.searchParams.set('limit', '5');
		url.searchParams.set('addressdetails', '1');
		const response = await fetch(url.toString());
		const results = await response.json();
		return results || [];
	} catch (error) {
		sheetsLogger().error('Search error:', error);
		return [];
	}
};
const LeafletMapInner = lazy(() =>
	Promise.all([import('react-leaflet'), import('leaflet')]).then(([reactLeafletModule, leafletModule]) => {
		const { MapContainer, TileLayer, Marker, Polygon, Polyline, useMapEvents, useMap } = moduleExports(reactLeafletModule);
		const L = moduleExports(leafletModule);

		function MapEvents({ onInsert, fitShape, focus, projected, active, disabled, height, overview }: LeafletMapProps): null {
			const map = useMap();
			const lastFit = useRef<MapShape | undefined>(undefined);
			useMapEvents({
				click(e: LeafletMouseEvent) {
					if (!disabled && !overview) onInsert([e.latlng.lng, e.latlng.lat]);
				},
			});
			useEffect(() => {
				if (!active) return;
				map.invalidateSize({ pan: false });
				if (lastFit.current === fitShape) return;
				lastFit.current = fitShape;
				const points = mapFeatures(fitShape).flatMap((feature) =>
					feature.kind === 'point' ? [toLatLng(feature.position)] : feature.sequences.flat().map(toLatLng),
				);
				if (points.length === 1) map.setView(points[0], projected ? 0 : 15);
				if (points.length > 1) map.fitBounds(points, { padding: [24, 24], maxZoom: projected ? 6 : 15 });
			}, [active, fitShape, map, projected]);
			useEffect(() => {
				if (focus) map.setView(focus, 15);
			}, [focus, map]);
			useEffect(() => {
				if (!active || height !== 'full' || typeof ResizeObserver === 'undefined') return;
				const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
				observer.observe(map.getContainer());
				return () => observer.disconnect();
			}, [active, height, map]);
			return null;
		}

		function LeafletMap(props: LeafletMapProps) {
			const { shape, part, ring, disabled, height, markerColor, tiles, projected, onMove, onRemove, overview } = props;
			const editable = !disabled && !overview && shape.kind !== 'GeometryCollection';
			const markers = (position: Position, index: number, canEdit: boolean, pin: boolean, key: string, overviewPart?: number) => {
				const partOverview = overviewPart === undefined ? undefined : overview;
				const highlighted = partOverview && partOverview.highlightedPart === overviewPart;
				const color = canEdit || partOverview ? markerColor : '#64748b';
				const size = pin ? (partOverview && !highlighted ? 14 : 18) : 12;
				const icon = L.divIcon({ iconSize: [size, size], className: 'custom-marker',
					html: `<span style="display:block;width:100%;height:100%;border-radius:50%;border:2px solid white;background:${color};box-shadow:0 1px 4px #0008"></span>`,
				});
				const remove = () => { if (canEdit && !pin) onRemove(index); };
				return <Marker key={key} position={toLatLng(position)} icon={icon} draggable={canEdit} keyboard={canEdit || Boolean(partOverview)}
					title={overviewPart !== undefined ? `Part ${overviewPart + 1}` : pin ? 'Point on map' : `Vertex ${index + 1}`}
					eventHandlers={partOverview && overviewPart !== undefined ? {
						mouseover: () => partOverview.onHighlightPart(overviewPart),
						mouseout: () => partOverview.onHighlightPart(),
						click: () => partOverview.onEditPart(overviewPart),
					} : canEdit ? {
						click: remove,
						contextmenu: remove,
						dragend: (event) => {
							const { lng, lat } = (event.target as import('leaflet').Marker).getLatLng();
							onMove(index, [lng, lat]);
						},
					} : undefined}
				/>;
			};
			const features = mapFeatures(shape);

			return (
				<MapContainer
					center={projected ? [0, 0] : [40.7128, -74.006]}
					zoom={projected ? 0 : 10}
					{...(projected ? { crs: L.CRS.Simple, minZoom: -24, maxZoom: 12 } : {})}
					style={{ height: height === 'full' ? undefined : height, width: '100%' }}
					className={cn('z-0', height === 'full' && 'min-h-[320px] flex-1')}
				>
					{!projected && <TileLayer attribution={tiles.attribution} url={tiles.url} {...(tiles.subdomains ? { subdomains: tiles.subdomains } : {})} />}
					{features.map((feature, index) => {
						const selected = editable && feature.part === part;
						const highlighted = overview?.highlightedPart === feature.part;
						const pathOptions = overview
							? { color: markerColor, opacity: highlighted ? 1 : 0.75, fillOpacity: highlighted ? 0.35 : 0.19, weight: highlighted ? 4 : 3 }
							: { color: selected ? markerColor : '#64748b', opacity: selected ? 1 : 0.7, interactive: false };
						const eventHandlers = overview ? {
							mouseover: () => overview.onHighlightPart(feature.part),
							mouseout: () => overview.onHighlightPart(),
							click: () => overview.onEditPart(feature.part),
						} : undefined;
						if (feature.kind === 'point') return markers(feature.position, 0, selected, true, `point-${index}`, overview ? feature.part : undefined);
						const closed = feature.kind === 'polygon' && feature.sequences[0]?.length >= 3;
						return (
							<React.Fragment key={`${index}:${Boolean(overview)}`}>
								{closed ? <Polygon positions={feature.sequences.filter((sequence) => sequence.length >= 3).map((sequence) => sequence.map(toLatLng))} pathOptions={pathOptions} eventHandlers={eventHandlers} /> : null}
								{feature.sequences.map((sequence, sequenceIndex) => (
									<React.Fragment key={sequenceIndex}>
										{(!closed || sequence.length < 3) && <Polyline positions={sequence.map(toLatLng)} pathOptions={pathOptions} eventHandlers={eventHandlers} />}
										{selected && sequenceIndex === ring && sequence.map((position, vertex) => markers(position, vertex, true, false, String(vertex)))}
									</React.Fragment>
								))}
							</React.Fragment>
						);
					})}
					<MapEvents {...props} />
				</MapContainer>
			);
		}

		return { default: LeafletMap };
	}),
);

function MapLoading({ height }: { height: MapHeight }) {
	return (
		<div style={{ height: height === 'full' ? undefined : height }} className={cn(
			'bg-muted flex items-center justify-center rounded-lg border',
			height === 'full' && 'min-h-[320px] flex-1',
		)}>
			<Loader2 className='h-6 w-6 animate-spin text-muted-foreground' />
		</div>
	);
}

export function MapPicker({
	value,
	onChange,
	onDraftError,
	expectedType,
	srid,
	active = true,
	className,
	placeholder = 'Search for a location...',
	disabled = false,
	height = 300,
	markerColor = '#3b82f6',
	tiles = DEFAULT_MAP_TILES,
	placeSearch = DEFAULT_PLACE_SEARCH,
	overview,
}: MapPickerProps) {
	const parsed = useMemo(() => parseGeometryValue(value), [value]);
	const inputGeometry = parsed?.geojson;
	const currentSrid = parsed?.srid ?? srid ?? DEFAULT_SRID;
	const projected = currentSrid !== DEFAULT_SRID;
	const [shape, setShape] = useState(() => toShape(inputGeometry, expectedType));
	const [fitShape, setFitShape] = useState(shape);
	const [focus, setFocus] = useState<LatLng | null>(null);
	const [part, setPart] = useState(0);
	const [ring, setRing] = useState(0);
	const [history, setHistory] = useState<{ shape: MapShape; part: number; ring: number }[]>([]);
	const publishedGeometry = useRef(inputGeometry);
	const vertices = shape.kind === 'GeometryCollection' ? [] : shape.parts[part]?.[ring] ?? [];
	const parts = shape.kind === 'GeometryCollection' ? [] : shape.parts;
	const isPolygon = shape.kind === 'Polygon' || shape.kind === 'MultiPolygon';
	const rings = parts[part] ?? [];
	const showSearch = placeSearch && !projected && !overview;
	const { geometry, error } = toGeometry(shape);
	const point = geometry?.type === 'Point' && !isEmptyCoordinates(geometry.coordinates) ? geometry.coordinates : null;

	useEffect(() => {
		const published = publishedGeometry.current;
		if (published === inputGeometry ||
			(published?.type === 'Point' && inputGeometry?.type === 'Point' &&
				samePosition(published.coordinates, inputGeometry.coordinates))) return;
		publishedGeometry.current = inputGeometry;
		const next = toShape(inputGeometry, expectedType);
		setShape(next);
		setFitShape(next);
		setFocus(null);
		setPart(0);
		setRing(0);
		setHistory([]);
	}, [expectedType, inputGeometry]);

	function update(next: MapShape) {
		setShape(next);
		const result = toGeometry(next);
		onDraftError?.(result.error ?? null);
		if (result.error) return;
		publishedGeometry.current = result.geometry;
		const position = result.geometry?.type === 'Point' ? result.geometry.coordinates : undefined;
		onChange?.(result.geometry && { geojson: result.geometry, srid: currentSrid, x: position?.[0] ?? 0, y: position?.[1] ?? 0 });
	}

	function change(next: MapShape) {
		setHistory((previous) => [...previous, { shape, part, ring }]);
		update(next);
	}

	function undo() {
		const previous = history[history.length - 1];
		if (!previous) return;
		setHistory(history.slice(0, -1));
		setPart(previous.part);
		setRing(previous.ring);
		update(previous.shape);
	}

	function writeVertices(next: Position[]) {
		if (shape.kind === 'GeometryCollection') return;
		const nextParts = shape.parts.slice();
		const nextRings = (nextParts[part] ?? []).slice();
		nextRings[ring] = next;
		nextParts[part] = nextRings;
		change({ ...shape, parts: nextParts });
	}

	function insert(position: Position) {
		if (shape.kind === 'Point' || shape.kind === 'MultiPoint') {
			writeVertices([[position[0], position[1], ...(vertices[0]?.slice(2) ?? [])]]);
		} else {
			const z = vertices.at(-1)?.[2];
			writeVertices([...vertices, z !== undefined && Number.isFinite(z) ? [position[0], position[1], z] : position]);
		}
	}

	const [searchQuery, setSearchQuery] = useState('');
	const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [showResults, setShowResults] = useState(false);
	const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
		const query = e.target.value;
		setSearchQuery(query);

		if (searchTimeoutRef.current) {
			clearTimeout(searchTimeoutRef.current);
		}

		searchTimeoutRef.current = setTimeout(async () => {
			if (!placeSearch) return;
			if (query.trim()) {
				setIsSearching(true);
				setShowResults(true);
				const results = await searchLocation(placeSearch.url, query);
				setSearchResults(results);
				setIsSearching(false);
			} else {
				setShowResults(false);
				setSearchResults([]);
			}
		}, 300);
	}, [placeSearch]);

	function handleResultSelect(result: SearchResult) {
		const lat = Number(result.lat);
		const lng = Number(result.lon);
		if (disabled || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
		if (shape.kind === 'Point' || shape.kind === 'MultiPoint') insert([lng, lat]);
		setFocus([lat, lng]);
		setSearchQuery(result.display_name);
		setShowResults(false);
	}

	const clearSearch = useCallback(() => {
		setSearchQuery('');
		setShowResults(false);
		setSearchResults([]);
	}, []);

	useEffect(() => {
		return () => {
			if (searchTimeoutRef.current) {
				clearTimeout(searchTimeoutRef.current);
			}
		};
	}, []);

	return (
		<div className={cn('relative w-full', height === 'full' && 'flex min-h-0 flex-1 flex-col', className)}>
			{showSearch ? (
				<div className='relative mb-2'>
					<InputGroup>
						<InputGroupAddon>
							<SearchIcon />
						</InputGroupAddon>
						<InputGroupInput
							type='text'
							placeholder={placeholder}
							value={searchQuery}
							onChange={handleSearchChange}
							disabled={disabled}
						/>
						<InputGroupAddon align='inline-end'>
							{searchQuery && (
								<Button
									type='button'
									aria-label='Clear search'
									variant='ghost'
									size='sm'
									onClick={clearSearch}
									disabled={disabled}
									className='h-7 w-7 p-0'
								>
									<XIcon className='h-3 w-3' />
								</Button>
							)}
						</InputGroupAddon>
					</InputGroup>

					{/* Search Results */}
					{showResults && (
						<Card className='absolute top-full right-0 left-0 z-50 mt-1 max-h-60 overflow-y-auto'>
							<CardContent className='p-0'>
								{isSearching && <div className='text-muted-foreground px-3 py-2 text-sm'>Searching...</div>}
								{!isSearching && searchResults.length === 0 && searchQuery && (
									<div className='text-muted-foreground px-3 py-2 text-sm'>No results found</div>
								)}
								{!isSearching &&
									searchResults.map((result) => (
										<button
											type='button'
											key={result.place_id}
											onClick={() => handleResultSelect(result)}
											disabled={disabled}
											className='hover:bg-accent hover:text-accent-foreground w-full px-3 py-2 text-left text-sm
												disabled:cursor-not-allowed disabled:opacity-64'
										>
											{result.display_name}
										</button>
									))}
							</CardContent>
						</Card>
					)}
				</div>
			) : null}
			{!disabled && !overview && (
				<div className='mb-2 flex flex-wrap items-center gap-1.5'>
					{!expectedType && (
						<select aria-label='Geometry type' className='bg-background rounded-md border px-2 py-1 text-xs' value={shape.kind}
							onChange={(event) => {
								change(toShape(undefined, event.target.value));
								setPart(0);
								setRing(0);
							}}
						>
							{shape.kind === 'GeometryCollection' && <option value='GeometryCollection'>Geometry collection</option>}
							{Object.entries(DRAW_KINDS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
						</select>
					)}
					{shape.kind !== 'GeometryCollection' && isMulti(shape.kind) && (
						<>
							<select aria-label='Active part' className='bg-background rounded-md border px-2 py-1 text-xs' value={part}
								onChange={(event) => { setPart(Number(event.target.value)); setRing(0); }}>
								{Array.from({ length: Math.max(parts.length, 1) }, (_, index) => (
									<option key={index} value={index}>Part {index + 1}/{Math.max(parts.length, 1)}</option>
								))}
							</select>
							<Button type='button' variant='outline' size='xs' disabled={!rings[0]?.length || Boolean(error)} onClick={() => {
								change({ ...shape, parts: [...parts, []] });
								setPart(parts.length);
								setRing(0);
							}}>+ Part</Button>
							<Button type='button' variant='ghost' size='xs' disabled={!parts.length} onClick={() => {
								change({ ...shape, parts: parts.filter((_, index) => index !== part) });
								setPart(Math.max(0, part - 1));
								setRing(0);
							}}>Remove part</Button>
						</>
					)}
					{isPolygon && rings.length > 1 && (
						<select aria-label='Active ring' className='bg-background rounded-md border px-2 py-1 text-xs' value={ring}
							onChange={(event) => setRing(Number(event.target.value))}>
							{rings.map((_, index) => <option key={index} value={index}>{index === 0 ? 'Exterior ring' : `Hole ${index}`}</option>)}
						</select>
					)}
					<Button type='button' variant='ghost' size='xs' disabled={!history.length} onClick={undo}>Undo</Button>
					{shape.kind !== 'GeometryCollection' && (
						<Button type='button' variant='ghost' size='xs' disabled={!parts.some((part) => part.some((sequence) => sequence.length))} onClick={() => {
							change(toShape(undefined, expectedType ?? shape.kind));
							setPart(0);
							setRing(0);
						}}>Clear drawing</Button>
					)}
				</div>
			)}
			<Card className={cn('overflow-hidden py-0', height === 'full' && 'min-h-[320px] flex-1')}>
				<CardContent className={cn('p-0', height === 'full' && 'flex min-h-0 flex-1 flex-col')}>
					<Suspense fallback={<MapLoading height={height} />}>
						<LeafletMapInner
							key={projected ? 'projected' : 'geographic'}
							tiles={tiles}
							shape={shape}
							fitShape={fitShape}
							focus={focus}
							active={active}
							part={part}
							ring={ring}
							onInsert={insert}
							onMove={(index, [x, y]) => writeVertices(vertices.map((position, i) => i === index ? [x, y, ...position.slice(2)] : position))}
							onRemove={(index) => {
								const minimum = isPolygon ? 3 : 2;
								if (vertices.length > minimum || error) writeVertices(vertices.filter((_, i) => i !== index));
							}}
							projected={projected}
							disabled={disabled}
							height={height}
							markerColor={markerColor}
							overview={overview}
						/>
					</Suspense>
				</CardContent>
			</Card>

			<div className='text-muted-foreground mt-2 flex items-center gap-1 text-xs' aria-live='polite'>
				<MapPinIcon className='h-3 w-3 shrink-0' aria-hidden />
				<span>{point && !projected
					? `SRID ${currentSrid} · Latitude: ${point[1].toFixed(6)}, Longitude: ${point[0].toFixed(6)}`
					: formatGeometryReadout(geometry, currentSrid)}</span>
			</div>
			{!disabled && !overview && (
				<p className={cn('mt-1 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
					{error ?? (shape.kind === 'GeometryCollection' ? 'Edit collections in GeoJSON or WKT.'
						: shape.kind === 'Point' || shape.kind === 'MultiPoint' ? 'Click the map or drag the marker.'
						: 'Click the map to add a vertex. Drag to move it or click to remove it.')}
					{projected ? ' Coordinates are shown without geographic tiles for this SRID.' : ''}
				</p>
			)}
		</div>
	);
}
