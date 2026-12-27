'use client';

import type { ColumnType, DateOrder, FieldKind } from '@constructive-io/tabular-import';
import {
	ArrowRight,
	AtSign,
	Braces,
	Calendar,
	CircleAlert,
	Fingerprint,
	Hash,
	Link2,
	List,
	type LucideIcon,
	ToggleLeft,
	TriangleAlert,
	Type,
	UserRound,
	Waypoints,
} from 'lucide-react';
import * as React from 'react';

import { plural } from '../../lib/intl';
import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../select';
import { CsvCard, CsvCardTitle, CsvChip, CsvDateQuestion, CsvPrivacyNote, CsvProblems } from './csv-import-parts';
import type { CsvProposalView } from './csv-import-types';

export type CsvImportProposalCardProps = {
	view: CsvProposalView;
	/** Locks every control while a change or the answer is in flight. */
	busy?: boolean;
	onTableChange?: (table: string) => void;
	onNewTable?: () => void;
	onDateOrderChange?: (order: DateOrder) => void;
	onLinkMatchChange?: (field: string, match: string) => void;
	/** Opens the host's editor for the column mapping, or for a new table's columns. */
	onEditColumns?: () => void;
	onConfirm: () => void;
	onCancel: () => void;
	privacyNote?: React.ReactNode;
	className?: string;
};

const NEW_TABLE = '__new__';

const COLUMN_TYPE_LABELS: Record<ColumnType, string> = {
	text: 'Text',
	number: 'Number',
	date: 'Date',
	yes_no: 'Yes or no',
	email: 'Email',
};

const FIELD_ICONS: Record<FieldKind, LucideIcon> = {
	text: Type,
	email: AtSign,
	url: Link2,
	integer: Hash,
	bigint: Hash,
	decimal: Hash,
	boolean: ToggleLeft,
	date: Calendar,
	datetime: Calendar,
	enum: List,
	uuid: Fingerprint,
	json: Braces,
	link: Waypoints,
};

const countOf = (count: number, noun: string) =>
	`${count.toLocaleString()} ${plural(count, { one: noun, other: `${noun}s` })}`;

function FieldIcon({ kind }: { kind: FieldKind }) {
	const Icon = FIELD_ICONS[kind];
	return <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />;
}

const GRID_ROW = 'grid grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)] items-center gap-x-3 px-3';

