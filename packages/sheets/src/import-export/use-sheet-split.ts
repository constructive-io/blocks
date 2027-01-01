// Filling linked tables from the columns of one sheet: which columns belong to
// which parent record, as the sheet suggests them and as the user changes them,
// and the plan that writes the parents and the rows.

import { useCallback, useMemo, useState } from 'react';

import type { MetaQuery, TableModel } from '@constructive-io/data';

import { fieldLabel, relationLabelIn } from '../cell-types/field-label';
import { useTableModels } from '../hooks/use-table-model';
import type { ImportMapping } from './import-targets';
import { sheetNameOf, type ImportSource } from './read-source';
import { defaultSplitKey, detectSplits, splitColumns, splittableRelations, uniqueKeysIn, type SheetSplit, type SplitConflicts } from './sheet-split';
import { parentKeysOf, planWorkbookWrite, type WorkbookWritePlan } from './workbook-import';

export interface SplitParent {
	split: SheetSplit;
	/** The relation, as the form names it. */
	label: string;
	table: string;
	/** Parent records the sheet holds. */
	records: number;
}

export interface SheetSplitFlow {
	/** Whether the table links to tables a sheet can fill. */
	available: boolean;
	loading: boolean;
	enabled: boolean;
	setEnabled: (enabled: boolean) => void;
	/** The parent columns a file column can fill, for the mapping. */
	targets: readonly { key: string; label: string }[];
	/** The parent column each file column fills, or null. */
	targetOf: (columnIndex: number) => string | null;
	/** Give a file column to a parent column, or take it from every parent. */
	assign: (columnIndex: number, targetKey: string | null) => void;
	parents: readonly SplitParent[];
	setKey: (relation: string, column: string) => void;
	setConflicts: (relation: string, conflicts: SplitConflicts) => void;
	/** Null while it is off or loading. */
	plan: WorkbookWritePlan | null;
	reset: () => void;
}

const PREFIX = 'parent:';
export const isSplitTarget = (key: string | null) => Boolean(key?.startsWith(PREFIX));
const targetKey = (relation: string, column: string) => `${PREFIX}${relation}:${column}`;

export function useSheetSplit(
	model: TableModel | null,
	source: ImportSource | null,
	mapping: ImportMapping,
	meta: MetaQuery | undefined,
): SheetSplitFlow {
	const parentKeys = useMemo(() => (model && source ? [...new Set(parentKeysOf(model))] : []), [model, source]);
	const { models: parents, isLoading } = useTableModels(parentKeys);
	const [enabled, setEnabled] = useState(false);
	const [edited, setEdited] = useState<readonly SheetSplit[] | null>(null);
	const models = useMemo(() => new Map([...parents, ...(model ? [[model.key, model] as const] : [])]), [model, parents]);
	const uniqueKeys = useMemo(() => uniqueKeysIn(meta), [meta]);
	const relations = useMemo(() => (model ? splittableRelations(model, models) : []), [model, models]);
	const detected = useMemo(
		() => (model && source ? detectSplits(model, models, source.table, uniqueKeys, { mapping }) : []),
		[mapping, model, models, source, uniqueKeys],
	);
	const splits = edited ?? detected;
	const header = source?.table.header;

	const targets = useMemo(() => relations.flatMap(({ relation, parent }) => splitColumns(parent).map((column) => ({
		key: targetKey(relation.fieldName, column.name),
		label: `${relationLabelIn(model!, relation)} › ${fieldLabel(column.name)}`,
	}))), [model, relations]);

	const targetOf = useCallback((columnIndex: number) => {
		const name = header?.[columnIndex];
		for (const { relation, columns } of splits) {
			const column = Object.keys(columns).find((candidate) => columns[candidate] === name);
			if (column) return targetKey(relation, column);
		}
		return null;
	}, [header, splits]);

	const assign = useCallback((columnIndex: number, target: string | null) => {
		const name = header?.[columnIndex];
		if (name === undefined) return;
		const [, wanted, ...rest] = target?.split(':') ?? [];
		const column = rest.join(':');
		setEdited(relations.flatMap<SheetSplit>(({ relation, parent }) => {
			const current = splits.find((split) => split.relation === relation.fieldName);
			const columns = Object.fromEntries(Object.entries(current?.columns ?? {}).filter(([, held]) => held !== name));
			if (wanted === relation.fieldName) columns[column] = name;
			const names = Object.keys(columns);
			if (names.length === 0) return [];
			const kept = current?.key.length && current.key.every((part) => names.includes(part));
			return [{ ...current, relation: relation.fieldName, columns, key: kept ? current.key : defaultSplitKey(parent, names, uniqueKeys) }];
		}));
	}, [header, relations, splits, uniqueKeys]);

	const change = useCallback((relation: string, next: Partial<SheetSplit>) =>
		setEdited(splits.map((split) => split.relation === relation ? { ...split, ...next } : split)), [splits]);

	const plan = useMemo(() => {
		if (!enabled || isLoading || !model || !source || splits.length === 0) return null;
		const sheet = { name: sheetNameOf(source.name), table: source.table };
		return planWorkbookWrite({ sheets: [{ sheet, tableKey: model.key, mapping, splits }], models, meta });
	}, [enabled, isLoading, mapping, meta, model, models, source, splits]);

	const shown = useMemo(() => splits.flatMap((split): SplitParent[] => {
		const found = relations.find(({ relation }) => relation.fieldName === split.relation);
		if (!found) return [];
		const records = plan?.plan.stages.find((stage) => stage.targetTable === found.parent.key)?.rows.length ?? 0;
		return [{ split, label: relationLabelIn(model!, found.relation), table: found.parent.name, records }];
	}), [model, plan, relations, splits]);

	return {
		available: relations.length > 0,
		loading: isLoading,
		enabled,
		setEnabled,
		targets,
		targetOf,
		assign,
		parents: shown,
		setKey: useCallback((relation, column) => change(relation, { key: [column] }), [change]),
		setConflicts: useCallback((relation, conflicts) => change(relation, { conflicts }), [change]),
		plan,
		reset: useCallback(() => {
			setEnabled(false);
			setEdited(null);
		}, []),
	};
}
