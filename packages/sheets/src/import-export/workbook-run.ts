// Run a planned workbook against the backend, without a UI: load the tables,
// write parents first, say which file rows failed, and undo a finished run.

import type { MetaQuery, TableModel } from '@constructive-io/data';
import {
	executeWorkbookPlan, rollbackImportRun,
	type DuplicateMode, type ImportRunManifest, type RollbackResult, type WorkbookExecutionResult, type WorkbookTableOptions, type WriteProgress,
} from '@constructive-io/tabular-import';

import type { SheetsBackendAdapter } from '../adapter/sheets-adapter';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import { failedRowsCsv, type FailedRowIssue } from './failed-rows';
import { classifyWriteError, createRunTransport, newImportRunId, type RunTransport } from './run-transport';
import { detectSplits, uniqueKeysIn } from './sheet-split';
import { matchSheets, parentKeysOf, planWorkbookWrite, type SheetMatch, type WorkbookSheet, type WorkbookWritePlan } from './workbook-import';

export interface ImportBackend {
	adapter: SheetsBackendAdapter;
	execute: SheetsExecuteFn;
}

export interface PrepareWorkbookOptions extends ImportBackend {
	/** Sheets named after their tables, or sheets with the table, mapping and splits to use. */
	sheets: readonly (WorkbookSheet | SheetMatch)[];
	/** Default: read through the adapter. */
	meta?: MetaQuery;
	/** Take repeated parent records out of sheets that do not say how they are split. Default false. */
	splitRepeatedParents?: boolean;
}

/** Load the tables of the sheets and the tables they link to, and plan the write. */
export async function prepareWorkbookWrite(options: PrepareWorkbookOptions): Promise<WorkbookWritePlan> {
	const { adapter, execute, sheets, splitRepeatedParents = false } = options;
	const meta = options.meta ?? await adapter.fetchMeta(execute);
	const matches = sheets.map((entry): SheetMatch => 'sheet' in entry ? entry : matchSheets([entry], meta)[0]!);
	const models = new Map<string, TableModel>();
	const load = async (keys: readonly string[]) => {
		const wanted = [...new Set(keys)].filter((key) => !models.has(key));
		const loaded = await Promise.all(wanted.map((key) => adapter.fetchTableModel(execute, meta, key)));
		loaded.forEach((model) => models.set(model.key, model));
	};
	await load(matches.flatMap<string>(({ tableKey }) => tableKey ?? []));
	await load([...models.values()].flatMap(parentKeysOf));
	return planWorkbookWrite({ sheets: splitRepeatedParents ? withDetectedSplits(matches, models, meta) : matches, models, meta });
}

/** The sheets with the splits detected in those that have none chosen. */
export function withDetectedSplits(
	matches: readonly SheetMatch[],
	models: ReadonlyMap<string, TableModel>,
	meta: MetaQuery | undefined,
): SheetMatch[] {
	const ownSheets = new Set(matches.flatMap<string>(({ tableKey }) => tableKey ?? []));
	return matches.map((match) => {
		const model = match.tableKey ? models.get(match.tableKey) : undefined;
		if (!model || match.splits) return match;
		return { ...match, splits: detectSplits(model, models, match.sheet.table, uniqueKeysIn(meta), { mapping: match.mapping, ownSheets }) };
	});
}

/**
 * How each table treats a record that already exists. A parent taken out of a
 * sheet always links to the existing record; a table whose sheet holds no unique
 * key, or that takes no updates, can only fail on a duplicate.
 */
export function workbookDuplicates(
	write: Pick<WorkbookWritePlan, 'tables' | 'models'>,
	mode: DuplicateMode,
): Map<string, WorkbookTableOptions & { duplicateMode: DuplicateMode }> {
	return new Map([...write.tables].map(([key, { matchKey, updateColumns, extracted }]) => {
		const canUpdate = Boolean(write.models.get(key)?.operations.update);
		const fallback: DuplicateMode = extracted ? 'skip' : 'fail';
		const wanted: DuplicateMode = mode === 'fail' || !matchKey || (mode === 'upsert' && !canUpdate) ? fallback : mode;
		return [key, {
			duplicateMode: wanted,
			...(matchKey && wanted !== 'fail' && { matchKey: { columns: [...matchKey] } }),
			...(wanted === 'upsert' && { updateColumns }),
		}];
	}));
}

export interface ExecuteWorkbookWriteOptions extends ImportBackend {
	/** What to do with a record that already exists, in every table that can tell. Default 'fail'. */
	duplicateMode?: DuplicateMode;
	/** Create a referenced parent that does not exist from its key alone. Default false. */
	createMissingParents?: boolean;
	signal?: AbortSignal;
	onProgress?: (progress: WriteProgress, tableKey: string) => void;
}

