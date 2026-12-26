import { previewDuplicates, type DryRunPreview, type DuplicateMode, type MatchKeySpec, type PlannedRow } from '@constructive-io/tabular-import';
import type { ColumnValueKind } from '@constructive-io/data';

import type { AdapterTableContext, SheetsBackendAdapter } from '../adapter/sheets-adapter';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import type { ImportRow } from './import-plan';

const LOOKUP_BATCH_SIZE = 200;
const LOOKUP_CONCURRENCY = 8;
const BATCHABLE_KEY_KINDS: ReadonlySet<ColumnValueKind> = new Set([
	'text', 'uuid', 'integer', 'bigint', 'boolean', 'enum',
]);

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
		const column = ctx.model.columns.find((column) => column.name === name);
		const filter = column?.filter;
		const supportsIn = filter?.operators.some(({ name }) => name === 'in') ?? false;
		const operator = filter?.operators.find(({ name }) => name === 'equalTo' || name === 'eq')?.name
			?? (supportsIn ? 'in' : undefined);
		if (!column || !filter || !operator) throw new Error(`No equality filter for ${name}`);
		return { name, field: filter.field, operator, supportsIn, column };
	});
	const columns = ctx.model.columns.filter((column) =>
		column.readable && (matchKey.columns.includes(column.name) || updateColumns.includes(column.name))
	).map((column) => column.name);
	let hasExistingMatch = false;
	const preview = await previewDuplicates({
		rows: rows.map<PlannedRow>((row) => ({ ...row, cells: [], problems: [] })),
		duplicateMode,
		matchKey,
		updateColumns,
		async lookupExisting(keys) {
			const existing: (Record<string, unknown> | null)[] = [];
			const lookupOne = async (key: Record<string, unknown>) => {
				const where = Object.fromEntries(filters.map(({ name, field, operator }) =>
					[field, { [operator]: operator === 'in' ? [key[name]] : key[name] }],
				));
				const result = await adapter.listRows(ctx, { where, columns, limit: 1, includeTotalCount: false, signal }, execute);
				return result.rows[0] ?? null;
			};
			const [single] = filters;
			if (filters.length === 1 && single.supportsIn && single.column.readable
				&& !single.column.value.isArray && BATCHABLE_KEY_KINDS.has(single.column.value.kind)) {
				const keyOf = (value: unknown) => {
					const kind = single.column.value.kind;
					if (kind === 'uuid') return String(value).toLowerCase();
					if (kind === 'integer' || kind === 'bigint') {
						return String(value).replace(/^\+/, '').replace(/^(-?)0+(?=\d)/, '$1').replace(/^-0$/, '0');
					}
					return String(value);
				};
				for (let offset = 0; offset < keys.length; offset += LOOKUP_BATCH_SIZE) {
					signal.throwIfAborted();
					const values = keys.slice(offset, offset + LOOKUP_BATCH_SIZE).map((key) => key[single.name]);
					const where = { [single.field]: { in: values } };
					const result = await adapter.listRows(ctx, { where, columns, limit: values.length, includeTotalCount: false, signal }, execute);
					const byValue = new Map(result.rows.map((row) => [keyOf(row[single.name]), row]));
					const requested = new Set(values.map(keyOf));
					if ([...byValue.keys()].some((key) => !requested.has(key))) break;
					hasExistingMatch ||= result.rows.length > 0;
					existing.push(...values.map((value) => byValue.get(keyOf(value)) ?? null));
				}
			}
			for (let offset = existing.length; offset < keys.length; offset += LOOKUP_CONCURRENCY) {
				signal.throwIfAborted();
				const lookups = await Promise.all(keys.slice(offset, offset + LOOKUP_CONCURRENCY).map(lookupOne));
				hasExistingMatch ||= lookups.some((row) => row !== null);
				existing.push(...lookups);
			}
			return existing;
		},
	});
	return hasExistingMatch || preview.toUpdate > 0 || preview.toSkip > 0 || preview.toFail > 0 ? preview : null;
}
