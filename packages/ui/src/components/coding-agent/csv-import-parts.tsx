'use client';

import { type DateOrder, type ImportProblem, parseDay } from '@constructive-io/tabular-import';
import { FileSpreadsheet, Lock, TriangleAlert } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';

const TONES = {
	neutral: 'bg-muted text-muted-foreground',
	success: 'bg-success/15 text-success-foreground',
	warning: 'bg-warning/15 text-warning-foreground',
	destructive: 'bg-destructive/10 text-destructive',
} as const;

export function CsvCard({
	label,
	className,
	children,
}: {
	label: string;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<section aria-label={label} className={cn('flex min-w-0 flex-col rounded-xl bg-muted/40 p-1', className)}>
			<div className="flex min-w-0 flex-col gap-3 rounded-lg bg-popover p-4 dark:bg-background">{children}</div>
		</section>
	);
}

export function CsvCardTitle({
	tone = 'neutral',
	icon,
	title,
	detail,
}: {
	tone?: keyof typeof TONES;
	icon?: React.ReactNode;
	title: React.ReactNode;
	detail?: React.ReactNode;
}) {
	return (
		<div className="flex min-w-0 items-center gap-3">
			<span
				aria-hidden="true"
				className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', TONES[tone])}
			>
				{icon ?? <FileSpreadsheet className="size-4.5" />}
			</span>
			<div className="flex min-w-0 flex-1 flex-col">
				<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
					{title}
				</div>
				{detail ? <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{detail}</div> : null}
			</div>
		</div>
	);
}

export function CsvChip({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
	return (
		<span
			className={cn(
				'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
				TONES[tone],
			)}
		>
			{children}
		</span>
	);
}

/** A host's line on what the agent saw of the file. */
export function CsvPrivacyNote({ children }: { children: React.ReactNode }) {
	return children ? (
		<p className="flex items-center gap-1.5 text-xs text-muted-foreground">
			<Lock aria-hidden="true" className="size-3.5 shrink-0" />
			{children}
		</p>
	) : null;
}

export function CsvProblemList({ problems }: { problems: readonly ImportProblem[] }) {
	return (
		<ul className="flex max-h-44 flex-col divide-y divide-border/50 overflow-y-auto">
			{problems.map((problem, i) => (
				<li key={i} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-2 px-3 py-1.5 text-xs">
					<span className="text-muted-foreground tabular-nums">Row {problem.row}</span>
					<span className="text-foreground [overflow-wrap:anywhere]">
						{problem.column ? <span className="text-muted-foreground">{problem.column}: </span> : null}
						{problem.reason}
						{problem.value && !problem.reason.includes(problem.value) ? (
							<span className="text-muted-foreground"> “{problem.value}”</span>
						) : null}
					</span>
				</li>
			))}
		</ul>
	);
}

/** A closed count of problems that opens into the rows. */
export function CsvProblems({ summary, problems }: { summary: string; problems: readonly ImportProblem[] }) {
	const [open, setOpen] = React.useState(false);
	return (
		<div className="overflow-hidden rounded-lg bg-warning/10">
			<div className="flex items-center gap-2 px-3 py-2 text-[0.8125rem]">
				<TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-warning-foreground" />
				<span className="min-w-0 flex-1 text-foreground">{summary}</span>
				<Button type="button" variant="ghost" size="xs" aria-expanded={open} onClick={() => setOpen(!open)}>
					{open ? 'Hide' : 'Show'}
				</Button>
			</div>
			{open ? (
				<div className="border-t border-warning/20">
					<CsvProblemList problems={problems} />
				</div>
			) : null}
		</div>
	);
}

function readAs(sample: string, order: DateOrder): string {
	const day = parseDay(sample, order);
	if (!day) return 'not a date';
	return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

export function CsvDateQuestion({
	sample,
	order,
	disabled,
	onPick,
}: {
	sample: string;
	order: DateOrder;
	disabled?: boolean;
	onPick: (order: DateOrder) => void;
}) {
	const options = [
		{ value: 'mdy' as const, label: 'Month first' },
		{ value: 'dmy' as const, label: 'Day first' },
	];
	const group = React.useId();
	return (
		<fieldset className="flex min-w-0 flex-col gap-2" disabled={disabled}>
			<legend className="pb-2 text-[0.8125rem] font-medium text-foreground">
				How to read a date like <span className="font-mono text-xs">{sample}</span>
			</legend>
			<div className="grid grid-cols-2 gap-1 rounded-lg bg-muted/60 p-1">
				{options.map((option) => (
					<label
						key={option.value}
						className={cn(
							'flex cursor-pointer flex-col items-center rounded-md px-2 py-1.5 text-xs transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring/50 motion-reduce:transition-none',
							order === option.value
								? 'bg-popover text-foreground shadow-xs dark:bg-background'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						<input
							type="radio"
							name={group}
							className="sr-only"
							checked={order === option.value}
							onChange={() => onPick(option.value)}
						/>
						<span className="font-medium">{option.label}</span>
						<span className="text-muted-foreground">{readAs(sample, option.value)}</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}
