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

	it('does not mistake incomplete or malformed text for a valid shape', () => {
		expect(wktToGeojson('')).toBeNull();
		expect(wktToGeojson('LINESTRING (0 1)')).toBeNull();
		expect(wktToGeojson('POINT (1-2)')).toBeNull();
		expect(wktToGeojson('POINT (1 2) trailing')).toBeNull();
		expect(parseGeometryValue({ type: 'MultiPolygon', coordinates: [null] })).toBeNull();
	});
});
