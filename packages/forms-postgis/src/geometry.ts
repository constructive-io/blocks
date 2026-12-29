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

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function listOf<T>(value: unknown, check: (item: unknown) => item is T, minimum = 0): value is T[] {
	if (!Array.isArray(value) || value.length < minimum) return false;
	for (const item of value) if (!check(item)) return false;
	return true;
}

function isPosition(value: unknown): value is Position {
	return listOf(value, (part): part is number => typeof part === 'number' && Number.isFinite(part), 2);
}

const isLine = (value: unknown): value is Position[] => listOf(value, isPosition, 2);
const isRing = (value: unknown): value is Position[] => listOf(value, isPosition, 4) &&
	value[0].length === value[value.length - 1].length &&
	value[0].every((part, i) => part === value[value.length - 1][i]);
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

export function parseSrid(value: unknown): number | undefined {
	const srid = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
	return typeof srid === 'number' && Number.isSafeInteger(srid) && srid >= 0 ? srid : undefined;
}

export function geojsonSrid(value: unknown): number | undefined {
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
		if (coordinates.length < 2 || coordinates.length > 4) throw new Error('Invalid position');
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
		const dimensions = read(/(?:ZM|Z|M)\b/iy);
		if (read(/EMPTY\b/iy)) {
			if (dimensions) throw new Error('Empty GeoJSON cannot preserve dimensions');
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

export function* positionsOf(geometry: GeoJSONGeometry): Generator<Position> {
	switch (geometry.type) {
		case 'Point':
			if (!isEmptyCoordinates(geometry.coordinates)) yield geometry.coordinates;
			break;
		case 'LineString':
		case 'MultiPoint':
			yield* geometry.coordinates;
			break;
		case 'Polygon':
		case 'MultiLineString':
			for (const part of geometry.coordinates) yield* part;
			break;
		case 'MultiPolygon':
			for (const polygon of geometry.coordinates) for (const ring of polygon) yield* ring;
			break;
		case 'GeometryCollection':
			for (const item of geometry.geometries) yield* positionsOf(item);
	}
}
