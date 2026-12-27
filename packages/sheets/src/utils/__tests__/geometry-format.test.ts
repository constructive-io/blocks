import { describe, expect, it } from 'vitest';

import { formatGeometryReadout, geojsonToWkt, parseGeometryValue, wktToGeojson } from '../geometry-format';

describe('geometry formats', () => {
	it.each([
		['POINT (-74.006 40.7128)', { type: 'Point', coordinates: [-74.006, 40.7128] }],
		['LINESTRING (0 1, 2 3)', { type: 'LineString', coordinates: [[0, 1], [2, 3]] }],
		['POLYGON ((0 0, 1 0, 1 1, 0 0), (0.1 0.1, 0.5 0.2, 0.5 0.4, 0.1 0.1))',
			{ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]], [[0.1, 0.1], [0.5, 0.2], [0.5, 0.4], [0.1, 0.1]]] }],
		['MULTIPOINT ((0 1), (2 3))', { type: 'MultiPoint', coordinates: [[0, 1], [2, 3]] }],
		['MULTILINESTRING ((0 1, 2 3))', { type: 'MultiLineString', coordinates: [[[0, 1], [2, 3]]] }],
		['MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)))', { type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]] }],
		['GEOMETRYCOLLECTION (POINT (0 1), LINESTRING (0 1, 2 3))',
			{ type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 1] }, { type: 'LineString', coordinates: [[0, 1], [2, 3]] }] }],
	] as const)('round trips %s without changing its shape or SRID', (wkt, geojson) => {
		const parsed = wktToGeojson(`SRID=3857;${wkt}`);
		expect(parsed).toEqual({ geojson, srid: 3857 });
		expect(geojsonToWkt(parsed!.geojson, parsed!.srid)).toBe(`SRID=3857;${wkt}`);
	});

	it('reads PostgreSQL point and wrapped PostGIS values in longitude/latitude order', () => {
		const geojson = { type: 'Point', coordinates: [-74.006, 40.7128] };
		expect(parseGeometryValue('(-74.006, 40.7128)')).toMatchObject({ geojson });
		expect(parseGeometryValue({ x: -74.006, y: 40.7128 })).toMatchObject({ geojson });
		expect(parseGeometryValue({ geojson, srid: 4326, x: -74.006, y: 40.7128 })?.srid).toBe(4326);
		expect(formatGeometryReadout({ type: 'Point', coordinates: [-74.006, 40.7128] }, 4326))
			.toBe('SRID 4326 · 40.712800, -74.006000');
	});

	it.each(['EPSG:3857', 'EPSG::3857', 'urn:ogc:def:crs:EPSG:6.3:3857'])('reads the SRID from a %s CRS name', (name) => {
		expect(parseGeometryValue({ type: 'Point', coordinates: [1, 2], crs: { properties: { name } } })?.srid).toBe(3857);
	});

	it('accepts elevation but rejects WKT measures that cannot be saved as GeoJSON', () => {
		expect(wktToGeojson('POINT Z (1 2 3)')?.geojson).toEqual({ type: 'Point', coordinates: [1, 2, 3] });
		expect(wktToGeojson('SRID=4326;POINT (1 2 3 4)')).toBeNull();
		expect(wktToGeojson('POINT ZM (1 2 3 4)')).toBeNull();
		expect(wktToGeojson('POINT M (1 2 3)')).toBeNull();
	});

	it('rejects a Z empty shape because empty GeoJSON cannot preserve its dimension', () => {
		expect(wktToGeojson('POINT Z EMPTY')).toBeNull();
	});

	it.each([
		['POINT', { type: 'Point', coordinates: [] }],
		['LINESTRING', { type: 'LineString', coordinates: [] }],
		['POLYGON', { type: 'Polygon', coordinates: [] }],
		['MULTIPOINT', { type: 'MultiPoint', coordinates: [] }],
		['MULTILINESTRING', { type: 'MultiLineString', coordinates: [] }],
		['MULTIPOLYGON', { type: 'MultiPolygon', coordinates: [] }],
		['GEOMETRYCOLLECTION', { type: 'GeometryCollection', geometries: [] }],
	])('round trips %s EMPTY through GeoJSON', (type, geojson) => {
		const wkt = `SRID=3857;${type} EMPTY`;
		const parsed = wktToGeojson(wkt);
		expect(parsed).toEqual({ geojson, srid: 3857 });
		expect(parseGeometryValue(JSON.stringify(parsed))).toEqual(parsed);
		expect(geojsonToWkt(parsed!.geojson, parsed!.srid)).toBe(wkt);
	});

	it('does not mistake incomplete or malformed text for a valid shape', () => {
		expect(wktToGeojson('')).toBeNull();
		expect(wktToGeojson('LINESTRING (0 1)')).toBeNull();
		expect(wktToGeojson('POINT (1-2)')).toBeNull();
		expect(wktToGeojson('POINT (1 2) trailing')).toBeNull();
		expect(parseGeometryValue({ type: 'MultiPolygon', coordinates: [null] })).toBeNull();
	});
});
