import { getErrorCode, isAuthenticationError } from '@constructive-io/data';
import {
	defaultClassifyError,
	executeImportRun,
	writeRows,
	type BulkWriteTransport,
	type ClassifiedError,
	type DuplicateMode,
	type ImportRunManifest,
	type ImportTable,
	type MatchKeySpec,
	type PlannedRow,
	type WriteProgress,
} from '@constructive-io/tabular-import';

import type { AdapterBulkCreateOptions, AdapterBulkCreateResult, AdapterBulkUpsertOptions, AdapterBulkUpsertResult } from '../adapter/sheets-adapter';
import type { ImportIssue, ImportRow } from './import-plan';
import { isAmbiguousWrite, type RunTransport } from './run-transport';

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
	upserted?: number;
	skipped?: number;
	/** Rows the server refused, with its reason. */
	failures: ImportIssue[];
	/** Rows never sent, because the run was cancelled or stopped. */
	notSent: number[];
	/** Why the run stopped early, or null when it sent every row or was cancelled. */
	stopReason: string | null;
	/** What the run wrote, for `rollbackImportRun`. Set when the run was tracked. */
	manifest?: ImportRunManifest;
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
	/** Record the created ids and the rows as they were before each update. */
	tracking?: RunTransport;
}

const importTable: ImportTable = { name: '', label: '', fields: [], ownerFields: [] };

