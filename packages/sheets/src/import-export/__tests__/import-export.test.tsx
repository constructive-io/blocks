/* @vitest-environment jsdom */
//
// Import and export through the public controls, over the captured torture
// schema (the model backend), driven as a user: paste or choose a file, map
// columns, check, import, cancel, download. Assertions are on what the user
// sees, on the records the backend stores, and on the files the browser saves.
//
// Artifact: the error report and the head of the exported view, in `__artifacts__/`.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildClientSchema, extendSchema, introspectionFromSchema, parse } from 'graphql';

import { CELL_ERRORS_KEY, type MetaQuery, type SortSpec } from '@constructive-io/data';
import type { WorkbookSource } from '@constructive-io/tabular-import';

import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';
import type { SheetsBackendAdapter } from '../../adapter/sheets-adapter';
import { createTortureBackend, tortureIntrospection, tortureMeta, type TortureBackend } from '../../adapter/__tests__/torture-backend';
import { SheetsProvider } from '../../context/sheets-provider';
import { withResponseErrors, type SheetsExecuteFn } from '../../context/sheets-execute';
import { useTableModel } from '../../hooks/use-table-model';
import { sheetsQueryKeys } from '../../hooks/query-keys';
import { Sheets } from '../../grid/sheets';
import type { SheetsHandle } from '../../grid/sheets.types';
import { ExportViewControl, ImportRecordsControl } from '../index';

vi.mock('@constructive-io/ui/toast', () => ({
	toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 30_000 });

const ADA = '00000000-0000-4000-8000-0000000000a1';
const GRACE = '00000000-0000-4000-8000-0000000000a2';
const LINUS = '00000000-0000-4000-8000-0000000000a3';

let root: Root;
let container: HTMLDivElement;
let queryClient: QueryClient;
let blobs: Map<string, Blob>;
let downloads: { name: string; blob: Blob }[];

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	blobs = new Map();
	downloads = [];
	let next = 0;
	Object.defineProperty(URL, 'createObjectURL', {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			next += 1;
			const url = `blob:test-${next}`;
			blobs.set(url, blob);
			return url;
		},
	});
	Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: () => {} });
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
		downloads.push({ name: this.download, blob: blobs.get(this.href)! });
	});
});

afterEach(async () => {
	await act(async () => root.unmount());
	queryClient.clear();
	container.remove();
	vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

interface ExportProps {
	where?: Readonly<Record<string, unknown>>;
	orderBy?: readonly SortSpec[];
	columns?: readonly string[];
}

function Controls({ table, view, workbookSources }: { table: string; view?: ExportProps; workbookSources?: readonly WorkbookSource[] }) {
	const { model } = useTableModel(table);
	return (
		<div>
			<ImportRecordsControl model={model} workbookSources={workbookSources} />
			<ExportViewControl model={model} {...view} />
		</div>
	);
}

/** Wrap the backend's execute, for slow or failing requests. */
type ExecuteWrapper = (source: string, variables: Record<string, unknown> | undefined, run: () => Promise<unknown>) => Promise<unknown>;

async function mount(
	table: string,
	options: { meta?: MetaQuery; introspection?: ReturnType<typeof introspectionFromSchema>; view?: ExportProps; wrap?: ExecuteWrapper; setup?: (backend: TortureBackend) => void; adapter?: SheetsBackendAdapter; workbookSources?: readonly WorkbookSource[] } = {},
): Promise<TortureBackend> {
	const backend = createTortureBackend({ server: 'v2', meta: options.meta, introspection: options.introspection });
	options.setup?.(backend);
	const execute: SheetsExecuteFn = async <T,>(document: unknown, variables?: Record<string, unknown>) => {
		const run = () => backend.execute<T>(document, variables);
		return (options.wrap ? options.wrap(String(document), variables, run) : run()) as Promise<T>;
	};
	await act(async () =>
		root.render(
			<SheetsProvider
				config={{
					endpoint: 'mock://sheets',
					auth: { mode: 'embedded', getToken: () => 'test', getIdentityKey: () => 'user-1' },
					execute,
					queryClient,
					adapter: options.adapter ?? createPostGraphileAdapter(),
				}}
			>
				<Controls table={table} view={options.view} workbookSources={options.workbookSources} />
			</SheetsProvider>,
		),
	);
	return backend;
}

async function waitUntil<T>(read: () => T | null | undefined | false, what = 'the expected state'): Promise<T> {
	for (let attempt = 0; attempt < 400; attempt++) {
		const found = read();
		if (found) return found;
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 20));
		});
	}
	const dialog = document.querySelector('[role="dialog"]')?.textContent ?? '(no dialog)';
	throw new Error(`Timed out waiting for ${what}. Dialog: ${dialog.slice(0, 600)}`);
}

function byText<T extends HTMLElement>(selector: string, text: string | RegExp, scope: ParentNode = document): T | undefined {
	return Array.from(scope.querySelectorAll<T>(selector)).find((element) => {
		const value = element.textContent?.trim() ?? '';
		return typeof text === 'string' ? value === text : text.test(value);
	});
}

const button = (text: string | RegExp) => waitUntil(() => byText<HTMLButtonElement>('button', text), `the button ${text}`);

/** Open the import dialog once the table has loaded. */
async function openImport() {
	const found = await waitUntil(() => {
		const candidate = byText<HTMLButtonElement>('button', 'Import');
		return candidate && !candidate.disabled ? candidate : null;
	}, 'the Import button to be enabled');
	await click(found);
}

async function click(element: HTMLElement) {
	await act(async () => element.click());
}

/** The dialog's status line once it matches. */
const status = (text: RegExp) =>
	waitUntil(() => byText<HTMLElement>('[role="dialog"] [role="status"]', text), `a status matching ${text}`);

async function paste(text: string) {
	await openImport();
	const area = await waitUntil(() => document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea'), 'the paste box');
	const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
	await act(async () => {
		setter.call(area, text);
		area.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await click(await button('Use pasted rows'));
}

/** Open a select and pick the option whose text is `label`. */
async function choose(trigger: HTMLElement, label: string) {
	await act(async () => trigger.click());
	const option = await waitUntil(() => {
		const list = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
		return list ? byText<HTMLElement>('[role="option"]', label, list) : null;
	}, `the option "${label}"`);
	await act(async () => {
		for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
			option.dispatchEvent(new MouseEvent(type, { bubbles: true }));
		}
		option.click();
	});
	await waitUntil(() => trigger.getAttribute('aria-expanded') !== 'true', 'the option list to close');
}

const fieldSelect = (column: string) =>
	waitUntil(() => document.querySelector<HTMLElement>(`[aria-label="Field for ${column}"]`), `the field select of ${column}`);

async function selectFiles(...files: File[]) {
	const input = await waitUntil(() => document.querySelector<HTMLInputElement>('input[aria-label="Choose a file to import"]'));
	Object.defineProperty(input, 'files', { configurable: true, value: files });
	await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
}

/** A saved file's text, byte-order mark kept. */
async function fileText(blob: Blob): Promise<string> {
	const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as ArrayBuffer);
		reader.onerror = () => reject(reader.error);
		reader.readAsArrayBuffer(blob);
	});
	return new TextDecoder('utf-8', { ignoreBOM: true }).decode(buffer);
}

