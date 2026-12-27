// What a multi-sheet workbook would write: the tables its sheets are named
// after, their parents, and the parent-first plan.

import { useMemo } from 'react';

import { tableKeyOf, type MetaQuery, type TableModel } from '@constructive-io/data';
import type { WorkbookImportPlan } from '@constructive-io/tabular-import';

import { useTableModels } from '../hooks/use-table-model';
import { matchSheets, parentKeysOf, planWorkbookWrite, type WorkbookSheet, type WorkbookWritePlan } from './workbook-import';

export interface WorkbookWrite {
	/** Null while the tables load, or when the workbook cannot be written. */
	plan: (WorkbookWritePlan & { models: ReadonlyMap<string, TableModel> }) | null;
	loading: boolean;
}

export function useWorkbookWrite(
	sheets: readonly WorkbookSheet[],
	inference: WorkbookImportPlan | null,
	meta: MetaQuery | undefined,
): WorkbookWrite {
	const matches = useMemo(() => matchSheets(sheets, meta), [meta, sheets]);
	const keys = useMemo(() => [...new Set(matches.flatMap<string>(({ tableKey }) => tableKey ?? []))], [matches]);
	const matched = useTableModels(keys);
	const parentKeys = useMemo(
		() => [...new Set([...matched.models.values()].flatMap(parentKeysOf))].filter((key) => !keys.includes(key)),
		[keys, matched.models],
	);
	const parents = useTableModels(parentKeys);
	const models = useMemo(() => new Map([...matched.models, ...parents.models]), [matched.models, parents.models]);
	const loading = sheets.length > 0 && (!meta || matched.isLoading || parents.isLoading);

	const plan = useMemo(() => {
		if (loading || !inference || inference.previewOnly || sheets.length < 2) return null;
		const uniqueColumnsOf = (key: string) => {
			const table = meta?._meta?.tables?.find((table) => table && tableKeyOf(table) === key);
			return table?.uniqueConstraints?.flatMap((constraint) =>
				constraint?.fields?.length === 1 && constraint.fields[0] ? [constraint.fields[0].name] : []) ?? [];
		};
		return { ...planWorkbookWrite(matches, models, inference, uniqueColumnsOf), models };
	}, [inference, loading, matches, meta, models, sheets.length]);

	return { plan, loading };
}
