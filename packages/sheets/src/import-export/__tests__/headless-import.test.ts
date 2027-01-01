// The importer without React, over the captured torture schema: what a
// command-line tool or a desktop process gets from `@constructive-io/sheets/import`.
//
// Ways this can fail: a repeated parent created once per row, or not at all; a
// child linked to another parent's id; a foreign key to a non-primary column
// filled with the parent's id; an existing parent duplicated or overwritten
// without being asked; a second run creating everything again; a blank parent
// refused although the relation is optional; contradicting parent values
// resolved silently; a failed row missing from the failed-rows file, changed in
// it, or listed without its reason; a corrected file that cannot be imported, or
// that creates a record a second time; a link dropped or guessed without a word.
//
// Artifact: a failed-rows file, in `__artifacts__/`.
import { describe, expect, it } from 'vitest';

import { createTortureBackend } from '../../adapter/__tests__/torture-backend';
import {
	createPostGraphileAdapter, executeWorkbookWrite, failedRowsCsv, matchSheets, prepareWorkbookWrite, readSheet, undoImport, workbookFailedRows,
	type DuplicateMode, type SheetSplit, type WorkbookSheet,
} from '../headless';

const ADA = '00000000-0000-4000-8000-0000000000a1';
const adapter = createPostGraphileAdapter();

function start(wrap?: (source: string, variables: Record<string, unknown> | undefined) => void) {
	const backend = createTortureBackend({ server: 'v2' });
	const execute = (async (document: unknown, variables?: Record<string, unknown>) => {
		wrap?.(String(document), variables);
		return backend.execute(document, variables);
	}) as typeof backend.execute;
	backend.rows.Person!.find((person) => person.id === ADA)!.email = 'ada@example.com';
	const written = () => backend.mutations.map(({ op, tableName }) => `${op} ${tableName}`);
	const run = async (sheets: readonly WorkbookSheet[], duplicateMode: DuplicateMode = 'fail', signal?: AbortSignal) => {
		const write = await prepareWorkbookWrite({ sheets, adapter, execute, splitRepeatedParents: true });
		const result = await executeWorkbookWrite(write, { adapter, execute, duplicateMode, signal });
		const counts = Object.fromEntries(result.tables.map(({ table, added, updated, skipped, failures, notSent }) =>
			[write.models.get(table)!.name, { added, updated, skipped, failed: failures.length, notSent }]));
		return { write, result, counts, failed: workbookFailedRows(write, result) };
	};
	return { backend, execute, run, written };
}

const personNamed = (backend: ReturnType<typeof start>['backend'], email: string) => backend.rows.Person!.filter((person) => person.email === email);

const PROJECTS = readSheet([
	'name,owner email,owner full name,country',
	'Lighthouse,ada@example.com,Ada Lovelace,',
	'Bridge,new@example.com,New Person,',
	'Harbour,new@example.com,New Person,',
].join('\n'), 'Projects.csv');