const creates = (backend: TortureBackend, table: string) =>
	backend.mutations.filter((mutation) => mutation.op === 'create' && mutation.tableName === table);

const listRequests = (backend: TortureBackend, table: string) =>
	backend.requests.filter((request) => request.source.includes(`query ModelList_${table}`));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Workbook execution and undo
//
// Ways this can fail: a child written before its parent; a parent referenced by
// the wrong value; a missing parent created without being asked for; counts or
// failed rows not reported per table; undo removing rows the run did not write,
// leaving updated values behind, removing parents before children, or reporting
// a partial undo as complete.
// ---------------------------------------------------------------------------

const PROJECTS = () => new File([[
	'name,owner,country',
	'Lighthouse,ada@example.com,XY',
	'Bridge,grace@example.com,ZZ',
	'Orphan,nobody@example.com,XY',
].join('\n')], 'Projects.csv');
const COUNTRIES = () => new File(['isoCode,name\nXY,New country'], 'Countries.csv');

async function loadWorkbook(backend: TortureBackend) {
	backend.rows.Person!.find((person) => person.id === ADA)!.email = 'ada@example.com';
	backend.rows.Person!.find((person) => person.id === GRACE)!.email = 'grace@example.com';
	await openImport();
	await selectFiles(PROJECTS(), COUNTRIES());
}

const tableResult = (table: string) =>
	waitUntil(() => document.querySelector<HTMLElement>(`[role="dialog"] [aria-label="Result for ${table}"]`), `the result of ${table}`);

describe('workbook import', () => {
	it('writes parents first, links children, reports each table, and undoes the run children first', async () => {
		const backend = await mount('Country');
		const before = structuredClone({ Country: backend.rows.Country, Project: backend.rows.Project });
		await loadWorkbook(backend);
		await click(await button('Import all sheets'));

		expect((await tableResult('Country')).textContent).toContain('1 added');
		const projects = await tableResult('Project');
		expect(projects.textContent).toContain('1 added');
		expect(projects.textContent).toContain('2 failed');
		expect(projects.textContent).toMatch(/Projects, row 3.*ZZ/);
		expect(projects.textContent).toMatch(/Projects, row 4.*nobody@example\.com/);
		expect(backend.mutations.map(({ op, tableName }) => `${op} ${tableName}`)).toEqual(['create Country', 'create Project']);
		expect(backend.rows.Project!.at(-1)).toMatchObject({ name: 'Lighthouse', ownerId: ADA, countryCode: 'XY' });

		await click(await button('Undo import'));
		await status(/Import undone\. 2 records deleted/);
		expect(backend.mutations.slice(2).map(({ op, tableName }) => `${op} ${tableName}`)).toEqual(['delete Project', 'delete Country']);
		expect({ Country: backend.rows.Country, Project: backend.rows.Project }).toEqual(before);
		expect(byText('button', 'Undo import')).toBeUndefined();
		await expect(`${JSON.stringify(backend.mutations.map(({ op, tableName }) => ({ op, tableName })), null, 2)}\n`)
			.toMatchFileSnapshot('./__artifacts__/workbook-import-undo.json');
	});

	it('fills the linked table from the columns the user gives it, and saves the rows that failed', async () => {
		const backend = await mount('Project');
		await paste('name,Lead,owner full name\nBridge,new@example.com,New Person\nHarbour,new@example.com,Other Name\n,new@example.com,New Person');
		const box = await waitUntil(() => document.querySelector<HTMLInputElement>('[aria-label="Linked records in this sheet"] input[type="checkbox"]'), 'the linked records option');
		await click(box);
		await choose(await fieldSelect('Lead'), 'Owner › Email');
		await choose(await fieldSelect('owner full name'), 'Owner › Full name');
		await waitUntil(() => byText('[role="alert"] li', /Person, row 3: .*different values/), 'the contradicting names');
		expect((await button('Import 3 rows')).disabled).toBe(true);
		await choose(await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="When rows disagree about Owner"]')), 'Keep the first value');
		await click(await button('Import 3 rows'));

		expect((await tableResult('Person')).textContent).toContain('1 added');
		expect((await tableResult('Project')).textContent).toContain('2 added, 1 failed');
		const people = backend.rows.Person!.filter((person) => person.email === 'new@example.com');
		expect(people).toEqual([expect.objectContaining({ fullName: 'New Person' })]);
		expect(backend.rows.Project!.slice(-2).map(({ name, ownerId }) => [name, ownerId])).toEqual([['Bridge', people[0]!.id], ['Harbour', people[0]!.id]]);

		await click(await button('Download 1 failed row of Pasted text'));
		expect((await fileText(downloads.at(-1)!.blob)).slice(1).split('\r\n').slice(0, 2)).toEqual([
			'name,Lead,owner full name,Import error',
			expect.stringMatching(/^,new@example\.com,New Person,name: .*empty/),
		]);
	});

	it('creates a missing parent only when asked', async () => {
		const backend = await mount('Country');
		await loadWorkbook(backend);
		const toggle = await waitUntil(() => document.querySelector<HTMLInputElement>('[aria-label="Create missing parent records"]'));
		expect(toggle.checked).toBe(false);
		await click(toggle);
		// Country needs a name, so a parent known only by its code is refused.
		await click(await button('Import all sheets'));
		expect((await tableResult('Project')).textContent).toMatch(/Cannot create .*ZZ.*required/);
		expect(backend.rows.Country).not.toContainEqual(expect.objectContaining({ isoCode: 'ZZ' }));
	});

	it('creates the missing parent, links the child to it, and undoes both', async () => {
		// A Country whose name the server fills in, so a code alone creates it.
		const meta = tortureMeta('v2');
		const country = meta._meta!.tables!.find((table) => table?.name === 'Country')!;
		Object.assign(country.fields!.find((field) => field?.name === 'name')!, { hasDefault: true, isRequiredOnCreate: false });
		const introspection = structuredClone(tortureIntrospection('v2'));
		const input = introspection.__schema.types.find((type) => type.name === 'CountryInput') as unknown as
			{ inputFields: { name: string; type: { kind: string; ofType: unknown } }[] };
		const name = input.inputFields.find((field) => field.name === 'name')!;
		name.type = name.type.ofType as typeof name.type;
		const backend = await mount('Country', {
			meta,
			introspection,
			wrap: async (source, variables, run) => {
				const created = (variables as { input?: { country?: { name?: string } } } | undefined)?.input?.country;
				if (source.includes('mutation ModelCreate_Country') && created) created.name ??= 'Unnamed';
				return run();
			},
		});
		const before = structuredClone({ Country: backend.rows.Country, Project: backend.rows.Project });
		await loadWorkbook(backend);
		await click(await waitUntil(() => document.querySelector<HTMLInputElement>('[aria-label="Create missing parent records"]')));
		await click(await button('Import all sheets'));

		expect((await tableResult('Project')).textContent).toContain('2 added, 1 failed');
		expect(backend.rows.Country).toContainEqual(expect.objectContaining({ isoCode: 'ZZ' }));
		expect(backend.rows.Project).toContainEqual(expect.objectContaining({ name: 'Bridge', ownerId: GRACE, countryCode: 'ZZ' }));

		await click(await button('Undo import'));
		await status(/Import undone/);
		expect({ Country: backend.rows.Country, Project: backend.rows.Project }).toEqual(before);
	});

	// Task.assigneeEmail references Person.email, which is not Person's primary key.
	it.each([
		['the referenced column', 'assigneeEmail', 'grace@example.com'],
		['another column of the parent', 'Person fullName', 'Grace Hopper'],
	])('fills a reference to a non-primary column from %s', async (_, header, value) => {
		const backend = await mount('Country');
		await openImport();
		await selectFiles(new File([`title,status,project,${header}\nOil the gears,DONE,Kernel,${value}`], 'Tasks.csv'), COUNTRIES());
		await click(await button('Import all sheets'));
		expect((await tableResult('Task')).textContent).toContain('1 added');
		expect(backend.rows.Task!.at(-1)).toMatchObject({ title: 'Oil the gears', projectId: 3, assigneeEmail: 'grace@example.com' });
	});

	it('refuses a reference that two imported parents answer to', async () => {
		const backend = await mount('Country');
		const projects = backend.rows.Project!.length;
		await openImport();
		await selectFiles(
			new File(['email,fullName\nsam.one@example.com,Sam Vale\nsam.two@example.com,Sam Vale'], 'Person.csv'),
			new File(['name,owner fullName\nTelescope,Sam Vale'], 'Projects.csv'),
		);
		await click(await button('Import all sheets'));
		expect((await tableResult('Project')).textContent).toMatch(/Projects, row 2: More than one Person .*Sam Vale/);
		expect(backend.rows.Project).toHaveLength(projects);
	});

	it('does not insert a row when the import is cancelled during its parent lookup', async () => {
		let release: (() => void) | null = null;
		const backend = await mount('Country', {
			wrap: async (source, variables, run) => {
				if (source.includes('Person') && JSON.stringify(variables)?.includes('"id":{"equalTo"')) {
					await new Promise<void>((resolve) => { release = resolve; });
				}
				return run();
			},
		});
		const tasks = backend.rows.Task!.length;
		await openImport();
		await selectFiles(new File(['title,status,project,Person fullName\nOil the gears,DONE,Kernel,Grace Hopper'], 'Tasks.csv'), COUNTRIES());
		await click(await button('Import all sheets'));
		await waitUntil(() => release);
		await click(await button('Cancel'));
		await act(async () => release!());
		await waitUntil(() => byText('p', 'The import was cancelled.'));
		expect(backend.rows.Task).toHaveLength(tasks);
		expect((await tableResult('Task')).textContent).toContain('1 not sent');
	});

	// The foreign key references a unique key, so only one parent can hold the child's value.
	it.each([
		['a composite key', 'WarehouseItem.csv', 'warehouseCode,sku,quantity\nW9,S9,1\nW9,S9,2', 'warehouseCode,sku\nOil the gears,DONE,Kernel,W9,S9',
			{ warehouseCode: 'W9', sku: 'S9' }],
		['a unique column', 'Person.csv', 'email,fullName\nsam@example.com,Sam Vale\nsam@example.com,Sam Vale', 'assigneeEmail\nOil the gears,DONE,Kernel,sam@example.com',
			{ assigneeEmail: 'sam@example.com' }],
	])('accepts a reference by %s that the parent sheet repeats', async (_, file, parents, child, linked) => {
		const backend = await mount('Country');
		await openImport();
		await selectFiles(new File([parents], file), new File([`title,status,project,${child}`], 'Tasks.csv'));
		await click(await button('Import all sheets'));
		expect((await tableResult('Task')).textContent).toContain('1 added');
		expect(backend.rows.Task!.at(-1)).toMatchObject({ title: 'Oil the gears', ...linked });
	});

	it('keeps a table_schema artifact preview-only', async () => {
		await mount('Country');
		await openImport();
		const artifact = { version: 1, datapackage: { name: 'd', resources: [{ name: 'Countries', title: 'Countries', type: 'table', schema: { fields: [{ name: 'isoCode', type: 'string' }] } }] }, profile: {} };
		await selectFiles(COUNTRIES(), new File([JSON.stringify(artifact)], 'schema.json', { type: 'application/json' }));
		await waitUntil(() => byText('[aria-label="Workbook preview"] p', /preview-only/));
		expect(byText('button', 'Import all sheets')).toBeUndefined();
	});
});

