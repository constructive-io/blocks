import { getErrorCode, isAuthenticationError } from '@constructive-io/data';
import {
	defaultClassifyError,
	writeRows,
	type BulkWriteTransport,
	type DuplicateMode,
	type ImportTable,
	type MatchKeySpec,
	type WriteProgress,
} from '@constructive-io/tabular-import';

import type { AdapterBulkCreateOptions, AdapterBulkCreateResult, AdapterBulkUpsertOptions, AdapterBulkUpsertResult } from '../adapter/sheets-adapter';
import type { ImportIssue, ImportRow } from './import-plan';

export type { DuplicateMode } from '@constructive-io/tabular-import';

export interface ImportProgress {
	/** Rows sent and answered. */
	done: number;
	created: number;
	updated?: number;
	skipped?: number;
	failed: number;
	total: number;
}

export interface ImportRunResult {
	created: number;
	updated?: number;
	skipped?: number;
	/** Rows the server refused, with its reason. */
	failures: ImportIssue[];
	/** Rows never sent, because the run was cancelled or stopped. */
	notSent: number[];
	/** Why the run stopped early, or null when it sent every row or was cancelled. */
	stopReason: string | null;
}

export interface RunImportOptions {
	/** Creates in flight at once. Default 4. */
	concurrency?: number;
	batchRows?: number;
	batchBytes?: number;
	duplicateMode?: DuplicateMode;
	matchKey?: MatchKeySpec;
	updateColumns?: readonly string[];
	bulkCreate?: (rows: readonly Record<string, unknown>[], options: AdapterBulkCreateOptions) => Promise<AdapterBulkCreateResult>;
	bulkUpsert?: (rows: readonly Record<string, unknown>[], options: AdapterBulkUpsertOptions) => Promise<AdapterBulkUpsertResult>;
	/** Stops sending new rows when it aborts. */
	signal?: AbortSignal;
	onProgress?: (progress: ImportProgress) => void;
	/** The reason a failed create shows. */
	describeError: (error: unknown) => string;
}

const importTable: ImportTable = { name: '', label: '', fields: [], ownerFields: [] };

export async function runImport(
	rows: readonly ImportRow[],
	create: (values: Record<string, unknown>) => Promise<unknown>,
	options: RunImportOptions,
): Promise<ImportRunResult> {
	const { bulkCreate, bulkUpsert, matchKey, duplicateMode = 'fail', onProgress } = options;
	const progress = ({ added, ...rest }: WriteProgress) =>
		onProgress?.({ ...rest, created: added });

	if (rows.length > 0 && !options.signal?.aborted && duplicateMode === 'upsert' && !bulkUpsert) {
		progress({ added: 0, updated: 0, skipped: 0, failed: 0, done: 0, total: rows.length });
		return {
			created: 0, updated: 0, skipped: 0, failures: [], notSent: rows.map((row) => row.row),
			stopReason: 'This backend does not support bulk upsert.',
		};
	}

	const transport: BulkWriteTransport = {
		createOne: create,
		bulkCreate: bulkCreate && (({ values, onConflict }) => bulkCreate(values, onConflict && matchKey
			? { duplicateMode: 'skip', matchKey }
			: { duplicateMode: 'fail' })),
		bulkUpsert: bulkUpsert && matchKey && (({ values, onConflict }) => bulkUpsert(values, {
			duplicateMode: 'upsert', matchKey, updateColumns: onConflict.updateColumns,
		})),
	};
	const usesBulk = duplicateMode === 'upsert' || Boolean(bulkCreate && (duplicateMode === 'fail' || matchKey));
	const result = await writeRows(transport, importTable, rows.map(({ row, values }) => ({ row, values, cells: [], problems: [] })), {
		...options,
		duplicateMode,
		// The writer requires a conflict identifier for bulk dispatch. Adapters
		// that only need columns receive the original match key, not this token.
		matchKey: matchKey && { ...matchKey, constraint: matchKey.constraint || 'columns' },
		maxRateLimitRetries: usesBulk ? undefined : 0,
		onProgress: progress,
		classifyError: (error) => {
			const message = options.describeError(error);
			if (isAuthenticationError(error) || getErrorCode(error) === 'ACCESS_SUSPENDED') return { kind: 'fatal', message };
			if (!usesBulk) return { kind: 'row_error', message };
			return { ...defaultClassifyError(error), message };
		},
	});

	// The writer sends a prefix of eligible rows and returns a count of the
	// rest. Exclude failures first: match-key validation can fail out of order.
	const refused = new Set(result.failures.map(({ row }) => row));
	const notSent = result.notSent > 0
		? rows.filter(({ row }) => !refused.has(row)).slice(-result.notSent).map(({ row }) => row)
		: [];
	return {
		created: result.added,
		updated: result.updated,
		skipped: result.skipped,
		failures: result.failures.map(({ row, column, reason }) => ({ row, column, reason, columnIndex: null })),
		notSent,
		stopReason: result.stopReason,
	};
}
