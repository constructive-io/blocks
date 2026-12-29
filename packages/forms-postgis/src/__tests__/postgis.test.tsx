import { getFormBuilderPalette, defaultBlockRegistry, MimeRenderer } from '@constructive-io/blocks-ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { composeRegistry, createReactFormFieldRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UINode, type UINodeProps } from 'blocks-schema';
import { describe, expect, it, vi } from 'vitest';

import {
	createPostgisFormFieldRegistry,
	geoJsonMimeRenderer,
	POSTGIS_GEOMETRY_PICKER_TYPE,
	postgisFormFieldPlugin,
	postgisFormFieldRegistry,
	postgisGeometryPickerField,
	postgisMimeRendererRegistry,
} from '../index';

const picker = (key: string, props: UINodeProps): UINode => ({
	type: POSTGIS_GEOMETRY_PICKER_TYPE, key, props, children: [],
});
const point = { type: 'Point', coordinates: [-122, 37] };
const route = { type: 'LineString', coordinates: [[-123, 38], [-122, 37]] };
const feature = { type: 'Feature', properties: { name: 'Route' }, geometry: route };
const collection = { type: 'FeatureCollection', features: [feature, { type: 'Feature', properties: null, geometry: point }] };
const bindings = { lat: 'latitude', lng: 'longitude' };

