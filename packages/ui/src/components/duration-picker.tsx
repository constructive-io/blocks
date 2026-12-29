'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface DurationValue {
	hours: number;
	minutes: number;
	seconds: number;
}

export interface DurationPickerProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: DurationValue;
	defaultValue?: DurationValue;
	onChange?: (value: DurationValue) => void;
	/** Maximum hours value (default: 23). */
	maxHours?: number;
	/** Show the seconds column (default: true). */
	showSeconds?: boolean;
	disabled?: boolean;
}

const DEFAULT_DURATION: DurationValue = { hours: 0, minutes: 0, seconds: 0 };

function wrapUnit(value: number, max: number): number {
	const count = max + 1;
	return ((value % count) + count) % count;
}

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

interface DurationColumnProps {
	label: string;
	suffix: string;
	value: number;
	max: number;
	disabled: boolean;
	onChange: (next: number) => void;
}

function DurationColumn({ label, suffix, value, max, disabled, onChange }: DurationColumnProps) {
	const prev = wrapUnit(value - 1, max);
	const next = wrapUnit(value + 1, max);

	return (
		<div className="flex flex-1 flex-col items-center gap-1">
			<button
				type="button"
				aria-label={`Decrease ${label}`}
				disabled={disabled}
				onClick={() => onChange(prev)}
				className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 outline-none disabled:pointer-events-none"
			>
				<ChevronUp className="size-4" />
			</button>

			<div
				role="spinbutton"
				tabIndex={disabled ? -1 : 0}
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={max}
				aria-valuenow={value}
				aria-valuetext={`${pad2(value)} ${suffix}`}
				onKeyDown={(event) => {
					if (disabled) return;
					if (event.key === 'ArrowUp') {
						event.preventDefault();
						onChange(next);
					} else if (event.key === 'ArrowDown') {
						event.preventDefault();
						onChange(prev);
					}
				}}
				onWheel={(event) => {
					if (disabled) return;
					event.preventDefault();
					onChange(event.deltaY > 0 ? next : prev);
				}}
				className={cn(
					'flex w-full flex-col overflow-hidden rounded-lg border border-input bg-background text-center shadow-2xs outline-none select-none dark:bg-input/32',
					'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
				)}
			>
				<button
					type="button"
					tabIndex={-1}
					disabled={disabled}
					onClick={() => onChange(prev)}
					className="py-1.5 text-xs font-medium text-muted-foreground/70 tabular-nums transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					{pad2(prev)} {suffix}
				</button>
				<div className="border-y border-primary/20 bg-primary/12 py-2 text-sm font-semibold text-foreground tabular-nums">
					{pad2(value)} {suffix}
				</div>
				<button
					type="button"
					tabIndex={-1}
					disabled={disabled}
					onClick={() => onChange(next)}
					className="py-1.5 text-xs font-medium text-muted-foreground/70 tabular-nums transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					{pad2(next)} {suffix}
				</button>
			</div>

			<button
				type="button"
				aria-label={`Increase ${label}`}
				disabled={disabled}
				onClick={() => onChange(next)}
				className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 outline-none disabled:pointer-events-none"
			>
				<ChevronDown className="size-4" />
			</button>
		</div>
	);
}

export function DurationPicker({
	value,
	defaultValue = DEFAULT_DURATION,
	onChange,
	maxHours = 23,
	showSeconds = true,
	disabled = false,
	className,
	...props
}: DurationPickerProps) {
	const [duration, setDuration] = useControllableState<DurationValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	return (
		<div
			data-slot="duration-picker"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full items-center gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<DurationColumn
				label="Hours"
				suffix="h"
				value={duration.hours}
				max={maxHours}
				disabled={disabled}
				onChange={(hours) => setDuration({ ...duration, hours })}
			/>
			<span aria-hidden="true" className="text-base font-semibold text-muted-foreground">
				:
			</span>
			<DurationColumn
				label="Minutes"
				suffix="m"
				value={duration.minutes}
				max={59}
				disabled={disabled}
				onChange={(minutes) => setDuration({ ...duration, minutes })}
			/>
			{showSeconds && (
				<>
					<span aria-hidden="true" className="text-base font-semibold text-muted-foreground">
						:
					</span>
					<DurationColumn
						label="Seconds"
						suffix="s"
						value={duration.seconds}
						max={59}
						disabled={disabled}
						onChange={(seconds) => setDuration({ ...duration, seconds })}
					/>
				</>
			)}
		</div>
	);
}
