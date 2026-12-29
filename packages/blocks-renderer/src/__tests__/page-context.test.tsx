// @vitest-environment jsdom

import { scanPageContext } from '@constructive-io/data/page-context';
import { tableToDetailDocument, tableToFormDocument, tableToListDocument } from 'meta-to-blocks';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { DocumentRenderer } from '../renderer';
import type { BlockProps, BlockRegistry } from '../types';

const table = {
	name: 'projects',
	fields: [
		{ name: 'slug', type: { gqlType: 'String' }, isPrimaryKey: true },
		{ name: 'title', type: { gqlType: 'String' } },
	],
	relations: { hasMany: [{ fieldName: 'tasks', referencedBy: { name: 'tasks' } }] },
};

function Block({ children }: BlockProps) {
	return <section>{children}</section>;
}

const registry: BlockRegistry = {
	Page: Block, DataTable: Block, DetailPanel: Block, RelationList: Block, Form: Block, Row: Block, Input: Block,
};

function snapshot(props: Omit<Parameters<typeof DocumentRenderer>[0], 'registry'>) {
	const container = document.createElement('div');
	container.innerHTML = renderToStaticMarkup(<DocumentRenderer {...props} registry={registry} />);
	return scanPageContext(container);
}

it('scans the list view and collection using the bound table and host scope', () => {
	const document = tableToListDocument(table);
	document.page.children[0].bindings = { table: '{{ resource }}' };
	const result = snapshot({
		document,
		scope: { api: 'app', databaseId: 'demo', orgId: 'studio', resource: 'archived-projects' },
	});

	expect(result.scope).toEqual({ api: 'app', databaseId: 'demo', orgId: 'studio' });
	expect(result.views).toContainEqual(expect.objectContaining({ view: 'projects-list' }));
	expect(result.collections).toEqual([
		expect.objectContaining({ entity: 'archived-projects', api: 'app', visibleIds: [] }),
	]);
});

it('scans the detail record by its primary key and its related collection', () => {
	const result = snapshot({
		document: tableToDetailDocument(table),
		scope: { row: { slug: 'spring' } },
	});

	expect(result.records).toEqual([expect.objectContaining({ entity: 'projects', id: 'spring' })]);
	expect(result.collections).toEqual([expect.objectContaining({ entity: 'tasks', visibleIds: [] })]);
});

it('scans edit form fields without copying their values into the snapshot', () => {
	const result = snapshot({
		document: tableToFormDocument(table, { mode: 'update' }),
		scope: { row: { slug: 'spring' } },
		initialValues: { title: 'Unsubmitted input' },
		pageContext: { databaseId: 'demo' },
	});

	expect(result.records).toEqual([expect.objectContaining({
		entity: 'projects', id: 'spring', databaseId: 'demo',
		fields: expect.arrayContaining([expect.objectContaining({ field: 'title' })]),
	})]);
	expect(JSON.stringify(result)).not.toContain('Unsubmitted input');
});

it('uses a view rather than inventing a record when the identity is missing', () => {
	const result = snapshot({ document: tableToFormDocument(table), scope: { row: { id: 'other' } } });

	expect(result.records).toEqual([]);
	expect(result.views.map(({ view }) => view)).toContain('projects-form');
});