describe('PostGIS form pack', () => {
	it('wins PostGIS column matching by priority and exposes a Form Builder field', () => {
		const registry = createReactFormFieldRegistry([
			postgisFormFieldPlugin,
			{ type: 'demo:Fallback', component: () => null, match: () => true },
		]);
		expect(registry.matchColumn({ pgType: 'public.geography(Point,4326)' })).toMatchObject({
			definition: { type: POSTGIS_GEOMETRY_PICKER_TYPE },
			props: { columnKind: 'geography', geometryType: 'Point', srid: 4326 },
		});
		expect(registry.matchColumn({ udtName: 'geometry' })?.definition.type).toBe(POSTGIS_GEOMETRY_PICKER_TYPE);
		expect(createPostgisFormFieldRegistry().matchColumn({ pgType: 'geometry', isArray: true })).toBeUndefined();
		expect(postgisFormFieldRegistry.matchColumn({ pgType: 'geometry(Point,4326)[]' })).toBeUndefined();
		expect(postgisFormFieldRegistry.matchColumn({ pgType: 'jsonb' })).toBeUndefined();
		expect(getFormBuilderPalette(postgisFormFieldRegistry).fields).toContainEqual(expect.objectContaining({
			type: POSTGIS_GEOMETRY_PICKER_TYPE, label: 'Geometry picker', category: 'field', isPlugin: true,
			icon: expect.anything(), keywords: expect.arrayContaining(['postgis', 'geojson', 'location']),
		}));
	});

	it('inherits bare column subtypes and does not assume geometry coordinates are WGS84', () => {
		const match = postgisFormFieldRegistry.matchColumn({ pgType: 'geometry', subtype: 'Point' });
		expect(match?.props).toEqual({ columnKind: 'geometry', geometryType: 'Point', srid: 0 });
		const node = picker('position', { name: 'position', ...match?.props });
		const ctx = { required: false, node, values: {} };
		expect(postgisFormFieldRegistry.validate(node, 'POINT(1000 2000)', ctx)).toBeNull();
		expect(postgisFormFieldRegistry.validate(node, route, ctx)).toMatch(/Expected a Point/);
		expect(postgisFormFieldRegistry.matchColumn({ udtName: 'geography', subtype: 'Point' })?.props)
			.toEqual({ columnKind: 'geography', geometryType: 'Point', srid: 4326 });
	});

	it('describes spatial and numeric columns without inventing a column for an unbound node', () => {
		expect(postgisGeometryPickerField.toColumns?.(picker('place', { name: 'place', geometryType: 'Point' })))
			.toEqual([{ name: 'place', pgType: 'geometry(Point,4326)', nullable: true }]);
		expect(postgisGeometryPickerField.toColumns?.(picker('shape', {
			name: 'shape', srid: 4269, geometryType: 'MultiPolygon', columnKind: 'geography', required: true,
		}))).toEqual([{ name: 'shape', pgType: 'geography(MultiPolygon,4269)', nullable: false }]);
		expect(postgisGeometryPickerField.toColumns?.(picker('position', { fieldBindings: bindings }))).toEqual([
			{ name: 'latitude', pgType: 'double precision', nullable: true },
			{ name: 'longitude', pgType: 'double precision', nullable: true },
		]);
		expect(postgisGeometryPickerField.toColumns?.(picker('empty', {}))).toEqual([]);
	});

	it('validates GeoJSON, PostGIS representations, requiredness, type and the applicable bounds', () => {
		const validate = (value: unknown, props: UINodeProps = {}) => {
			const node = picker('location', props);
			return postgisFormFieldRegistry.validate(node, value, { required: !!props.required, node, values: {} });
		};
		expect(validate({ geojson: point, srid: 4326 }, { geometryType: 'Point' })).toBeNull();
		expect(validate('SRID=4326;LINESTRING(-123 38,-122 37)')).toBeNull();
		expect(validate(JSON.stringify(point))).toBeNull();
		expect(validate(null)).toBeNull();
		expect(validate(null, { required: true })).toMatch(/required/i);
		expect(validate('POINT EMPTY', { required: true })).toMatch(/required/i);
		expect(validate(route, { geometryType: 'Point' })).toMatch(/Point/);
		expect(validate({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1]]] })).toMatch(/GeoJSON/);
		expect(validate({ type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [0, 91] }] }))
			.toMatch(/latitude/i);
		expect(validate('POINT(1000 2000)', { srid: 3857 })).toBeNull();
		expect(validate('POINT(1000 30)', { srid: 4269, columnKind: 'geography' })).toMatch(/longitude/i);
		expect(validate({ lat: 1 }, { fieldBindings: bindings })).toMatch(/both/i);
		expect(validate({ lat: 0, lng: 181 }, { fieldBindings: bindings, srid: 3857 })).toMatch(/longitude/i);
	});

	it('matches dimensional typmods, emits their suffix, and rejects missing ordinates', () => {
		for (const [pgType, subtype, config, expectedColumn, coordinates] of [
			['geometry(PointZ,4326)', undefined, { dimensions: 'Z', srid: 4326 }, 'geometry(PointZ,4326)', [-122, 37, 10]],
			['geometry', 'PointM', { dimensions: 'M', srid: 0 }, 'geometry(PointM,0)', [-122, 37, 10]],
			['geometry(PointZM,3857)', undefined, { dimensions: 'ZM', srid: 3857 }, 'geometry(PointZM,3857)', [-122, 37, 10, 12]],
		] as const) {
			const { props } = postgisFormFieldRegistry.matchColumn({ pgType, subtype }) ?? {};
			expect(props).toEqual({ columnKind: 'geometry', geometryType: 'Point', ...config });
			const node = picker('place', { name: 'place', ...props });
			const validate = (value: unknown) => postgisFormFieldRegistry.validate(node, value, { required: false, node, values: {} });
			expect(postgisGeometryPickerField.toColumns?.(node)?.[0]?.pgType).toBe(expectedColumn);
			expect(validate(null)).toBeNull();
			expect(validate({ type: 'Point', coordinates: coordinates.slice(0, -1) })).toMatch(/ordinates/);
			expect(validate({ type: 'Point', coordinates })).toBeNull();
			expect(validate(`POINT ${config.dimensions}(${coordinates.join(' ')})`)).toBeNull();
		}
	});

	it('lets users enter all four ordinates of a new PointZM', () => {
		const onSubmit = vi.fn();
		const document = createDocument({
			type: 'Page', key: 'page', props: {}, children: [{
				type: 'Form', key: 'form', props: {}, children: [
					picker('point', { name: 'point', label: 'Point', geometryType: 'Point', dimensions: 'ZM' }),
				],
			}],
		}, { id: 'postgis-ordinates-test' });
		render(<DocumentRenderer
			document={document}
			fieldRegistry={postgisFormFieldRegistry}
			onSubmit={onSubmit}
			registry={composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry())}
		/>);
		for (const [axis, value] of [['measure', '12'], ['longitude', '-122'], ['latitude', '37'], ['elevation', '10']]) {
			fireEvent.change(screen.getByRole('spinbutton', { name: `Point ${axis}` }), { target: { value } });
		}
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledWith({ point: { type: 'Point', coordinates: [-122, 37, 10, 12] } });
	});

	it('edits one GeoJSON column and two numeric columns and blocks invalid submissions', () => {
		const onSubmit = vi.fn();
		const document = createDocument({
			type: 'Page', key: 'page', props: {}, children: [{
				type: 'Form', key: 'form', props: {}, children: [
					picker('place', { name: 'place', label: 'Place', geometryType: 'Point', required: true, defaultValue: 'POINT(-122 37)' }),
					picker('position', { fieldBindings: bindings, label: 'Position', required: true }),
				],
			}],
		}, { id: 'postgis-form-test' });
		render(<DocumentRenderer
			document={document}
			fieldRegistry={postgisFormFieldRegistry}
			onSubmit={onSubmit}
			registry={composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry())}
		/>);
		const placeLat = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Place latitude' });
		expect(placeLat.valueAsNumber).toBe(37);
		const preview = screen.getByRole('img', { name: 'Place coordinate preview' });
		vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 200));
		fireEvent.click(preview, { clientX: 100, clientY: 50 });
		expect(placeLat.valueAsNumber).toBe(45);
		fireEvent.change(placeLat, { target: { value: '38' } });
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Position longitude' }), { target: { value: '181' } });
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Position latitude' }), { target: { value: '0' } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(screen.getByText(/Longitude must be between/)).toBeDefined();
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Position longitude' }), { target: { value: '180' } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledWith({
			place: { type: 'Point', coordinates: [-90, 38] }, latitude: 0, longitude: 180,
		});
	});

	it('clears an optional Point after both visible coordinates are cleared, even with an existing elevation', () => {
		const onSubmit = vi.fn();
		const document = createDocument({
			type: 'Page', key: 'page', props: {}, children: [{
				type: 'Form', key: 'form', props: {}, children: [
					picker('place', { name: 'place', label: 'Place', geometryType: 'Point', defaultValue: { type: 'Point', coordinates: [-122, 37, 10] } }),
				],
			}],
		}, { id: 'postgis-clear-test' });
		render(<DocumentRenderer
			document={document}
			fieldRegistry={postgisFormFieldRegistry}
			onSubmit={onSubmit}
			registry={composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry())}
		/>);
		for (const axis of ['latitude', 'longitude']) {
			fireEvent.change(screen.getByRole('spinbutton', { name: `Place ${axis}` }), { target: { value: '' } });
		}
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledWith({ place: null });
	});

	it('preserves explicit SRIDs when editing point coordinates and GeoJSON source', () => {
		const onSubmit = vi.fn();
		const crs = { type: 'name', properties: { name: 'EPSG:3857' } };
		const document = createDocument({
			type: 'Page', key: 'page', props: {}, children: [{
				type: 'Form', key: 'form', props: {}, children: [
					picker('wrapped', { name: 'wrapped', label: 'Wrapped', geometryType: 'Point', srid: 3857, defaultValue: { geojson: point, srid: 3857 } }),
					picker('legacy', { name: 'legacy', label: 'Legacy', geometryType: 'Point', srid: 3857, defaultValue: { ...point, crs } }),
					picker('source', { name: 'source', label: 'Source', srid: 3857 }),
					picker('crsSource', { name: 'crsSource', label: 'CRS source', geometryType: 'LineString', srid: 3857, defaultValue: { ...route, crs } }),
				],
			}],
		}, { id: 'postgis-srid-test' });
		render(<DocumentRenderer
			document={document}
			fieldRegistry={postgisFormFieldRegistry}
			onSubmit={onSubmit}
			registry={composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry())}
		/>);
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Wrapped y' }), { target: { value: '' } });
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Wrapped y' }), { target: { value: '40' } });
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Legacy x' }), { target: { value: '200' } });
		const source = screen.getByRole('textbox', { name: 'Source' });
		fireEvent.change(source, { target: { value: 'SRID=3857;LINESTRING(1000 2000,3000 4000)' } });
		const crsSource = { ...route, coordinates: [[1000, 2000], [3000, 4000]], crs };
		fireEvent.change(screen.getByRole('textbox', { name: 'CRS source' }), { target: { value: JSON.stringify(crsSource) } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		const wrapped = { geojson: { type: 'Point', coordinates: [-122, 40] }, srid: 3857 };
		const legacy = { type: 'Point', coordinates: [200, 37], crs };
		expect(onSubmit).toHaveBeenLastCalledWith({
			wrapped, legacy, crsSource,
			source: { geojson: { type: 'LineString', coordinates: [[1000, 2000], [3000, 4000]] }, srid: 3857 },
		});
		fireEvent.change(source, { target: { value: '{' } });
		fireEvent.change(source, { target: { value: JSON.stringify(route) } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenLastCalledWith({ wrapped, legacy, crsSource, source: { geojson: route, srid: 3857 } });
	});

	it('keeps malformed GeoJSON edits visible and submits a corrected non-Point geometry', () => {
		const onSubmit = vi.fn();
		const document = createDocument({
			type: 'Page', key: 'page', props: {}, children: [{
				type: 'Form', key: 'form', props: {}, children: [
					picker('route', { name: 'route', label: 'Route', geometryType: 'LineString' }),
				],
			}],
		}, { id: 'postgis-editor-test' });
		render(<DocumentRenderer
			document={document}
			fieldRegistry={postgisFormFieldRegistry}
			onSubmit={onSubmit}
			registry={composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry())}
		/>);
		const source = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Route' });
		expect(source.value).toBe('');
		fireEvent.change(source, { target: { value: '{' } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(source.value).toBe('{');
		expect(screen.getByText(/valid GeoJSON geometry/)).toBeDefined();
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.change(source, { target: { value: JSON.stringify(route) } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledWith({ route });
	});
});

describe('GeoJSON MIME pack', () => {
	it('resolves both MIME names and the filename extension for viewing only', () => {
		for (const meta of [{ mimeType: 'application/geo+json' }, { mimeType: 'application/vnd.geo+json' }, { filename: 'MAP.GEOJSON' }]) {
			expect(postgisMimeRendererRegistry.resolve(meta)).toBe(geoJsonMimeRenderer);
			expect(postgisMimeRendererRegistry.resolve(meta, { requireEdit: true })).toBeUndefined();
		}
	});

	it('shows a cell summary without mounting a map or parsing a missing file', () => {
		const view = render(<MimeRenderer registry={postgisMimeRendererRegistry} slot="cell" filename="map.geojson" content={JSON.stringify(collection)} />);
		expect(screen.getByText('FeatureCollection · 2 features')).toBeDefined();
		expect(view.container.querySelector('svg')).toBeNull();
		view.rerender(<MimeRenderer registry={postgisMimeRendererRegistry} slot="cell" filename="map.geojson" />);
		expect(screen.getByText('GeoJSON')).toBeDefined();
	});

	it('loads the card viewer on demand for byte content without the source inspector', async () => {
		const bytes = new TextEncoder().encode(JSON.stringify(feature));
		render(<MimeRenderer registry={postgisMimeRendererRegistry} slot="card" mimeType="application/geo+json" content={bytes} />);
		expect(screen.getByRole('status').textContent).toContain('Loading preview');
		expect(await screen.findByRole('img', { name: 'GeoJSON coordinate preview' })).toBeDefined();
		expect(screen.getByText(/Bounds:/)).toBeDefined();
		expect(screen.queryByText('GeoJSON source')).toBeNull();
	});

	it('shows full preview source for ArrayBuffer content and handles malformed and empty content', async () => {
		const data = new TextEncoder().encode(JSON.stringify(collection)).buffer as ArrayBuffer;
		const view = render(<MimeRenderer registry={postgisMimeRendererRegistry} slot="full" filename="map.geojson" content={data} />);
		expect(await screen.findByRole('img', { name: 'GeoJSON coordinate preview' })).toBeDefined();
		expect(screen.getByText('GeoJSON source')).toBeDefined();
		expect(view.container.querySelector('pre')?.textContent).toContain('"FeatureCollection"');
		view.rerender(<MimeRenderer registry={postgisMimeRendererRegistry} slot="full" filename="map.geojson" content="{oops" />);
		expect(await screen.findByText('Invalid GeoJSON')).toBeDefined();
		view.rerender(<MimeRenderer registry={postgisMimeRendererRegistry} slot="full" filename="map.geojson" content='{"type":"FeatureCollection","features":[]}' />);
		expect(screen.getByText('No coordinates to preview.')).toBeDefined();
	});
});
