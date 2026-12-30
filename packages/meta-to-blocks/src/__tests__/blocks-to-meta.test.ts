import { createDocument, parseDocument, type UIDocument } from 'blocks-schema';
import { describe, expect, it } from 'vitest';

import { blocksToMetaColumns, blocksToMetaTable, metaColumnsToSql, tableToFormDocument } from '..';

function sampleFormDocument(): UIDocument {
	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: { title: 'Support Requests' },
			children: [
				{
					type: 'Form',
					key: 'form',
					props: { name: 'support_requests', submitLabel: 'Send request' },
					children: [
						{
							type: 'FormTitle',
							key: 'title-block',
							props: { title: 'Support request', subtitle: 'Tell us how we can help.' },
							children: [],
						},
						{
							type: 'Row',
							key: 'row-1',
							props: { gap: 'normal' },
							children: [
								{
									type: 'Input',
									key: 'subject',
									props: {
										name: 'subject',
										label: 'Subject',
										required: true,
										width: 'medium',
										description: 'Short summary of the issue',
									},
									children: [],
								},
								{
									type: 'Select',
									key: 'priority',
									props: {
										name: 'priority',
										label: 'Priority',
										required: true,
										width: 'small',
										options: [
											{ value: 'low', label: 'Low', tone: 'neutral' },
											{ value: 'high', label: 'High', tone: 'danger' },
										],
									},
									children: [],
								},
							],
						},
						{
							type: 'FormDivider',
							key: 'divider-1',
							props: { label: 'Schedule' },
							children: [],
						},
						{
							type: 'DateRangePicker',
							key: 'window',
							props: {
								label: 'Maintenance window',
								required: true,
								optionalParts: ['end'],
								fieldBindings: { start: 'window_start', end: 'window_end' },
							},
							children: [],
						},
						{
							type: 'CheckboxGroup',
							key: 'tags',
							props: {
								name: 'tags',
								label: 'Affected areas',
								options: ['billing', 'auth', 'storage'],
							},
							children: [],
						},
						{
							type: 'Switch',
							key: 'urgent_callback',
							props: {
								name: 'urgent_callback',
								label: 'Request callback',
							},
							children: [],
						},
					],
				},
			],
		},
		{ id: 'support-requests-form' },
	);
}

describe('blocksToMetaTable and metaColumnsToSql', () => {
	it('generates a MetaTable from a form document and ignores decorative/layout nodes', () => {
		const doc = sampleFormDocument();
		const table = blocksToMetaTable(doc, { schemaName: 'app_public' });

		expect(table.name).toBe('support_requests');
		expect(table.schemaName).toBe('app_public');
		const fields = table.fields ?? [];
		expect(fields.map((f) => f?.name)).toEqual([
			'subject',
			'priority',
			'window_start',
			'window_end',
			'tags',
			'urgent_callback',
		]);

		expect(fields[0]).toMatchObject({
			name: 'subject',
			columnName: 'subject',
			isNotNull: true,
			description: 'Short summary of the issue',
			width: 'medium',
			type: { pgType: 'text', gqlType: 'String', isArray: false },
		});

		expect(fields[1]).toMatchObject({
			name: 'priority',
			isNotNull: true,
			enumValues: { name: 'support_requests_priority', values: ['low', 'high'] },
			type: { pgType: 'text', gqlType: 'String', isArray: false },
		});

		expect(fields[2]).toMatchObject({
			name: 'window_start',
			isNotNull: true,
			type: { pgType: 'date', gqlType: 'Date', isArray: false },
		});
		expect(fields[3]).toMatchObject({
			name: 'window_end',
			isNotNull: false,
			type: { pgType: 'date', gqlType: 'Date', isArray: false },
		});

		expect(fields[4]).toMatchObject({
			name: 'tags',
			isNotNull: false,
			type: { pgType: 'text', gqlType: 'String', isArray: true },
		});

		expect(fields[5]).toMatchObject({
			name: 'urgent_callback',
			isNotNull: false,
			type: { pgType: 'boolean', gqlType: 'Boolean', isArray: false },
		});
	});

	it('deduplicates repeated column names instead of emitting duplicate table fields', () => {
		const doc = createDocument({
			type: 'Form',
			key: 'form',
			props: { name: 'leads' },
			children: [
				{ type: 'Input', key: 'a', props: { name: 'email', required: true }, children: [] },
				{ type: 'Input', key: 'b', props: { name: 'email', required: false }, children: [] },
			],
		});
		const table = blocksToMetaTable(doc);
		expect(table.fields?.map((f) => f?.name)).toEqual(['email']);
		expect(table.fields?.[0]?.isNotNull).toBe(true);
	});

	it('emits valid PostgreSQL CREATE TABLE DDL from inferred columns', () => {
		const doc = sampleFormDocument();
		const columns = blocksToMetaColumns(doc);
		const sql = metaColumnsToSql('support_requests', columns, 'app_public');

		expect(sql).toContain('CREATE TABLE "app_public"."support_requests" (');
		expect(sql).toContain('"id" uuid PRIMARY KEY DEFAULT gen_random_uuid()');
		expect(sql).toContain('"subject" text NOT NULL');
		expect(sql).toContain('"window_start" date NOT NULL');
		expect(sql).toContain('"window_end" date');
		expect(sql).not.toContain('"window_end" date NOT NULL');
		expect(sql).toContain('"tags" text[]');
		expect(sql).toContain('"urgent_callback" boolean');
	});

	it('round-trips a form-first document through blocksToMetaTable and tableToFormDocument', () => {
		const original = sampleFormDocument();
		const table = blocksToMetaTable(original);
		const regenerated = tableToFormDocument(table);

		expect(() => parseDocument(regenerated)).not.toThrow();
		const roundTrippedColumns = blocksToMetaColumns(regenerated);
		expect(roundTrippedColumns.map((c) => c.name)).toEqual([
			'subject',
			'priority',
			'window_start',
			'window_end',
			'tags',
			'urgent_callback',
		]);
	});
});
