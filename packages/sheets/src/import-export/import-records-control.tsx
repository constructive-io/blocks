// The Import button and its dialog: file or pasted rows, column mapping, a
// checked preview, the import with progress and cancel, and the error report.

import { useId, useState } from 'react';
import { RiUploadLine } from '@remixicon/react';

import type { TableModel } from '@constructive-io/data';
import type { WorkbookSource } from '@constructive-io/tabular-import';
import { Button } from '@constructive-io/ui/button';
import {
	Dialog,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogPanel,
	DialogPopup,
	DialogTitle,
} from '@constructive-io/ui/dialog';

import { ToolButton } from '../grid/toolbar/toolbar-button';
import { downloadTextFile, importErrorReportText, safeFileName } from './files';
import { failedRowsCsv } from './failed-rows';
import type { ImportIssue } from './import-plan';
import { DoneStep, MappingStep, ReviewStep, RunningStep, SourceStep, WorkbookDoneStep } from './import-steps';
import { useImportRecords } from './use-import-records';

export interface ImportRecordsControlProps {
	/** The table to add records to, or null while it loads. */
	model: TableModel | null;
	/** Name used in the dialog title and the error report's file name. Default: the table name. */
	tableLabel?: string;
	/** Parsed sheets or preview-only table_schema artifacts supplied by the host. */
	workbookSources?: readonly WorkbookSource[];
	/** Called when the import dialog opens or closes; keep the control mounted while it is open. */
	onOpenChange?: (open: boolean) => void;
}

const DESCRIPTIONS = {
	source: 'Each row of the file becomes a new record.',
	mapping: 'Choose the field each column of the file fills. Columns set to "Do not import" are left out.',
	checking: 'Checking every row of the file.',
	review: 'Rows with problems are not imported. The error report lists them.',
	running: 'Importing records. Rows already sent still finish when you cancel.',
	done: 'The import has finished.',
	'workbook-done': 'The import has finished.',
} as const;