describe('one sheet that repeats its parents', () => {
	it('creates each new parent once, links existing ones without changing them, and undoes the run', async () => {
		const { backend, execute, run, written } = start();
		const before = structuredClone({ Person: backend.rows.Person, Project: backend.rows.Project });
		const { write, result, counts, failed } = await run([PROJECTS]);

		expect(counts).toEqual({
			Person: { added: 1, updated: 0, skipped: 1, failed: 0, notSent: 0 },
			Project: { added: 3, updated: 0, skipped: 0, failed: 0, notSent: 0 },
		});
		expect(written()).toEqual(['create Person', 'create Project', 'create Project', 'create Project']);
		const [person, ...others] = personNamed(backend, 'new@example.com');
		expect(others).toEqual([]);
		expect(person).toMatchObject({ fullName: 'New Person' });
		const owners = new Map(backend.rows.Project!.slice(-3).map((project) => [project.name, project.ownerId]));
		expect(owners).toEqual(new Map([['Lighthouse', ADA], ['Bridge', person!.id], ['Harbour', person!.id]]));
		expect(failed).toEqual([]);

		expect((await undoImport(result.manifest, write.models, { adapter, execute })).complete).toBe(true);
		expect({ Person: backend.rows.Person, Project: backend.rows.Project }).toEqual(before);
	});

	it('updates existing parents, and fills a foreign key that references another column than the id', async () => {
		const { backend, run } = start();
		const { counts, failed } = await run([readSheet([
			'title,status,project,Person By Assignee Email email,Person By Assignee Email fullName',
			'Oil the gears,DONE,Kernel,ada@example.com,Ada King',
			'Wind the clock,DONE,Kernel,new@example.com,New Person',
		].join('\n'), 'Tasks.csv')], 'upsert');
		expect(failed).toEqual([]);
		expect(counts).toMatchObject({ Person: { added: 1, updated: 1 }, Task: { added: 2, failed: 0 } });
		expect(personNamed(backend, 'ada@example.com')).toEqual([expect.objectContaining({ id: ADA, fullName: 'Ada King' })]);
		expect(backend.rows.Task!.slice(-2).map((task) => task.assigneeEmail)).toEqual(['ada@example.com', 'new@example.com']);
	});

	it('takes two parents of one table out of a row, and leaves an optional one that is blank unset', async () => {
		const { backend, run } = start();
		const { counts } = await run([readSheet([
			'name,owner email,owner full name,reviewer email,reviewer full name',
			'Bridge,new@example.com,New Person,ada@example.com,Ada Lovelace',
			'Harbour,ada@example.com,Ada Lovelace,,',
			'Canal,ada@example.com,Ada Lovelace,,Somebody',
		].join('\n'), 'Projects.csv')]);
		expect(counts).toMatchObject({ Person: { added: 1, failed: 0 }, Project: { added: 2, failed: 1 } });
		const [person] = personNamed(backend, 'new@example.com');
		const [bridge, harbour] = backend.rows.Project!.slice(-2);
		expect(bridge).toMatchObject({ name: 'Bridge', ownerId: person!.id, reviewerId: ADA });
		expect(harbour).toMatchObject({ name: 'Harbour', ownerId: ADA, reviewerId: null });
	});

	it('refuses parents that contradict each other until told which value to keep', async () => {
		const { backend, execute } = start();
		const sheet = readSheet('name,Lead,Lead name\nBridge,new@example.com,First Name\nHarbour,new@example.com,Last Name', 'Plan.csv');
		const plan = (conflicts?: SheetSplit['conflicts']) => prepareWorkbookWrite({
			adapter, execute,
			sheets: [{ sheet, tableKey: 'sheets_torture.Project', splits: [
				{ relation: 'owner', columns: { email: 'Lead', fullName: 'Lead name' }, key: ['email'], conflicts },
			] }],
		});
		const refused = await plan();
		expect(refused.problems).toEqual([expect.stringMatching(/^Plan, Person, row 3: .*new@example\.com.*row 2/)]);
		await expect(executeWorkbookWrite(refused, { adapter, execute })).rejects.toThrow(/different values/);
		expect(backend.mutations).toEqual([]);

		await executeWorkbookWrite(await plan('last'), { adapter, execute });
		expect(personNamed(backend, 'new@example.com')).toEqual([expect.objectContaining({ fullName: 'Last Name' })]);
	});
});

describe('a sheet with a chosen mapping', () => {
	it('fills only the chosen fields, and links by a column whose header says nothing about the table', async () => {
		const { backend, execute } = start();
		const [country] = backend.rows.Country!;
		const sheet = readSheet(`Title,Nation,owner email,id\nBridge,${country!.name},ada@example.com,901`, 'Plan.csv');
		const write = await prepareWorkbookWrite({
			adapter, execute,
			sheets: [{ sheet, tableKey: 'sheets_torture.Project', mapping: ['column:name', 'relation:country', 'relation:owner', null] }],
		});
		expect(write.problems).toEqual([]);
		expect(write.sheets[0]!.ignored).toEqual(['id']);
		await executeWorkbookWrite(write, { adapter, execute });
		const project = backend.rows.Project!.at(-1)!;
		expect(project).toMatchObject({ name: 'Bridge', countryCode: country!.isoCode, ownerId: ADA });
		expect(project.id).not.toBe(901);
	});

	it('refuses a name that two extracted parents share, and a number is a name rather than an id', async () => {
		const { backend, run } = start();
		const { counts, result } = await run([readSheet([
			'name,owner email,owner full name,reviewer full name',
			'Bridge,one@example.com,Same Name,Same Name',
			'Harbour,two@example.com,Same Name,',
		].join('\n'), 'Projects.csv')]);
		expect(counts).toMatchObject({ Person: { added: 2 }, Project: { added: 1, failed: 1 } });
		expect(result.tables.flatMap(({ failures }) => failures.map(({ reason }) => reason))).toEqual(['More than one Person in Projects has fullName “Same Name”.']);

		const [first, second] = backend.rows.Project!;
		second!.name = String(first!.id);
		await run([readSheet(`title,status,project\nOil the gears,DONE,${first!.id}`, 'Tasks.csv')]);
		expect(backend.rows.Task!.at(-1)).toMatchObject({ title: 'Oil the gears', projectId: second!.id });
	});

	it('refuses to drop a chosen link that one column cannot make', async () => {
		const { execute } = start();
		const model = await adapter.fetchTableModel(execute, await adapter.fetchMeta(execute), 'sheets_torture.Task');
		const composite = model.relations.find((relation) => relation.kind === 'belongsTo' && relation.keys.length > 1)!;
		const prepare = (item: string) => prepareWorkbookWrite({
			adapter, execute,
			sheets: [{ sheet: readSheet(`title,status,project,Item,Spare item\nOil the gears,DONE,Kernel,,${item}`, 'Plan.csv'), tableKey: model.key, mapping: ['column:title', 'column:status', 'relation:project', `relation:${composite.fieldName}`, `relation:${composite.fieldName}`] }],
		});
		expect((await prepare('')).problems).toEqual([]);
		expect((await prepare('Bolt')).problems).toEqual([expect.stringMatching(/^Plan: Spare item cannot link a WarehouseItem here\./)]);
	});
});

