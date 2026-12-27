'use client';

import { type DateOrder, errorReportCsv, type ImportReport } from '@constructive-io/tabular-import';
import { Check, CircleAlert, CircleStop, Download, Table2, TriangleAlert } from 'lucide-react';
import * as React from 'react';

import { plural } from '../../lib/intl';
import { Button } from '../button';
import {
	CsvCard,
	CsvCardTitle,
	CsvChip,
	CsvDateQuestion,
	CsvPrivacyNote,
	CsvProblemList,
	CsvProblems,
} from './csv-import-parts';
import type { CsvRollbackState, CsvWorkbookReport, CsvWorkbookView } from './csv-import-types';

export type CsvWorkbookAnswer = { createMissingParents: boolean; dateOrder: DateOrder };

export type CsvWorkbookReviewCardProps = {
	view: CsvWorkbookView;
	onConfirm: (answer: CsvWorkbookAnswer) => void;
	onCancel: () => void;
	privacyNote?: React.ReactNode;
	className?: string;
};

export type CsvWorkbookResultCardProps = {
	report: CsvWorkbookReport;
	/** Leave out when the run can't be rolled back; null when it could be, but not from here. */
	rollback?: CsvRollbackState | null;
	onRollback?: () => void;
	onOpenTable?: (table: string) => void;
	className?: string;
};

const countOf = (count: number, noun: string) =>
	`${count.toLocaleString()} ${plural(count, { one: noun, other: `${noun}s` })}`;

/** Several files or sheets going into linked tables, for the person to check before anything is written. */
export function CsvWorkbookReviewCard({
	view,
	onConfirm,
	onCancel,
	privacyNote,
	className,
}: CsvWorkbookReviewCardProps) {
	const [createMissingParents, setCreateMissingParents] = React.useState(view.createMissingParents);
	const [dateOrder, setDateOrder] = React.useState(view.dateOrder);
	const [shownView, setShownView] = React.useState(view);
	const [sent, setSent] = React.useState(false);
	// A new view from the host is a new question: what was picked or answered no longer applies.
	if (view !== shownView) {
		setShownView(view);
		setCreateMissingParents(view.createMissingParents);
		setDateOrder(view.dateOrder);
		setSent(false);
	}
	const preview = (dateOrder !== view.dateOrder && view.otherDateOrder) || view;
	const rows = preview.ready + (createMissingParents ? preview.missingParentRows : 0);
	const leftOut = preview.problemRows + (createMissingParents ? 0 : preview.missingParentRows);

	return (
		<CsvCard label="Workbook import" className={className}>
			<CsvCardTitle title={`Import into ${countOf(view.tables.length, 'table')}`} detail="Parents are written first." />
			<ol className="flex flex-col divide-y divide-border/50 rounded-lg border border-border/70">
				{view.tables.map((table) => (
					<li key={table.table} className="flex flex-col gap-1 px-3 py-2 text-xs">
						<span className="flex justify-between gap-2">
							<span className="font-medium text-foreground">{table.label}</span>
							<span className="text-muted-foreground tabular-nums">{countOf(table.rows, 'row')}</span>
						</span>
						{table.sheets.map((sheet) => (
							<span key={sheet.name} className="text-muted-foreground [overflow-wrap:anywhere]">
								{sheet.name}:{' '}
								{sheet.columns.map(({ header, field }) => `${header} → ${field ?? 'not imported'}`).join(', ')}
							</span>
						))}
					</li>
				))}
			</ol>
			{view.links.length > 0 && (
				<ul className="text-xs text-muted-foreground">
					{view.links.map((link) => (
						<li key={`${link.from}.${link.column}`}>
							{link.from} {link.column} finds its {link.to} by {link.key}.
						</li>
					))}
				</ul>
			)}
			<div className="flex flex-wrap gap-1.5">
				<CsvChip tone={rows ? 'success' : 'neutral'}>{countOf(rows, 'row')} ready</CsvChip>
				{leftOut > 0 && <CsvChip tone="warning">{leftOut.toLocaleString()} left out</CsvChip>}
			</div>
			{preview.missingParentRows > 0 && (
				<label className="flex items-start gap-2 text-[0.8125rem] text-foreground">
					<input
						type="checkbox"
						className="mt-1"
						checked={createMissingParents}
						disabled={sent}
						onChange={(event) => setCreateMissingParents(event.target.checked)}
					/>
					Create missing parent records ({countOf(preview.missingParentRows, 'row')} refer to one that is not there). A
					parent that needs more than its key is not created.
				</label>
			)}
			{view.dateQuestion && (
				<CsvDateQuestion sample={view.dateQuestion} order={dateOrder} disabled={sent} onPick={setDateOrder} />
			)}
			{preview.problems.length > 0 && (
				<CsvProblems
					summary="Some rows have problems."
					problems={preview.problems.map((problem) => ({ ...problem, reason: `${problem.sheet}: ${problem.reason}` }))}
				/>
			)}
			{view.blocked && (
				<p className="flex items-start gap-2 text-[0.8125rem] text-destructive">
					<CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
					{view.blocked}
				</p>
			)}
			<CsvPrivacyNote>{privacyNote}</CsvPrivacyNote>
			<div className="flex justify-end gap-1.5">
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={sent}
					onClick={() => {
						setSent(true);
						onCancel();
					}}
				>
					Cancel
				</Button>
				<Button
					type="button"
					size="sm"
					className="tabular-nums"
					disabled={sent || rows === 0 || Boolean(view.blocked)}
					onClick={() => {
						setSent(true);
						onConfirm({ createMissingParents, dateOrder });
					}}
				>
					Import {countOf(rows, 'row')}
				</Button>
			</div>
		</CsvCard>
	);
}

