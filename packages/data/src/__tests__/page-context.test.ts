// @vitest-environment jsdom

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { pageContext, PageContextScope, rowIdentityToPageContextId, scanPageContext } from '../page-context';

afterEach(() => {
	document.body.replaceChildren();
	window.getSelection()?.removeAllRanges();
});

describe('Page Context Protocol', () => {
	it('captures scoped views and focused records, collapsing an annotated collection', () => {
		const id = rowIdentityToPageContextId({
			schemaName: 'public',
			tableName: 'memberships',
			fields: [
				{ columnName: 'org_id', fieldName: 'orgId', value: 'o1' },
				{ columnName: 'user_id', fieldName: 'userId', value: 'u1' },
			],
		});
		expect(JSON.parse(id)).toEqual({ org_id: 'o1', user_id: 'u1' });
		expect(rowIdentityToPageContextId({
			schemaName: null, tableName: 'users', fields: [{ columnName: 'id', fieldName: 'id', value: 42 }],
		})).toBe('42');
		document.body.innerHTML = renderToStaticMarkup(createElement(PageContextScope, {
			as: 'main', api: 'app', databaseId: 'db1', orgId: 'o1', className: 'screen',
		},
		createElement('header', pageContext.view({ view: 'members', label: 'Members' })),
		createElement('section', pageContext.collection({ entity: 'memberships', count: 94, query: { order: 'name' } }),
			createElement('div', pageContext.record({ id: 'other' })),
			createElement('div', { ...pageContext.record({ id, state: ['editing'], extra: { source: 'invite' } }), 'aria-selected': true },
				createElement('span', pageContext.field({ field: 'org_id', ref: 'organizations:o1' })),
				createElement('button', pageContext.action({ action: 'removeMember' }))),
			createElement('div', pageContext.record({ id })),
		)));
		const root = document.querySelector('main.screen')!;
		expect(scanPageContext(root)).toMatchObject({
			version: 1,
			scope: { api: 'app', databaseId: 'db1', orgId: 'o1' },
			views: [{ view: 'members', label: 'Members' }],
			focus: [{
				entity: 'memberships', api: 'app', id: { org_id: 'o1', user_id: 'u1' },
				state: ['editing', 'selected'],
				fields: [{ field: 'org_id', ref: 'organizations:o1' }],
				actions: ['removeMember'], extra: { source: 'invite' },
			}],
			collections: [{ entity: 'memberships', count: 94, query: { order: 'name' }, visibleIds: ['other', id] }],
			records: [],
			truncated: false,
		});
		expect(scanPageContext(root).focus).toHaveLength(1);
	});

	it('uses only the top visible dialog and ignores hidden or inactive ancestors', () => {
		document.body.innerHTML = `
			<div data-slot="stack-card" data-is-top="false"><dialog open aria-modal="true"><div data-page-context="view" data-page-context-view="old"></div></dialog></div>
			<div data-slot="stack-card" data-is-top="true" data-page-context="scope" data-page-context-api="app">
				<div data-page-context="view" data-page-context-view="background"></div>
				<dialog open aria-modal="true"><div data-page-context="view" data-page-context-view="behind"></div></dialog>
				<dialog open aria-modal="true">
					<div hidden><div data-page-context="view" data-page-context-view="hidden"></div></div>
					<div aria-hidden="true"><div data-page-context="view" data-page-context-view="aria-hidden"></div></div>
					<div style="display:none"><div data-page-context="view" data-page-context-view="display-none"></div></div>
					<div style="visibility:hidden"><div data-page-context="view" data-page-context-view="invisible"></div></div>
					<div data-page-context="view" data-page-context-view="table-editor" data-page-context-x-table-name="users" data-page-context-x-field-count="8"></div>
				</dialog>
				<dialog aria-modal="true"><div data-page-context="view" data-page-context-view="closed"></div></dialog>
			</div>`;
		const snapshot = scanPageContext();
		expect(snapshot.scope).toEqual({ api: 'app' });
		expect(snapshot.views).toEqual([{
			view: 'table-editor', extra: { 'table-name': 'users', 'field-count': '8' },
		}]);
	});

	it('keeps editing context when a popup editor has no context markers', () => {
		document.body.innerHTML = `
			<main>
				<div data-page-context="record" data-page-context-entity="user" data-page-context-id="1" data-page-context-state="editing">
					<span data-page-context="field" data-page-context-field="email"></span>
				</div>
			</main>
			<div role="dialog" aria-modal="true"><input></div>`;
		document.querySelector('input')!.focus();
		expect(scanPageContext(document.querySelector('main')!).focus).toMatchObject([
			{ id: '1', state: ['editing'], fields: [{ field: 'email' }] },
		]);
	});

	it('keeps the grid alongside non-modal dialogs and honors a modal marker on the dialog itself', () => {
		document.body.innerHTML = `
			<div data-page-context="collection" data-page-context-entity="user">
				<div data-page-context="record" data-page-context-id="1"></div>
			</div>
			<dialog open data-page-context="view" data-page-context-view="modeless"></dialog>
			<div role="dialog" data-page-context="record" data-page-context-entity="user" data-page-context-id="1" data-page-context-state="open"></div>`;
		expect(scanPageContext()).toMatchObject({
			focus: [{ id: '1', state: ['open'] }],
			collections: [{ entity: 'user', visibleIds: ['1'] }],
			views: [{ view: 'modeless' }],
		});
		document.querySelector('[role="dialog"]')!.setAttribute('aria-modal', 'true');
		expect(scanPageContext()).toMatchObject({
			focus: [{ id: '1', state: ['open'] }], collections: [], views: [],
		});
	});

	it('keeps likely references ahead of viewport and offscreen records when serialized and injected', () => {
		document.body.innerHTML = `
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="offscreen"></div>
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="onscreen"></div>
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="selection">Selected text</div>
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="pointer"><span></span></div>
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="focused"><button></button></div>
			<div data-page-context="record" data-page-context-entity="toast" data-page-context-id="active" aria-current="page"></div>`;
		const onscreen = document.querySelector('[data-page-context-id="onscreen"]')!;
		onscreen.getBoundingClientRect = () => new DOMRect(0, 0, 20, 20);
		document.querySelector('button')!.focus();
		const range = document.createRange();
		range.selectNodeContents(document.querySelector('[data-page-context-id="selection"]')!);
		const selection = window.getSelection()!;
		selection.removeAllRanges();
		selection.addRange(range);
		const injected = new Function('return (' + scanPageContext.toString() + ')')() as typeof scanPageContext;
		const snapshot = injected(undefined, { pointer: document.querySelector('span')! });
		expect(snapshot.focus.map(({ id }) => id)).toEqual(['active', 'focused', 'selection', 'pointer']);
		expect(snapshot.records.map(({ id }) => id)).toEqual(['onscreen', 'offscreen']);
	});

	it('returns an empty snapshot for an unannotated page and ignores incomplete or malformed metadata', () => {
		expect(scanPageContext()).toMatchObject({
			views: [], scope: {}, focus: [], collections: [], records: [], truncated: false,
		});
		document.body.innerHTML = `
			<div data-page-context="record" data-page-context-id="missing-entity"></div>
			<section data-page-context="collection" data-page-context-entity="user" data-page-context-query="{bad"
				data-page-context-count="-2">
				<div data-page-context="record"></div>
			</section>`;
		expect(scanPageContext()).toMatchObject({
			focus: [], records: [], collections: [{ entity: 'user', visibleIds: [] }],
		});
		expect(scanPageContext().collections[0]).not.toHaveProperty('query');
		expect(scanPageContext().collections[0]).not.toHaveProperty('count');
	});

	it('lists only rows intersecting the viewport and their overflow clip regions', () => {
		document.body.innerHTML = `
			<div id="scrollport" style="overflow:auto" data-page-context="collection" data-page-context-entity="user">
				<div id="nested" style="overflow-x:hidden">
					<div data-page-context="record" data-page-context-id="partial"></div>
					<div data-page-context="record" data-page-context-id="below" data-page-context-state="selected"></div>
					<div data-page-context="record" data-page-context-id="beside"></div>
					<div data-page-context="record" data-page-context-id="outside-viewport"></div>
					<div data-page-context="record" data-page-context-id="no-layout"></div>
				</div>
			</div>`;
		const rect = (selector: string, x: number, y: number, width: number, height: number) => {
			document.querySelector(selector)!.getBoundingClientRect = () => new DOMRect(x, y, width, height);
		};
		rect('#scrollport', -20, 10, 140, 80);
		rect('#nested', -20, 30, 70, 100);
		rect('[data-page-context-id="partial"]', 30, 5, 30, 15);
		rect('[data-page-context-id="below"]', 5, 90, 20, 20);
		rect('[data-page-context-id="beside"]', 50, 40, 10, 15);
		rect('[data-page-context-id="outside-viewport"]', -15, 40, 10, 15);
		const injected = new Function('return (' + scanPageContext.toString() + ')')() as typeof scanPageContext;
		expect(injected()).toMatchObject({
			focus: [{ id: 'below', state: ['selected'] }],
			collections: [{ entity: 'user', visibleIds: ['partial', 'no-layout'] }],
			records: [],
			truncated: false,
		});
	});

	it('sanitizes text and enforces separate record and UTF-8 byte budgets', () => {
		document.body.innerHTML = `
			<div data-page-context="record" data-page-context-entity="user" data-page-context-id="1" aria-selected="true"></div>
			<div data-page-context="record" data-page-context-entity="user" data-page-context-id="2"></div>`;
		document.querySelector('div')!.setAttribute('data-page-context-label', 'A\u0007B');
		expect(scanPageContext(undefined, { maxRecords: 1 })).toMatchObject({
			focus: [{ label: 'AB' }], records: [], truncated: true,
		});
		document.querySelectorAll('div')[1]!.setAttribute('data-page-context-label', 'あ'.repeat(160));
		const snapshot = scanPageContext(undefined, { maxBytes: 350 });
		expect(new TextEncoder().encode(JSON.stringify(snapshot)).length).toBeLessThanOrEqual(350);
		expect(snapshot).toMatchObject({ focus: [{ id: '1' }], records: [], truncated: true });
	});
});