describe('undo import', () => {
	it('restores updated values and deletes only the rows the import created', async () => {
		const adapter = createPostGraphileAdapter();
		Object.assign(adapter, { bulkUpsertRows: vi.fn(), canBulkUpsertRows: undefined });
		const backend = await mount('Country', { adapter });
		const before = structuredClone(backend.rows.Country!);
		await paste('isoCode,name\nJP,Updated Japan\nXY,New country');
		await click(await button('Check rows'));
		const trigger = await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="Duplicate records"]'));
		await choose(trigger, 'Update matching records');
		await click(await button('Import 2 rows'));
		await status(/1 record was added\. 1 record was updated\./);
		expect(adapter.bulkUpsertRows).not.toHaveBeenCalled();
		expect(backend.rows.Country).toContainEqual(expect.objectContaining({ isoCode: 'JP', name: 'Updated Japan' }));

		await click(await button('Undo import'));
		await status(/Import undone\. 1 record deleted, 1 record restored/);
		expect(backend.rows.Country).toEqual(before);
	});

	it('does not update a value it cannot read back, so undo cannot blank it', async () => {
		const adapter = createPostGraphileAdapter();
		const { listRows } = adapter;
		Object.assign(adapter, {
			bulkUpsertRows: vi.fn(),
			canBulkUpsertRows: undefined,
			// The API serves no "name": the cell reads as null and carries its error.
			listRows: async (...args: Parameters<typeof listRows>) => {
				const result = await listRows(...args);
				if (!args[1].columns?.includes('name')) return result;
				return { ...result, rows: result.rows.map((row) => ({ ...(row as object), name: null, [CELL_ERRORS_KEY]: { name: 'Not served.' } })) };
			},
		});
		const backend = await mount('Country', { adapter });
		const before = structuredClone(backend.rows.Country!);
		await paste('isoCode,name\nJP,Updated Japan');
		await click(await button('Check rows'));
		const trigger = await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="Duplicate records"]'));
		await choose(trigger, 'Update matching records');
		await click(await button('Import 1 row'));
		await waitUntil(() => byText('[role="dialog"] li', /current values of this record could not be read/));
		expect(backend.mutations).toEqual([]);
		expect(backend.rows.Country).toEqual(before);
		expect(byText('button', 'Undo import')).toBeUndefined();
	});

	it('reports what could not be undone and retries only that', async () => {
		let refuse = true;
		const backend = await mount('Country', {
			wrap: async (source, variables, run) => {
				if (refuse && source.includes('mutation ModelDelete_') && JSON.stringify(variables).includes('XY')) throw new Error('Still referenced.');
				return run();
			},
		});
		const before = structuredClone(backend.rows.Country!);
		await paste('isoCode,name\nXY,One\nXZ,Two');
		await click(await button('Check rows'));
		await click(await button('Import 2 rows'));
		await status(/2 records were added/);
		await click(await button('Undo import'));
		await status(/The import was only partly undone\. 1 record deleted/);
		await waitUntil(() => byText('[role="alert"] li', /Still referenced/));
		refuse = false;
		await click(await button('Retry undo'));
		await status(/Import undone\. 2 records deleted/);
		expect(backend.rows.Country).toEqual(before);
	});

	it('tracks the ids of a bulk create', async () => {
		const adapter = createPostGraphileAdapter();
		let backend: TortureBackend;
		const bulkCreateRows = vi.fn(async (_ctx: unknown, rows: readonly Record<string, unknown>[]) => {
			backend.rows.Country!.push(...rows.map((row) => ({ ...row })));
			return { affectedCount: rows.length, rows: rows.map((row) => ({ isoCode: row.isoCode })) };
		});
		Object.assign(adapter, { bulkCreateRows, canBulkCreateRows: undefined, canReturnBulkRows: () => true });
		backend = await mount('Country', { adapter });
		const before = structuredClone(backend.rows.Country!);
		await paste('isoCode,name\nXY,One\nXZ,Two');
		await click(await button('Check rows'));
		await click(await button('Import 2 rows'));
		await status(/2 records were added/);
		expect(bulkCreateRows).toHaveBeenCalledWith(expect.anything(), expect.any(Array), expect.any(Function),
			{ duplicateMode: 'fail', returning: ['isoCode'] });
		await click(await button('Undo import'));
		await status(/Import undone\. 2 records deleted/);
		expect(backend.rows.Country).toEqual(before);
	});
});

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