function downloadCsv(fileName: string, body: string) {
	const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = `${fileName.replace(/\.[^.]+$/, '')}-errors.csv`;
	link.click();
	window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RollbackControls({ state, onRollback }: { state: CsvRollbackState | null; onRollback: () => void }) {
	const [confirming, setConfirming] = React.useState(false);
	if (state?.phase === 'rolled-back') return null;
	if (state === null) {
		return (
			<p className="text-xs text-muted-foreground">Rollback is only available in the session that ran this import.</p>
		);
	}
	return (
		<div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
			{state.phase === 'failed' && (
				<p role="alert" className="text-destructive">
					{state.error}
				</p>
			)}
			{confirming && (
				<p>
					This removes imported rows and restores updated columns to their previous values, even if they were edited
					after the import. Any table or database created for the import will remain.
				</p>
			)}
			<div className="flex justify-end gap-1.5">
				{confirming && (
					<Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
						Cancel
					</Button>
				)}
				<Button
					type="button"
					variant={confirming ? 'destructive' : 'outline'}
					size="sm"
					disabled={state.phase === 'rolling-back'}
					onClick={() => {
						setConfirming(!confirming);
						if (confirming) onRollback();
					}}
				>
					{state.phase === 'rolling-back' ? 'Rolling back…' : confirming ? 'Confirm rollback' : 'Roll back import'}
				</Button>
			</div>
		</div>
	);
}

/** What a workbook import wrote, table by table, with each sheet's failed rows. */
export function CsvWorkbookResultCard({
	report,
	rollback,
	onRollback,
	onOpenTable,
	className,
}: CsvWorkbookResultCardProps) {
	if (report.outcome === 'cancelled') {
		return (
			<CsvCard label="Workbook import" className={className}>
				<p className="text-[0.8125rem] text-muted-foreground">
					{report.signInCanceled ? 'Sign-in canceled.' : 'Import canceled.'} Nothing was written.
				</p>
			</CsvCard>
		);
	}
	const rolledBack = rollback?.phase === 'rolled-back';
	const added = report.tables.reduce((n, t) => n + t.added + t.parentsCreated, 0);
	const incomplete = report.tables.some((t) => t.failed || t.notSent);
	const stopped = report.outcome === 'stopped';
	const summary = [report.error, stopped && !report.error && (report.signInCanceled ? 'Sign-in canceled.' : 'Stopped.')]
		.filter(Boolean)
		.join(' ');
	const Icon = stopped && !rolledBack ? CircleStop : incomplete && !rolledBack ? TriangleAlert : Check;

	return (
		<CsvCard label="Workbook import" className={className}>
			<CsvCardTitle
				tone={rolledBack || stopped ? 'neutral' : incomplete ? 'warning' : 'success'}
				icon={<Icon className="size-4.5" />}
				title={rolledBack ? 'Import rolled back' : `Added ${countOf(added, 'row')}.`}
				detail={summary}
			/>
			<ul className="flex flex-col divide-y divide-border/50 rounded-lg border border-border/70">
				{report.tables.map((table) => (
					<li key={table.table} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
						<span className="min-w-0 flex-1 font-medium text-foreground">{table.label}</span>
						<span className="text-muted-foreground tabular-nums">
							{[
								`${table.added.toLocaleString()} of ${table.total.toLocaleString()} added`,
								table.parentsCreated && `${countOf(table.parentsCreated, 'parent')} created`,
								table.failed && `${table.failed.toLocaleString()} not added`,
								table.notSent && `${table.notSent.toLocaleString()} not sent`,
							]
								.filter(Boolean)
								.join(' · ')}
						</span>
						{onOpenTable && !rolledBack && table.added + table.parentsCreated > 0 && (
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								aria-label={`Open ${table.label}`}
								onClick={() => onOpenTable(table.table)}
							>
								<Table2 aria-hidden="true" className="size-3.5" />
							</Button>
						)}
					</li>
				))}
			</ul>
			{report.sheets.map((sheet) => (
				<div key={sheet.name} className="overflow-hidden rounded-lg border border-border/70">
					<div className="flex items-center gap-2 px-3 py-1.5 text-xs">
						<span className="min-w-0 flex-1 truncate font-medium">{sheet.name}</span>
						<Button
							type="button"
							variant="ghost"
							size="xs"
							className="gap-1.5"
							// errorReportCsv reads only the header and the failed rows.
							onClick={() => downloadCsv(sheet.name, errorReportCsv(sheet as unknown as ImportReport))}
						>
							<Download aria-hidden="true" className="size-3.5" />
							Download error report
						</Button>
					</div>
					<CsvProblemList
						problems={sheet.failures.map(({ row, column, reason }) => ({ row, column, value: '', reason }))}
					/>
				</div>
			))}
			{rollback !== undefined && onRollback && <RollbackControls state={rollback} onRollback={onRollback} />}
		</CsvCard>
	);
}