describe('several sheets', () => {
	it('joins sheets and split parents in one run, and a second upsert creates nothing in tables with a key', async () => {
		const { backend, run } = start();
		const sheets = [
			readSheet('id,name,owner email,owner full name,country\n901,Bridge,new@example.com,New Person,XY', 'Projects.csv'),
			readSheet('isoCode,name\nXY,New country', 'Countries.csv'),
		];
		expect((await run(sheets, 'upsert')).counts).toMatchObject({ Person: { added: 1 }, Country: { added: 1 }, Project: { added: 1 } });
		const [person] = personNamed(backend, 'new@example.com');
		expect(backend.rows.Project!.at(-1)).toMatchObject({ id: 901, ownerId: person!.id, countryCode: 'XY' });

		const changed = [readSheet('id,name,owner email,owner full name,country\n901,Long bridge,new@example.com,New Person,XY', 'Projects.csv'), sheets[1]!];
		const sizes = () => ['Person', 'Country', 'Project'].map((table) => backend.rows[table]!.length);
		const before = sizes();
		expect((await run(changed, 'upsert')).counts).toMatchObject({ Person: { added: 0 }, Country: { added: 0, updated: 1 }, Project: { added: 0, updated: 1 } });
		expect(sizes()).toEqual(before);
		expect(backend.rows.Project!.at(-1)).toMatchObject({ id: 901, name: 'Long bridge', ownerId: person!.id });

		expect((await run(changed, 'skip')).counts).toMatchObject({ Country: { added: 0, skipped: 1 }, Project: { added: 0, skipped: 1 } });
	});

	it('does not split a parent that has a sheet of its own', async () => {
		const { backend, run } = start();
		await run([PROJECTS, readSheet('email,fullName\nnew@example.com,From The Sheet', 'Person.csv')]);
		expect(personNamed(backend, 'new@example.com')).toEqual([expect.objectContaining({ fullName: 'From The Sheet' })]);
	});
});