export async function executeWorkbookWrite(write: WorkbookWritePlan, options: ExecuteWorkbookWriteOptions): Promise<WorkbookExecutionResult> {
	const { adapter, execute, duplicateMode = 'fail', createMissingParents = false, signal, onProgress } = options;
	if (write.problems.length > 0) throw new Error(write.problems.join('\n'));
	const runId = newImportRunId();
	const transportOf = (key: string): RunTransport => createRunTransport(
		{ model: write.models.get(key)!, tableName: key }, adapter, execute, runId,
		write.referenced.get(key)?.map(({ column, parent, remote }) => ({ column, remote, parent: transportOf(parent) })),
		signal,
	);
	const result = await executeWorkbookPlan(write.plan, transportOf, {
		runId,
		createMissingParents,
		parentTables: write.parentTables,
		tables: Object.fromEntries(workbookDuplicates(write, duplicateMode)),
		signal,
		maxRateLimitRetries: 0,
		// A row that reads its parent before it is sent can be overtaken. In order, the unsent rows are the last ones.
		...(write.referenced.size > 0 && { concurrency: 1 }),
		classifyError: (error) => classifyWriteError(error),
		onProgress,
	});
	// The engine knows tables by their key and columns by their field; people know their names and the sheet's headers.
	const named = (reason: string) => [...write.models.values()].reduce((text, model) => text.replaceAll(model.key, model.name), reason);
	return {
		...result,
		tables: result.tables.map((entry) => ({
			...entry,
			failures: entry.failures.map((failure) => ({
				...failure,
				column: write.headers.get(entry.table)?.get(failure.column) ?? failure.column,
				reason: named(failure.reason),
			})),
		})),
	};
}

/** Delete what a run created and restore what it updated, children first. */
export function undoImport(
	manifest: ImportRunManifest,
	models: ReadonlyMap<string, TableModel>,
	{ adapter, execute }: ImportBackend,
): Promise<RollbackResult> {
	return rollbackImportRun(manifest, (table) => {
		const model = models.get(table)!;
		return createRunTransport({ model, tableName: table }, adapter, execute, manifest.runId);
	}, { classifyError: (error) => classifyWriteError(error, 'delete') });
}

export interface FailedRowsFile {
	sheet: string;
	/** Rows of the sheet that failed or were never sent. */
	rows: number;
	/** The sheet with only those rows, and a last column saying why. */
	csv: string;
}

/** One CSV per sheet that has rows which were not imported. */
export function workbookFailedRows(write: WorkbookWritePlan, result: WorkbookExecutionResult): FailedRowsFile[] {
	// Execution looks these up again, so they only matter when it reports them itself.
	const linkProblems = new Set(write.plan.issues.filter((issue) => issue.kind === 'foreign_key').map((issue) => issue.reason));
	return write.sources.flatMap(({ name, table }) => {
		const issues: FailedRowIssue[] = [];
		const notSent: number[] = [];
		/** Rows whose own record was not written. A row that linked to an existing parent was, even if that parent failed. */
		const unwritten = new Set<number>();
		for (const entry of result.tables) {
			const stage = write.plan.stages.find((candidate) => candidate.targetTable === entry.table);
			const rows = stage?.rows.filter((row) => row.sourceSheet === name) ?? [];
			const failed = new Set<number>();
			const extracted = write.tables.get(entry.table)?.extracted;
			const prefix = extracted ? `${write.models.get(entry.table)!.name}: ` : '';
			for (const failure of entry.failures) {
				if (failure.sourceSheet !== name) continue;
				failed.add(failure.row);
				if (!extracted) unwritten.add(failure.row);
				issues.push({ row: failure.row, column: failure.column, reason: `${prefix}${failure.reason}` });
				// The run stops at the first problem of a row. The rest were known before it started.
				for (const problem of rows.find((row) => row.row === failure.row)?.problems ?? []) {
					if (problem.reason !== failure.reason && !linkProblems.has(problem.reason)) {
						issues.push({ row: failure.row, column: problem.column, reason: `${prefix}${problem.reason}` });
					}
				}
			}
			// Rows are sent in order, so those never sent are the last. The rows of an unsent parent are unsent as well.
			if (entry.notSent > 0 && !extracted) notSent.push(...rows.filter((row) => !failed.has(row.row)).slice(-entry.notSent).map((row) => row.row));
		}
		notSent.forEach((row) => unwritten.add(row));
		const reasons = issues.filter(({ row }) => unwritten.has(row));
		return unwritten.size > 0 ? [{ sheet: name, rows: unwritten.size, csv: failedRowsCsv(table, reasons, notSent) }] : [];
	});
}
