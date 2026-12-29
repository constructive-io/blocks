'use client';

import * as React from 'react';
import { ArrowRight, ChevronDown, Clock } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type WeeklyScheduleDay = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface WeeklyScheduleValue {
	days: WeeklyScheduleDay[];
	startTime: string;
	endTime: string;
}

export interface WeeklyScheduleProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: WeeklyScheduleValue;
	defaultValue?: WeeklyScheduleValue;
	onChange?: (value: WeeklyScheduleValue) => void;
	/** Minute step between time options (default: 30). */
	stepMinutes?: number;
	disabled?: boolean;
}

const DAYS: readonly { id: WeeklyScheduleDay; label: string; fullLabel: string }[] = [
	{ id: 'sun', label: 'Sun', fullLabel: 'Sunday' },
	{ id: 'mon', label: 'Mon', fullLabel: 'Monday' },
	{ id: 'tue', label: 'Tue', fullLabel: 'Tuesday' },
	{ id: 'wed', label: 'Wed', fullLabel: 'Wednesday' },
	{ id: 'thu', label: 'Thu', fullLabel: 'Thursday' },
	{ id: 'fri', label: 'Fri', fullLabel: 'Friday' },
	{ id: 'sat', label: 'Sat', fullLabel: 'Saturday' },
];

const DEFAULT_SCHEDULE: WeeklyScheduleValue = {
	days: [],
	startTime: '09:00',
	endTime: '17:00',
};

function formatTime12h(time24: string): string {
	const [hRaw, mRaw] = time24.split(':');
	const h = Number(hRaw ?? 0);
	const m = Number(mRaw ?? 0);
	const period = h >= 12 ? 'PM' : 'AM';
	const hour12 = h % 12 === 0 ? 12 : h % 12;
	return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function buildTimeOptions(stepMinutes: number): { value: string; label: string }[] {
	const step = Math.max(5, Math.min(60, stepMinutes));
	const options: { value: string; label: string }[] = [];
	for (let total = 0; total < 24 * 60; total += step) {
		const h = Math.floor(total / 60);
		const m = total % 60;
		const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
		options.push({ value, label: formatTime12h(value) });
	}
	return options;
}

export function WeeklySchedule({
	value,
	defaultValue = DEFAULT_SCHEDULE,
	onChange,
	stepMinutes = 30,
	disabled = false,
	className,
	...props
}: WeeklyScheduleProps) {
	const [schedule, setSchedule] = useControllableState<WeeklyScheduleValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const timeOptions = React.useMemo(() => buildTimeOptions(stepMinutes), [stepMinutes]);
	const activeDays = React.useMemo(() => new Set(schedule.days), [schedule.days]);

	const toggleDay = (day: WeeklyScheduleDay) => {
		if (disabled) return;
		const next = new Set(activeDays);
		if (next.has(day)) {
			next.delete(day);
		} else {
			next.add(day);
		}
		const ordered = DAYS.map((d) => d.id).filter((id) => next.has(id));
		setSchedule({ ...schedule, days: ordered });
	};

	return (
		<div
			data-slot="weekly-schedule"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-3', disabled && 'opacity-64', className)}
			{...props}
		>
			<div role="group" aria-label="Days of week" className="grid grid-cols-7 gap-1.5">
				{DAYS.map((day) => {
					const selected = activeDays.has(day.id);
					return (
						<button
							key={day.id}
							type="button"
							aria-pressed={selected}
							aria-label={day.fullLabel}
							disabled={disabled}
							onClick={() => toggleDay(day.id)}
							className={cn(
								'inline-flex h-10 items-center justify-center rounded-lg border text-sm font-medium transition-colors outline-none',
								'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
								'disabled:pointer-events-none',
								selected
									? 'border-primary bg-primary text-primary-foreground shadow-2xs'
									: 'border-input bg-background text-foreground hover:border-foreground/25 hover:bg-accent dark:bg-input/32',
							)}
						>
							{day.label}
						</button>
					);
				})}
			</div>

			<div className="flex items-center gap-2">
				<div className="relative flex-1">
					<Clock
						aria-hidden="true"
						className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<select
						aria-label="Start time"
						disabled={disabled}
						value={schedule.startTime}
						onChange={(event) => setSchedule({ ...schedule, startTime: event.target.value })}
						className={cn(
							'h-10 w-full appearance-none rounded-lg border border-input bg-background ps-9 pe-8 text-sm font-medium text-foreground shadow-2xs transition-[border-color,box-shadow] outline-none',
							'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
							'disabled:pointer-events-none dark:bg-input/32',
						)}
					>
						{timeOptions.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
					<ChevronDown
						aria-hidden="true"
						className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					/>
				</div>

				<ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />

				<div className="relative flex-1">
					<Clock
						aria-hidden="true"
						className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<select
						aria-label="End time"
						disabled={disabled}
						value={schedule.endTime}
						onChange={(event) => setSchedule({ ...schedule, endTime: event.target.value })}
						className={cn(
							'h-10 w-full appearance-none rounded-lg border border-input bg-background ps-9 pe-8 text-sm font-medium text-foreground shadow-2xs transition-[border-color,box-shadow] outline-none',
							'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
							'disabled:pointer-events-none dark:bg-input/32',
						)}
					>
						{timeOptions.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
					<ChevronDown
						aria-hidden="true"
						className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
					/>
				</div>
			</div>
		</div>
	);
}