describe('import', () => {
	it('previews inserts and matches before writing, and updates the counts when the duplicate mode changes', async () => {
		const adapter = createPostGraphileAdapter();
		const listRows = vi.spyOn(adapter, 'listRows');
		const bulkCreateRows = vi.fn().mockResolvedValue({ affectedCount: 1 });
		const bulkUpsertRows = vi.fn().mockResolvedValue({ affectedCount: 2 });
		Object.assign(adapter, { bulkCreateRows, bulkUpsertRows, canBulkCreateRows: undefined, canBulkUpsertRows: undefined });
		const backend = await mount('Country', { adapter });
		await paste('isoCode,name\nJP,Updated Japan\nXY,New country');
		await click(await button('Check rows'));
		const preview = (text: RegExp) => waitUntil(() => byText('[aria-label="Duplicate preview"]', text));
		await preview(/1 to add.*0 to update.*0 to skip.*1 to fail.*isoCode/);
		const trigger = await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="Duplicate records"]'));
		await choose(trigger, 'Skip duplicates');
		await preview(/1 to add.*0 to update.*1 to skip.*0 to fail/);
		await choose(trigger, 'Update matching records');
		await preview(/1 to add.*1 to update.*0 to skip.*0 to fail/);
		expect(listRows).toHaveBeenCalledWith(expect.objectContaining({ tableName: expect.stringContaining('Country') }),
			expect.objectContaining({ where: { isoCode: { in: ['JP', 'XY'] } }, limit: 2, includeTotalCount: false, signal: expect.any(AbortSignal) }),
			expect.any(Function));
		expect(backend.mutations).toHaveLength(0);
		expect(bulkCreateRows).not.toHaveBeenCalled();
		expect(bulkUpsertRows).not.toHaveBeenCalled();
	});

	it('shows the review while the duplicate preview is still loading', async () => {
		const adapter = createPostGraphileAdapter();
		let resolve!: () => void;
		const promise = new Promise<void>((done) => { resolve = done; });
		const listRows = adapter.listRows;
		const lookup = vi.spyOn(adapter, 'listRows').mockImplementation(async (...args) => {
			await promise;
			return listRows(...args);
		});
		await mount('Country', { adapter });
		await paste('isoCode,name\nXY,New country\nJP,Updated Japan');
		await click(await button('Check rows'));
		try {
			await status(/2 rows are ready to import/);
			await status(/Checking for duplicate records/);
			expect(lookup).toHaveBeenCalledTimes(1);
		} finally {
			await act(async () => resolve());
		}
		await waitUntil(() => byText('[aria-label="Duplicate preview"]', /1 to add.*1 to fail/));
	});

	it('keeps an unavailable match lookup separate from row validation', async () => {
		const adapter = createPostGraphileAdapter();
		vi.spyOn(adapter, 'listRows').mockRejectedValue(new Error('Lookup unavailable'));
		await mount('Country', { adapter });
		await paste('isoCode,name\nJP,Updated Japan');
		await click(await button('Check rows'));
		await waitUntil(() => byText('[role="alert"]', /Duplicate preview is unavailable/));
		expect((await button('Import 1 row')).disabled).toBe(false);
	});

	it('shows a conflict when two rows share a new match key', async () => {
		await mount('Country');
		await paste('isoCode,name\nXY,First name\nXY,Second name');
		await click(await button('Check rows'));
		await waitUntil(() => byText('[aria-label="Duplicate preview"]', /1 to add.*0 to update.*0 to skip.*1 to fail.*isoCode/));
	});

	it('matches both fields of a composite key before reporting an existing row', async () => {
		const adapter = createPostGraphileAdapter();
		const listRows = vi.spyOn(adapter, 'listRows');
		await mount('WarehouseItem', {
			adapter,
			setup: (backend) => { backend.rows.WarehouseItem = [{ warehouseCode: 'East', sku: 'A1', quantity: 3 }]; },
		});
		await paste('warehouseCode,sku,quantity\nEast,A1,7\nWest,A1,9\nEast,B2,5');
		await click(await button('Check rows'));
		await waitUntil(() => byText('[aria-label="Duplicate preview"]', /2 to add.*1 to fail.*warehouseCode, sku/));
		expect(listRows).toHaveBeenCalledWith(expect.objectContaining({ tableName: expect.stringContaining('WarehouseItem') }),
			expect.objectContaining({ where: { warehouseCode: { equalTo: 'East' }, sku: { equalTo: 'A1' } } }), expect.any(Function));
	});

	it('counts both decimal spellings as conflicts with the same stored key', async () => {
		const meta = tortureMeta('v2');
		const table = meta._meta!.tables!.find((table) => table?.name === 'SpecialValue')!;
		const field = table.fields!.find((field) => field?.name === 'numericValue')!;
		table.uniqueConstraints = [{ name: 'numeric_value_key', fields: [field] }];
		const adapter = createPostGraphileAdapter();
		const listRows = vi.spyOn(adapter, 'listRows').mockResolvedValue({ rows: [{ numericValue: '0.1' }], totalCount: 1 });
		await mount('SpecialValue', { meta, adapter });
		await paste('numericValue,label\n.1,First row\n0.1,Second row');
		await click(await button('Check rows'));
		await waitUntil(() => byText('[aria-label="Duplicate preview"]', /0 to add.*2 to fail.*numericValue/));
		expect(listRows).toHaveBeenCalledWith(expect.anything(),
			expect.objectContaining({ where: { numericValue: { equalTo: '.1' } } }), expect.any(Function));
	});

	it('previews extracting repeated parents without changing the active table mapping', async () => {
		await mount('Country');
		await paste('isoCode,name,Customer Code,Customer Name\nXY,One,C1,Ada\nXZ,Two,C1,Ada\nXA,Three,C2,Grace\nXB,Four,C2,');
		const panel = await waitUntil(() => document.querySelector('[aria-label="Normalization preview"]'));
		expect(panel.textContent).toMatch(/customer.*2 extracted rows.*customer_code/);
		expect(panel.textContent).toMatch(/records.*customer.*row 5.*Customer Name/i);
		expect((await button('Check rows')).disabled).toBe(false);
	});

	it('infers a join across selected files and imports only the selected sheet', async () => {
		const backend = await mount('Country');
		await openImport();
		await selectFiles(
			new File(['Customer Code,Name\nA1,Ada\nB2,Grace'], 'Customers.csv'),
			new File(['isoCode\tname\tCustomer Code\nXY\tNew country\tA1\nXZ\tOther country\tA1'], 'Orders.tsv'),
		);
		const panel = await waitUntil(() => document.querySelector('[aria-label="Workbook preview"]'));
		expect(panel.textContent).toMatch(/2 sheets.*customers.*orders.*orders\.customer_code.*customers\.customer_code.*100%/i);
		const picker = await waitUntil(() => document.querySelector<HTMLSelectElement>('[aria-label="Sheet to import"]'));
		await act(async () => {
			picker.value = '1';
			picker.dispatchEvent(new Event('change', { bubbles: true }));
		});
		await click(await button('Check rows'));
		await click(await button('Import 2 rows'));
		await status(/^2 records were added/);
		expect(creates(backend, 'Country')).toHaveLength(2);
		expect(backend.rows.Country).toContainEqual(expect.objectContaining({ isoCode: 'XY', name: 'New country' }));
	});

	it('lets users import a populated sheet even when another sheet has only headers', async () => {
		const backend = await mount('Country');
		await openImport();
		const empty = new File(['isoCode,name'], 'Empty.csv');
		await selectFiles(empty, new File(['isoCode,name'], 'Also empty.csv'));
		await waitUntil(() => byText('[role="alert"] li', /No sheets have rows to import/));
		await selectFiles(empty, new File(['isoCode,name\nXY,New country'], 'Countries.csv'));
		await waitUntil(() => byText('[aria-label="Workbook preview"] p', /2 sheets/));
		const picker = await waitUntil(() => document.querySelector<HTMLSelectElement>('[aria-label="Sheet to import"]'));
		expect(Array.from(picker.options).find((option) => option.text === 'Empty.csv')?.disabled).toBe(true);
		await act(async () => {
			picker.value = '1';
			picker.dispatchEvent(new Event('change', { bubbles: true }));
		});
		await click(await button('Check rows'));
		await click(await button('Import 1 row'));
		await status(/^1 record was added/);
		expect(creates(backend, 'Country')).toHaveLength(1);
	});

	it.each(['file', 'host'] as const)('shows a table_schema %s as preview-only and never imports sampled rows', async (input) => {
		const artifact = {
			version: 1,
			datapackage: { name: 'countries', resources: [{ name: 'countries', title: 'Countries', type: 'table',
				schema: { fields: [{ name: 'isoCode', type: 'string' }, { name: 'name', type: 'string' }] } }] },
			profile: { countries: { row_count: 100, preview: [['XY', 'Sample country']], fields: {} } },
		} as const satisfies WorkbookSource;
		const backend = await mount('Country', { workbookSources: input === 'host' ? [artifact] : undefined });
		await openImport();
		if (input === 'file') {
			await selectFiles(new File(['{"datapackage":{}}'], 'invalid.json', { type: 'application/json' }));
			await waitUntil(() => byText('[role="alert"] li', /not a valid table_schema artifact/));
			await selectFiles(new File([JSON.stringify(artifact)], 'countries.json', { type: 'application/json' }));
		}
		const panel = await waitUntil(() => document.querySelector('[aria-label="Workbook preview"]'));
		expect(panel.textContent).toMatch(/1 sheet.*preview-only/i);
		expect(byText('button', 'Check rows')).toBeUndefined();
		expect(document.querySelector('[aria-label="Sheet to import"]')).toBeNull();
		expect(backend.mutations).toHaveLength(0);
	});

	it.each(['create', 'partial-create', 'rejected-create', 'upsert', 'none'])('uses the real bulk adapter only for tables exposing a bulk mutation (%s)', async (mode) => {
		const introspection = mode !== 'none' ? introspectionFromSchema(extendSchema(buildClientSchema(tortureIntrospection('v2')), parse(`
			input CountryBulkValue { isoCode: String!, name: String! }
			input BulkCreateCountryInput { values: [CountryBulkValue!]! }
			type BulkCreateCountryPayload { affectedCount: Int!, returning: [Country!]! }
			extend type Mutation { bulkCreateCountries(input: BulkCreateCountryInput!): BulkCreateCountryPayload }
			enum CountryUniqueConstraint { COUNTRIES_PKEY }
			enum CountryUpdateColumn { NAME }
			input CountryBulkConflict { constraint: CountryUniqueConstraint!, updateColumns: [CountryUpdateColumn!]! }
			input BulkUpsertCountryInput { values: [CountryBulkValue!]!, onConflict: CountryBulkConflict! }
			type BulkUpsertCountryPayload { affectedCount: Int! }
			extend type Mutation { bulkUpsertCountries(input: BulkUpsertCountryInput!): BulkUpsertCountryPayload }
		`))) : undefined;
		const bulkWrite = vi.fn();
		const operation = mode === 'upsert' ? 'bulkUpsertCountries' : 'bulkCreateCountries';
		const backend = await mount('Country', {
			introspection,
			// A bulk upsert keeps no previous values; it is sent for imports that cannot be undone.
			...(mode === 'upsert' && { adapter: { ...createPostGraphileAdapter(), canReturnBulkRows: () => false } }),
			wrap: async (source, variables, run) => {
				if (!source.includes(`${operation}(input:`)) return run();
				bulkWrite(variables);
				if (mode === 'partial-create') {
					const message = 'Could not serialize a returned cell';
					throw withResponseErrors(new Error(message), {
						bulkCreateCountries: { affectedCount: 2, returning: [{ name: null }] },
					}, [{ message, path: ['bulkCreateCountries', 'returning', 0, 'name'] }]);
				}
				if (mode === 'rejected-create') {
					const message = 'duplicate key value violates unique constraint "countries_pkey"';
					throw withResponseErrors(Object.assign(new Error(message), { code: '23505' }), {
						bulkCreateCountries: null,
					}, [{ message, path: ['bulkCreateCountries'], extensions: { code: '23505' } }]);
				}
				return { [operation]: { affectedCount: 2, returning: [] } };
			},
		});
		await paste('isoCode,name\nXY,First country\nXZ,Second country');
		await click(await button('Check rows'));
		const scope = { databaseId: null, endpoint: 'mock://sheets', identityKey: 'user-1' };
		const cachedPages = [
			sheetsQueryKeys.tableRows(scope, 'Country'),
			sheetsQueryKeys.infiniteTablePage(scope, 'Country', 0, {}),
			sheetsQueryKeys.cursorTable(scope, 'Country', {}),
		];
		if (mode === 'upsert') {
			for (const key of cachedPages) queryClient.setQueryData(key, []);
			const trigger = await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="Duplicate records"]'));
			await choose(trigger, 'Update matching records');
		}
		await click(await button('Import 2 rows'));
		const summary = mode === 'upsert' ? '2 records were added or updated.' : '2 records were added.';
		expect((await status(/^2 records were added/)).textContent).toBe(summary);
		if (mode === 'upsert') {
			for (const key of cachedPages) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
		}
		if (mode !== 'none') {
			expect(bulkWrite).toHaveBeenCalledExactlyOnceWith({
				input: {
					values: [{ isoCode: 'XY', name: 'First country' }, { isoCode: 'XZ', name: 'Second country' }],
					...(mode === 'upsert' ? { onConflict: { constraint: 'COUNTRIES_PKEY', updateColumns: ['NAME'] } } : {}),
				},
			});
			expect(creates(backend, 'Country')).toHaveLength(mode === 'rejected-create' ? 2 : 0);
		} else {
			expect(bulkWrite).not.toHaveBeenCalled();
			expect(creates(backend, 'Country')).toHaveLength(2);
		}
	});

	it.each([
		['Fail on duplicates', '1 record was added.', undefined],
		['Skip duplicates', '1 record was added. 1 row was skipped as a duplicate.', 'skip'],
		['Update matching records', '1 record was added. 1 record was updated.', 'upsert'],
	] as const)('imports through the bulk adapter: %s', async (label, summary, mode) => {
		const bulkCreateRows = vi.fn<NonNullable<SheetsBackendAdapter['bulkCreateRows']>>().mockResolvedValue({ affectedCount: 1 });
		const bulkUpsertRows = vi.fn<NonNullable<SheetsBackendAdapter['bulkUpsertRows']>>().mockResolvedValue({
			affectedCount: 2, addedCount: 1, updatedCount: 1,
		});
		const createRow = vi.fn(async () => null);
		await mount('Country', { adapter: { ...createPostGraphileAdapter(), createRow, bulkCreateRows, bulkUpsertRows, canBulkCreateRows: undefined, canBulkUpsertRows: undefined } });
		await paste(mode ? 'isoCode,name\nUS,United States\nXY,New country' : 'isoCode,name\nXY,New country');
		await click(await button('Check rows'));
		const trigger = await waitUntil(() => document.querySelector<HTMLElement>('[aria-label="Duplicate records"]'));
		if (mode) await choose(trigger, label);
		else expect(trigger.textContent).toContain(label);
		await click(await button(mode ? 'Import 2 rows' : 'Import 1 row'));
		expect((await status(/^1 record was added\./)).textContent).toBe(summary);
		expect(createRow).not.toHaveBeenCalled();
		if (mode === 'upsert') {
			expect(bulkCreateRows).not.toHaveBeenCalled();
			expect(bulkUpsertRows).toHaveBeenCalledWith(
				expect.objectContaining({ model: expect.objectContaining({ name: 'Country' }) }),
				[{ isoCode: 'US', name: 'United States' }, { isoCode: 'XY', name: 'New country' }],
				expect.any(Function),
				expect.objectContaining({ duplicateMode: mode, matchKey: expect.objectContaining({ columns: ['isoCode'] }), updateColumns: ['name'] }),
			);
		} else {
			expect(bulkUpsertRows).not.toHaveBeenCalled();
			expect(bulkCreateRows).toHaveBeenCalledTimes(1);
			expect(bulkCreateRows.mock.calls[0]?.[3]).toEqual(
				mode ? expect.objectContaining({ duplicateMode: 'skip', matchKey: expect.objectContaining({ columns: ['isoCode'] }) }) : { duplicateMode: 'fail' },
			);
		}
	});

	it('checks every row, links records only by an exact key or a unique label, and creates the rows that pass', async () => {
		const backend = await mount('Project', {
			// A second "Grace Hopper" makes that name ambiguous; her e-mail address still names one person.
			setup: (server) => server.rows.Person!.push({ id: '00000000-0000-4000-8000-0000000000b9', email: 'grace.h@example.com', fullName: 'Grace Hopper', managerId: null }),
		});
		await paste(
			[
				'Name,Owner,Country,Checker,id',
				'Lighthouse,Ada Lovelace,France,,',
				`Bridge,grace@example.com,US,${LINUS},`,
				'',
				'Tower,Nobody,JP,,',
				'Mill,,Japan,,',
				'Twin,Grace Hopper,FR,,',
				'Dup,Linus Torvalds,FR,,x1',
				'Shared,Ada Lovelace,Japan,,,extra',
			].join('\n'),
		);

		await status(/^7 rows in Pasted text$/);
		// Headers that name a field are matched; "Checker" names none and starts unmapped.
		expect((await fieldSelect('Name')).textContent).toContain('Name');
		expect((await fieldSelect('Owner')).textContent).toContain('Owner');
		expect((await fieldSelect('Country')).textContent).toContain('Country');
		expect((await fieldSelect('id')).textContent).toContain('Id');
		expect((await fieldSelect('Checker')).textContent).toContain('Do not import');

		// A linked record and its own key field cannot both be chosen.
		await choose(await fieldSelect('id'), 'Country code');
		await waitUntil(
			() => byText('[role="alert"] li', 'Country and Country code both set Country code. Choose one of them.'),
			'the mapping conflict',
		);
		expect((await button('Check rows')).disabled).toBe(true);
		await choose(await fieldSelect('id'), 'Id');
		await choose(await fieldSelect('Checker'), 'Reviewer');

		await click(await button('Check rows'));
		await status(/^2 rows are ready to import\. 5 rows have problems and will not be imported\.$/);
		expect(document.querySelector('[aria-label="Duplicate records"]')).toBeNull();
		expect(byText('[role="dialog"] td', 'No record has "Nobody" as its id or full name or email.')).toBeTruthy();
		// Lookups compare exact values only.
		const personLookups = listRequests(backend, 'Person').map((request) => JSON.stringify(request.variables?.where ?? null));
		expect(personLookups.length).toBeGreaterThan(0);
		expect(personLookups.every((where) => where.includes('"in":'))).toBe(true);

		await click(await button('Import 2 rows'));
		await status(/^2 records were added\. 5 rows were not imported because of problems in the file\.$/);

		expect(creates(backend, 'Project')).toHaveLength(2);
		const stored = backend.rows.Project!.slice(-2).map(({ name, ownerId, countryCode, reviewerId }) => ({ name, ownerId, countryCode, reviewerId }));
		expect(stored).toEqual([
			{ name: 'Lighthouse', ownerId: ADA, countryCode: 'FR', reviewerId: null },
			{ name: 'Bridge', ownerId: GRACE, countryCode: 'US', reviewerId: LINUS },
		]);

		await click(await button('Download error report'));
		const report = downloads.at(-1)!;
		expect(report.name).toBe('Project-import-errors.csv');
		const text = await fileText(report.blob);
		expect(text.split('\r\n')).toEqual([
			'﻿Row,Column,Reason',
			'5,Owner,"No record has ""Nobody"" as its id or full name or email."',
			'6,Owner,This field needs a value.',
			'7,Owner,"2 records match ""Grace Hopper"". Use a value that only one record has."',
			'8,id,Enter a whole number.',
			'9,,"This row has 6 values, but the header has 5 columns."',
			'',
		]);
		await expect(text).toMatchFileSnapshot('./__artifacts__/import-error-report.csv');
	});

	it('reads a chosen file: byte-order mark, line ends, quoted separators and line breaks, detected separator', async () => {
		const backend = await mount('Country');
		await openImport();
		const input = await waitUntil(() => document.querySelector<HTMLInputElement>('[role="dialog"] input[type="file"]'), 'the file input');
		const body = '﻿iso_code\tName\r\nZZ\t"Line one\r\nline two"\r\n\r\nQQ\t"Say ""hi""; or, not"\r\nXQ\t"a\tb"\r\n';
		const file = new File([body], 'countries.tsv', { type: 'text/tab-separated-values' });
		Object.defineProperty(input, 'files', { configurable: true, value: [file] });
		await act(async () => {
			input.dispatchEvent(new Event('change', { bubbles: true }));
		});

		await status(/^3 rows in countries\.tsv$/);
		expect(document.querySelector('[aria-label="Separator"]')?.textContent).toContain('Tab');
		expect((await fieldSelect('iso_code')).textContent).toContain('Iso code');
		await click(await button('Check rows'));
		await status(/^3 rows are ready to import\.$/);
		await click(await button('Import 3 rows'));
		await status(/^3 records were added\.$/);
		expect(byText('button', 'Download error report')).toBeUndefined();

		expect(backend.rows.Country!.slice(-3)).toEqual([
			{ isoCode: 'ZZ', name: 'Line one\r\nline two' },
			{ isoCode: 'QQ', name: 'Say "hi"; or, not' },
			{ isoCode: 'XQ', name: 'a\tb' },
		]);
	});

	it('sends at most four creates at once, stops on cancel, and reports refused and unsent rows', async () => {
		let inFlight = 0;
		let maxInFlight = 0;
		const backend = await mount('Country', {
			wrap: async (source, variables, run) => {
				if (!/^\s*mutation\b/.test(source)) return run();
				inFlight += 1;
				maxInFlight = Math.max(maxInFlight, inFlight);
				try {
					await sleep(40);
					const record = (variables?.input as { country?: { isoCode?: string } } | undefined)?.country;
					if (record?.isoCode === 'CX') throw new Error('A country with this code already exists.');
					return await run();
				} finally {
					inFlight -= 1;
				}
			},
		});
		// Country codes have at most two characters: AX, BX, ... TX.
		const codes = Array.from({ length: 20 }, (_, index) => `${String.fromCharCode(65 + index)}X`);
		await paste(['isoCode,name', ...codes.map((code) => `${code},Country ${code}`)].join('\n'));
		await click(await button('Check rows'));
		await click(await button('Import 20 rows'));

		await status(/^([4-9]|1[0-5]) of 20 rows sent/);
		await click(await button('Cancel'));
		const done = await status(/records were added\./);

		// The refused create (row 4) never reached the store.
		const created = creates(backend, 'Country').length;
		const sent = created + 1;
		expect(maxInFlight).toBe(4);
		expect(sent).toBeLessThan(20);
		expect(done.textContent).toContain(`${created} records were added. 1 row was refused. ${20 - sent} rows were not sent, because the import was cancelled.`);
		// The dialog says why, not only how many.
		const why = document.querySelector('[role="dialog"] [role="alert"][aria-label="Why rows were refused"]');
		expect(why?.textContent).toBe('A country with this code already exists. (1 row)');
		expect(backend.rows.Country!.filter((row) => String(row.isoCode).endsWith('X'))).toHaveLength(created);

		await click(await button('Download error report'));
		const lines = (await fileText(downloads.at(-1)!.blob)).split('\r\n');
		expect(lines).toContain('4,,A country with this code already exists.');
		expect(lines.filter((line) => line.endsWith(',,Not imported: the import stopped before this row was sent.'))).toHaveLength(20 - sent);
	});

	it('shows why a table takes no import', async () => {
		const meta = tortureMeta('v2');
		const country = meta._meta!.tables!.find((table) => table?.name === 'Country')!;
		country.query = { ...country.query!, create: null };
		await mount('Country', { meta });
		const reasonOf = (element: HTMLElement | undefined) =>
			document.getElementById(element?.getAttribute('aria-describedby') ?? '')?.textContent ?? null;
		const importButton = await waitUntil(() => {
			const found = byText<HTMLButtonElement>('button', 'Import');
			return reasonOf(found) === 'New records cannot be added to this table.' ? found : null;
		}, 'the reason the Import button is disabled');
		expect(importButton.disabled).toBe(true);
		expect(importButton.parentElement?.getAttribute('title')).toBe('New records cannot be added to this table.');
	});
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

