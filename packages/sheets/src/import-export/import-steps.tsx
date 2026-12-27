// The steps of the import dialog. Each step renders what `useImportRecords`
// holds; none of them reads or writes data on its own.

import { useId, useMemo, useRef, useState } from 'react';

import { Button } from '@constructive-io/ui/button';
import { Progress } from '@constructive-io/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@constructive-io/ui/select';
import { Textarea } from '@constructive-io/ui/textarea';

import type { ColumnValueKind } from '@constructive-io/data';
import type { ForeignKeyEdge, InferredForeignKey, WorkbookExecutionResult } from '@constructive-io/tabular-import';

import type { Delimiter } from './delimited-text';
import { fileColumnName, type ImportIssue, type ImportRow } from './import-plan';
import type { ImportProgress, ImportRunResult } from './run-import';
import type { ImportUndo } from './use-import-undo';
import type { UseImportRecordsResult } from './use-import-records';

/** Rows the review step shows. */
export const PREVIEW_ROWS = 20;

const SKIP = '__skip__';

const DELIMITER_NAMES: Record<Delimiter, string> = { ',': 'Comma', '\t': 'Tab', ';': 'Semicolon', '|': 'Vertical bar' };

function plural(count: number, one: string, many = `${one}s`): string {
	return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

function Problems({ items, label }: { items: readonly string[]; label: string }) {
	if (items.length === 0) return null;
	return (
		<div role='alert' aria-label={label} className='border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm'>
			<ul className='list-disc space-y-1 ps-4'>
				{items.map((item) => (
					<li key={item}>{item}</li>
				))}
			</ul>
		</div>
	);
}

function joinLabel(edge: ForeignKeyEdge): string {
	return (edge.compositeColumns ?? [edge]).map(({ fromColumn, toColumn }) =>
		`${edge.fromTable}.${fromColumn} → ${edge.toTable}.${toColumn}`
	).join(', ');
}

function WorkbookPreview({ flow }: { flow: UseImportRecordsResult }) {
	const plan = flow.workbookPlan;
	const joins: readonly InferredForeignKey[] = plan?.foreignKeys ?? [];
	return (
		<>
			{plan && (
				<section aria-label='Workbook preview' className='border-border space-y-1 rounded-md border p-3 text-sm'>
					<p className='font-medium'>Workbook preview: {plural(plan.summary.sheetCount, 'sheet')}</p>
					{plan.previewOnly && <p>This is a preview-only schema and sample plan. To import records, supply the original sheets.</p>}
					{plan.stages.length > 0 && <p>Parent-first order: {plan.stages.map(({ targetTable }) => targetTable).join(' → ')}</p>}
					{joins.length ? (
						<ul className='list-disc ps-4'>
							{joins.map((edge) => (
								<li key={joinLabel(edge)}>
									{joinLabel(edge)} ({Math.round(edge.confidence * 100)}% confidence, {Math.round(edge.matchRatio * 100)}% match)
								</li>
							))}
						</ul>
					) : <p>No joins inferred.</p>}
					<Problems items={Array.from(new Set(plan.issues.filter(({ kind }) => kind === 'cycle').map(({ reason }) => reason)))} label='Workbook planning problem' />
				</section>
			)}
			{!plan?.previewOnly && flow.workbookSheets.length > 0 && (
				<label className='flex flex-wrap items-center gap-2 text-sm'>
					Sheet to import
					<select
						aria-label='Sheet to import'
						className='border-input bg-background rounded-md border p-1'
						defaultValue=''
						disabled={flow.phase.step === 'source' && flow.phase.reading}
						onChange={(event) => { if (event.target.value !== '') flow.selectSheet(Number(event.target.value)); }}
					>
						<option value='' disabled>Choose a sheet</option>
						{flow.workbookSheets.map(({ name, hasRows }, index) => <option key={index} value={index} disabled={!hasRows}>{name}</option>)}
					</select>
				</label>
			)}
		</>
	);
}

/** What "Import all sheets" writes, or why it cannot. */
function WorkbookWriteOptions({ flow }: { flow: UseImportRecordsResult }) {
	const { plan, loading } = flow.workbookWrite;
	if (loading) return <p role='status' className='text-sm'>Loading the tables of the workbook…</p>;
	if (!plan) return null;
	const label = (key: string) => plan.models.get(key)?.name ?? key;
	return (
		<section aria-label='Import all sheets' className='border-border space-y-1 rounded-md border p-3 text-sm'>
			{plan.problems.length > 0 ? (
				<>
					<p>To import every sheet at once, name each sheet after its table.</p>
					<ul className='list-disc ps-4'>
						{plan.problems.map((problem) => <li key={problem}>{problem}</li>)}
					</ul>
				</>
			) : (
				<>
					<p>Writes in this order: {plan.plan.stages.map(({ targetTable }) => label(targetTable)).join(' → ')}</p>
					{plan.sheets.filter(({ ignored }) => ignored.length > 0).map(({ sheet, ignored }) => (
						<p key={sheet}>Columns of {sheet} that are not imported: {ignored.join(', ')}.</p>
					))}
					<label className='flex items-center gap-2'>
						<input
							type='checkbox'
							aria-label='Create missing parent records'
							checked={flow.createMissingParents}
							onChange={(event) => flow.setCreateMissingParents(event.target.checked)}
						/>
						Create missing parent records
					</label>
				</>
			)}
		</section>
	);
}

export function SourceStep({ flow }: { flow: UseImportRecordsResult }) {
	const fileRef = useRef<HTMLInputElement>(null);
	const pasteId = useId();
	const [pasted, setPasted] = useState('');
	const phase = flow.phase.step === 'source' ? flow.phase : null;

	return (
		<div
			className='space-y-4'
			onDragOver={(event) => event.preventDefault()}
			onDrop={(event) => {
				event.preventDefault();
				void flow.readFiles(Array.from(event.dataTransfer.files));
			}}
		>
			<WorkbookPreview flow={flow} />
			<WorkbookWriteOptions flow={flow} />
			<div className='border-input flex flex-col items-center gap-2 rounded-md border border-dashed px-4 py-6 text-center'>
				<p className='text-sm'>Choose or drop CSV or tab-separated files. The first row must name the columns. You can also preview a table_schema JSON artifact.</p>
				<input
					ref={fileRef}
					type='file'
					accept='.csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,text/plain,application/json'
					multiple
					aria-label='Choose a file to import'
					className='sr-only'
					tabIndex={-1}
					onChange={(event) => {
						const files = Array.from(event.target.files ?? []);
						event.target.value = '';
						void flow.readFiles(files);
					}}
				/>
				<Button variant='outline' size='sm' disabled={phase?.reading} onClick={() => fileRef.current?.click()}>
					{phase?.reading ? 'Reading the file…' : 'Choose a file'}
				</Button>
			</div>
			<div className='space-y-2'>
				<label htmlFor={pasteId} className='text-sm font-medium'>
					Or paste rows from a spreadsheet
				</label>
				<Textarea
					id={pasteId}
					rows={6}
					value={pasted}
					placeholder={'name,code\nFirst record,A1'}
					onChange={(event) => setPasted(event.target.value)}
				/>
				<div className='flex justify-end'>
					<Button variant='outline' size='sm' disabled={pasted.trim() === '' || phase?.reading} onClick={() => flow.readText(pasted, '')}>
						Use pasted rows
					</Button>
				</div>
			</div>
			{phase?.error && <Problems items={[phase.error]} label='The rows cannot be read' />}
		</div>
	);
}

function NormalizationPreview({ flow }: { flow: UseImportRecordsResult }) {
	const preview = flow.normalization;
	if (!preview) return null;
	return (
		<section aria-label='Normalization preview' className='border-border space-y-2 rounded-md border p-3 text-sm'>
			<p className='font-medium'>Normalization preview</p>
			<p>These suggested tables are not created by this import.</p>
			{preview.inference.parents.map(({ table, extraction, foreignKey, dirtyCells }) => (
				<div key={table.name}>
					<p>{table.name}: {plural(preview.plan.stages.find(({ targetTable }) => targetTable === table.name)?.rows.length ?? 0, 'extracted row')}. Natural key: {extraction.naturalKeyColumns.join(', ')}.</p>
					<p>{joinLabel(foreignKey)}</p>
					{dirtyCells.length > 0 && (
						<p>
							{plural(dirtyCells.length, 'cell', 'cells')} to review:{' '}
							{dirtyCells.slice(0, PREVIEW_ROWS).map(({ row, column, kind }) => `row ${row}, ${column} (${kind.replaceAll('_', ' ')})`).join('; ')}
							{dirtyCells.length > PREVIEW_ROWS && '; more not shown'}.
						</p>
					)}
				</div>
			))}
		</section>
	);
}

export function MappingStep({ flow }: { flow: UseImportRecordsResult }) {
	const { source, mapping, targets } = flow;
	const labels = useMemo(
		() => Object.fromEntries([[SKIP, 'Do not import'], ...targets.map((target) => [target.key, target.label])]) as Record<string, string>,
		[targets],
	);
	if (!source) return null;
	const { table } = source;
	const sample = table.records[0]?.fields ?? [];
	const error = flow.phase.step === 'mapping' ? flow.phase.error ?? null : null;

	return (
		<div className='space-y-4'>
			<NormalizationPreview flow={flow} />
			<div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
				<span role='status'>
					{plural(table.records.length, 'row')} in {source.name}
				</span>
				{source.text !== null && <span className='flex items-center gap-2'>
					<span className='text-muted-foreground'>Separator</span>
					<Select value={table.delimiter} onValueChange={(value) => flow.setDelimiter(value as Delimiter)}>
						<SelectTrigger size='sm' className='w-[9rem]' aria-label='Separator'>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{(Object.keys(DELIMITER_NAMES) as Delimiter[]).map((delimiter) => (
								<SelectItem key={delimiter} value={delimiter}>
									{DELIMITER_NAMES[delimiter]}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</span>}
			</div>
			{source.warnings.length > 0 && (
				<p role='status' className='rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm'>
					{source.warnings.join(' ')}
				</p>
			)}
			<table className='w-full text-sm'>
				<caption className='sr-only'>Columns of the file and the field each one fills</caption>
				<thead className='text-muted-foreground text-left text-xs'>
					<tr>
						<th className='py-1 pe-3 font-medium'>Column of the file</th>
						<th className='py-1 pe-3 font-medium'>First value</th>
						<th className='py-1 font-medium'>Import into</th>
					</tr>
				</thead>
				<tbody>
					{table.header.map((_, index) => {
						const name = fileColumnName(table.header, index);
						return (
							<tr key={index} className='border-border/60 border-t'>
								<td className='py-1.5 pe-3 font-medium'>{name}</td>
								<td className='text-muted-foreground max-w-[12rem] truncate py-1.5 pe-3' title={sample[index] ?? ''}>
									{sample[index] ?? ''}
								</td>
								<td className='py-1.5'>
									<Select
										value={mapping[index] ?? SKIP}
										items={labels}
										onValueChange={(value) => flow.setTarget(index, value === SKIP ? null : value)}
									>
										<SelectTrigger size='sm' className='w-[14rem]' aria-label={`Field for ${name}`}>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value={SKIP}>Do not import</SelectItem>
											{targets.map((target) => (
												<SelectItem key={target.key} value={target.key}>
													{target.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
			<Problems items={error ? [error, ...flow.problems] : flow.problems} label='The import cannot be checked yet' />
		</div>
	);
}

/** Value kinds whose preview column is right-aligned with tabular figures. */
const NUMERIC_KINDS: ReadonlySet<ColumnValueKind> = new Set(['integer', 'bigint', 'decimal', 'float']);
/** Value kinds whose preview column uses tabular figures; dates and times stay left-aligned. */
const TABULAR_KINDS: ReadonlySet<ColumnValueKind> = new Set(['date', 'time', 'datetime', 'interval']);

/** Alignment and figures of a preview column, from the field its file column fills. */
function previewColumnClass(flow: UseImportRecordsResult, columnIndex: number): string {
	const target = flow.targets.find((candidate) => candidate.key === flow.mapping[columnIndex]);
	const kind = target?.kind === 'column' && !target.column.value.isArray ? target.column.value.kind : null;
	if (kind && NUMERIC_KINDS.has(kind)) return 'text-end tabular-nums';
	if (kind && TABULAR_KINDS.has(kind)) return 'tabular-nums';
	return '';
}

/** The reasons of each cell of the preview, by row and file column. */
function issuesByCell(issues: readonly ImportIssue[]): Map<string, string[]> {
	const out = new Map<string, string[]>();
	for (const issue of issues) {
		const key = `${issue.row}:${issue.columnIndex ?? ''}`;
		out.set(key, [...(out.get(key) ?? []), issue.reason]);
	}
	return out;
}

export function ReviewStep({ flow, rows, issues }: { flow: UseImportRecordsResult; rows: readonly ImportRow[]; issues: readonly ImportIssue[] }) {
	const { source, mapping } = flow;
	if (!source) return null;
	const failedRows = new Set(issues.map((issue) => issue.row)).size;
	const columns = mapping.flatMap((key, index) => (key ? [index] : []));
	const cells = issuesByCell(issues);
	const preview = source.table.records.slice(0, PREVIEW_ROWS);

	return (
		<div className='space-y-4'>
			<p role='status' className='text-sm'>
				{plural(rows.length, 'row is', 'rows are')} ready to import.
				{failedRows > 0 && ` ${plural(failedRows, 'row has', 'rows have')} problems and will not be imported.`}
			</p>
		{(flow.canBulkCreate || flow.canBulkUpsert) && (
				<div className='space-y-1'>
					<p className='text-sm font-medium'>Duplicate records</p>
					<Select
						value={flow.duplicateMode}
						onValueChange={(mode) => {
							if (mode === 'fail' || mode === 'skip' || mode === 'upsert') flow.setDuplicateMode(mode);
						}}
					>
						<SelectTrigger aria-label='Duplicate records'>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value='fail'>Fail on duplicates</SelectItem>
							{flow.canBulkCreate && <SelectItem value='skip'>Skip duplicates</SelectItem>}
							{flow.canBulkUpsert && <SelectItem value='upsert'>Update matching records</SelectItem>}
						</SelectContent>
					</Select>
					{flow.duplicateMode !== 'fail' && flow.matchKey && (
						<p className='text-muted-foreground text-xs'>Matching by {flow.matchKey.columns.join(', ')}.</p>
					)}
				</div>
			)}
			{flow.loadingDuplicatePreview && <p role='status' className='text-sm'>Checking for duplicate records…</p>}
			{flow.duplicatePreview?.counts && (
				<p role='status' aria-label='Duplicate preview' className='text-sm'>
					{flow.duplicatePreview.counts.toInsert.toLocaleString()} to add,{' '}
					{flow.duplicatePreview.counts.toUpdate.toLocaleString()} to update,{' '}
					{flow.duplicatePreview.counts.toSkip.toLocaleString()} to skip,{' '}
					{flow.duplicatePreview.counts.toFail.toLocaleString()} to fail. Matched on {flow.duplicatePreview.matchKey.columns.join(', ')}.
				</p>
			)}
			{flow.duplicatePreview?.error && <p role='alert' className='text-sm'>Duplicate preview is unavailable. The import can still be attempted.</p>}
			<div className='overflow-x-auto'>
				<table className='w-full text-sm'>
					<caption className='sr-only'>
						The first {Math.min(PREVIEW_ROWS, source.table.records.length)} rows of the file, checked
					</caption>
					<thead className='text-muted-foreground text-left text-xs'>
						<tr>
							<th className='py-1 pe-3 text-end font-medium'>Row</th>
							{/* Problems come before the values, so a wide file never pushes them out of view. */}
							<th className='min-w-[14rem] py-1 pe-3 font-medium'>Problems</th>
							{columns.map((index) => (
								<th key={index} className={`py-1 pe-3 font-medium ${previewColumnClass(flow, index)}`}>
									{fileColumnName(source.table.header, index)}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{preview.map((record) => {
							const rowProblems = issues.filter((issue) => issue.row === record.row).map((issue) => issue.reason);
							return (
								<tr key={record.row} className='border-border/60 border-t align-top'>
									<td className='text-muted-foreground py-1.5 pe-3 text-end tabular-nums'>{record.row}</td>
									<td className='text-destructive py-1.5 pe-3'>{rowProblems.join(' ')}</td>
									{columns.map((index) => {
										const reasons = cells.get(`${record.row}:${index}`);
										return (
											<td
												key={index}
												className={`max-w-[10rem] truncate py-1.5 pe-3 ${previewColumnClass(flow, index)}${reasons ? ' text-destructive' : ''}`}
												title={reasons ? reasons.join(' ') : record.fields[index] ?? ''}
												aria-invalid={reasons ? true : undefined}
											>
												{record.fields[index] ?? ''}
											</td>
										);
									})}
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
			{source.table.records.length > PREVIEW_ROWS && (
				<p className='text-muted-foreground text-xs'>
					Showing the first {PREVIEW_ROWS} rows. The error report lists the problems of every row.
				</p>
			)}
		</div>
	);
}

export function RunningStep({ progress }: { progress: ImportProgress }) {
	return (
		<div className='space-y-3'>
			<Progress value={progress.done} min={0} max={Math.max(progress.total, 1)} aria-label='Import progress' />
			<p role='status' aria-live='polite' className='text-sm tabular-nums'>
				{progress.done.toLocaleString()} of {plural(progress.total, 'row')} sent
				{progress.failed > 0 ? `, ${progress.failed.toLocaleString()} refused` : ''}.
			</p>
		</div>
	);
}

/** Reasons shown for refused rows; the report has every row. */
const TOP_REASONS = 5;

/**
 * Why the server refused rows, most common first, each with how many rows it refused:
 * "Another record already has this value. (1,150 rows)". The rest are counted in one line.
 */
export function refusalReasons(failures: readonly ImportIssue[], limit = TOP_REASONS): string[] {
	const counts = new Map<string, number>();
	for (const failure of failures) counts.set(failure.reason, (counts.get(failure.reason) ?? 0) + 1);
	const ranked = [...counts].sort((a, b) => b[1] - a[1]);
	const lines = ranked.slice(0, limit).map(([reason, count]) => `${reason} (${plural(count, 'row')})`);
	const rest = ranked.slice(limit).reduce((sum, [, count]) => sum + count, 0);
	if (rest > 0) lines.push(`${plural(rest, 'more row was', 'more rows were')} refused for other reasons; the report lists each one.`);
	return lines;
}

function UndoSummary({ undo }: { undo: ImportUndo }) {
	const { result, running } = undo;
	if (running) return <p role='status' className='text-sm'>Undoing the import…</p>;
	if (!result) return null;
	const counts = [
		result.deleted > 0 ? `${plural(result.deleted, 'record')} deleted` : null,
		result.restored > 0 ? `${plural(result.restored, 'record')} restored` : null,
	].filter(Boolean).join(', ');
	const unconfirmed = result.remaining.tables.reduce((sum, table) => sum + table.unconfirmed, 0);
	return (
		<>
			<p role='status' className='text-sm'>
				{result.complete ? 'Import undone.' : 'The import was only partly undone.'} {counts ? `${counts}.` : ''}
				{unconfirmed > 0 ? ` ${plural(unconfirmed, 'write was', 'writes were')} never confirmed; check the table.` : ''}
			</p>
			<Problems
				items={Array.from(new Set([...result.failures.map(({ table, reason }) => `${table}: ${reason}`), ...(result.stopReason ? [result.stopReason] : [])]))}
				label='Why the import was not undone'
			/>
		</>
	);
}

export function WorkbookDoneStep({ result, labels, undo }: { result: WorkbookExecutionResult; labels: ReadonlyMap<string, string>; undo: ImportUndo }) {
	return (
		<div className='space-y-3'>
			{result.tables.map((table) => {
				const name = labels.get(table.table) ?? table.table;
				const counts = [
					`${table.added.toLocaleString()} added`,
					table.parentsCreated > 0 ? `${plural(table.parentsCreated, 'missing parent')} created` : null,
					table.failures.length > 0 ? `${table.failures.length.toLocaleString()} failed` : null,
					table.notSent > 0 ? `${table.notSent.toLocaleString()} not sent` : null,
				].filter(Boolean).join(', ');
				return (
					<section key={table.table} aria-label={`Result for ${name}`} className='border-border space-y-1 rounded-md border p-3 text-sm'>
						<p className='font-medium'>{name}: {counts}</p>
						{table.failures.length > 0 && (
							<ul className='text-destructive list-disc ps-4'>
								{table.failures.slice(0, TOP_REASONS).map((failure) => (
									<li key={`${failure.sourceSheet}:${failure.row}`}>{failure.sourceSheet}, row {failure.row}: {failure.reason}</li>
								))}
								{table.failures.length > TOP_REASONS && <li>The error report lists every failed row.</li>}
							</ul>
						)}
					</section>
				);
			})}
			{result.outcome === 'cancelled' && <p className='text-sm'>The import was cancelled.</p>}
			{result.stopReason && <Problems items={[result.stopReason]} label='The import stopped' />}
			<UndoSummary undo={undo} />
		</div>
	);
}

export function DoneStep({ result, issues, cancelled, undo }: { result: ImportRunResult; issues: readonly ImportIssue[]; cancelled: boolean; undo: ImportUndo }) {
	const skipped = new Set(issues.map((issue) => issue.row)).size;
	const { updated = 0, upserted = 0, skipped: duplicates = 0 } = result;
	const lines = [
		result.created > 0 || upserted === 0 ? `${plural(result.created, 'record')} ${result.created === 1 ? 'was' : 'were'} added.` : null,
		updated > 0 ? `${plural(updated, 'record was', 'records were')} updated.` : null,
		upserted > 0 ? `${plural(upserted, 'record was', 'records were')} added or updated.` : null,
		duplicates > 0 ? `${plural(duplicates, 'row was', 'rows were')} skipped as ${duplicates === 1 ? 'a duplicate' : 'duplicates'}.` : null,
		result.failures.length > 0 ? `${plural(result.failures.length, 'row was', 'rows were')} refused.` : null,
		skipped > 0 ? `${plural(skipped, 'row was', 'rows were')} not imported because of problems in the file.` : null,
		result.notSent.length > 0
			? `${plural(result.notSent.length, 'row was', 'rows were')} not sent, because the import ${cancelled ? 'was cancelled' : 'stopped'}.`
			: null,
	].filter((line): line is string => Boolean(line));

	return (
		<div className='space-y-3'>
			<p role='status' className='text-sm'>
				{lines.join(' ')}
			</p>
			<Problems items={refusalReasons(result.failures)} label='Why rows were refused' />
			{result.stopReason && <Problems items={[result.stopReason]} label='The import stopped' />}
			<UndoSummary undo={undo} />
		</div>
	);
}
