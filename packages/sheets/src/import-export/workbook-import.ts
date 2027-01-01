// Turn the sheets of a workbook into a write plan against the real tables. A
// sheet fills the table it is named after; a column fills a field or names the
// parent record of a belongsTo relation, which execution resolves to its key. A
// split takes the parent records themselves out of a sheet that repeats them.

import { tableKeyOf, type ColumnModel, type MetaQuery, type RelationModel, type TableModel } from '@constructive-io/data';
import {
	planNormalizedImport, planWorkbookImport, squash,
	type ForeignKeyEdge, type ImportField, type ImportTable, type NormalizedImportPlan, type ParentExtractionRule, type SheetTableMapping,
	type WorkbookImportPlan,
} from '@constructive-io/tabular-import';

import { parseColumnInput } from '../cell-types/column-value';
import { relationLabelIn } from '../cell-types/field-label';
import type { DelimitedTable } from './delimited-text';
import { fileColumnName } from './import-plan';
import { importTargets, matchHeaders, type ImportMapping } from './import-targets';
import { splitProblem, uniqueKeysIn, type SheetSplit, type UniqueKeys } from './sheet-split';

export interface WorkbookSheet {
	name: string;
	table: DelimitedTable;
}

export interface SheetMatch {
	sheet: WorkbookSheet;
	/** `TableModel.key` of the table the sheet is named after, or null. */
	tableKey: string | null;
	/** Header index -> import target, instead of the automatic match. */
	mapping?: ImportMapping;
	/** Parent records to take out of the sheet. */
	splits?: readonly SheetSplit[];
}

/** What a plan writes into one table, for finding and updating duplicates. */
export interface WorkbookTableWrite {
	/** The columns that find an existing record, or null when the sheet holds none. */
	matchKey: readonly string[] | null;
	/** The columns an existing record takes from the sheet. */
	updateColumns: readonly string[];
	/** True for parents taken out of a sheet, which are always looked up first. */
	extracted: boolean;
}

export interface WorkbookWritePlan {
	plan: NormalizedImportPlan;
	/** The sheets the plan reads, as they were read. */
	sources: readonly WorkbookSheet[];
	/** The models of every table the plan reads or writes. */
	models: ReadonlyMap<string, TableModel>;
	/** `TableModel.key` -> what the plan writes into it. */
	tables: ReadonlyMap<string, WorkbookTableWrite>;
	/** Metadata of parents that only exist in the database. */
	parentTables: ImportTable[];
	sheets: readonly { sheet: string; table: string; ignored: readonly string[] }[];
	/** `TableModel.key` -> field -> the sheet column that fills it. */
	headers: ReadonlyMap<string, ReadonlyMap<string, string>>;
	/** Child table -> the columns whose resolved parent id stands in for another parent column. */
	referenced: ReadonlyMap<string, readonly ReferencedColumn[]>;
	/** Why the workbook cannot be imported; empty when it can. */
	problems: readonly string[];
}

export interface ReferencedColumn {
	column: string;
	/** `TableModel.key` of the parent. */
	parent: string;
	/** The parent column the foreign key references, which is not its primary key. */
	remote: string;
}

const FAILED_ROWS_SUFFIX = /[\s._-]+failed[\s._-]*rows$/i;

/** The table each sheet is named after, by its type name or its list name. */
export function matchSheets(sheets: readonly WorkbookSheet[], meta: MetaQuery | undefined): SheetMatch[] {
	const tables = (meta?._meta?.tables ?? []).filter((table): table is NonNullable<typeof table> => Boolean(table));
	const find = (name: string) => {
		const wanted = squash(name);
		if (!wanted) return [];
		return tables.filter((table) => squash(table.name) === wanted || squash(table.query?.all ?? '') === wanted);
	};
	return sheets.map((sheet) => {
		let candidate = sheet.name.trim();
		let matches = find(candidate);
		while (matches.length === 0) {
			const stripped = candidate.replace(FAILED_ROWS_SUFFIX, '');
			if (stripped === candidate) break;
			candidate = stripped;
			matches = find(candidate);
		}
		const [match] = matches;
		return { sheet, tableKey: matches.length === 1 && match ? tableKeyOf(match) : null };
	});
}

/** The tables a sheet table links to, which a plan may need to look up. */
export function parentKeysOf(model: TableModel): string[] {
	return model.relations.flatMap((relation) =>
		relation.kind === 'belongsTo' && relation.editable && relation.targetKey && relation.targetKey !== model.key
			? [relation.targetKey] : []);
}