export function ImportRecordsControl({ model, tableLabel, workbookSources, onOpenChange }: ImportRecordsControlProps) {
	const flow = useImportRecords(model, workbookSources);
	const [open, setOpenState] = useState(false);
	const setOpen = (next: boolean) => {
		setOpenState(next);
		onOpenChange?.(next);
	};
	const reasonId = useId();
	const { phase } = flow;
	const label = tableLabel ?? model?.name ?? 'records';
	const busy = phase.step === 'running' || phase.step === 'checking' || flow.undo.running;
	const finished = phase.step === 'done' || phase.step === 'workbook-done';
	const workbook = phase.step === 'source' ? flow.workbookWrite.plan : null;
	// The first step has no actions of its own (the file and paste buttons sit in the step), so it has no footer band.
	const hasActions = phase.step !== 'source' || Boolean(workbook && workbook.problems.length === 0);

	const downloadReport = () => {
		if (phase.step === 'review') downloadTextFile(importErrorReportText(phase.issues), safeFileName(label, '-import-problems.csv'));
		if (phase.step === 'done') {
			const { result, issues } = phase;
			downloadTextFile(
				importErrorReportText([...issues, ...result.failures], result.notSent),
				safeFileName(label, '-import-errors.csv'),
			);
		}
		if (phase.step === 'workbook-done') {
			const failures = phase.result.tables.flatMap((table) => table.failures.map((failure): ImportIssue =>
				({ row: failure.row, column: failure.column, columnIndex: null, reason: `${failure.sourceSheet}: ${failure.reason}` })));
			downloadTextFile(importErrorReportText(failures), safeFileName(label, '-import-errors.csv'));
		}
	};
	const downloadFailedRows = () => {
		if (!flow.source) return;
		const { issues, notSent }: { issues: readonly ImportIssue[]; notSent: readonly number[] } = phase.step === 'done'
			? { issues: [...phase.issues, ...phase.result.failures], notSent: phase.result.notSent }
			: { issues: phase.step === 'review' ? phase.issues : [], notSent: [] };
		downloadTextFile(failedRowsCsv(flow.source.table, issues, notSent), safeFileName(label, '-failed-rows.csv'));
	};
	const splitRows = flow.split.plan?.plan.stages.find((stage) => stage.targetTable === model?.key)?.rows.length ?? 0;
	const reportCount =
		phase.step === 'review'
			? phase.issues.length
			: phase.step === 'done'
				? phase.issues.length + phase.result.failures.length + phase.result.notSent.length
				: phase.step === 'workbook-done'
					? phase.result.tables.reduce((sum, table) => sum + table.failures.length, 0)
					: 0;

	const close = () => {
		if (busy) return;
		setOpen(false);
		if (finished) flow.reset();
	};

	return (
		<>
			<span title={flow.unavailableReason ?? undefined} className='inline-flex'>
				<ToolButton
					icon={RiUploadLine}
					label='Import'
					title={flow.unavailableReason ? undefined : 'Import records from spreadsheet files'}
					disabled={Boolean(flow.unavailableReason)}
					aria-describedby={flow.unavailableReason ? reasonId : undefined}
					onClick={() => setOpen(true)}
				/>
				{flow.unavailableReason && (
					<span id={reasonId} className='sr-only'>
						{flow.unavailableReason}
					</span>
				)}
			</span>
			<Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
				<DialogPopup className='max-w-3xl' showCloseButton={!busy}>
					<DialogHeader>
						<DialogTitle>Import into {label}</DialogTitle>
						<DialogDescription>{DESCRIPTIONS[phase.step]}</DialogDescription>
					</DialogHeader>
					<DialogPanel>
						{phase.step === 'source' && <SourceStep flow={flow} />}
						{phase.step === 'mapping' && <MappingStep flow={flow} />}
						{phase.step === 'checking' && (
							<p role='status' className='text-sm'>
								Checking {flow.source?.table.records.length.toLocaleString()} rows…
							</p>
						)}
						{phase.step === 'review' && <ReviewStep flow={flow} rows={phase.rows} issues={phase.issues} />}
						{phase.step === 'running' && <RunningStep progress={phase.progress} />}
						{phase.step === 'done' && <DoneStep result={phase.result} issues={phase.issues} cancelled={phase.cancelled} undo={flow.undo} />}
						{phase.step === 'workbook-done' && <WorkbookDoneStep result={phase.result} labels={phase.labels} failedRows={phase.failedRows} undo={flow.undo} />}
					</DialogPanel>
					{hasActions && (
						<DialogFooter>
							{reportCount > 0 && (
								<Button variant='outline' onClick={downloadReport}>
									Download error report
								</Button>
							)}
							{reportCount > 0 && phase.step !== 'workbook-done' && (
								<Button variant='outline' onClick={downloadFailedRows}>
									Download failed rows
								</Button>
							)}
							{(phase.step === 'mapping' || phase.step === 'review') && (
								<Button variant='ghost' onClick={flow.back}>
									Back
								</Button>
							)}
							{(phase.step === 'running' || phase.step === 'checking') && (
								<Button variant='outline' onClick={flow.cancel}>
									Cancel
								</Button>
							)}
							{phase.step === 'mapping' && flow.split.enabled && (
								<Button
									disabled={!flow.split.plan || flow.split.plan.problems.length > 0}
									onClick={() => void flow.startWorkbook()}
								>
									{flow.split.loading ? 'Loading linked tables…' : `Import ${splitRows.toLocaleString()} ${splitRows === 1 ? 'row' : 'rows'}`}
								</Button>
							)}
							{phase.step === 'mapping' && !flow.split.enabled && (
								<Button
									disabled={flow.workbookPlan?.previewOnly || flow.problems.length > 0 || flow.loadingLinkedTables}
									title={flow.loadingLinkedTables ? 'The linked tables are still loading.' : undefined}
									onClick={() => void flow.check()}
								>
									{flow.loadingLinkedTables ? 'Loading linked tables…' : 'Check rows'}
								</Button>
							)}
							{phase.step === 'review' && (
								<Button
									disabled={flow.workbookPlan?.previewOnly || phase.rows.length === 0}
									title={phase.rows.length === 0 ? 'No row is ready to import.' : undefined}
									onClick={() => void flow.start()}
								>
									{phase.rows.length === 0 ? 'Nothing to import' : `Import ${phase.rows.length.toLocaleString()} ${phase.rows.length === 1 ? 'row' : 'rows'}`}
								</Button>
							)}
							{phase.step === 'source' && (
								<Button disabled={phase.reading} onClick={() => void flow.startWorkbook()}>Import all sheets</Button>
							)}
							{finished && (
								<>
									{(flow.undo.available || flow.undo.running) && (
										<Button variant='outline' disabled={flow.undo.running} onClick={() => void flow.undo.undo()}>
											{flow.undo.running ? 'Undoing…' : flow.undo.result ? 'Retry undo' : 'Undo import'}
										</Button>
									)}
									<Button variant='outline' disabled={flow.undo.running} onClick={flow.reset}>
										Import another file
									</Button>
									<Button disabled={flow.undo.running} onClick={close}>Close</Button>
								</>
							)}
						</DialogFooter>
					)}
				</DialogPopup>
			</Dialog>
		</>
	);
}
