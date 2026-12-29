import { createFormFieldRegistry } from 'blocks-schema';
import { describe, expect, it } from 'vitest';

import { schemaToNodes, type JSONSchema } from '..';

const geometryType = 'postgis:GeometryPicker';
const geoJson: JSONSchema = {
	type: 'object',
	format: 'geojson',
	title: 'Campus boundary',
	properties: {
		type: { type: 'string', const: 'Point' },
		coordinates: { type: 'array', items: { type: 'number' } },
	},
};

const fieldRegistry = createFormFieldRegistry([{
	type: geometryType,
	defaultProps: () => ({ label: 'Default label', srid: 4326, controls: 'pan' }),
	match: ({ format, jsonSchema }) => ({
		matched: format === 'geojson' && jsonSchema?.type === 'object',
		props: { controls: 'draw' },
	}),
}]);

describe('JSON Schema field plugins', () => {
	it('claims a structured property before its object and nested array become sections', () => {
		const schema: JSONSchema = {
			type: 'object',
			properties: { shape: { ...geoJson, 'x-ui': { props: { srid: 3857 } } } },
			required: ['shape'],
		};
		expect(schemaToNodes(schema, { fieldRegistry })).toEqual([{
			type: geometryType,
			key: 'shape',
			props: { name: 'shape', label: 'Campus boundary', required: true, srid: 3857, controls: 'draw' },
			children: [],
		}]);
		expect(schemaToNodes(schema)[0].type).toBe('Section');
	});

	it('honors an explicit widget on a structured root even without a match or the default rules', () => {
		const schema: JSONSchema = {
			...geoJson,
			format: undefined,
			'x-ui': { widget: geometryType, props: { controls: 'inspect' } },
		};
		expect(schemaToNodes(schema, { fieldRegistry, replaceDefaultRules: true })).toEqual([{
			type: geometryType,
			key: 'value',
			props: { name: 'value', label: 'Campus boundary', required: true, srid: 4326, controls: 'inspect' },
			children: [],
		}]);
		expect(schemaToNodes(schema, { replaceDefaultRules: true })[0]).toMatchObject({ type: geometryType, children: [] });
	});

	it('also matches scalar schemas without dropping their constraints', () => {
		const scalarRegistry = createFormFieldRegistry([{
			type: 'example:Reference',
			match: ({ columnName, format, isArray, nullable }) => columnName === 'reference' && format === 'custom-ref' && !isArray && nullable === true,
		}]);
		const schema: JSONSchema = { properties: { reference: { type: ['string', 'null'], format: 'custom-ref', minLength: 4 } } };
		expect(schemaToNodes(schema, { fieldRegistry: scalarRegistry })[0]).toMatchObject({
			type: 'example:Reference',
			props: { name: 'reference', nullable: true, constraints: { minLength: 4 } },
		});
	});
});
