'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';

export interface SplitDateValue {
	/** 1-12, or null when empty. */
	month: number | null;
	/** 1-31, or null when empty. */
	day: number | null;
	/** 4-digit year, or null when empty. */
	year: number | null;
	/** ISO `YYYY-MM-DD` string when all three parts are valid, else `''`. */
	iso: string;
}

export type SplitDateOrder = 'mdy' | 'dmy' | 'ymd';

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
] as const;

export interface SplitDateFieldProps {
	id?: string;
	name?: string;
	/** Structured SplitDateValue or ISO `YYYY-MM-DD` string. */
	value?: Partial<SplitDateValue> | string | null;
	onChange?: (value: SplitDateValue) => void;
	/** Field order variant: `mdy` (default), `dmy`, or `ymd`. */
	order?: SplitDateOrder;
	/** Show sub-labels beneath Month, Day, Year. Defaults to false (placeholders carry labels). */
	showSubLabels?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

function controlBoxClass({
	invalid,
	readOnly,
	disabled,
	className,
}: {
	invalid?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	className?: string;
}) {
	return cn(
		'relative inline-flex h-10 w-full min-w-0 items-center rounded-lg border border-input bg-background bg-clip-padding text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32 dark:bg-clip-border',
		!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
		!disabled &&
			!readOnly &&
			'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
		invalid &&
			'border-destructive/80 shadow-none focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20 dark:border-destructive/80 dark:focus-within:ring-destructive/24',
		readOnly && !disabled && 'bg-muted/55 text-foreground/90 shadow-none dark:bg-muted/30',
		disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25',
		className,
	);
}

function toIso(year: number | null, month: number | null, day: number | null): string {
	if (!year || !month || !day) return '';
	if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1) return '';
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
	if (day > daysInMonth) return '';
	return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function normalizeSplitDateValue(value?: Partial<SplitDateValue> | string | null): SplitDateValue {
	if (typeof value === 'string') {
		const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
		if (!match) return { month: null, day: null, year: null, iso: '' };
		const year = Number(match[1]);
		const month = Number(match[2]);
		const day = Number(match[3]);
		return { year, month, day, iso: toIso(year, month, day) };
	}
	const month = typeof value?.month === 'number' && Number.isFinite(value.month) ? value.month : null;
	const day = typeof value?.day === 'number' && Number.isFinite(value.day) ? value.day : null;
	const year = typeof value?.year === 'number' && Number.isFinite(value.year) ? value.year : null;
	return { month, day, year, iso: toIso(year, month, day) };
}

/**
 * Three-part Month / Day / Year date input ideal for birthdays and start dates.
 */
export function SplitDateField({
	id,
	name,
	value,
	onChange,
	order = 'mdy',
	showSubLabels = false,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: SplitDateFieldProps) {
	const [monthOpen, setMonthOpen] = React.useState(false);
	const current = normalizeSplitDateValue(value);
	const [dayInput, setDayInput] = React.useState(() => (current.day === null ? '' : String(current.day)));
	React.useEffect(() => {
		const nextText = current.day === null ? '' : String(current.day);
		setDayInput((prev) => {
			if (current.day === null && prev === '0') return prev;
			if (current.day !== null && Number(prev) === current.day && /^0\d$/.test(prev)) return prev;
			return nextText;
		});
	}, [current.day]);
	const baseId = id ?? name ?? 'split-date';

	const update = (patch: Partial<Pick<SplitDateValue, 'month' | 'day' | 'year'>>) => {
		const month = patch.month !== undefined ? patch.month : current.month;
		const day = patch.day !== undefined ? patch.day : current.day;
		const year = patch.year !== undefined ? patch.year : current.year;
		onChange?.({ month, day, year, iso: toIso(year, month, day) });
	};

	const monthNode = (
		<div key="month" className="flex min-w-0 flex-[1.6] flex-col">
			<Popover open={monthOpen && !disabled && !readOnly} onOpenChange={setMonthOpen}>
				<PopoverTrigger asChild>
					<button
						id={`${baseId}-month`}
						type="button"
						disabled={disabled}
						aria-label="Month"
						aria-invalid={invalid || undefined}
						className={controlBoxClass({
							invalid,
							readOnly,
							disabled,
							className: 'justify-between gap-1.5 px-3 text-start outline-none',
						})}
					>
						<span className={cn('truncate', !current.month && 'text-subtle-foreground')}>
							{current.month ? MONTH_NAMES[current.month - 1] : 'Month'}
						</span>
						<ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="max-h-60 w-44 overflow-y-auto p-1">
					{MONTH_NAMES.map((label, idx) => {
						const m = idx + 1;
						const selected = current.month === m;
						return (
							<button
								key={label}
								type="button"
								onClick={() => {
									update({ month: m });
									setMonthOpen(false);
								}}
								className={cn(
									'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
									selected && 'bg-accent/70 font-medium',
								)}
							>
								<span>{label}</span>
								{selected && <Check className="size-3.5" />}
							</button>
						);
					})}
				</PopoverContent>
			</Popover>
			{showSubLabels && (
				<label htmlFor={`${baseId}-month`} className="mt-1.5 text-xs text-muted-foreground">
					Month
				</label>
			)}
		</div>
	);

	const dayNode = (
		<div key="day" className="flex min-w-0 flex-1 flex-col">
			<div className={controlBoxClass({ invalid, readOnly, disabled })}>
				<input
					id={`${baseId}-day`}
					name={name ? `${name}.day` : undefined}
					type="text"
					inputMode="numeric"
					maxLength={2}
					aria-label="Day"
					placeholder="Day"
					value={dayInput}
					disabled={disabled}
					readOnly={readOnly}
					required={required}
					aria-invalid={invalid || undefined}
					onChange={(event) => {
						const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
						if (!digits) {
							setDayInput('');
							update({ day: null });
							return;
						}
						const raw = Number(digits);
						if (raw === 0) {
							setDayInput(digits);
							update({ day: null });
							return;
						}
						const clamped = Math.min(31, raw);
						setDayInput(clamped !== raw ? String(clamped) : digits);
						update({ day: clamped });
					}}
					onBlur={() => {
						setDayInput(current.day === null ? '' : String(current.day));
					}}
					className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
				/>
			</div>
			{showSubLabels && (
				<label htmlFor={`${baseId}-day`} className="mt-1.5 text-xs text-muted-foreground">
					Day
				</label>
			)}
		</div>
	);

	const yearNode = (
		<div key="year" className="flex min-w-0 flex-1 flex-col">
			<div className={controlBoxClass({ invalid, readOnly, disabled })}>
				<input
					id={`${baseId}-year`}
					name={name ? `${name}.year` : undefined}
					type="text"
					inputMode="numeric"
					maxLength={4}
					aria-label="Year"
					placeholder="Year"
					value={current.year === null ? '' : String(current.year)}
					disabled={disabled}
					readOnly={readOnly}
					required={required}
					aria-invalid={invalid || undefined}
					onChange={(event) => {
						const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
						update({ year: digits ? Number(digits) : null });
					}}
					className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
				/>
			</div>
			{showSubLabels && (
				<label htmlFor={`${baseId}-year`} className="mt-1.5 text-xs text-muted-foreground">
					Year
				</label>
			)}
		</div>
	);

	const parts =
		order === 'dmy'
			? [dayNode, monthNode, yearNode]
			: order === 'ymd'
				? [yearNode, monthNode, dayNode]
				: [monthNode, dayNode, yearNode];

	return (
		<div
			data-slot="split-date-field"
			data-order={order}
			className={cn('flex items-start gap-2.5', className)}
		>
			{parts}
		</div>
	);
}