function MappingGrid({ view }: { view: CsvProposalView }) {
	const fields = new Map(view.fields.map((field) => [field.name, field]));
	return (
		<div className={cn('overflow-hidden rounded-lg border border-border/70')}>
			<div
				className={cn(
					GRID_ROW,
					'border-b border-border/70 bg-muted/50 py-1.5 text-[0.6875rem] font-medium tracking-wide text-muted-foreground uppercase',
				)}
			>
				<span>File column</span>
				<span />
				<span>{view.newTable ? 'New column' : 'Field'}</span>
			</div>
			<ul className={cn('divide-y divide-border/50')}>
				{view.columns.map((column, i) => {
					const field = column.field ? fields.get(column.field) : undefined;
					return (
						<li key={`${i}-${column.header}`} className={cn(GRID_ROW, 'py-1.5')}>
							<span className={cn('flex min-w-0 flex-col')}>
								<span
									title={column.header}
									className={cn(
										'truncate text-[0.8125rem] font-medium',
										field ? 'text-foreground' : 'text-muted-foreground',
									)}
								>
									{column.header}
								</span>
								<span className={cn('truncate text-[0.6875rem] text-muted-foreground/80')}>
									{column.sample || 'empty'}
									{view.sourceProfile?.columns[i] && ` · ${view.sourceProfile.columns[i].type}`}
								</span>
							</span>
							<ArrowRight
								aria-hidden
								className={cn('size-3.5', field ? 'text-muted-foreground' : 'text-muted-foreground/30')}
							/>
							{field ? (
								<span className={cn('flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5')}>
									<FieldIcon kind={field.kind} />
									<span className={cn('truncate text-[0.8125rem] text-foreground')}>{field.label}</span>
									{view.newTable && (
										<span className={cn('text-[0.6875rem] text-muted-foreground')}>
											{COLUMN_TYPE_LABELS[view.newTable.columns[i]!.type]}
											{view.newTable.columns[i]?.unique && ' · Unique'}
										</span>
									)}
									{column.suggested && (
										<span
											className={cn(
												'rounded-full bg-info/10 px-1.5 text-[0.65625rem] font-medium text-info-foreground',
											)}
										>
											Suggested
										</span>
									)}
								</span>
							) : (
								<span className={cn('truncate text-[0.8125rem] text-muted-foreground/70 italic')}>Not imported</span>
							)}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

function Normalization({ preview }: { preview: NonNullable<CsvProposalView['normalization']> }) {
	return (
		<div className={cn('flex flex-col gap-1 rounded-lg bg-muted/60 px-3 py-2 text-xs')}>
			<p className="font-medium text-foreground">
				This sheet seems to hold {countOf(preview.parents.length + 1, 'table')}.
			</p>
			<ul className="flex flex-col gap-1 text-muted-foreground">
				{preview.parents.map((parent) => (
					<li key={parent.table}>
						<span className="text-foreground">{parent.table}</span>: {countOf(parent.rows, 'row')}, key{' '}
						{parent.keys.join(', ')}, columns {parent.columns.join(', ')}
						{parent.review > 0 && ` · ${countOf(parent.review, 'sheet row')} to check`}
					</li>
				))}
			</ul>
			<p className="text-muted-foreground">
				Preview only. This import writes {countOf(preview.rows, 'row')} into one table.
			</p>
		</div>
	);
}

/**
 * The agent's proposed import of one file, for the person to check before anything is written. It holds no state:
 * a change is reported to the host, which answers with a new `view`. A control without a callback is left out.
 */
export function CsvImportProposalCard({
	view,
	busy = false,
	onTableChange,
	onNewTable,
	onDateOrderChange,
	onLinkMatchChange,
	onEditColumns,
	onConfirm,
	onCancel,
	privacyNote,
	className,
}: CsvImportProposalCardProps) {
	const skipped = view.columns.filter((column) => !column.field).length;
	const { newTable, duplicatePreview } = view;
	const { sourceProfile } = view;
	const counts = duplicatePreview === 'unavailable' ? null : duplicatePreview;
	const ready = counts ? view.file.rows - counts.invalid : view.ready;
	const tableLabel = newTable
		? newTable.tableName
		: (view.tables.find((t) => t.name === view.table)?.label ?? view.table);
	const shownTable = newTable ? `${tableLabel} (new table)` : tableLabel;

	return (
		<CsvCard label="CSV import" className={className}>
			<CsvCardTitle
				title={
					<>
						Import into
						{view.tables.length && onTableChange ? (
							<Select
								value={newTable ? NEW_TABLE : view.table}
								onValueChange={(table) => {
									if (table === NEW_TABLE) onNewTable?.();
									else if (typeof table === 'string') onTableChange(table);
								}}
								disabled={busy}
							>
								<SelectTrigger size="sm" aria-label="Table" className="h-7 w-auto min-w-32 gap-2">
									<span className="truncate">{shownTable}</span>
								</SelectTrigger>
								<SelectContent>
									{view.tables.map((table) => (
										<SelectItem key={table.name} value={table.name}>
											{table.label}
										</SelectItem>
									))}
									{onNewTable || newTable ? <SelectItem value={NEW_TABLE}>New table</SelectItem> : null}
								</SelectContent>
							</Select>
						) : (
							<span className="truncate">{shownTable}</span>
						)}
					</>
				}
				detail={
					<span className="whitespace-normal">
						{view.file.name} · {countOf(sourceProfile?.rows ?? view.file.rows, 'row')}
						{sourceProfile && sourceProfile.sheet !== view.file.name && ` · ${sourceProfile.sheet}`}
						{newTable?.databaseName && (
							<>
								{' '}
								· in a new database <span className="font-medium text-foreground">{newTable.databaseName}</span>
							</>
						)}
					</span>
				}
			/>

			<div className={cn('flex flex-wrap gap-1.5')}>
				{counts ? (
					<>
						<CsvChip tone={counts.added ? 'success' : 'neutral'}>{counts.added.toLocaleString()} new</CsvChip>
						<CsvChip>{counts.matched.toLocaleString()} matched on key</CsvChip>
						<CsvChip tone={counts.invalid ? 'warning' : 'neutral'}>{counts.invalid.toLocaleString()} invalid</CsvChip>
					</>
				) : sourceProfile?.previewOnly ? (
					<CsvChip>{countOf(view.file.rows, 'sample row')}</CsvChip>
				) : (
					<CsvChip tone={view.ready ? 'success' : 'neutral'}>{countOf(view.ready, 'row')} ready</CsvChip>
				)}
				{!counts && !sourceProfile?.previewOnly && view.problemRows > 0 && (
					<CsvChip tone="warning">{view.problemRows.toLocaleString()} left out</CsvChip>
				)}
				{skipped > 0 && <CsvChip>{countOf(skipped, 'column')} not imported</CsvChip>}
			</div>

			<MappingGrid view={view} />

			{view.normalization && <Normalization preview={view.normalization} />}

			{view.fields.map(({ name, label, link, linkOptions }) => {
				if (
					!onLinkMatchChange ||
					!link ||
					!linkOptions ||
					linkOptions.length < 2 ||
					!view.columns.some((column) => column.field === name)
				)
					return null;
				const selected = view.linkMatches?.[name] ?? link.labelField;
				return (
					<div key={name} className="flex flex-wrap items-center gap-2 text-xs">
						<span>Match {label} by</span>
						<Select
							value={selected}
							disabled={busy}
							onValueChange={(match) => {
								if (typeof match === 'string') onLinkMatchChange(name, match);
							}}
						>
							<SelectTrigger size="sm" aria-label={`Match ${label} by`}>
								{linkOptions.find((option) => option.name === selected)?.label}
							</SelectTrigger>
							<SelectContent>
								{linkOptions.map((option) => (
									<SelectItem key={option.name} value={option.name}>
										{option.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				);
			})}

			{view.dateQuestion && onDateOrderChange && (
				<CsvDateQuestion sample={view.dateQuestion} order={view.dateOrder} disabled={busy} onPick={onDateOrderChange} />
			)}

			{view.missingRequired.length > 0 && (
				<p className={cn('flex items-start gap-2 text-[0.8125rem] text-destructive')}>
					<CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
					Choose a column for {view.missingRequired.join(' and ')}. Each new row needs it.
				</p>
			)}

			{view.notice && (
				<p role="status" className={cn('flex items-start gap-2 text-[0.8125rem] text-foreground')}>
					<TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
					{view.notice}
				</p>
			)}

			{view.blocked && (
				<p className={cn('flex items-start gap-2 text-[0.8125rem] text-destructive')}>
					<CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
					{view.blocked}
				</p>
			)}

			{!sourceProfile?.previewOnly && view.problemRows > 0 && (
				<CsvProblems
					summary={
						view.problemRows === 1
							? '1 row has problems and will not be imported.'
							: `${view.problemRows.toLocaleString()} rows have problems and will not be imported.`
					}
					problems={view.problems}
				/>
			)}

			<div className={cn('flex flex-col gap-1 text-xs text-muted-foreground')}>
				{duplicatePreview === 'unavailable' && <p>Could not preview match-key counts.</p>}
				{view.duplicateMode === 'upsert' && (
					<p>Update existing rows that match by {view.matchKey?.columns.join(', ')}. Add the rest.</p>
				)}
				{view.duplicateMode === 'skip' && (
					<p>
						{view.matchKey?.columns.length
							? `Skip existing rows that match by ${view.matchKey.columns.join(', ')}.`
							: 'Skip duplicate rows.'}
					</p>
				)}
				{newTable && (
					<p className="flex items-center gap-1.5">
						<UserRound aria-hidden className="size-3.5 shrink-0" />
						Only you can see these rows.
					</p>
				)}
				{view.ownerNote && (
					<p className="flex items-center gap-1.5">
						<UserRound aria-hidden className="size-3.5 shrink-0" />
						Each row is added as you.
					</p>
				)}
				<CsvPrivacyNote>{privacyNote}</CsvPrivacyNote>
			</div>

			<div className={cn('flex flex-wrap items-center justify-end gap-1.5')}>
				<Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
					Cancel
				</Button>
				{onEditColumns && (
					<Button type="button" variant="outline" size="sm" disabled={busy} onClick={onEditColumns}>
						{newTable ? 'Change columns' : 'Change mapping'}
					</Button>
				)}
				<Button
					type="button"
					size="sm"
					disabled={busy || ready === 0 || Boolean(view.blocked)}
					onClick={onConfirm}
					className="tabular-nums"
				>
					{newTable ? 'Create and import' : 'Import'} {countOf(ready, 'row')}
				</Button>
			</div>
		</CsvCard>
	);
}