describe('failed rows', () => {
	it('saves the failed rows of a sheet with their cells and every reason, and imports them once corrected', async () => {
		const { backend, run } = start((source, variables) => {
			const created = (variables as { input?: { person?: { email?: string } } } | undefined)?.input?.person;
			if (source.includes('mutation ModelCreate_Person') && created?.email === 'refused@example.com') throw new Error('Person was refused');
		});
		const { failed, counts } = await run([readSheet([
			'name,Notes,owner email,owner full name,id',
			'Bridge,"kept, as is",new@example.com,New Person,901',
			'Harbour,"=1+1, ""quoted""",refused@example.com,Refused Person,902',
			',no name,ada@example.com,Ada Lovelace,many',
		].join('\n'), 'Projects.csv')]);
		expect(counts.Project).toMatchObject({ added: 1, failed: 2 });
		expect(failed).toHaveLength(1);
		expect(failed[0]).toMatchObject({ sheet: 'Projects', rows: 2 });
		await expect(failed[0]!.csv).toMatchFileSnapshot('./__artifacts__/workbook-failed-rows.csv');

		const table = readSheet(failed[0]!.csv, 'Projects.csv').table;
		expect(table.header).toEqual(['name', 'Notes', 'owner email', 'owner full name', 'id', 'Import error']);
		expect(table.records.map(({ fields }) => fields.slice(0, 5))).toEqual([
			['Harbour', '=1+1, "quoted"', 'refused@example.com', 'Refused Person', '902'],
			['', 'no name', 'ada@example.com', 'Ada Lovelace', 'many'],
		]);
		expect(table.records[1]!.fields[5]).toMatch(/name.*empty.*id.*number/i);

		const corrected = failed[0]!.csv.replace('refused@', 'accepted@').replace('\n,no name', '\nCanal,no name').replace(',many,', ',903,');
		expect((await run([readSheet(corrected, 'Projects-failed-rows.csv')])).counts.Project).toMatchObject({ added: 2, failed: 0 });
		expect(backend.rows.Project!.slice(-2)).toMatchObject([{ name: 'Harbour', id: 902 }, { name: 'Canal', id: 903, ownerId: ADA }]);
	});

	it('leaves out a row that was written although updating its existing parent failed', async () => {
		const { backend, run } = start((source) => {
			if (/mutation \w*Update\w*Person/.test(source)) throw new Error('Person was refused');
		});
		const { counts, failed } = await run([readSheet('name,owner email,owner full name\nBridge,ada@example.com,Ada King\n,ada@example.com,Ada King', 'Projects.csv')], 'upsert');
		expect(counts).toMatchObject({ Person: { failed: 1 }, Project: { added: 1, failed: 1 } });
		expect(backend.rows.Project!.at(-1)).toMatchObject({ name: 'Bridge', ownerId: ADA });
		expect(failed[0]).toMatchObject({ rows: 1 });
		expect(failed[0]!.csv).not.toContain('Bridge');
	});

	it('includes the rows that were never sent when the run stops', async () => {
		const controller = new AbortController();
		const { backend, run } = start((source) => {
			if (source.includes('mutation ModelCreate_Country')) controller.abort();
		});
		const { failed } = await run([
			readSheet('isoCode,name\nXY,First\nXZ,Second', 'Countries.csv'),
			readSheet('name,owner email\nBridge,ada@example.com', 'Projects.csv'),
		], 'upsert', controller.signal);
		expect(backend.rows.Country!.some((country) => country.isoCode === 'XY')).toBe(true);
		expect(failed.map(({ sheet, rows }) => [sheet, rows])).toEqual([['Countries', 1], ['Projects', 1]]);
		expect(failed[0]!.csv).toContain('XZ,Second,Not imported');
	});

	it('replaces the reasons of an earlier import and keeps cells past the header', () => {
		const { table } = readSheet('name,Import error\nBridge,old reason,extra\nHarbour,old reason', 'Projects.csv');
		expect(failedRowsCsv(table, [{ row: 2, column: '', reason: '=new reason' }]).slice(1).split('\r\n').filter(Boolean))
			.toEqual(['name,,Import error', "Bridge,extra,'=new reason."]);
	});

	it('matches re-uploaded failed-rows CSV filenames across case, separator, and repeated suffix variants', async () => {
		const { execute } = start();
		const meta = await adapter.fetchMeta(execute);
		const sheet = (fileName: string) => readSheet('name\nBridge', fileName);

		const matched = matchSheets([
			sheet('Projects-failed-rows.csv'),
			sheet('Project-failed-rows.csv'),
			sheet('WarehouseItem-failed-rows.csv'),
			sheet('Projects-Failed-Rows.csv'),
			sheet('PROJECTS-FAILED-ROWS.csv'),
			sheet('projects-failed-rows.csv'),
			sheet('Projects_failed_rows.csv'),
			sheet('Projects failed rows.csv'),
			sheet('Projects.failed.rows.csv'),
			sheet('Projects - Failed_Rows.csv'),
			sheet('Projects--failed--rows.csv'),
			sheet('Projects-failedrows.csv'),
			sheet('Projects-failed-rows-failed-rows.csv'),
		], meta);
		expect(matched.map((entry) => entry.tableKey)).toEqual([
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.WarehouseItem',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
			'sheets_torture.Project',
		]);

		const unmatched = matchSheets([
			sheet('failed-rows.csv'),
			sheet('-failed-rows.csv'),
			sheet('Unknown-failed-rows.csv'),
		], meta);
		expect(unmatched.map((entry) => entry.tableKey)).toEqual([null, null, null]);

		const syntheticMeta = {
			_meta: {
				tables: [
					{ name: 'FailedRows', schemaName: 'public', query: { all: 'failedRows' } },
					{ name: 'ProjectFailedRows', schemaName: 'public', query: { all: 'projectFailedRows' } },
					{ name: 'Project', schemaName: 'alpha', query: { all: 'projects' } },
					{ name: 'Project', schemaName: 'beta', query: { all: 'projects' } },
				],
			},
		} as unknown as typeof meta;
		expect(matchSheets([
			sheet('FailedRows.csv'),
			sheet('FailedRows-failed-rows.csv'),
			sheet('Project-failed-rows-failed-rows.csv'),
			sheet('Projects-failed-rows.csv'),
		], syntheticMeta).map((entry) => entry.tableKey)).toEqual([
			'public.FailedRows',
			'public.FailedRows',
			'public.ProjectFailedRows',
			null,
		]);
	});
});
