// The import flow of one table, as state a dialog renders: read a file or pasted
// text, map its columns to fields, check every row, create the rows, report.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { TableModel } from '@constructive-io/data';
import {
	inferNormalization, planNormalizedImport, planWorkbookImport,
	type DryRunPreview, type DuplicateMode, type MatchKeySpec, type NormalizationInference,
	type NormalizedImportPlan, type WorkbookExecutionResult, type WorkbookImportPlan, type WorkbookSource,
} from '@constructive-io/tabular-import';

import { useSheetsAdapter } from '../adapter/use-sheets-adapter';
import { useSheetsContext } from '../context/sheets-context';
import { writeErrorMessages } from '../grid/feedback/write-errors';
import { sheetsQueryKeys } from '../hooks/query-keys';
import { useSheetsMeta } from '../hooks/use-sheets-meta';
import { useTableModels } from '../hooks/use-table-model';
import type { Delimiter } from './delimited-text';
import { readTextFile } from './files';
import { draftImportRows, finishImportRows, linkedTexts, type ImportIssue, type ImportRow } from './import-plan';
import { importTargets, mappingProblems, matchHeaders, targetFields, type ImportMapping, type ImportTarget } from './import-targets';
import { resolveLinkedRecords, type LinkResult } from './linked-records';
import { previewImportDuplicates } from './preview-duplicates';
import { readSource, sheetNameOf, type ImportSource } from './read-source';
import { runImport, type ImportProgress, type ImportRunResult } from './run-import';
import { canTrackImport, createRunTransport, newImportRunId } from './run-transport';
import { readTableSchema } from './table-schema';
import { useImportUndo, type ImportUndo } from './use-import-undo';
import { isSplitTarget, useSheetSplit, type SheetSplitFlow } from './use-sheet-split';
import { useWorkbookWrite, type WorkbookWrite } from './use-workbook-write';
import type { WorkbookWritePlan } from './workbook-import';
import { executeWorkbookWrite, workbookFailedRows, type FailedRowsFile } from './workbook-run';

export type ImportPhase =
	| { step: 'source'; reading: boolean; error: string | null }
	| { step: 'mapping'; error?: string | null }
	| { step: 'checking' }
	| { step: 'review'; rows: readonly ImportRow[]; issues: readonly ImportIssue[]; duplicatePreview: DuplicatePreview | null }
	| { step: 'running'; rows: readonly ImportRow[]; issues: readonly ImportIssue[]; progress: ImportProgress }
	| { step: 'done'; issues: readonly ImportIssue[]; result: ImportRunResult; cancelled: boolean }
	| { step: 'workbook-done'; result: WorkbookExecutionResult; labels: ReadonlyMap<string, string>; failedRows: readonly FailedRowsFile[] };

export interface UseImportRecordsResult {
	phase: ImportPhase;
	/** Why the table takes no import, or null. */
	unavailableReason: string | null;
	targets: readonly ImportTarget[];
	source: ImportSource | null;
	mapping: ImportMapping;
	duplicateMode: DuplicateMode;
	setDuplicateMode: (mode: DuplicateMode) => void;
	canBulkCreate: boolean;
	canBulkUpsert: boolean;
	matchKey: MatchKeySpec | undefined;
	duplicatePreview: DuplicatePreview | null;
	loadingDuplicatePreview: boolean;
	workbookPlan: WorkbookImportPlan | null;
	workbookSheets: readonly { name: string; hasRows: boolean }[];
	normalization: { inference: NormalizationInference; plan: NormalizedImportPlan } | null;
	/** Why the current mapping cannot be checked yet; empty when it can. */
	problems: readonly string[];
	/** True while the tables of the chosen linked records load. */
	loadingLinkedTables: boolean;
	readText: (text: string, name: string) => void;
	readFiles: (files: readonly File[]) => Promise<void>;
	selectSheet: (index: number) => void;
	setDelimiter: (delimiter: Delimiter) => void;
	setTarget: (columnIndex: number, targetKey: string | null) => void;
	check: () => Promise<void>;
	start: () => Promise<void>;
	/** The write of every sheet of the workbook into the table it is named after. */
	workbookWrite: WorkbookWrite;
	createMissingParents: boolean;
	setCreateMissingParents: (create: boolean) => void;
	/** What a workbook or split import does with records that already exist. */
	workbookDuplicateMode: DuplicateMode;
	setWorkbookDuplicateMode: (mode: DuplicateMode) => void;
	/** Take the parent records that the sheets of the workbook repeat out of them. */
	splitWorkbook: boolean;
	setSplitWorkbook: (split: boolean) => void;
	/** Filling linked tables from the columns of the chosen sheet. */
	split: SheetSplitFlow;
	startWorkbook: () => Promise<void>;
	/** Undo of the finished import. */
	undo: ImportUndo;
	/** Stop checking or creating. Rows already sent still finish. */
	cancel: () => void;
	back: () => void;
	reset: () => void;
}

