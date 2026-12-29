import { describe, expect, it } from 'vitest';

import {
	bindContainerToMeta,
	buildTableModel,
	defineContainerBinding,
	type IntrospectedType,
	type MetaschemaTable,
} from '..';

const meta: MetaschemaTable = {
	name: 'Person',
	fields: [
		{ name: 'name', type: { gqlType: 'String', pgType: 'text', isArray: false } },
		{ name: 'displayName', columnName: 'display_name', type: { gqlType: 'String', pgType: 'text', isArray: false } },
		{ name: 'workAddress', type: { gqlType: 'String', pgType: 'email', isArray: false } },
		{ name: 'age', type: { gqlType: 'Int', pgType: 'int4', isArray: false } },
	],
};

const rowType: IntrospectedType = {
	kind: 'OBJECT',
	name: 'Person',
	fields: (meta.fields ?? []).flatMap((field) => field ? [{
		name: field.name,
		args: [],
		type: { kind: 'SCALAR', name: field.type.gqlType, ofType: null },
	}] : []),
	inputFields: null,
	enumValues: null,
};

const { model } = buildTableModel({
	table: meta,
	tables: [meta],
	schema: { roots: null, get: (name) => name === 'Person' ? rowType : null },
});

describe('container bindings', () => {
	it('projects readable metadata fields into presentational props in resolution order', () => {
		const spec = defineContainerBinding({
			fields: {
				name: { semantic: 'email', format: (value) => String(value).toUpperCase() },
				caption: { preferredNames: ['name'], semantic: 'email' },
				contact: { semantic: 'email', valueKind: 'integer' },
				count: { valueKind: 'integer', fallback: 0 },
				note: { fallback: '—' },
			},
			toPresentationProps: ({ fields, extra }) => ({ title: fields.name, caption: fields.caption, extra }),
		});
		const binding = bindContainerToMeta(model, spec, { name: 'display_name' });
		const row = { name: 'Legal name', displayName: 'Display name', workAddress: 'hi@example.com', age: 42 };

		expect(binding.missingRequired).toEqual([]);
		expect(binding.fields.name?.columnName).toBe('displayName');
		expect(binding.fields.count?.valueKind).toBe('integer');
		expect(binding.fields.contact?.semantic).toBe('email');
		expect(binding.fields.name?.readOnly).toBe(true);
		expect(binding.fields.name?.write('Updated')).toBeUndefined();
		expect(binding.projectRow(row)).toEqual({
			name: 'DISPLAY NAME',
			caption: 'Legal name',
			contact: 'hi@example.com',
			count: 42,
			note: '—',
		});
		expect(binding.toPresentationProps(row, { compact: true })).toEqual({
			title: 'DISPLAY NAME', caption: 'Legal name', extra: { compact: true },
		});
		expect(binding.projectRow({}).count).toBe(0);
	});

	it('reports missing required slots rather than silently rebinding an invalid explicit override', () => {
		const spec = defineContainerBinding({
			fields: {
				name: { required: true, fallback: 'Unknown person' },
				website: { semantic: 'url' },
			},
		});
		const binding = bindContainerToMeta(model, spec, { name: 'removedColumn' });

		expect(binding.fields).toEqual({ name: null, website: null });
		expect(binding.missingRequired).toEqual(['name']);
		expect(binding.toPresentationProps({ name: 'Legal name' })).toEqual({ name: 'Unknown person', website: undefined });
	});
});
