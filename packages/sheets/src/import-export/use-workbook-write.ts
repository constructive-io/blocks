// What a multi-sheet workbook would write: the tables its sheets are named
// after, their parents, and the parent-first plan.

import { useMemo } from 'react';

import type { MetaQuery } from '@constructive-io/data';
import type { WorkbookImportPlan } from '@constructive-io/tabular-import';

import { useTableModels } from '../hooks/use-table-model';
import { matchSheets, parentKeysOf, planWorkbookWrite, type WorkbookSheet, type WorkbookWritePlan } from './workbook-import';
import { withDetectedSplits } from './workbook-run';

export interface WorkbookWrite {
	/** Null while the tables load, or when the workbook cannot be written. */
	plan: WorkbookWritePlan | null;
	/** The parent tables that the sheets repeat, by name, per sheet. */
	repeated: readonly { sheet: string; parents: readonly string[] }[];
	loading: boolean;
}

export function useWorkbookWrite(
	sheets: readonly WorkbookSheet[],
	inference: WorkbookImportPlan | null,
	meta: MetaQuery | undefined,
	splitRepeated: boolean,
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

	const writable = !loading && inference !== null && !inference.previewOnly && sheets.length > 1;
	const split = useMemo(() => writable ? withDetectedSplits(matches, models, meta) : [], [matches, meta, models, writable]);
	const repeated = useMemo(() => split.flatMap(({ sheet, tableKey, splits }) => {
		const relations = models.get(tableKey ?? '')?.relations ?? [];
		const parents = new Set(splits?.flatMap((rule) => relations.filter((relation) => relation.fieldName === rule.relation)
			.map((relation) => models.get(relation.targetKey!)!.name)));
		return parents.size > 0 ? [{ sheet: sheet.name, parents: [...parents] }] : [];
	}), [models, split]);
	const plan = useMemo(
		() => writable ? planWorkbookWrite({ sheets: splitRepeated ? split : matches, models, meta, inference }) : null,
		[inference, matches, meta, models, split, splitRepeated, writable],
	);

	return { plan, repeated, loading };
}