interface DuplicatePreview {
	mode: DuplicateMode;
	matchKey: MatchKeySpec;
	counts: DryRunPreview | null;
	error: boolean;
}

interface WorkbookEntry {
	input: WorkbookSource;
	source?: ImportSource;
}

const PASTED_NAME = 'Pasted text';

async function readWorkbookEntry(file: File, allowHeaderOnly: boolean): Promise<WorkbookEntry> {
	const text = await readTextFile(file).catch(() => { throw new Error(`${file.name} could not be read.`); });
	if (/\.json$/i.test(file.name) || file.type === 'application/json') {
		const input = readTableSchema(text);
		if (!input) throw new Error(`${file.name} is not a valid table_schema artifact.`);
		return { input };
	}
	const source = readSource(text, file.name, undefined, allowHeaderOnly);
	if (typeof source === 'string') throw new Error(source);
	return { input: { name: sheetNameOf(source.name), csv: source.table }, source };
}

function unavailableReasonOf(model: TableModel | null, targets: readonly ImportTarget[]): string | null {
	if (!model) return 'Import is available once the table has loaded.';
	if (!model.operations.create) {
		return model.issues.find((issue) => issue.scope === 'operation' && issue.target === 'create')?.message ?? 'New records cannot be added to this table.';
	}
	if (targets.length === 0) return 'No field of this table can be set from a file.';
	return null;
}

