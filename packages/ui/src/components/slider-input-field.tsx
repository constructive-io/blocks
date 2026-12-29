'use client';

import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface SliderInputFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	id?: string;
	name?: string;
	value?: number | null;
	defaultValue?: number | null;
	onChange?: (value: number | null) => void;
	min?: number;
	max?: number;
	step?: number;
	/** Optional inset label rendered inside the top of the input box. */
	insetLabel?: string;
	prefix?: string;
	suffix?: string;
	minLabel?: string;
	maxLabel?: string;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

function formatGrouped(value: number, prefix?: string, suffix?: string): string {
	const formatted = value.toLocaleString('en-US', { maximumFractionDigits: 4 });
	return `${prefix ?? ''}${formatted}${suffix ? ` ${suffix}` : ''}`;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function SliderInputField({
	id,
	name,
	value,
	defaultValue = null,
	onChange,
	min = 0,
	max = 100000,
	step = 1,
	insetLabel,
	prefix,
	suffix,
	minLabel,
	maxLabel,
	placeholder = '0',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: SliderInputFieldProps) {
	const [current, setCurrent] = useControllableState<number | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [focused, setFocused] = React.useState(false);
	const [draft, setDraft] = React.useState(current != null ? String(current) : '');

	React.useEffect(() => {
		if (!focused) {
			setDraft(current != null ? current.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '');
		}
	}, [current, focused]);

	const rangeSpan = Math.max(max - min, 1);
	const sliderValue = current != null && Number.isFinite(current) ? clamp(current, min, max) : min;
	const percent = ((sliderValue - min) / rangeSpan) * 100;

	const handleTextChange = (raw: string) => {
		const trimmed = raw.trim();
		const normalized =
			!trimmed.includes('.') && /^-?(?:0,\d+|\d+,\d{1,2})$/.test(trimmed)
				? trimmed.replace(',', '.')
				: raw;
		const cleaned = normalized.replace(/[^0-9.-]/g, '');
		setDraft(cleaned);
		if (cleaned === '' || cleaned === '-') {
			setCurrent(null);
			return;
		}
		const parsed = Number(cleaned);
		if (Number.isFinite(parsed)) {
			setCurrent(parsed);
		}
	};

	const handleBlur = () => {
		setFocused(false);
		if (current != null && Number.isFinite(current)) {
			const clamped = clamp(current, min, max);
			if (clamped !== current) setCurrent(clamped);
		}
	};

	const resolvedMinLabel = minLabel ?? `from ${formatGrouped(min, prefix, suffix)}`;
	const resolvedMaxLabel = maxLabel ?? `to ${formatGrouped(max, prefix, suffix)}`;

	return (
		<div
			data-slot="slider-input-field"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full min-w-0 flex-col gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<div
				className={cn(
					'relative flex w-full flex-col rounded-lg border border-input bg-background px-3 shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
					insetLabel ? 'pt-2 pb-2.5' : 'py-2.5',
					!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
					!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
					invalid && 'border-destructive/80 focus-within:border-destructive focus-within:ring-destructive/20',
				)}
			>
				{insetLabel && (
					<label htmlFor={id} className="text-[11px] font-medium leading-4 text-muted-foreground select-none">
						{insetLabel}
					</label>
				)}
				<div className="flex min-w-0 items-baseline gap-1.5">
					{prefix && <span className="shrink-0 text-sm text-muted-foreground select-none">{prefix}</span>}
					<input
						id={id}
						name={name}
						type="text"
						inputMode="decimal"
						disabled={disabled}
						readOnly={readOnly}
						aria-invalid={invalid || undefined}
						value={draft}
						placeholder={placeholder}
						onFocus={() => {
							setFocused(true);
							setDraft(current != null ? String(current) : '');
						}}
						onBlur={handleBlur}
						onChange={(event) => handleTextChange(event.target.value)}
						className="min-w-0 flex-1 bg-transparent text-sm font-medium tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					/>
					{suffix && <span className="shrink-0 text-sm text-muted-foreground select-none">{suffix}</span>}
				</div>

				{/* Integrated bottom-border slider track + thumb */}
				<div className="pointer-events-none absolute inset-x-2 -bottom-px h-0.5 overflow-hidden rounded-full bg-transparent">
					<div
						className="h-full bg-foreground transition-[width] duration-75"
						style={{ width: `${percent}%` }}
					/>
				</div>
				<input
					type="range"
					min={min}
					max={max}
					step={step}
					value={sliderValue}
					disabled={disabled || readOnly}
					aria-label={insetLabel ?? 'Slider value'}
					data-slot="slider-input-range"
					onChange={(event) => {
						const next = Number(event.target.value);
						if (Number.isFinite(next)) {
							setCurrent(next);
						}
					}}
					className={cn(
						'absolute inset-x-1 -bottom-2 h-4 w-[calc(100%-0.5rem)] cursor-pointer appearance-none bg-transparent outline-none',
						'disabled:pointer-events-none',
						'[&::-webkit-slider-runnable-track]:h-0.5 [&::-webkit-slider-runnable-track]:bg-transparent',
						'[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110',
						'[&::-moz-range-track]:h-0.5 [&::-moz-range-track]:bg-transparent',
						'[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-foreground [&::-moz-range-thumb]:shadow-sm',
					)}
				/>
			</div>

			<div className="flex items-center justify-between gap-2 pt-0.5 text-xs tabular-nums text-muted-foreground">
				<span>{resolvedMinLabel}</span>
				<span>{resolvedMaxLabel}</span>
			</div>
		</div>
	);
}