export async function runImport(
	rows: readonly ImportRow[],
	create: (values: Record<string, unknown>) => Promise<unknown>,
	options: RunImportOptions,
): Promise<ImportRunResult> {
	const { bulkCreate, bulkUpsert, matchKey, duplicateMode = 'fail', onProgress, tracking } = options;
	const manifest: ImportRunManifest | undefined = tracking
		? { runId: tracking.runId, tables: [{ table: tracking.table, created: [], updated: [], unconfirmed: 0 }] }
		: undefined;
	let created = 0;
	let updated = 0;
	let upserted = 0;
	let unsplit = 0;
	let skipped = 0;
	const failures: ImportIssue[] = [];
	const progress = (current?: WriteProgress) => onProgress?.({
		created: created + (current?.added ?? 0),
		updated: updated + (current ? current.updated - unsplit : 0),
		skipped: skipped + (current?.skipped ?? 0),
		failed: failures.length + (current?.failed ?? 0),
		done: created + updated + upserted + skipped + failures.length + (current?.done ?? 0),
		total: rows.length,
	});

	// A tracked upsert reads and updates row by row.
	if (rows.length > 0 && !options.signal?.aborted && duplicateMode === 'upsert' && !bulkUpsert && !tracking) {
		progress();
		return {
			created: 0, updated: 0, skipped: 0, failures: [], notSent: rows.map((row) => row.row),
			stopReason: 'This backend does not support bulk upsert.',
		};
	}

	const usesBulk = duplicateMode === 'upsert' || Boolean(bulkCreate && (duplicateMode === 'fail' || matchKey));
	const classifyError = (error: unknown): ClassifiedError => {
		const message = options.describeError(error);
		const code = getErrorCode(error);
		// A tracked run records a write it cannot confirm, so undo stays honest.
		if (tracking && isAmbiguousWrite(error)) return { kind: 'unconfirmed', message };
		if (isAuthenticationError(error) || code === 'ACCESS_SUSPENDED' || code === 'NETWORK_ERROR'
			|| /\b(?:load failed|failed to fetch|networkerror)\b/i.test(String(error))) {
			return { kind: 'fatal', message };
		}
		if (!usesBulk) return { kind: 'row_error', message };
		return { ...defaultClassifyError(error), message };
	};
	let rejected: { size: number; reason: string } | undefined;
	async function keyedWrite<T>(size: number, send: () => Promise<T>): Promise<T> {
		try {
			return await send();
		} catch (error) {
			const classified = classifyError(error);
			if (classified.kind === 'row_error') {
				rejected = { size, reason: classified.message };
				// The atomic batch rolled back. Stop the shared writer before its
				// generic single-row fallback can lose the match-key semantics.
				throw rejected;
			}
			throw error;
		}
	}

	const returning = tracking && { returning: [...tracking.primaryKey] };
	const sendBulk = async (values: Record<string, unknown>[], conflict: AdapterBulkCreateOptions) => {
		const result = await bulkCreate!(values, { ...conflict, ...returning });
		return tracking ? { ...result, ids: (result.rows ?? []).map(tracking.idOf).filter(Boolean) } : result;
	};
	const transport: BulkWriteTransport = {
		createOne: tracking?.createOne ?? create,
		...(tracking && { findByMatchKey: tracking.findByMatchKey, updateOne: tracking.updateOne }),
		bulkCreate: bulkCreate && (({ values, onConflict }) => onConflict && matchKey
			? keyedWrite(values.length, () => sendBulk(values, { duplicateMode: 'skip', matchKey }))
			: sendBulk(values, { duplicateMode: 'fail' })),
		bulkUpsert: bulkUpsert && matchKey && (({ values, onConflict }) => keyedWrite(values.length, async () => {
			const result = await bulkUpsert(values, { duplicateMode: 'upsert', matchKey, updateColumns: onConflict.updateColumns });
			if (result.addedCount === undefined && result.updatedCount === undefined && result.affectedCount === values.length) {
				unsplit += result.affectedCount;
			}
			return result;
		})),
	};
	let pending = rows.map<PlannedRow>(({ row, values }) => ({ row, values, cells: [], problems: [] }));
	let retryRows = 0;
	let stopReason: string | null = null;
	do {
		const chunk = retryRows > 0 ? pending.slice(0, retryRows) : pending;
		rejected = undefined;
		unsplit = 0;
		const writeOptions = {
			...options,
			batchRows: retryRows > 0 ? 1 : options.batchRows,
			duplicateMode,
			// Only the writer needs an identifier when the adapter matches by columns.
			matchKey: matchKey && { ...matchKey, constraint: matchKey.constraint || 'columns' },
			maxRateLimitRetries: usesBulk ? undefined : 0,
			onProgress: progress,
			classifyError: (error: unknown): ClassifiedError => rejected && error === rejected
				? { kind: 'not_sent', message: '' }
				: classifyError(error),
		};
		let result;
		if (tracking) {
			const run = await executeImportRun({ ...tracking, ...transport } as RunTransport, { ...importTable, name: tracking.table }, chunk,
				{ ...writeOptions, runId: tracking.runId });
			result = run.result;
			const [written] = run.manifest.tables;
			const [total] = manifest!.tables;
			total!.created.push(...written!.created);
			total!.updated.push(...written!.updated);
			total!.unconfirmed += written!.unconfirmed;
		} else {
			result = await writeRows(transport, importTable, chunk, writeOptions);
		}
		stopReason = result.stopReason;
		created += result.added;
		updated += result.updated - unsplit;
		upserted += unsplit;
		skipped += result.skipped;
		for (const { row, column, reason } of result.failures) {
			failures.push({ row, column, reason, columnIndex: null });
		}

		// The writer sends a prefix of eligible rows. Match-key validation can
		// still fail out of order, so exclude those failures before taking the tail.
		const refused = new Set(result.failures.map(({ row }) => row));
		const unsent = result.notSent > 0 ? chunk.filter(({ row }) => !refused.has(row)).slice(-result.notSent) : [];
		pending = [...unsent, ...pending.slice(chunk.length)];
		const failedBatch = getRejectedBatch();
		if (failedBatch?.size === 1) {
			failures.push({ row: pending.shift()!.row, column: '', columnIndex: null, reason: failedBatch.reason });
			progress();
		}
		if (options.signal?.aborted || stopReason || (unsent.length && !failedBatch)) break;
		retryRows = failedBatch && failedBatch.size > 1 ? failedBatch.size : retryRows > 0 ? Math.max(0, unsent.length - 1) : 0;
	} while (pending.length > 0);

	failures.sort((left, right) => left.row - right.row);
	return { created, updated, ...(upserted > 0 ? { upserted } : {}), skipped, failures, notSent: pending.map(({ row }) => row), stopReason, ...(manifest && { manifest }) };

	function getRejectedBatch() {
		return rejected;
	}
}