describe('export', () => {
	const addProjects = (backend: TortureBackend) => {
		for (let index = 1; index <= 450; index++) {
			backend.rows.Project!.push({
				id: 1000 + index,
				name: `Project ${String(index).padStart(3, '0')}`,
				ownerId: ADA,
				reviewerId: null,
				countryCode: index % 2 === 0 ? 'FR' : 'JP',
			});
		}
	};
	const view: ExportProps = {
		where: { countryCode: { equalTo: 'FR' } },
		orderBy: [{ field: 'name', direction: 'desc' }],
		columns: ['name', 'owner', 'countryCode'],
	};

	it('saves every page of the view with its filter, sort and columns', async () => {
		const backend = await mount('Project', { view, setup: addProjects });
		const exportButton = await waitUntil(() => {
			const found = document.querySelector<HTMLButtonElement>('[aria-label="Export all rows of this view as CSV"]');
			return found && !found.disabled ? found : null;
		}, 'the Export view button');
		const before = listRequests(backend, 'Project').length;
		await click(exportButton);
		await status(/^226 rows exported to Project\.csv\.$/);

		const pages = listRequests(backend, 'Project').slice(before);
		expect(pages.map((request) => [request.variables?.first, typeof request.variables?.after])).toEqual([
			[200, 'undefined'],
			[200, 'string'],
		]);
		expect(pages.every((request) => JSON.stringify(request.variables?.where) === JSON.stringify(view.where))).toBe(true);
		// Only the view's columns are read (with the keys they need).
		expect(pages[0]!.source).not.toContain('reviewerId');

		expect(downloads).toHaveLength(1);
		expect(downloads[0]!.name).toBe('Project.csv');
		const lines = (await fileText(downloads[0]!.blob)).split('\r\n');
		// Each column under its grid label; the import maps a label back to its field.
		expect(lines[0]).toBe('﻿Name,Owner,Country code');
		expect(lines.slice(1, 3)).toEqual(['Project 450,Ada Lovelace,FR', 'Project 448,Ada Lovelace,FR']);
		expect(lines.at(-2)).toBe('Kernel,Linus Torvalds,FR');
		expect(lines).toHaveLength(1 + 226 + 1);
		await expect(lines.slice(0, 6).join('\n') + '\n').toMatchFileSnapshot('./__artifacts__/export-view-head.csv');
	});

	it('stops reading pages when cancelled and saves nothing', async () => {
		let slow = false;
		const backend = await mount('Project', {
			view,
			setup: addProjects,
			wrap: async (source, _variables, run) => {
				if (slow && source.includes('query ModelList_Project')) await sleep(150);
				return run();
			},
		});
		const exportButton = await waitUntil(() => {
			const found = document.querySelector<HTMLButtonElement>('[aria-label="Export all rows of this view as CSV"]');
			return found && !found.disabled ? found : null;
		}, 'the Export view button');
		slow = true;
		const before = listRequests(backend, 'Project').length;
		await click(exportButton);
		await status(/read…$/);
		await click(await button('Cancel'));
		await waitUntil(() => !document.querySelector('[role="dialog"]'), 'the export dialog to close');
		await act(async () => {
			await sleep(400);
		});
		expect(downloads).toHaveLength(0);
		expect(listRequests(backend, 'Project').length - before).toBe(1);
	});
});

