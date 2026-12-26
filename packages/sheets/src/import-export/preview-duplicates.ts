import { previewDuplicates, type DryRunPreview, type DuplicateMode, type MatchKeySpec } from '@constructive-io/tabular-import';

import type { AdapterTableContext, SheetsBackendAdapter } from '../adapter/sheets-adapter';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import type { ImportRow } from './import-plan';

const LOOKUP_CONCURRENCY = 8;

export async function previewImportDuplicates(
	ctx: AdapterTableContext,
	adapter: SheetsBackendAdapter,
	execute: SheetsExecuteFn,
	rows: readonly ImportRow[],
	duplicateMode: DuplicateMode,
	matchKey: MatchKeySpec,
	updateColumns: readonly string[],
	signal: AbortSignal,
): Promise<DryRunPreview | null> {
	const filters = matchKey.columns.map((name) => {
		const filter = ctx.model.columns.find((column) => column.name === name)?.filter;
		const operator = filter?.operators.find(({ name }) => name === 'equalTo' || name === 'eq')?.name
			?? filter?.operators.find(({ name }) => name === 'in')?.name;
		if (!filter || !operator) throw new Error(`No equality filter for ${name}`);
		return { name, field: filter.field, operator };
	});
	const columns = ctx.model.columns.filter((column) =>
		column.readable && (matchKey.columns.includes(column.name) || updateColumns.includes(column.name))
	).map((column) => column.name);
	let hasExistingMatch = false;
	const preview = await previewDuplicates({
		rows: rows.map((row) => ({ ...row, cells: [], problems: [] })),
		duplicateMode,
		matchKey,
		updateColumns,
		async lookupExisting(keys) {
			const existing: (Record<string, unknown> | null)[] = [];
			for (let offset = 0; offset < keys.length; offset += LOOKUP_CONCURRENCY) {
				signal.throwIfAborted();
				const lookups = await Promise.all(keys.slice(offset, offset + LOOKUP_CONCURRENCY).map(async (key) => {
					const where = Object.fromEntries(filters.map(({ name, field, operator }) =>
						[field, { [operator]: operator === 'in' ? [key[name]] : key[name] }],
					));
					const result = await adapter.listRows(ctx, { where, columns, limit: 1, includeTotalCount: false, signal }, execute);
					return result.rows[0] ?? null;
				}));
				hasExistingMatch ||= lookups.some((row) => row !== null);
				existing.push(...lookups);
			}
			return existing;
		},
	});
	return hasExistingMatch ? preview : null;
}