export function useImportRecords(model: TableModel | null, workbookSources?: readonly WorkbookSource[]): UseImportRecordsResult {
	const { execute, scopeKey } = useSheetsContext();
	const adapter = useSheetsAdapter();
	const queryClient = useQueryClient();

	const targets = useMemo(() => (model ? importTargets(model) : []), [model]);
	const [phase, setPhase] = useState<ImportPhase>({ step: 'source', reading: false, error: null });
	const [source, setSource] = useState<ImportSource | null>(null);
	const [localWorkbook, setLocalWorkbook] = useState<readonly WorkbookEntry[] | null>(null);
	const [mapping, setMapping] = useState<ImportMapping>([]);
	const [preferredDuplicateMode, setDuplicateMode] = useState<DuplicateMode>('fail');
	const controllerRef = useRef<AbortController | null>(null);

	useEffect(() => () => controllerRef.current?.abort(), []);

	const workbook = useMemo(() => localWorkbook ?? workbookSources?.map((input): WorkbookEntry => {
		if (!('csv' in input)) return { input };
		return {
			input,
			source: { name: input.name, text: null, table: { ...input.csv, delimiter: ',', unclosedQuoteRow: null }, warnings: [] },
		};
	}) ?? [], [localWorkbook, workbookSources]);
	const workbookPlan = useMemo(() => workbook.length > 1 || workbook.some(({ input }) => !('csv' in input))
		? planWorkbookImport(workbook.map(({ input }) => input)) : null, [workbook]);
	const previewOnly = workbookPlan?.previewOnly ?? false;
	const workbookSheets = useMemo(() => workbook.flatMap(({ source }) =>
		source ? [{ name: source.name, hasRows: source.table.records.length > 0 }] : [],
	), [workbook]);
	const writableSheets = useMemo(() => previewOnly || !workbookPlan ? [] : workbook.flatMap(({ input, source }) =>
		source && 'csv' in input ? [{ name: input.name, table: source.table }] : []
	), [previewOnly, workbook, workbookPlan]);
	const [createMissingParents, setCreateMissingParents] = useState(false);
	const [workbookDuplicateMode, setWorkbookDuplicateMode] = useState<DuplicateMode>('fail');
	const [splitWorkbook, setSplitWorkbook] = useState(false);
	const normalization = useMemo(() => {
		if (!source || workbookPlan) return null;
		const inference = inferNormalization(source.table);
		return inference.parents.length > 0 ? { inference, plan: planNormalizedImport(inference.input) } : null;
	}, [source, workbookPlan]);

	const hasBulkCreate = Boolean(adapter.bulkCreateRows);
	const hasBulkUpsert = Boolean(adapter.bulkUpsertRows);
	const { data: meta } = useSheetsMeta({ enabled: Boolean(model) });
	const mappedFields = useMemo(() => new Set(targets.filter(({ key }) => mapping.includes(key)).flatMap(targetFields)), [mapping, targets]);
	const matchKey = useMemo((): MatchKeySpec | undefined => {
		if (!model) return;
		const table = meta?._meta?.tables?.find((table) => table?.name === model.name && (table.schemaName ?? null) === model.schemaName);
		const constraints = [...(table?.primaryKeyConstraints ?? []), ...(table?.uniqueConstraints ?? [])];
		if (model.primaryKey.length && model.primaryKey.every((column) => mappedFields.has(column))) {
			const constraint = table?.primaryKeyConstraints?.find((key) => key?.fields?.length === model.primaryKey.length
				&& key.fields.every((field) => field && model.primaryKey.includes(field.name)))?.name;
			return { columns: [...model.primaryKey], ...(constraint ? { constraint } : {}) };
		}
		for (const constraint of constraints) {
			const fields = constraint?.fields;
			if (constraint && fields?.length && fields.every((field) => field && mappedFields.has(field.name))) {
				return { columns: fields.map((field) => field!.name), constraint: constraint.name };
			}
		}
	}, [mappedFields, meta, model]);
	const updateColumns = useMemo(
		() => model?.columns.filter((column) =>
			column.write.update && !column.isPrimaryKey && !matchKey?.columns.includes(column.name) && mappedFields.has(column.name)
		).map((column) => column.name) ?? [],
		[mappedFields, matchKey, model],
	);
	const workbookWrite = useWorkbookWrite(writableSheets, workbookPlan, meta, splitWorkbook);
	const split = useSheetSplit(model, source, mapping, meta);
	const { assign: assignParent, enabled: splitting, reset: resetSplit } = split;
	/** Every cached page of the tables, in each paging mode. A bare table name is a prefix of each schema's entries. */
	const invalidateTables = useCallback((models: readonly TableModel[]) => Promise.all(models.flatMap(({ name }) => [
		sheetsQueryKeys.table(scopeKey, name),
		sheetsQueryKeys.infiniteTable(scopeKey, name),
		sheetsQueryKeys.cursorTable(scopeKey, name).slice(0, -1),
	].map((queryKey) => queryClient.invalidateQueries({ queryKey })))), [queryClient, scopeKey]);
	const { track, undo } = useImportUndo(invalidateTables);
	const ctx = useMemo(() => model && { model, tableName: model.key }, [model]);
	const canCreateBatch = Boolean(ctx && hasBulkCreate && (adapter.canBulkCreateRows?.(ctx) ?? true));
	const canBulkCreate = canCreateBatch && (!ctx || (adapter.canBulkCreateRows
		? Boolean(matchKey && adapter.canBulkCreateRows(ctx, matchKey))
		: true));
	const canBulkUpsert = Boolean(ctx && hasBulkUpsert && matchKey && updateColumns.length > 0
		&& (adapter.canBulkUpsertRows?.(ctx, matchKey, updateColumns) ?? true));
	const duplicateMode = (
		(preferredDuplicateMode === 'skip' && !canBulkCreate) || (preferredDuplicateMode === 'upsert' && !canBulkUpsert)
	) ? 'fail' : preferredDuplicateMode;
	const loadDuplicatePreview = useCallback(async (rows: readonly ImportRow[], signal: AbortSignal): Promise<DuplicatePreview | null> => {
		if (!ctx || !matchKey || rows.length === 0) return null;
		try {
			const counts = await previewImportDuplicates(ctx, adapter, execute, rows, duplicateMode, matchKey, updateColumns, signal);
			return { mode: duplicateMode, matchKey, counts, error: false };
		} catch {
			return { mode: duplicateMode, matchKey, counts: null, error: true };
		}
	}, [adapter, ctx, duplicateMode, execute, matchKey, updateColumns]);

	const review = phase.step === 'review' ? phase : null;
	const duplicatePreview = review?.duplicatePreview?.mode === duplicateMode && review.duplicatePreview.matchKey === matchKey
		? review.duplicatePreview : null;
	const loadingDuplicatePreview = Boolean(review && !duplicatePreview && matchKey && review.rows.length > 0 && !previewOnly);
	useEffect(() => {
		if (!review || !loadingDuplicatePreview) return;
		const controller = new AbortController();
		void loadDuplicatePreview(review.rows, controller.signal).then((result) => {
			if (!controller.signal.aborted) {
				setPhase((current) => current === review ? { ...review, duplicatePreview: result } : current);
			}
		});
		return () => controller.abort();
	}, [loadDuplicatePreview, loadingDuplicatePreview, review]);

	const linkedTargetKeys = useMemo(() => {
		const keys = new Set<string>();
		for (const key of mapping) {
			const target = targets.find((candidate) => candidate.key === key);
			if (target?.kind === 'relation' && target.relation.targetKey) keys.add(target.relation.targetKey);
		}
		return [...keys];
	}, [mapping, targets]);
	const { models: linkedModels, isLoading: loadingLinkedTables } = useTableModels(linkedTargetKeys);

	const problems = useMemo(
		() => (model && source ? mappingProblems(mapping, targets, model) : []),
		[mapping, model, source, targets],
	);

	const applySource = useCallback(
		(next: ImportSource | string) => {
			if (typeof next === 'string') {
				setPhase({ step: 'source', reading: false, error: next });
				return;
			}
			resetSplit();
			setSource(next);
			setMapping(matchHeaders(next.table.header, targets));
			setPhase({ step: 'mapping' });
		},
		[resetSplit, targets],
	);

	const readText = useCallback((text: string, name: string) => {
		const next = readSource(text, name || PASTED_NAME);
		if (typeof next !== 'string') setLocalWorkbook([]);
		applySource(next);
	}, [applySource]);

	const readFiles = useCallback(
		async (files: readonly File[]) => {
			if (files.length === 0) return;
			controllerRef.current?.abort();
			const controller = new AbortController();
			controllerRef.current = controller;
			setPhase({ step: 'source', reading: true, error: null });
			try {
				const entries = await Promise.all(files.map((file) => readWorkbookEntry(file, files.length > 1)));
				if (controller.signal.aborted) return;
				if (entries.every(({ source }) => source?.table.records.length === 0)) {
					setPhase({ step: 'source', reading: false, error: 'No sheets have rows to import.' });
					return;
				}
				const single = entries.length === 1 ? entries[0].source : undefined;
				setLocalWorkbook(single ? [] : entries);
				if (single) applySource(single);
				else {
					setSource(null);
					setMapping([]);
					setPhase({ step: 'source', reading: false, error: null });
				}
			} catch (error) {
				if (!controller.signal.aborted) {
					setPhase({ step: 'source', reading: false, error: error instanceof Error ? error.message : 'The files could not be read.' });
				}
			}
		},
		[applySource],
	);
	const selectSheet = useCallback((index: number) => {
		const selected = workbook[index]?.source;
		if (!previewOnly && selected && selected.table.records.length > 0) applySource(selected);
	}, [applySource, previewOnly, workbook]);

	const setDelimiter = useCallback(
		(delimiter: Delimiter) => {
			if (source?.text != null) applySource(readSource(source.text, source.name, delimiter));
		},
		[source, applySource],
	);

	const setTarget = useCallback((columnIndex: number, targetKey: string | null) => {
		const parent = isSplitTarget(targetKey);
		if (splitting) assignParent(columnIndex, parent ? targetKey : null);
		setMapping((current) => current.map((key, index) => (index === columnIndex ? (parent ? null : targetKey) : key)));
	}, [assignParent, splitting]);

	const check = useCallback(async () => {
		if (!model || !source || previewOnly || problems.length > 0) return;
		const controller = new AbortController();
		controllerRef.current = controller;
		setPhase({ step: 'checking' });
		try {
			const drafts = draftImportRows(source.table, mapping, targets);
			const links = new Map<string, Map<string, LinkResult>>();
			for (const [key, texts] of linkedTexts(drafts)) {
				const target = targets.find((candidate) => candidate.key === key);
				if (target?.kind !== 'relation') continue;
				const linked = target.relation.targetKey ? linkedModels.get(target.relation.targetKey) ?? null : null;
				links.set(key, await resolveLinkedRecords(target.relation, { adapter, execute, target: linked }, texts, controller.signal));
			}
			const { rows, issues } = finishImportRows(drafts, source.table.header, links);
			if (!controller.signal.aborted) setPhase({ step: 'review', rows, issues, duplicatePreview: null });
		} catch {
			setPhase({ step: 'mapping', error: controller.signal.aborted ? null : 'The rows could not be checked. Try again.' });
		} finally {
			if (controller.signal.aborted) setPhase((current) => current.step === 'checking' ? { step: 'mapping' } : current);
		}
	}, [adapter, execute, linkedModels, mapping, model, previewOnly, problems.length, source, targets]);

	const start = useCallback(async () => {
		if (!model || !ctx || previewOnly || phase.step !== 'review' || phase.rows.length === 0) return;
		const { rows, issues } = phase;
		const controller = new AbortController();
		controllerRef.current = controller;
		setPhase({ step: 'running', rows, issues, progress: { done: 0, created: 0, failed: 0, total: rows.length } });
		// An adapter that bulk creates without returning rows cannot say what to undo.
		const tracking = canTrackImport(model, duplicateMode === 'upsert') && (!canCreateBatch || adapter.canReturnBulkRows?.(ctx))
			? createRunTransport(ctx, adapter, execute, newImportRunId())
			: undefined;
		const result = await runImport(rows, (values) => adapter.createRow(ctx, values, execute), {
			duplicateMode,
			matchKey,
			updateColumns,
			tracking,
			bulkCreate: canCreateBatch ? (values, options) => adapter.bulkCreateRows!(ctx, values, execute, options) : undefined,
			bulkUpsert: canBulkUpsert ? (values, options) => adapter.bulkUpsertRows!(ctx, values, execute, options) : undefined,
			signal: controller.signal,
			describeError: (error) => writeErrorMessages(error, 'create').join(' '),
			onProgress: (progress) => setPhase((current) => (current.step === 'running' ? { ...current, progress } : current)),
		});
		if (result.created > 0 || (result.updated ?? 0) > 0 || (result.upserted ?? 0) > 0) void invalidateTables([model]);
		track(result.manifest, new Map([[model.key, model]]));
		setPhase({ step: 'done', issues, result, cancelled: controller.signal.aborted });
	}, [adapter, canBulkUpsert, canCreateBatch, ctx, duplicateMode, execute, invalidateTables, matchKey, model, phase, previewOnly, track, updateColumns]);

	const startWorkbook = useCallback(async () => {
		const write: WorkbookWritePlan | null = phase.step === 'source' ? workbookWrite.plan : phase.step === 'mapping' ? split.plan : null;
		if (!write || write.problems.length > 0) return;
		const controller = new AbortController();
		controllerRef.current = controller;
		const total = write.plan.summary.rowCount;
		const sent = new Map<string, { done: number; failed: number }>();
		setPhase({ step: 'running', rows: [], issues: [], progress: { done: 0, created: 0, failed: 0, total } });
		const result = await executeWorkbookWrite(write, {
			adapter,
			execute,
			duplicateMode: workbookDuplicateMode,
			createMissingParents: phase.step === 'source' && createMissingParents,
			signal: controller.signal,
			onProgress: ({ done, failed }, table) => {
				sent.set(table, { done, failed });
				const sum = [...sent.values()].reduce((left, right) => ({ done: left.done + right.done, failed: left.failed + right.failed }));
				setPhase((current) => (current.step === 'running' ? { ...current, progress: { ...current.progress, ...sum } } : current));
			},
		});
		void invalidateTables(result.manifest.tables.flatMap<TableModel>(({ table }) => write.models.get(table) ?? []));
		track(result.manifest, write.models);
		setPhase({
			step: 'workbook-done',
			result,
			labels: new Map([...write.models].map(([key, { name }]) => [key, name])),
			failedRows: workbookFailedRows(write, result),
		});
	}, [adapter, createMissingParents, execute, invalidateTables, phase.step, split.plan, track, workbookDuplicateMode, workbookWrite.plan]);

	const cancel = useCallback(() => controllerRef.current?.abort(), []);

	const back = useCallback(() => {
		controllerRef.current?.abort();
		setPhase((current) => {
			if (current.step === 'mapping') return { step: 'source', reading: false, error: null };
			if (current.step === 'review' || current.step === 'checking') return { step: 'mapping' };
			return current;
		});
	}, []);

	const reset = useCallback(() => {
		controllerRef.current?.abort();
		setSource(null);
		setLocalWorkbook(null);
		setMapping([]);
		setDuplicateMode('fail');
		setCreateMissingParents(false);
		setWorkbookDuplicateMode('fail');
		setSplitWorkbook(false);
		resetSplit();
		track(undefined, new Map());
		setPhase({ step: 'source', reading: false, error: null });
	}, [resetSplit, track]);

	return {
		phase,
		unavailableReason: unavailableReasonOf(model, targets),
		targets,
		source,
		mapping,
		duplicateMode,
		setDuplicateMode,
		canBulkCreate,
		canBulkUpsert,
		matchKey,
		duplicatePreview,
		loadingDuplicatePreview,
		workbookPlan,
		workbookSheets,
		normalization,
		problems,
		loadingLinkedTables,
		readText,
		readFiles,
		selectSheet,
		setDelimiter,
		setTarget,
		check,
		start,
		workbookWrite,
		createMissingParents,
		setCreateMissingParents,
		workbookDuplicateMode,
		setWorkbookDuplicateMode,
		splitWorkbook,
		setSplitWorkbook,
		split,
		startWorkbook,
		undo,
		cancel,
		back,
		reset,
	};
}