// ---------------------------------------------------------------------------
// From the grid toolbar
// ---------------------------------------------------------------------------

/** Text of one grid column for every rendered row. */
function columnTexts(colKey: string): string[] {
	const keys = Array.from(container.querySelectorAll('[role="columnheader"][data-col-key]')).map(
		(header) => header.getAttribute('data-col-key') ?? '',
	);
	const column = keys.indexOf(colKey);
	if (column === -1) return [];
	return Array.from(container.querySelectorAll<HTMLElement>('[role="row"][data-row]')).map((row) => {
		const index = row.getAttribute('data-row');
		return container.querySelector(`#sheets-cell-${index}-${column}`)?.textContent?.trim() ?? '';
	});
}

/** Render <Sheets> for one table over the torture backend. */
async function mountSheets(tableName: string, setup?: (backend: TortureBackend) => void) {
	vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(4000);
	vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4000, 33));
	const backend = createTortureBackend({ server: 'v2' });
	setup?.(backend);
	const handle: { current: SheetsHandle | null } = { current: null };
	await act(async () =>
		root.render(
			<SheetsProvider
				config={{
					endpoint: 'mock://sheets',
					adapter: createPostGraphileAdapter(),
					auth: { mode: 'embedded', getToken: () => 'test', getIdentityKey: () => 'user-1' },
					execute: backend.execute,
					queryClient,
				}}
			>
				<div style={{ height: 900, width: 4000 }}>
					<Sheets ref={handle} tableName={tableName} />
				</div>
			</SheetsProvider>,
		),
	);
	return { backend, handle };
}

