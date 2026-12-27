export type Position = [number, number, ...number[]];

export type GeoJSONGeometry =
	| { type: 'Point'; coordinates: Position | [] }
	| { type: 'LineString' | 'MultiPoint'; coordinates: Position[] }
	| { type: 'Polygon' | 'MultiLineString'; coordinates: Position[][] }
	| { type: 'MultiPolygon'; coordinates: Position[][][] }
	| { type: 'GeometryCollection'; geometries: GeoJSONGeometry[] };

export type GeometryKind = GeoJSONGeometry['type'];
export interface GeometryValue {
	geojson: GeoJSONGeometry;
	srid?: number;
}

export const GEOMETRY_KINDS = ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon', 'GeometryCollection'] as const;
export const DEFAULT_SRID = 4326;

const NUMBER = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/iy;
const PG_POINT = new RegExp(`^\\(\\s*(${NUMBER.source})\\s*,\\s*(${NUMBER.source})\\s*\\)$`, 'i');

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function listOf<T>(value: unknown, check: (item: unknown) => item is T, minimum = 0): value is T[] {
	return Array.isArray(value) && value.length >= minimum && value.every(check);
}

function isPosition(value: unknown): value is Position {
	return listOf(value, (part): part is number => typeof part === 'number' && Number.isFinite(part), 2);
}

const isLine = (value: unknown): value is Position[] => listOf(value, isPosition, 2);
const isRing = (value: unknown): value is Position[] => listOf(value, isPosition, 4);
const isPolygon = (value: unknown): value is Position[][] => listOf(value, isRing, 1);

export function isEmptyCoordinates(value: unknown): value is [] {
	return Array.isArray(value) && value.length === 0;
}

export function isGeoJSONGeometry(value: unknown): value is GeoJSONGeometry {
	if (!isRecord(value)) return false;
	switch (value.type) {
		case 'Point': return isEmptyCoordinates(value.coordinates) || isPosition(value.coordinates);
		case 'LineString': return isEmptyCoordinates(value.coordinates) || isLine(value.coordinates);
		case 'Polygon': return isEmptyCoordinates(value.coordinates) || isPolygon(value.coordinates);
		case 'MultiPoint': return listOf(value.coordinates, isPosition);
		case 'MultiLineString': return listOf(value.coordinates, isLine);
		case 'MultiPolygon': return listOf(value.coordinates, isPolygon);
		case 'GeometryCollection': return listOf(value.geometries, isGeoJSONGeometry);
		default: return false;
	}
}

function parseSrid(value: unknown): number | undefined {
	const srid = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
	return typeof srid === 'number' && Number.isSafeInteger(srid) && srid >= 0 ? srid : undefined;
}

function geojsonSrid(value: unknown): number | undefined {
	if (!isRecord(value) || !isRecord(value.crs) || !isRecord(value.crs.properties)) return undefined;
	const name = value.crs.properties.name;
	return typeof name === 'string' ? parseSrid(/^(?:urn:ogc:def:crs:)?EPSG:(?:[^:]*:)?(\d+)$/i.exec(name)?.[1]) : undefined;
}

export function parseGeoJSONValue(value: unknown): GeometryValue | null {
	const geometry = isRecord(value) && 'geojson' in value ? value.geojson : value;
	if (isGeoJSONGeometry(geometry)) {
		const srid = (isRecord(value) ? parseSrid(value.srid) : undefined) ?? geojsonSrid(geometry);
		return srid === undefined ? { geojson: geometry } : { geojson: geometry, srid };
	}
	if (isRecord(value) && !('type' in value) && !('geojson' in value)) {
		const coordinates = [value.x, value.y];
		if (isPosition(coordinates)) return { geojson: { type: 'Point', coordinates } };
	}
	return null;
}

export function parseGeometryValue(value: unknown): GeometryValue | null {
	if (typeof value !== 'string') return parseGeoJSONValue(value);
	const text = value.trim();
	const point = PG_POINT.exec(text);
	if (point) return parseGeoJSONValue({ x: Number(point[1]), y: Number(point[2]) });
	if (text.startsWith('{')) {
		try {
			return parseGeoJSONValue(JSON.parse(text));
		} catch {
			return null;
		}
	}
	return wktToGeojson(text);
}

