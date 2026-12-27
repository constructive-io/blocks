// Turn the sheets of a workbook into a write plan against the real tables. A
// sheet fills the table it is named after; a column fills a field or names the
// parent record of a belongsTo relation, which execution resolves to its key.

import { tableKeyOf, type ColumnModel, type MetaQuery, type RelationModel, type TableModel } from '@constructive-io/data';
import {
	planNormalizedImport, squash,
	type ForeignKeyEdge, type ImportField, type ImportTable, type NormalizedImportPlan, type SheetTableMapping,
	type WorkbookImportPlan,
} from '@constructive-io/tabular-import';

import { parseColumnInput } from '../cell-types/column-value';
import { relationLabelIn } from '../cell-types/field-label';
import type { DelimitedTable } from './delimited-text';
import { fileColumnName } from './import-plan';
import { importTargets, matchHeaders } from './import-targets';

export interface WorkbookSheet {
	name: string;
	table: DelimitedTable;
}

export interface SheetMatch {
	sheet: WorkbookSheet;
	/** `TableModel.key` of the table the sheet is named after, or null. */
	tableKey: string | null;
}

export interface WorkbookWritePlan {
	plan: NormalizedImportPlan;
	/** Metadata of parents that only exist in the database. */
	parentTables: ImportTable[];
	sheets: readonly { sheet: string; table: string; ignored: readonly string[] }[];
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

/** The table each sheet is named after, by its type name or its list name. */
export function matchSheets(sheets: readonly WorkbookSheet[], meta: MetaQuery | undefined): SheetMatch[] {
	return sheets.map((sheet) => {
		const wanted = squash(sheet.name);
		const matches = (meta?._meta?.tables ?? []).filter((table) =>
			table && (squash(table.name) === wanted || squash(table.query?.all ?? '') === wanted));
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

function importTable(model: TableModel, links: ReadonlySet<string> = new Set()): ImportTable {
	return {
		name: model.key,
		label: model.name,
		ownerFields: [],
		fields: model.columns.filter((column) => column.readable || column.write.create).map((column) => ({
			name: column.name,
			label: column.name,
			kind: links.has(column.name) ? 'link' : fieldKind(column),
			required: column.write.requiredOnCreate,
			primaryKey: model.primaryKey.includes(column.name),
		})),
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

export function planWorkbookWrite(
	matches: readonly SheetMatch[],
	models: ReadonlyMap<string, TableModel>,
	inference: WorkbookImportPlan,
	uniqueColumnsOf: (tableKey: string) => readonly string[],
): WorkbookWritePlan {
	const problems: string[] = [];
	const sheetOfTable = new Map<string, WorkbookSheet>();
	for (const { sheet, tableKey } of matches) {
		const model = tableKey ? models.get(tableKey) : null;
		if (!tableKey) problems.push(`No table is named after the sheet ${sheet.name}.`);
		else if (!model) problems.push(`The table of the sheet ${sheet.name} could not be loaded.`);
		else if (!model.operations.create || !model.primaryKey.length) problems.push(`New records of ${model.name} cannot be imported.`);
		else if (sheetOfTable.has(tableKey)) problems.push(`More than one sheet fills ${model.name}.`);
		else sheetOfTable.set(tableKey, sheet);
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
	const columnTargets = new Map<string, Map<number, ColumnModel>>();

	for (const [key, sheet] of sheetOfTable) {
		const model = models.get(key)!;
		const { header } = sheet.table;
		const targets = importTargets(model).filter((target) => target.kind === 'column');
		const mapped: (string | null)[] = matchHeaders(header, targets).map((target) => target?.slice('column:'.length) ?? null);
		const links = new Set<string>();

		for (const relation of model.relations) {
			if (relation.kind !== 'belongsTo' || !relation.editable || !relation.targetKey || relation.targetKey === key) continue;
			const parent = models.get(relation.targetKey);
			if (!parent) continue;
			const reference = referenceOf(model, header, mapped, relation, parent, sheetOfTable.get(parent.key)?.table ?? null,
				(index) => sheet.table.records.flatMap<string>((record) => record.fields[index]?.trim() || []),
				uniqueColumnsOf(parent.key), (index) => inferredColumn(key, index, parent.key));
			if (!reference) continue;
			for (const [index, column] of reference.columns) {
				mapped.forEach((name, position) => { if (name === column) mapped[position] = null; });
				mapped[index] = column;
			}
			// A sheet that holds the referenced values keeps them, parsed like any other column.
			if (reference.columns.size === 1 && reference.edge.idColumn !== null) links.add(reference.edge.fromColumn);
			if (reference.referenced) referenced.set(key, [...referenced.get(key) ?? [], reference.referenced]);
			foreignKeys.push(reference.edge);
			if (!sheetOfTable.has(parent.key)) parents.set(parent.key, parent);
		}

		columnTargets.set(sheet.name, new Map(mapped.flatMap((name, index) => {
			const column = name && !links.has(name) ? model.columns.find((candidate) => candidate.name === name) : undefined;
			return column ? [[index, column] as const] : [];
		})));
		sheets.push({ sheet: sheet.name, table: model.name, ignored: header.flatMap((_, index) => mapped[index] ? [] : [fileColumnName(header, index)]) });
		mappings.push({ sheetName: sheet.name, targetTable: key, table: importTable(model, links), choice: { table: key, mapping: mapped, dateOrder: 'mdy' } });
	}

	const parentTables = [...parents.values()].map((model) => importTable(model));
	const plan = planNormalizedImport({
		sheets: [...sheetOfTable.values()].map(({ name, table }) => ({ name, csv: table })),
		mappings, foreignKeys, tables: parentTables,
	});

	// The same checks and value rules as the import of one table.
	for (const stage of plan.stages) {
		for (const row of stage.rows) {
			for (const [columnIndex, column] of columnTargets.get(row.sourceSheet) ?? []) {
				const text = row.cells[columnIndex] ?? '';
				if (text.trim() === '' || row.problems.some((problem) => problem.columnIndex === columnIndex)) continue;
				const parsed = parseColumnInput(column, text, { fromText: true, creating: true });
				if (parsed.ok === false) row.problems.push({ row: row.row, column: column.name, columnIndex, value: text, reason: parsed.reason });
				else row.values[column.name] = parsed.value;
			}
		}
	}

	// Execution would link a value that several parent rows hold to whichever was written last.
	for (const { fromTable, toTable, fromColumn, toColumn, compositeColumns } of plan.foreignKeys) {
		const parent = plan.stages.find((stage) => stage.targetTable === toTable);
		const child = plan.stages.find((stage) => stage.targetTable === fromTable);
		if (!parent || !child) continue;
		const pairs = compositeColumns ?? [{ fromColumn, toColumn }];
		const keyOf = (values: Readonly<Record<string, unknown>>, columns: readonly string[]) => {
			const cells = columns.map((column) => {
				const value = String(values[column] ?? '').trim();
				return parent.table.fields.find((field) => field.name === column)?.kind === 'uuid' ? value.toLowerCase() : value;
			});
			return cells.every(Boolean) ? JSON.stringify(cells) : null;
		};
		const seen = new Set<string>();
		const shared = new Set<string>();
		for (const row of parent.rows) {
			const key = keyOf(row.values, pairs.map((pair) => pair.toColumn));
			if (key !== null) (seen.has(key) ? shared : seen).add(key);
		}
		for (const row of child.rows) {
			// The child's values under the parent's column names.
			const referenced = Object.fromEntries(pairs.map((pair) => [pair.toColumn, row.values[pair.fromColumn]]));
			const key = keyOf(referenced, pairs.map((pair) => pair.toColumn));
			if (key === null || !shared.has(key)) continue;
			const value = Object.values(referenced).join(', ');
			row.problems.push({
				row: row.row, column: pairs[0]!.fromColumn, columnIndex: -1, value,
				reason: `More than one ${models.get(toTable)!.name} in ${sheetOfTable.get(toTable)!.name} has ${pairs.map((pair) => pair.toColumn).join(', ')} “${value}”.`,
			});
		}
	}

	for (const issue of plan.issues) {
		if (issue.kind === 'cycle' || issue.kind === 'mapping') {
			problems.push(issue.sheetName ? `${issue.sheetName}: ${issue.reason}` : issue.reason);
		}
	}
	return { plan, parentTables, sheets, referenced, problems };
}
