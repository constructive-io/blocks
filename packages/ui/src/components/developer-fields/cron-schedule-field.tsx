'use client';

import * as React from 'react';
import { Calendar } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

export interface CronScheduleValue {
	expression: string;
	timezone: string;
}

export interface CronScheduleFieldProps {
	value?: CronScheduleValue;
	defaultValue?: CronScheduleValue;
	onChange?: (value: CronScheduleValue) => void;
	timezones?: readonly string[];
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_TIMEZONES = [
	'UTC',
	'America/Los_Angeles',
	'America/New_York',
	'Europe/London',
	'Europe/Berlin',
	'Asia/Tokyo',
] as const;

const SEGMENT_META = [
	{ key: 'minute', label: 'Minute', placeholder: '*' },
	{ key: 'hour', label: 'Hour', placeholder: '*' },
	{ key: 'dayOfMonth', label: 'Day of month', placeholder: '*' },
	{ key: 'month', label: 'Month', placeholder: '*' },
	{ key: 'dayOfWeek', label: 'Day of week', placeholder: '*' },
] as const;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const DEFAULT_VALUE: CronScheduleValue = {
	expression: '* * * * *',
	timezone: 'UTC',
};

function parseSegments(expression: string): [string, string, string, string, string] {
	const parts = expression.trim().split(/\s+/).filter(Boolean);
	return [
		parts[0] ?? '*',
		parts[1] ?? '*',
		parts[2] ?? '*',
		parts[3] ?? '*',
		parts[4] ?? '*',
	];
}

function formatHourMinute(hourRaw: string, minuteRaw: string): string | null {
	if (!/^\d{1,2}$/.test(hourRaw) || !/^\d{1,2}$/.test(minuteRaw)) return null;
	const hour = Number(hourRaw);
	const minute = Number(minuteRaw);
	if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
	const suffix = hour >= 12 ? 'PM' : 'AM';
	const hour12 = hour % 12 === 0 ? 12 : hour % 12;
	return minute === 0
		? `${hour12} ${suffix}`
		: `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function describeDayOfWeek(dow: string): string | null {
	const normalized = dow.trim().toUpperCase();
	if (normalized === '1-5' || normalized === 'MON-FRI') return 'Weekdays';
	if (normalized === '0,6' || normalized === '6,0' || normalized === 'SAT,SUN') return 'Weekends';
	if (/^[0-7]$/.test(normalized)) {
		const idx = Number(normalized) % 7;
		return `Every ${DAY_NAMES[idx]}`;
	}
	return null;
}

/** Human-readable summary for a standard 5-field cron expression. */
export function describeCronExpression(expression: string): string {
	const [minute, hour, dom, month, dow] = parseSegments(expression);

	if (minute === '*' && hour === '*' && dom === '*' && month === '*' && dow === '*') {
		return 'Every minute';
	}

	const stepMin = /^\*\/(\d+)$/.exec(minute);
	if (stepMin && hour === '*' && dom === '*' && month === '*' && dow === '*') {
		const n = Number(stepMin[1]);
		return n === 1 ? 'Every minute' : `Every ${n} minutes`;
	}

	const stepHour = /^\*\/(\d+)$/.exec(hour);
	if (/^\d{1,2}$/.test(minute) && stepHour && dom === '*' && month === '*' && dow === '*') {
		const n = Number(stepHour[1]);
		return n === 1 ? `Hourly at :${minute.padStart(2, '0')}` : `Every ${n} hours`;
	}

	const time = formatHourMinute(hour, minute);
	if (time) {
		if (dom === '*' && month === '*' && dow === '*') {
			return `Daily at ${time}`;
		}
		if (dom === '*' && month === '*' && dow !== '*') {
			const dayDesc = describeDayOfWeek(dow);
			if (dayDesc) return `${dayDesc} at ${time}`;
			return `At ${time} on day-of-week ${dow}`;
		}
		if (/^\d{1,2}$/.test(dom) && month === '*' && dow === '*') {
			return `Monthly on day ${Number(dom)} at ${time}`;
		}
	}

	return `Cron: ${[minute, hour, dom, month, dow].join(' ')}`;
}

export function CronScheduleField({
	value,
	defaultValue = DEFAULT_VALUE,
	onChange,
	timezones = DEFAULT_TIMEZONES,
	disabled = false,
	readOnly = false,
	invalid = false,
	id,
	className,
}: CronScheduleFieldProps) {
	const [current, setCurrent] = useControllableState<CronScheduleValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
	const [focusedIndex, setFocusedIndex] = React.useState<number | null>(null);
	const parsedSegments = React.useMemo(() => parseSegments(current.expression), [current.expression]);
	const [draftSegments, setDraftSegments] = React.useState<Record<number, string>>({});
	const segments = React.useMemo(
		() =>
			parsedSegments.map((seg, idx) => (idx in draftSegments ? draftSegments[idx]! : seg)) as [
				string,
				string,
				string,
				string,
				string,
			],
		[parsedSegments, draftSegments],
	);
	const summary = React.useMemo(() => describeCronExpression(current.expression), [current.expression]);

	const handleSegmentChange = (index: number, nextPart: string) => {
		const sanitized = nextPart.replace(/\s+/g, '');
		const next = [...parsedSegments] as [string, string, string, string, string];
		if (sanitized === '') {
			setDraftSegments((prev) => ({ ...prev, [index]: '' }));
			next[index] = '*';
			setCurrent({ ...current, expression: next.join(' ') });
			return;
		}
		setDraftSegments((prev) => {
			if (!(index in prev)) return prev;
			const copy = { ...prev };
			delete copy[index];
			return copy;
		});
		next[index] = sanitized;
		setCurrent({ ...current, expression: next.join(' ') });
	};

	const handleSegmentBlur = (index: number) => {
		setFocusedIndex((prev) => (prev === index ? null : prev));
		if (!(index in draftSegments)) return;
		setDraftSegments((prev) => {
			const copy = { ...prev };
			delete copy[index];
			return copy;
		});
		const next = [...parsedSegments] as [string, string, string, string, string];
		next[index] = '*';
		setCurrent({ ...current, expression: next.join(' ') });
	};

	const handleSegmentKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
		const atEnd =
			input.selectionStart === input.value.length && input.selectionEnd === input.value.length;

		if (event.key === 'ArrowLeft' && atStart && index > 0) {
			event.preventDefault();
			const prev = inputRefs.current[index - 1];
			prev?.focus();
			prev?.select();
		} else if (event.key === 'ArrowRight' && atEnd && index < SEGMENT_META.length - 1) {
			event.preventDefault();
			const next = inputRefs.current[index + 1];
			next?.focus();
			next?.select();
		}
	};

	const handleTimezoneChange = (timezone: string) => {
		setCurrent({ ...current, timezone });
	};

	const tzOptions = React.useMemo(() => {
		const list = Array.from(timezones);
		if (current.timezone && !list.includes(current.timezone)) {
			list.unshift(current.timezone);
		}
		return list;
	}, [timezones, current.timezone]);

	return (
		<div
			data-slot="cron-schedule-field"
			className={cn('grid gap-2.5', className)}
		>
			<div data-slot="cron-schedule-segments" className="grid grid-cols-5 gap-2">
				{SEGMENT_META.map((meta, index) => {
					const segValue = segments[index];
					const showOpticalAsterisk = segValue === '*' && focusedIndex !== index;

					return (
						<div key={meta.key} className="relative min-w-0">
							<input
								ref={(el) => {
									inputRefs.current[index] = el;
								}}
								id={index === 0 ? id : undefined}
								type="text"
								inputMode="text"
								spellCheck={false}
								aria-label={meta.label}
								aria-invalid={invalid || undefined}
								title={meta.label}
								value={segValue}
								placeholder={meta.placeholder}
								disabled={disabled}
								readOnly={readOnly}
								onFocus={() => setFocusedIndex(index)}
								onChange={(event) => handleSegmentChange(index, event.target.value)}
								onBlur={() => handleSegmentBlur(index)}
								onKeyDown={(event) => handleSegmentKeyDown(index, event)}
								className={cn(
									'h-11 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-center font-mono text-sm leading-none text-foreground tabular-nums shadow-2xs outline-none transition-[border-color,box-shadow]',
									'hover:not-disabled:not-focus-visible:not-aria-invalid:border-foreground/25',
									'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:shadow-none',
									'aria-invalid:border-destructive/60 focus-visible:aria-invalid:border-destructive focus-visible:aria-invalid:ring-destructive/20',
									'disabled:cursor-not-allowed disabled:opacity-64 disabled:shadow-none',
									'dark:bg-input/32',
									showOpticalAsterisk && 'text-transparent caret-foreground selection:bg-transparent',
								)}
							/>
							{showOpticalAsterisk && (
								<span
									aria-hidden="true"
									data-slot="cron-optical-asterisk"
									className={cn(
										'pointer-events-none absolute inset-0 grid place-items-center font-mono text-sm text-foreground select-none',
										disabled && 'opacity-64',
									)}
								>
									{/* Monospace '*' glyphs sit above the x-height center; nudge down optically to match digit centers. */}
									<span className="translate-y-[0.16em] leading-none">*</span>
								</span>
							)}
						</div>
					);
				})}
			</div>

			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
				<div
					data-slot="cron-schedule-summary"
					className={cn(
						'flex h-11 min-w-0 items-center gap-2.5 rounded-lg border border-input bg-background px-3.5 text-sm text-foreground shadow-2xs',
						'dark:bg-input/32',
						disabled && 'opacity-64',
					)}
				>
					<Calendar
						className="size-4 shrink-0 text-muted-foreground"
						strokeWidth={1.75}
						aria-hidden="true"
					/>
					<span className="truncate leading-none">{summary}</span>
				</div>

				<Select
					value={current.timezone}
					onValueChange={handleTimezoneChange}
					disabled={disabled || readOnly}
				>
					<SelectTrigger
						size="lg"
						aria-label="Timezone"
						className="h-11 min-h-11 w-auto min-w-[5.75rem] shrink-0 rounded-lg px-3"
					>
						<SelectValue placeholder="UTC" />
					</SelectTrigger>
					<SelectContent>
						{tzOptions.map((tz) => (
							<SelectItem key={tz} value={tz}>
								{tz}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
		</div>
	);
}
