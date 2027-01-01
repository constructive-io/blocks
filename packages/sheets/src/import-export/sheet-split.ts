// A sheet that repeats the fields of a linked record on every row ("Customer
// email", "Customer name") holds two tables. A split says which columns of the
// sheet belong to the parent record of a belongsTo relation, and which of them
// identify it; planning takes each parent out once and links the rows to it.

import { tableKeyOf, type ColumnModel, type MetaQuery, type RelationModel, type TableModel } from '@constructive-io/data';
import { squash } from '@constructive-io/tabular-import';

import { relationLabelIn } from '../cell-types/field-label';
import type { DelimitedTable } from './delimited-text';
import { importTargets, matchHeaders, type ImportMapping } from './import-targets';

/** When rows give one parent different values: refuse the sheet, or keep the first or the last value. */
export type SplitConflicts = 'error' | 'first' | 'last';

export interface SheetSplit {
	/** `RelationModel.fieldName` of the belongsTo relation the parent fills. */
	relation: string;
	/** Parent column -> the header of the sheet column that holds it. */
	columns: Readonly<Record<string, string>>;
	/** The parent columns that identify one parent record. */
	key: readonly string[];
	/** Default 'error'. */
	conflicts?: SplitConflicts;
}

/** The sets of columns that hold each record of a table at most once: its primary key, then its unique constraints. */
export type UniqueKeys = (tableKey: string) => readonly (readonly string[])[];

export function uniqueKeysIn(meta: MetaQuery | undefined): UniqueKeys {
	return (key) => {
		const table = meta?._meta?.tables?.find((candidate) => candidate && tableKeyOf(candidate) === key);
		return [...table?.primaryKeyConstraints ?? [], ...table?.uniqueConstraints ?? []].flatMap((constraint) => {
			const names = constraint?.fields?.flatMap<string>((field) => field?.name ?? []) ?? [];
			return names.length > 0 && names.length === constraint?.fields?.length ? [names] : [];
		});
	};
}

/** The parent columns a sheet can fill. */
export function splitColumns(parent: TableModel): ColumnModel[] {
	return importTargets(parent).flatMap((target) => target.kind === 'column' ? [target.column] : []);
}

const canIdentify = (parent: TableModel, name: string) => Boolean(parent.columns.find((column) => column.name === name)?.filter);

/** The relations of a table whose parent records can be looked up and created. */
export function splittableRelations(
	child: TableModel,
	models: ReadonlyMap<string, TableModel>,
): { relation: RelationModel; parent: TableModel }[] {
	return child.relations.flatMap((relation) => {
		const parent = relation.targetKey ? models.get(relation.targetKey) : undefined;
		return parent && relation.kind === 'belongsTo' && relation.editable && relation.keys.length === 1 && parent.key !== child.key
			&& parent.primaryKey.length > 0 && parent.operations.create && parent.operations.list?.filter
			? [{ relation, parent }] : [];
	});
}

/** The columns that identify a parent: a unique key the sheet holds, else a label, else nothing. */
export function defaultSplitKey(parent: TableModel, columns: readonly string[], uniqueKeys: UniqueKeys): string[] {
	const usable = (names: readonly string[]) => names.every((name) => columns.includes(name) && canIdentify(parent, name));
	const unique = [parent.primaryKey, ...uniqueKeys(parent.key)].find((names) => names.length > 0 && usable(names));
	if (unique) return [...unique];
	const label = parent.display.fields.find((name) => usable([name]));
	return label ? [label] : [];
}

/**
 * The parents a sheet repeats: relations for which it has at least two parent
 * columns, every required one and a key. A header names a parent column as the
 * relation followed by the column, or as the parent table followed by the column
 * when only one relation leads there.
 */
export function detectSplits(
	child: TableModel,
	models: ReadonlyMap<string, TableModel>,
	table: DelimitedTable,
	uniqueKeys: UniqueKeys,
	options: { mapping?: ImportMapping; ownSheets?: ReadonlySet<string> } = {},
): SheetSplit[] {
	const targets = importTargets(child);
	const mapping = options.mapping ?? matchHeaders(table.header, targets);
	const relations = splittableRelations(child, models);
	const taken = new Set<number>();
	return relations.flatMap(({ relation, parent }) => {
		if (options.ownSheets?.has(parent.key)) return [];
		const { local, remote } = relation.keys[0]!;
		const prefixes = [relation.fieldName, relationLabelIn(child, relation)];
		if (relations.filter((other) => other.parent.key === parent.key).length === 1) prefixes.push(parent.name);
		const columns: Record<string, string> = {};
		const used: number[] = [];
		for (const column of splitColumns(parent)) {
			const names = new Set(prefixes.map((prefix) => squash(`${prefix} ${column.name}`)));
			const index = table.header.findIndex((cell, position) => !taken.has(position) && !used.includes(position)
				&& (mapping[position] == null
					? names.has(squash(cell))
					// The foreign-key column of the child holds the referenced column of the parent.
					: column.name === remote && mapping[position] === `column:${local}`));
			if (index < 0) continue;
			columns[column.name] = table.header[index]!;
			used.push(index);
		}
		const names = Object.keys(columns);
		const complete = splitColumns(parent).every((column) => !column.write.requiredOnCreate || names.includes(column.name));
		const key = defaultSplitKey(parent, names, uniqueKeys);
		if (names.length < 2 || !complete || key.length === 0) return [];
		used.forEach((index) => taken.add(index));
		return [{ relation: relation.fieldName, columns, key }];
	});
}

/** Why a split cannot be planned, or null. */
export function splitProblem(child: TableModel, models: ReadonlyMap<string, TableModel>, split: SheetSplit): string | null {
	const found = splittableRelations(child, models).find(({ relation }) => relation.fieldName === split.relation);
	if (!found) return `${split.relation} of ${child.name} cannot be filled from a sheet.`;
	const { parent } = found;
	const writable = new Set(splitColumns(parent).map((column) => column.name));
	const refused = Object.keys(split.columns).find((name) => !writable.has(name));
	if (refused) return `${refused} of ${parent.name} cannot be set from a file.`;
	if (split.key.length === 0) return `Choose the column that identifies each ${parent.name}.`;
	const unusable = split.key.find((name) => !Object.hasOwn(split.columns, name) || !canIdentify(parent, name));
	return unusable ? `${parent.name} cannot be identified by ${unusable}.` : null;
}