function fieldKind(column: ColumnModel): ImportField['kind'] {
	const kind = column.value.kind;
	return !column.value.isArray && (kind === 'integer' || kind === 'bigint' || kind === 'uuid') ? kind : 'text';
}

function importTable(model: TableModel, links: ReadonlySet<string> = new Set(), extra: readonly ImportField[] = []): ImportTable {
	return {
		name: model.key,
		label: model.name,
		ownerFields: [],
		fields: [...model.columns.filter((column) => column.readable || column.write.create).map((column): ImportField => ({
			name: column.name,
			label: column.name,
			kind: links.has(column.name) ? 'link' : fieldKind(column),
			required: column.write.requiredOnCreate,
			primaryKey: model.primaryKey.includes(column.name),
		})), ...extra],
	};
}

interface Reference {
	relation: RelationModel;
	parent: TableModel;
	/** Header index -> the child column it fills. */
	columns: ReadonlyMap<number, string>;
	edge: ForeignKeyEdge;
	/** Set when the sheet names the parent by a column other than the referenced one. */
	referenced?: ReferencedColumn;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Which columns of a sheet name the parent record of `relation`. */
function referenceOf(
	child: TableModel,
	header: readonly string[],
	mapped: readonly (string | null)[],
	relation: RelationModel,
	parent: TableModel,
	parentSheet: DelimitedTable | null,
	values: (index: number) => readonly string[],
	uniqueColumns: readonly string[],
	inferred: (index: number) => string | null,
): Reference | null {
	const at = (...names: string[]) => header.findIndex((cell) => names.some((name) => squash(cell) === squash(name)));
	const edge = { fromTable: child.key, toTable: parent.key };
	if (relation.keys.length > 1) {
		const indexes = relation.keys.map((pair) => at(pair.local));
		if (indexes.some((index) => index < 0)) return null;
		const pairs = relation.keys.map((pair) => ({ fromColumn: pair.local, toColumn: pair.remote }));
		return {
			relation, parent,
			columns: new Map(relation.keys.map((pair, position) => [indexes[position]!, pair.local])),
			edge: { ...edge, ...pairs[0]!, compositeColumns: pairs, idColumn: null },
		};
	}
	const { local, remote } = relation.keys[0]!;
	// Execution resolves a parent to its primary key; a key referencing another column takes that column's value.
	const byPrimaryKey = parent.primaryKey.length === 1 && parent.primaryKey[0] === remote;
	const found = (index: number, toColumn: string): Reference => ({
		relation, parent, columns: new Map([[index, local]]),
		edge: { ...edge, fromColumn: local, toColumn, ...(!byPrimaryKey && toColumn === remote && { idColumn: null }) },
		...(!byPrimaryKey && toColumn !== remote && { referenced: { column: local, parent: parent.key, remote } }),
	});

	// "Owner email": the relation or table name followed by the parent column it holds.
	for (const column of parent.columns) {
		const index = at(`${relation.fieldName} ${column.name}`, `${parent.name} ${column.name}`);
		if (index >= 0 && mapped[index] === null) return found(index, column.name);
	}
	const keyIndex = at(local);
	if (keyIndex >= 0) return found(keyIndex, remote);

	const index = at(relation.fieldName, relationLabelIn(child, relation));
	if (index < 0) return null;
	// A bare relation name holds whatever identifies the parent. With a sheet of the
	// parent, that is the column holding the most of these values; else a unique
	// column or its label.
	const candidates = [inferred(index), ...uniqueColumns, ...relation.target.labelFields, remote]
		.filter((name): name is string => Boolean(name));
	if (!parentSheet) {
		// Only a UUID is surely an id: a number can just as well be the label of another record.
		const ids = parent.columns.find((column) => column.name === remote)?.value.kind === 'uuid'
			&& values(index).every((value) => UUID.test(value));
		return found(index, ids ? remote : candidates[0]!);
	}
	const wanted = values(index);
	const matches = (name: string) => {
		const position = parentSheet.header.findIndex((cell) => squash(cell) === squash(name));
		if (position < 0) return -1;
		const held = new Set(parentSheet.records.map((record) => record.fields[position]?.trim()));
		return wanted.filter((value) => held.has(value)).length;
	};
	const ranked = [...new Set([...candidates, remote])].sort((left, right) => matches(right) - matches(left));
	return found(index, ranked[0]!);
}

/** With a mapping, the header as the sheet's chosen targets read it for one relation. */
function headerFor(child: TableModel, header: readonly string[], mapping: ImportMapping, relation: RelationModel, renamed: boolean): string[] {
	return header.map((cell, index) => {
		const target = mapping[index];
		const local = relation.keys.find((pair) => target === `column:${pair.local}`)?.local;
		if (local) return local;
		if (target !== `relation:${relation.fieldName}`) return '';
		return renamed ? relation.fieldName : cell;
	});
}

/** The first unique key whose columns a table takes straight from its sheet. */
function matchKeyOf(model: TableModel, filled: readonly string[], uniqueKeys: UniqueKeys): readonly string[] | null {
	if (!model.operations.list?.filter) return null;
	return [model.primaryKey, ...uniqueKeys(model.key)].find((names) => names.length > 0 && names.every((name) =>
		filled.includes(name) && model.columns.find((column) => column.name === name)?.filter)) ?? null;
}

const updatable = (model: TableModel, filled: readonly string[], key: readonly string[] | null) =>
	model.columns.filter((column) => column.write.update && !column.isPrimaryKey && filled.includes(column.name) && !key?.includes(column.name))
		.map((column) => column.name);

export interface WorkbookWriteInput {
	sheets: readonly SheetMatch[];
	/** The tables of the sheets and the tables they link to. */
	models: ReadonlyMap<string, TableModel>;
	meta: MetaQuery | undefined;
	/** The joins inferred from the sheets alone. Default: inferred here. */
	inference?: WorkbookImportPlan;
}

export function planWorkbookWrite(input: WorkbookWriteInput): WorkbookWritePlan {
	const { sheets: matches, models, meta } = input;
	const inference = input.inference ?? planWorkbookImport(matches.map(({ sheet }) => ({ name: sheet.name, csv: sheet.table })));
	const uniqueKeys = uniqueKeysIn(meta);
	// Without the primary key: a sheet that names a parent rarely does it by id.
	const uniqueColumnsOf = (tableKey: string) => uniqueKeys(tableKey).flatMap((names) =>
		names.length === 1 && !models.get(tableKey)?.primaryKey.includes(names[0]!) ? names : []);
	const problems: string[] = [];
	const sheetOfTable = new Map<string, WorkbookSheet>();
	const matchOfTable = new Map<string, SheetMatch>();
	for (const match of matches) {
		const { sheet, tableKey } = match;
		const model = tableKey ? models.get(tableKey) : null;
		if (!tableKey) problems.push(`No table is named after the sheet ${sheet.name}.`);
		else if (!model) problems.push(`The table of the sheet ${sheet.name} could not be loaded.`);
		else if (!model.operations.create || !model.primaryKey.length) problems.push(`New records of ${model.name} cannot be imported.`);
		else if (sheetOfTable.has(tableKey)) problems.push(`More than one sheet fills ${model.name}.`);
		else {
			sheetOfTable.set(tableKey, sheet);
			matchOfTable.set(tableKey, match);
		}
	}

	/** The parent column a child column was inferred to join, from the sheets alone. */
	const inferredColumn = (child: string, index: number, parent: string): string | null => {
		const childSheet = sheetOfTable.get(child)?.name;
		const parentSheet = sheetOfTable.get(parent)?.name;
		const from = inference.mappings.find((mapping) => mapping.sheetName === childSheet);
		const to = inference.mappings.find((mapping) => mapping.sheetName === parentSheet);
		if (!from || !to) return null;
		const edge = inference.foreignKeys.find((candidate) => candidate.fromTable === from.targetTable
			&& candidate.toTable === to.targetTable && from.choice.mapping.indexOf(candidate.fromColumn) === index);
		const header = edge && sheetOfTable.get(parent)?.table.header[to.choice.mapping.indexOf(edge.toColumn)];
		return models.get(parent)?.columns.find((column) => header !== undefined && squash(column.name) === squash(header))?.name ?? null;
	};

	const mappings: SheetTableMapping[] = [];
	const foreignKeys: ForeignKeyEdge[] = [];
	const parents = new Map<string, TableModel>();
	const sheets: { sheet: string; table: string; ignored: string[] }[] = [];
	const referenced = new Map<string, ReferencedColumn[]>();
	const columnTargets = new Map<string, Map<number, { name: string; column: ColumnModel }>>();
	const extractions: ParentExtractionRule[] = [];
	/** Child table -> the key and column positions of each parent its sheet is split into. */
	const splitCells = new Map<string, { parent: TableModel; key: readonly number[]; all: readonly number[] }[]>();
	const tables = new Map<string, WorkbookTableWrite>();
	const headers = new Map<string, Map<string, string>>();
	/** The references that look a parent up by a column which several parents may share. */
	const lookups: ForeignKeyEdge[] = [];

	for (const [key, sheet] of sheetOfTable) {
		const model = models.get(key)!;
		const { header } = sheet.table;
		const targets = importTargets(model).filter((target) => target.kind === 'column');
		const { mapping, splits = [] } = matchOfTable.get(key)!;
		const mapped: (string | null)[] = (mapping ?? matchHeaders(header, targets))
			.map((target) => target?.startsWith('column:') ? target.slice('column:'.length) : null);
		const links = new Set<string>();
		const splitFields: ImportField[] = [];
		const parentColumns = new Map<string, ColumnModel>();
		const split = new Set<string>();
		const extracted = new Set<number>();

		for (const rule of splits) {
			const relation = model.relations.find((candidate) => candidate.fieldName === rule.relation);
			const parent = relation?.targetKey ? models.get(relation.targetKey) : undefined;
			const problem = split.has(rule.relation) ? `${rule.relation} is split more than once.` : splitProblem(model, models, rule);
			if (problem || !relation || !parent) {
				problems.push(`${sheet.name}: ${problem}`);
				continue;
			}
			if (sheetOfTable.has(parent.key)) {
				problems.push(`${sheet.name}: ${parent.name} has a sheet of its own, ${sheetOfTable.get(parent.key)!.name}.`);
				continue;
			}
			split.add(rule.relation);
			const { local, remote } = relation.keys[0]!;
			mapped.forEach((name, index) => { if (name === local) mapped[index] = null; });
			// The key cells of a row name its parent; execution puts the parent's id in the foreign key instead.
			const pairs = rule.key.map((name) => {
				const index = header.indexOf(rule.columns[name]!);
				const field = `${relation.fieldName}.${name}`;
				const column = parent.columns.find((candidate) => candidate.name === name)!;
				if (mapped[index]) problems.push(`${sheet.name}: ${fileColumnName(header, index)} fills both ${mapped[index]} and ${parent.name} ${name}. Choose one of them.`);
				if (index >= 0) mapped[index] = field;
				parentColumns.set(field, column);
				splitFields.push({ name: field, label: field, kind: fieldKind(column), required: false });
				return { fromColumn: field, toColumn: name };
			});
			links.add(local);
			foreignKeys.push({
				fromTable: key, toTable: parent.key, ...pairs[0]!, ...(pairs.length > 1 && { compositeColumns: pairs }), idColumn: local,
			});
			if (parent.primaryKey.length !== 1 || parent.primaryKey[0] !== remote) {
				referenced.set(key, [...referenced.get(key) ?? [], { column: local, parent: parent.key, remote }]);
			}
			extractions.push({
				sourceSheet: sheet.name, targetTable: parent.key, naturalKeyColumns: [...rule.key], columns: { ...rule.columns },
				conflictPolicy: rule.conflicts ?? 'error', mergePartialValues: true, dateOrder: 'mdy',
			});
			const all = Object.values(rule.columns).map((name) => header.indexOf(name));
			all.forEach((index) => extracted.add(index));
			splitCells.set(key, [...splitCells.get(key) ?? [], { parent, key: rule.key.map((name) => header.indexOf(rule.columns[name]!)), all }]);
			const filled = [...new Set([...Object.keys(rule.columns), ...tables.get(parent.key)?.updateColumns ?? []])];
			tables.set(parent.key, { matchKey: [...rule.key], updateColumns: updatable(parent, filled, rule.key), extracted: true });
		}

		for (const relation of model.relations) {
			if (split.has(relation.fieldName)) continue;
			if (relation.kind !== 'belongsTo' || !relation.editable || !relation.targetKey || relation.targetKey === key) continue;
			const parent = models.get(relation.targetKey);
			if (!parent) continue;
			const reference = (mapping ? [false, true] : [null]).reduce<Reference | null>((found, renamed) => found ?? referenceOf(
				model, mapping && renamed !== null ? headerFor(model, header, mapping, relation, renamed) : header,
				mapped, relation, parent, sheetOfTable.get(parent.key)?.table ?? null,
				(index) => sheet.table.records.flatMap<string>((record) => record.fields[index]?.trim() || []),
				uniqueColumnsOf(parent.key), (index) => inferredColumn(key, index, parent.key)), null);
			if (!reference) {
				const chosen = mapping?.findIndex((target, index) => target === `relation:${relation.fieldName}` && sheet.table.records.some(({ fields }) => fields[index]?.trim())) ?? -1;
				if (chosen >= 0) problems.push(`${sheet.name}: ${fileColumnName(header, chosen)} cannot link a ${parent.name} here. Give ${relation.keys.map(({ local }) => local).join(' and ')} a column each, or do not import it.`);
				continue;
			}
			for (const [index, column] of reference.columns) {
				mapped.forEach((name, position) => { if (name === column) mapped[position] = null; });
				mapped[index] = column;
			}
			// A sheet that holds the referenced values keeps them, parsed like any other column.
			if (reference.columns.size === 1 && reference.edge.idColumn !== null) links.add(reference.edge.fromColumn);
			if (reference.referenced) referenced.set(key, [...referenced.get(key) ?? [], reference.referenced]);
			foreignKeys.push(reference.edge);
			// The database permits one parent per referenced or unique key, so those cannot be ambiguous.
			const { toColumn } = reference.edge;
			if (relation.keys.length === 1 && toColumn !== relation.keys[0]!.remote
				&& !(parent.primaryKey.length === 1 && parent.primaryKey[0] === toColumn)
				&& !uniqueColumnsOf(parent.key).includes(toColumn)) lookups.push(reference.edge);
			if (!sheetOfTable.has(parent.key)) parents.set(parent.key, parent);
		}

		columnTargets.set(sheet.name, new Map(mapped.flatMap((name, index) => {
			const column = name && !links.has(name) ? parentColumns.get(name) ?? model.columns.find((candidate) => candidate.name === name) : undefined;
			return name && column ? [[index, { name, column }] as const] : [];
		})));
		// A reference to a non-primary column holds the parent's id until it is written, so it finds nothing.
		const filled = [...mapped.flatMap((name) => name && !parentColumns.has(name) ? [name] : []), ...links];
		const indirect = new Set(referenced.get(key)?.map(({ column }) => column));
		const matchKey = matchKeyOf(model, filled.filter((name) => !indirect.has(name)), uniqueKeys);
		tables.set(key, { matchKey, updateColumns: updatable(model, filled, matchKey), extracted: false });
		headers.set(key, new Map(mapped.flatMap((name, index) => name ? [[name, fileColumnName(header, index)] as const] : [])));
		sheets.push({ sheet: sheet.name, table: model.name, ignored: header.flatMap((_, index) => mapped[index] || extracted.has(index) ? [] : [fileColumnName(header, index)]) });
		mappings.push({ sheetName: sheet.name, targetTable: key, table: importTable(model, links, splitFields), choice: { table: key, mapping: mapped, dateOrder: 'mdy' } });
	}

	const extractedTables = new Set(extractions.map((rule) => rule.targetTable));
	const parentTables = [...parents.values()].filter((model) => !extractedTables.has(model.key)).map((model) => importTable(model));
	const plan = planNormalizedImport({
		sheets: [...sheetOfTable.values()].map(({ name, table }) => ({ name, csv: table })),
		mappings, foreignKeys, extractions,
		tables: [...parentTables, ...[...extractedTables].map((name) => importTable(models.get(name)!))],
	});
	settleSplitRows(plan, sheetOfTable, splitCells);

	// The same checks and value rules as the import of one table.
	for (const stage of plan.stages) {
		for (const row of stage.rows) {
			if (extractedTables.has(stage.targetTable)) {
				// A parent merges the cells of several rows, so its values are checked instead of one row's cells.
				for (const column of models.get(stage.targetTable)!.columns) {
					const text = Object.hasOwn(row.values, column.name) ? String(row.values[column.name]) : '';
					if (text.trim() === '') continue;
					const parsed = parseColumnInput(column, text, { fromText: true, creating: true });
					if (parsed.ok === false) row.problems.push({ row: row.row, column: column.name, columnIndex: -1, value: text, reason: parsed.reason });
					else row.values[column.name] = parsed.value;
				}
				continue;
			}
			for (const [columnIndex, { name, column }] of columnTargets.get(row.sourceSheet) ?? []) {
				const text = row.cells[columnIndex] ?? '';
				if (text.trim() === '' || row.problems.some((problem) => problem.columnIndex === columnIndex)) continue;
				const parsed = parseColumnInput(column, text, { fromText: true, creating: true });
				if (parsed.ok === false) row.problems.push({ row: row.row, column: column.name, columnIndex, value: text, reason: parsed.reason });
				else row.values[name] = parsed.value;
			}
		}
	}

	// Execution would link a value that several parent rows hold to whichever was written last.
	for (const { fromTable, toTable, fromColumn, toColumn } of lookups) {
		const parent = plan.stages.find((stage) => stage.targetTable === toTable);
		const child = plan.stages.find((stage) => stage.targetTable === fromTable);
		if (!parent || !child) continue;
		const kind = parent.table.fields.find((field) => field.name === toColumn)?.kind;
		const keyOf = (cell: unknown) => {
			const value = String(cell ?? '').trim();
			return kind === 'uuid' ? value.toLowerCase() : value;
		};
		const seen = new Set<string>();
		// The shared values, with the sheet that holds them: an extracted parent has none of its own.
		const shared = new Map<string, string>();
		for (const row of parent.rows) {
			const key = keyOf(row.values[toColumn]);
			if (key && seen.has(key)) shared.set(key, row.sourceSheet);
			else if (key) seen.add(key);
		}
		for (const row of child.rows) {
			const sharedIn = shared.get(keyOf(row.values[fromColumn]));
			if (sharedIn === undefined) continue;
			const value = String(row.values[fromColumn]);
			row.problems.push({
				row: row.row, column: fromColumn, columnIndex: -1, value,
				reason: `More than one ${models.get(toTable)!.name} in ${sharedIn} has ${toColumn} “${value}”.`,
			});
		}
	}

	for (const issue of plan.issues) {
		const label = [issue.sheetName, issue.kind.startsWith('extraction') && models.get(issue.targetTable!)?.name].filter(Boolean).join(', ');
		if (issue.kind === 'extraction_conflict') problems.push(`${label}, row ${issue.row}: ${issue.reason}`);
		else if (issue.kind === 'cycle' || issue.kind === 'mapping' || (issue.kind === 'extraction' && issue.row === undefined)) {
			problems.push(label ? `${label}: ${issue.reason}` : issue.reason);
		}
	}
	return { plan, sources: [...sheetOfTable.values()], models, tables, parentTables, sheets, headers, referenced, problems };
}

/**
 * A row may have no parent at all, which the planner reports as a parent without
 * a key. Only a row that describes a parent without naming it is a problem, and
 * it is the row's own.
 */
function settleSplitRows(
	plan: NormalizedImportPlan,
	sheetOfTable: ReadonlyMap<string, WorkbookSheet>,
	splitCells: ReadonlyMap<string, readonly { parent: TableModel; key: readonly number[]; all: readonly number[] }[]>,
): void {
	const present = (text: string | undefined) => Boolean(text?.trim());
	const keyless = new Set<string>();
	const id = (sheet: string | undefined, table: string | undefined, row: number | undefined, header: string | undefined) =>
		JSON.stringify([sheet, table, row, header]);
	for (const [child, splits] of splitCells) {
		const sheet = sheetOfTable.get(child)!;
		const rows = new Map(plan.stages.find((stage) => stage.targetTable === child)?.rows.map((row) => [row.row, row]));
		for (const { row, fields } of sheet.table.records) {
			for (const { parent, key, all } of splits) {
				const missing = key.find((index) => !present(fields[index]));
				if (missing === undefined) continue;
				all.forEach((index) => keyless.add(id(sheet.name, parent.key, row, sheet.table.header[index])));
				if (!all.some((index) => present(fields[index]))) continue;
				rows.get(row)?.problems.push({
					row, column: fileColumnName(sheet.table.header, missing), columnIndex: missing, value: '',
					reason: `This row describes a ${parent.name}, but does not say which one.`,
				});
			}
		}
	}
	plan.issues = plan.issues.filter((issue) => !(issue.kind === 'extraction' && issue.row !== undefined)
		&& !(issue.kind === 'row' && keyless.has(id(issue.sheetName, issue.targetTable, issue.row, issue.column))));
}
