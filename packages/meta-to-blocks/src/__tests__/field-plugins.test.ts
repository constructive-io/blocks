import { createFormFieldRegistry, type UINode } from 'blocks-schema';
import { describe, expect, it } from 'vitest';

import { blocksToMetaColumns, tableToFormDocument, type MetaTable } from '..';

const geometryType = 'postgis:GeometryPicker';
const table: MetaTable = {
	name: 'places',
	fields: [
		{ name: 'title', type: { pgType: 'varchar(80)' } },
		{
			name: 'mapShape', columnName: 'map_shape', isNotNull: true, description: 'Area on the map',
			type: { pgType: 'geometry', udtName: 'geometry', gqlType: 'GeoJSON', subtype: 'Polygon', nodeType: 'Geometry' },
		},
		{ name: 'rank', type: { pgType: 'int4' } },
	],
};

const fieldRegistry = createFormFieldRegistry([
	{
		type: geometryType,
		defaultWidth: 'full',
		defaultProps: () => ({ allowDraw: true, srid: 4326 }),
		match: ({ columnName, pgType, udtName, gqlType, subtype, nodeType, isArray, nullable }) => ({
			matched: columnName === 'map_shape' && pgType === 'geometry' && udtName === 'geometry' && gqlType === 'GeoJSON'
				&& subtype === 'Polygon' && nodeType === 'Geometry' && isArray === false && nullable === false,
			props: { drawType: 'Polygon' },
		}),
		toColumns: (node) => node.props.name ? [{
			name: node.props.name, pgType: 'geometry', nullable: node.props.required !== true,
			meta: { subtype: node.props.drawType, srid: node.props.srid },
		}] : [],
	},
	{
		type: 'example:Coordinates',
		toColumns: (node) => {
			const { longitude, latitude } = node.props.fieldBindings ?? {};
			return longitude && latitude ? [
				{ name: longitude, pgType: 'numeric', nullable: false },
				{ name: latitude, pgType: 'numeric', nullable: false },
			] : [];
		},
	},
]);

describe('metadata form field plugins', () => {
	it('infers object currency values as JSON and scalar currency values as numeric', () => {
		const root: UINode = { type: 'Form', key: 'form', props: {}, children: [
			{ type: 'CurrencyInput', key: 'price', props: { name: 'price' }, children: [] },
			{ type: 'CurrencyInput', key: 'fee', props: { name: 'fee', scalar: true }, children: [] },
			{ type: 'CurrencyInput', key: 'deposit', props: { name: 'deposit', defaultValue: 50 }, children: [] },
		] };
		expect(blocksToMetaColumns(root)).toEqual([
			{ name: 'price', pgType: 'jsonb', nullable: true },
			{ name: 'fee', pgType: 'numeric', nullable: true },
			{ name: 'deposit', pgType: 'numeric', nullable: true, defaultValue: 50 },
		]);
	});

	it('matches SQL column metadata, preserves form props, and gives a full-width plugin its own row', () => {
		const document = tableToFormDocument(table, {
			fieldRegistry,
			fields: { mapShape: { label: 'Service area', props: { srid: 3857 } } },
		});
		const rows = document.page.children[0].children;
		expect(rows.map((row) => row.children.map((node) => node.type))).toEqual([['Input'], [geometryType], ['NumberInput']]);
		expect(rows[1].children[0]).toMatchObject({
			props: {
				name: 'mapShape', label: 'Service area', required: true, width: 'full',
				description: 'Area on the map', allowDraw: true, srid: 3857, drawType: 'Polygon',
			},
		});
		expect(blocksToMetaColumns(document, fieldRegistry)[1]).toEqual({
			name: 'mapShape', pgType: 'geometry', nullable: false, meta: { subtype: 'Polygon', srid: 3857 },
		});

		const override = tableToFormDocument(table, { fieldRegistry, fields: { mapShape: { widget: 'JsonEditor' } } });
		expect(override.page.children[0].children[1].children[0].type).toBe('JsonEditor');
	});

	it('uses custom column converters and infers built-in singleton and bound columns', () => {
		const root: UINode = { type: 'Form', key: 'form', props: {}, children: [
			{ type: 'example:Coordinates', key: 'coords', props: { fieldBindings: { longitude: 'lng', latitude: 'lat' } }, children: [] },
			{ type: 'Input', key: 'title', props: { name: 'title', required: true, defaultValue: 'New place' }, children: [] },
			{ type: 'DateRangePicker', key: 'dates', props: {
				fieldBindings: { start: 'start_on', end: 'end_on' },
				required: true, optionalParts: ['end'], defaultValue: { start: '2027-01-01', end: '2027-01-10' },
			}, children: [] },
		] };
		expect(blocksToMetaColumns(root, fieldRegistry)).toEqual([
			{ name: 'lng', pgType: 'numeric', nullable: false },
			{ name: 'lat', pgType: 'numeric', nullable: false },
			{ name: 'title', pgType: 'text', nullable: false, defaultValue: 'New place' },
			{ name: 'start_on', pgType: 'date', nullable: false, defaultValue: '2027-01-01' },
			{ name: 'end_on', pgType: 'date', nullable: true, defaultValue: '2027-01-10' },
		]);
		expect(blocksToMetaColumns({ ...root, children: root.children.slice(0, 1) })).toEqual([]);
	});
});