describe('grid toolbar', () => {
	// The row checkbox (Base UI) creates a PointerEvent, which jsdom lacks; MouseEvent has every field it reads.
	const originalPointerEvent = window.PointerEvent;
	beforeAll(() => {
		Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: originalPointerEvent ?? MouseEvent });
	});
	afterAll(() => {
		if (originalPointerEvent) Object.defineProperty(window, 'PointerEvent', { configurable: true, writable: true, value: originalPointerEvent });
		else delete (window as unknown as Record<string, unknown>).PointerEvent;
	});

	it('imports rows the grid then shows, and both exports save the grid copy format', async () => {
		const { backend, handle } = await mountSheets('Project');
		await waitUntil(() => columnTexts('name').includes('Kernel'), 'the Project rows');

		// The grid's own export saves the loaded rows (none selected): linked records as labels, with a byte-order mark.
		await act(async () => handle.current!.exportCsv({ filename: 'Project.csv' }));
		const loaded = (await fileText(downloads.at(-1)!.blob)).split('\r\n');
		expect(downloads.at(-1)!.name).toBe('Project.csv');
		expect(loaded[0]!.startsWith('\uFEFF')).toBe(true);
		expect(loaded.find((line) => line.startsWith('3,Kernel,'))).toContain('Linus Torvalds');
		expect(loaded.some((line) => line.includes('[object Object]'))).toBe(false);

		// Export view reads every row of the view from the server.
		await click(await waitUntil(() => {
			const found = container.querySelector<HTMLButtonElement>('[aria-label="Export all rows of this view as CSV"]');
			return found && !found.disabled ? found : null;
		}, 'the Export view button'));
		await status(/^3 rows exported to Project\.csv\.$/);
		expect((await fileText(downloads.at(-1)!.blob)).split('\r\n')[0]).toBe(loaded[0]);
		await click(await button('Close'));
		await waitUntil(() => !document.querySelector('[role="dialog"]'), 'the export dialog to close');

		await paste('name,owner\nObservatory,Ada Lovelace');
		await click(await button('Check rows'));
		await click(await button('Import 1 row'));
		await status(/^1 record was added\.$/);
		await click(await button('Close'));
		await waitUntil(() => columnTexts('name').includes('Observatory'), 'the imported row in the grid');
		expect(backend.rows.Project!.at(-1)).toMatchObject({ name: 'Observatory', ownerId: ADA });
	});

	it('keeps the finished import and its Undo open when it fills an empty table', async () => {
		const { backend } = await mountSheets('Country', (backend) => {
			backend.rows.Country = [];
		});
		const empty = await waitUntil(() => container.querySelector<HTMLElement>('[data-part-id="sheets-empty"]'), 'the empty panel');
		await click(await waitUntil(() => byText<HTMLButtonElement>('button', 'Import', empty), 'the panel Import button'));
		const area = await waitUntil(() => document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea'), 'the paste box');
		await act(async () => {
			Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'isoCode,name\nXY,New country');
			area.dispatchEvent(new Event('input', { bubbles: true }));
		});
		await click(await button('Use pasted rows'));
		await click(await button('Check rows'));
		await click(await button('Import 1 row'));
		await waitUntil(() => columnTexts('name').includes('New country'), 'the imported row in the grid');
		await status(/^1 record was added\.$/);
		await click(await button('Undo import'));
		await status(/Import undone\. 1 record deleted/);
		await click(await button('Close'));
		await waitUntil(() => !document.querySelector('[role="dialog"]'), 'the dialog to close');
		expect(backend.rows.Country).toEqual([]);
	});

	it('exports only the selected rows, with structured values as JSON', async () => {
		await mountSheets('StructuredKind');
		await waitUntil(() => columnTexts('id').length === 3, 'the StructuredKind rows');
		await click(await waitUntil(() => container.querySelector<HTMLElement>('[aria-label="Select row 0"]'), 'the first row checkbox'));
		const exportSelected = await waitUntil(
			() => container.querySelector<HTMLButtonElement>('[aria-label="Export selected rows"]'),
			'the Export selected button',
		);
		expect(container.querySelector('[data-part-id="sheets-selection-actions"]')?.textContent).toContain('1 selected');
		await click(exportSelected);

		expect(downloads.at(-1)!.name).toBe('StructuredKind.csv');
		const lines = (await fileText(downloads.at(-1)!.blob)).split('\r\n');
		expect(lines).toHaveLength(3); // header, the selected row, the final line end
		expect(lines[0]!.startsWith('\uFEFFId,')).toBe(true);
		const header = lines[0]!.slice(1).split(',');
		expect(header).toContain('Address');
		// The composite value and the range are JSON (quoted for CSV), so the file imports back exactly.
		expect(lines[1]).toContain('"{""street"":""1 Main St"",""city"":""Springfield"",""postalCode"":""12345"",""country"":""US""}"');
		expect(lines[1]).toContain('""inclusive"":true');
		expect(lines[1]).not.toContain('[object Object]');
	});
});