export function wktToGeojson(wkt: string): GeometryValue | null {
	let offset = 0;
	function skip() {
		while (/\s/.test(wkt[offset] ?? '')) offset++;
	}
	function read(pattern: RegExp) {
		skip();
		pattern.lastIndex = offset;
		const match = pattern.exec(wkt);
		if (match) offset = pattern.lastIndex;
		return match;
	}
	function take(token: string) {
		skip();
		if (wkt[offset] !== token) return false;
		offset++;
		return true;
	}
	function expect(token: string) {
		if (!take(token)) throw new Error('Invalid WKT');
	}
	function position() {
		const first = read(NUMBER);
		if (!first) throw new Error('Invalid position');
		const coordinates = [Number(first[0])];
		while (/\s/.test(wkt[offset] ?? '')) {
			const next = read(NUMBER);
			if (!next) break;
			coordinates.push(Number(next[0]));
		}
		if (coordinates.length < 2 || coordinates.length > 3) throw new Error('Invalid position');
		return coordinates;
	}
	function group<T>(item: () => T): T[] {
		expect('(');
		const items = [item()];
		while (take(',')) items.push(item());
		expect(')');
		return items;
	}
	const line = () => group(position);
	const polygon = () => group(line);
	function point() {
		expect('(');
		const coordinates = position();
		expect(')');
		return coordinates;
	}
	function geometry(): unknown {
		const word = read(/[a-z]+/iy)?.[0].toUpperCase();
		const type = GEOMETRY_KINDS.find((kind) => kind.toUpperCase() === word);
		if (!type) throw new Error('Unknown geometry type');
		const hasZ = !!read(/Z\b/iy);
		if (read(/EMPTY\b/iy)) {
			if (hasZ) throw new Error('Empty GeoJSON cannot preserve elevation');
			return type === 'GeometryCollection' ? { type, geometries: [] } : { type, coordinates: [] };
		}
		switch (type) {
			case 'Point': return { type, coordinates: point() };
			case 'LineString': return { type, coordinates: line() };
			case 'Polygon': return { type, coordinates: polygon() };
			case 'MultiPoint': return {
				type,
				coordinates: group(() => {
					skip();
					return wkt[offset] === '(' ? point() : position();
				}),
			};
			case 'MultiLineString': return { type, coordinates: group(line) };
			case 'MultiPolygon': return { type, coordinates: group(polygon) };
			case 'GeometryCollection': return { type, geometries: group(geometry) };
		}
	}
	try {
		const prefix = read(/SRID\s*=\s*(\d+)\s*;/iy);
		const srid = parseSrid(prefix?.[1]);
		const geojson = geometry();
		skip();
		if (offset !== wkt.length || (prefix && srid === undefined) || !isGeoJSONGeometry(geojson)) return null;
		return srid === undefined ? { geojson } : { geojson, srid };
	} catch {
		return null;
	}
}

export function geojsonToWkt(geojson: GeoJSONGeometry, srid?: number): string {
	const group = (items: string[]) => `(${items.join(', ')})`;
	const position = (point: number[]) => point.join(' ');
	const line = (points: Position[]) => group(points.map(position));
	const polygon = (rings: Position[][]) => group(rings.map(line));
	const prefix = `${srid === undefined ? '' : `SRID=${srid};`}${geojson.type.toUpperCase()}`;
	if (geojson.type === 'GeometryCollection') {
		return `${prefix} ${geojson.geometries.length ? group(geojson.geometries.map((shape) => geojsonToWkt(shape))) : 'EMPTY'}`;
	}
	if (geojson.coordinates.length === 0) return `${prefix} EMPTY`;
	switch (geojson.type) {
		case 'Point': return `${prefix} ${group([position(geojson.coordinates)])}`;
		case 'LineString': return `${prefix} ${line(geojson.coordinates)}`;
		case 'Polygon': return `${prefix} ${polygon(geojson.coordinates)}`;
		case 'MultiPoint': return `${prefix} ${group(geojson.coordinates.map((point) => group([position(point)])))}`;
		case 'MultiLineString': return `${prefix} ${group(geojson.coordinates.map(line))}`;
		case 'MultiPolygon': return `${prefix} ${group(geojson.coordinates.map(polygon))}`;
	}
}

export function formatGeometryReadout(geojson: GeoJSONGeometry | undefined, srid: number): string {
	const prefix = `SRID ${srid} · `;
	const count = (n: number, noun: string, plural = `${noun}s`) => `${n} ${n === 1 ? noun : plural}`;
	if (!geojson) return `${prefix}No coordinates`;
	switch (geojson.type) {
		case 'Point': {
			if (!geojson.coordinates.length) return `${prefix}No coordinates`;
			const [x, y] = geojson.coordinates.map((part) => part.toFixed(6));
			return prefix + (srid === DEFAULT_SRID ? `${y}, ${x}` : `X: ${x}, Y: ${y}`);
		}
		case 'LineString': return prefix + count(geojson.coordinates.length, 'vertex', 'vertices');
		case 'Polygon': return prefix + count(geojson.coordinates.length, 'ring');
		case 'MultiPoint': return prefix + count(geojson.coordinates.length, 'point');
		case 'MultiLineString': return prefix + count(geojson.coordinates.length, 'line');
		case 'MultiPolygon': return prefix + count(geojson.coordinates.length, 'polygon');
		case 'GeometryCollection': return prefix + count(geojson.geometries.length, 'geometry', 'geometries');
	}
}

export function prettyGeoJson(value: unknown): string {
	return (JSON.stringify(value, null, 2) ?? '').replace(/\[\s*(-?[\d.eE+-]+(?:,\s*-?[\d.eE+-]+)*)\s*\]/g, (_match, numbers: string) =>
		`[${numbers.split(/,\s*/).join(', ')}]`,
	);
}
