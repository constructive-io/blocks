'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp, Minus, Plus } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Slider } from '../slider';
import { variantFieldBoxClass } from './shared';

function clampNumber(value: number, min?: number, max?: number): number {
	let next = value;
	if (min !== undefined && next < min) next = min;
	if (max !== undefined && next > max) next = max;
	return next;
}

function roundToPrecision(value: number, precision?: number): number {
	if (precision === undefined || precision < 0) {
		return Number(value.toPrecision(12));
	}
	const factor = 10 ** precision;
	return Math.round(value * factor) / factor;
}

/** Formats a finite number with thousand separators and optional fixed decimals. */
export function formatNumericValue(
	value: number | null,
	options: {
		thousandSeparator?: string;
		decimalSeparator?: string;
		decimals?: number;
		fixedDecimals?: boolean;
	} = {},
): string {
	if (value === null || !Number.isFinite(value)) return '';
	const {
		thousandSeparator = ',',
		decimalSeparator = '.',
		decimals,
		fixedDecimals = false,
	} = options;

	const fixed =
		decimals !== undefined
			? fixedDecimals
				? value.toFixed(decimals)
				: String(roundToPrecision(value, decimals))
			: String(value);

	const isNegative = fixed.startsWith('-');
	const unsigned = isNegative ? fixed.slice(1) : fixed;
	const [intPart = '0', decPart] = unsigned.split('.');

	const grouped = thousandSeparator
		? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSeparator)
		: intPart;

	const sign = isNegative ? '-' : '';
	return decPart !== undefined ? `${sign}${grouped}${decimalSeparator}${decPart}` : `${sign}${grouped}`;
}

/** Parses a formatted numeric string back into a finite number or null. */
export function parseNumericValue(
	raw: string,
	options: { thousandSeparator?: string; decimalSeparator?: string } = {},
): number | null {
	const trimmed = raw.trim();
	if (trimmed === '') return null;
	const { thousandSeparator = ',', decimalSeparator = '.' } = options;

	let normalized = trimmed;
	if (thousandSeparator) {
		normalized = normalized.split(thousandSeparator).join('');
	}
	if (decimalSeparator && decimalSeparator !== '.') {
		normalized = normalized.split(decimalSeparator).join('.');
	}
	const parsed = Number(normalized);
	return Number.isFinite(parsed) ? parsed : null;
}

// ---------------------------------------------------------------------------
// NumberStepperField (inline - / + stepper with optional unit/prefix/suffix)
// ---------------------------------------------------------------------------

export interface NumberStepperFieldProps {
	id?: string;
	name?: string;
	value?: number | null;
	defaultValue?: number | null;
	onChange?: (value: number | null) => void;
	min?: number;
	max?: number;
	step?: number;
	precision?: number;
	prefix?: string;
	suffix?: string;
	unit?: string;
	/** Stepper button placement: `'split'` (`- [val] +`), `'trailing'` (`[val] [-][+]`), or `'stacked'` (`[val] [▲/▼]`). */
	stepperLayout?: 'split' | 'trailing' | 'stacked';
	placeholder?: string;
	valid?: boolean;
	invalid?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	className?: string;
}

export function NumberStepperField({
	id,
	name,
	value: valueProp,
	defaultValue = null,
	onChange,
	min,
	max,
	step = 1,
	precision,
	prefix,
	suffix,
	unit,
	stepperLayout = 'split',
	placeholder = '0',
	valid = false,
	invalid = false,
	disabled = false,
	readOnly = false,
	required = false,
	className,
}: NumberStepperFieldProps) {
	const [value, setValue] = useControllableState<number | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [focused, setFocused] = React.useState(false);
	const [draft, setDraft] = React.useState(value === null ? '' : String(value));

	React.useEffect(() => {
		if (!focused) {
			setDraft(value === null ? '' : String(value));
		}
	}, [value, focused]);

	const resolvedSuffix = suffix ?? unit;
	const base = value ?? min ?? 0;
	const canDecrement = !disabled && !readOnly && (min === undefined || value === null || value > min);
	const canIncrement = !disabled && !readOnly && (max === undefined || value === null || value < max);

	const stepBy = (delta: number) => {
		if (disabled || readOnly) return;
		const start = value === null ? (min ?? 0) : base;
		const next = clampNumber(roundToPrecision(start + delta, precision), min, max);
		setDraft(String(next));
		setValue(next);
	};

	const commitDraft = () => {
		if (disabled || readOnly) return;
		const parsed = parseNumericValue(draft);
		if (parsed === null) {
			setDraft('');
			setValue(null);
			return;
		}
		const clamped = clampNumber(roundToPrecision(parsed, precision), min, max);
		setDraft(String(clamped));
		setValue(clamped);
	};

	return (
		<div
			data-slot="number-stepper-field"
			className={variantFieldBoxClass({ valid, invalid, readOnly, disabled, className })}
		>
			{stepperLayout === 'split' && (
				<button
					type="button"
					aria-label="Decrease value"
					disabled={!canDecrement}
					onClick={() => stepBy(-step)}
					className="inline-flex h-full w-9 shrink-0 items-center justify-center rounded-s-[inherit] border-e border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
				>
					<Minus className="size-3.5" />
				</button>
			)}

			{prefix && (
				<span className="flex h-full shrink-0 items-center ps-3 text-xs font-medium text-muted-foreground select-none">
					{prefix}
				</span>
			)}

			<input
				id={id}
				name={name}
				type="text"
				inputMode="decimal"
				value={focused ? draft : value === null ? '' : String(value)}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onFocus={() => {
					setFocused(true);
					setDraft(value === null ? '' : String(value));
				}}
				onBlur={() => {
					setFocused(false);
					commitDraft();
				}}
				onChange={(event) => {
					const raw = event.target.value;
					setDraft(raw);
					if (raw.trim() === '') {
						setValue(null);
						return;
					}
					const parsed = parseNumericValue(raw);
					if (parsed !== null) {
						setValue(clampNumber(roundToPrecision(parsed, precision), min, max));
					}
				}}
				onKeyDown={(event) => {
					if (event.key === 'ArrowUp') {
						event.preventDefault();
						stepBy(step);
					} else if (event.key === 'ArrowDown') {
						event.preventDefault();
						stepBy(-step);
					}
				}}
				className={cn(
					'h-full w-full min-w-0 flex-1 bg-transparent text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
					stepperLayout === 'split' ? 'px-2 text-center' : 'ps-3 pe-2 text-left',
				)}
			/>

			{resolvedSuffix && (
				<span
					data-slot="number-unit"
					className={cn(
						'flex h-full shrink-0 items-center text-xs font-medium text-muted-foreground select-none',
						stepperLayout === 'split' ? 'pe-2.5' : 'px-2',
					)}
				>
					{resolvedSuffix}
				</span>
			)}

			{stepperLayout === 'split' ? (
				<button
					type="button"
					aria-label="Increase value"
					disabled={!canIncrement}
					onClick={() => stepBy(step)}
					className="inline-flex h-full w-9 shrink-0 items-center justify-center rounded-e-[inherit] border-s border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
				>
					<Plus className="size-3.5" />
				</button>
			) : stepperLayout === 'stacked' ? (
				<div className="flex h-full w-8 shrink-0 flex-col divide-y divide-border/70 border-s border-border/70">
					<button
						type="button"
						aria-label="Increase value"
						disabled={!canIncrement}
						onClick={() => stepBy(step)}
						className="inline-flex flex-1 items-center justify-center rounded-tr-[inherit] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
					>
						<ChevronUp className="size-3" />
					</button>
					<button
						type="button"
						aria-label="Decrease value"
						disabled={!canDecrement}
						onClick={() => stepBy(-step)}
						className="inline-flex flex-1 items-center justify-center rounded-br-[inherit] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
					>
						<ChevronDown className="size-3" />
					</button>
				</div>
			) : (
				<div className="flex h-full shrink-0 items-center divide-x divide-border/70 border-s border-border/70">
					<button
						type="button"
						aria-label="Decrease value"
						disabled={!canDecrement}
						onClick={() => stepBy(-step)}
						className="inline-flex h-full w-8 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
					>
						<Minus className="size-3.5" />
					</button>
					<button
						type="button"
						aria-label="Increase value"
						disabled={!canIncrement}
						onClick={() => stepBy(step)}
						className="inline-flex h-full w-8 items-center justify-center rounded-e-[inherit] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
					>
						<Plus className="size-3.5" />
					</button>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// FormattedNumberField (thousand separators, fixed decimals, % / unit pill)
// ---------------------------------------------------------------------------

export interface FormattedNumberFieldProps {
	id?: string;
	name?: string;
	value?: number | null;
	defaultValue?: number | null;
	onChange?: (value: number | null) => void;
	min?: number;
	max?: number;
	step?: number;
	/** Thousand grouping separator (default `','`; pass `''` to disable). */
	thousandSeparator?: string;
	/** Decimal separator (default `'.'`). */
	decimalSeparator?: string;
	/** Decimal places to round/pad to. */
	decimals?: number;
	/** Always pad trailing zeros to `decimals` when blurred. */
	fixedDecimals?: boolean;
	/** Leading adornment (e.g. "$", "€"). */
	prefix?: string;
	/** Trailing adornment / unit pill (e.g. "%", "px", "ms", "EUR"). */
	suffix?: string;
	/** Alias for `suffix`. */
	unit?: string;
	/** Render suffix inside a recessed unit pill segment (default true when unit/suffix is set). */
	suffixPill?: boolean;
	placeholder?: string;
	valid?: boolean;
	invalid?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	className?: string;
}

export function FormattedNumberField({
	id,
	name,
	value: valueProp,
	defaultValue = null,
	onChange,
	min,
	max,
	step,
	thousandSeparator = ',',
	decimalSeparator = '.',
	decimals,
	fixedDecimals = false,
	prefix,
	suffix,
	unit,
	suffixPill = true,
	placeholder = '0',
	valid = false,
	invalid = false,
	disabled = false,
	readOnly = false,
	required = false,
	className,
}: FormattedNumberFieldProps) {
	const [value, setValue] = useControllableState<number | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [focused, setFocused] = React.useState(false);
	const [draft, setDraft] = React.useState('');
	const dirtyRef = React.useRef(false);

	const formattedDisplay = React.useMemo(
		() =>
			formatNumericValue(value, {
				thousandSeparator,
				decimalSeparator,
				decimals,
				fixedDecimals,
			}),
		[value, thousandSeparator, decimalSeparator, decimals, fixedDecimals],
	);

	const resolvedSuffix = suffix ?? unit;

	return (
		<div
			data-slot="formatted-number-field"
			className={variantFieldBoxClass({ valid, invalid, readOnly, disabled, className })}
		>
			{prefix && (
				<span className="flex h-full shrink-0 items-center rounded-s-[inherit] border-e border-border/70 bg-muted/60 px-2.5 text-xs font-medium text-muted-foreground select-none dark:bg-muted/35">
					{prefix}
				</span>
			)}
			<input
				id={id}
				name={name}
				type="text"
				inputMode="decimal"
				value={focused ? draft : formattedDisplay}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onFocus={() => {
					setFocused(true);
					dirtyRef.current = false;
					setDraft(value === null ? '' : String(value).replace('.', decimalSeparator));
				}}
				onBlur={() => {
					setFocused(false);
					if (disabled || readOnly || !dirtyRef.current) return;
					dirtyRef.current = false;
					const parsed = parseNumericValue(draft, { thousandSeparator, decimalSeparator });
					if (parsed === null) {
						setValue(null);
						return;
					}
					const next = clampNumber(
						decimals !== undefined ? roundToPrecision(parsed, decimals) : parsed,
						min,
						max,
					);
					setValue(next);
				}}
				onChange={(event) => {
					const raw = event.target.value;
					dirtyRef.current = true;
					setDraft(raw);
					if (raw.trim() === '') {
						setValue(null);
						return;
					}
					const parsed = parseNumericValue(raw, { thousandSeparator, decimalSeparator });
					if (parsed !== null) {
						setValue(parsed);
					}
				}}
				onKeyDown={(event) => {
					if (disabled || readOnly || step === undefined) return;
					if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
						event.preventDefault();
						dirtyRef.current = true;
						const base = value ?? min ?? 0;
						const delta = event.key === 'ArrowUp' ? step : -step;
						const next = clampNumber(roundToPrecision(base + delta, decimals), min, max);
						setDraft(String(next).replace('.', decimalSeparator));
						setValue(next);
					}
				}}
				className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			{resolvedSuffix && (
				<span
					data-slot="number-unit"
					className={cn(
						'flex h-full shrink-0 items-center text-xs font-medium text-muted-foreground select-none',
						suffixPill
							? 'rounded-e-[inherit] border-s border-border/70 bg-muted/60 px-2.5 dark:bg-muted/35'
							: 'pe-3',
					)}
				>
					{resolvedSuffix}
				</span>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// NumericRangeField (dual min–max inputs + optional synchronized slider)
// ---------------------------------------------------------------------------

export interface NumericRangeValue {
	min: number | null;
	max: number | null;
}

export interface NumericRangeFieldProps {
	id?: string;
	name?: string;
	value?: NumericRangeValue;
	defaultValue?: NumericRangeValue;
	onChange?: (value: NumericRangeValue) => void;
	min?: number;
	max?: number;
	step?: number;
	unit?: string;
	prefix?: string;
	minPlaceholder?: string;
	maxPlaceholder?: string;
	showSlider?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

const EMPTY_RANGE: NumericRangeValue = { min: null, max: null };

export function NumericRangeField({
	id,
	name,
	value: valueProp,
	defaultValue = EMPTY_RANGE,
	onChange,
	min = 0,
	max = 100,
	step = 1,
	unit,
	prefix,
	minPlaceholder = 'Min',
	maxPlaceholder = 'Max',
	showSlider = true,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: NumericRangeFieldProps) {
	const [range, setRange] = useControllableState<NumericRangeValue>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});

	const isInverted = range.min !== null && range.max !== null && range.min > range.max;
	const hasError = invalid || isInverted;

	const sliderMin = range.min !== null ? clampNumber(range.min, min, max) : min;
	const sliderMax = range.max !== null ? clampNumber(range.max, min, max) : max;
	const sliderValue: [number, number] =
		sliderMin <= sliderMax ? [sliderMin, sliderMax] : [sliderMax, sliderMin];

	const [drafts, setDrafts] = React.useState<{ min: string | null; max: string | null }>({
		min: null,
		max: null,
	});

	const updatePart = (part: 'min' | 'max', raw: string) => {
		if (disabled || readOnly) return;
		setDrafts((prev) => ({ ...prev, [part]: raw }));
		const parsed = parseNumericValue(raw);
		if (parsed === null) {
			setRange({ ...range, [part]: null });
			return;
		}
		const inBounds = parsed >= min && parsed <= max;
		const other = part === 'min' ? range.max : range.min;
		const inverted =
			other !== null && (part === 'min' ? parsed > other : parsed < other);
		if (inBounds && !inverted) {
			setRange({ ...range, [part]: parsed });
		}
	};

	const commitPart = (part: 'min' | 'max') => {
		if (disabled || readOnly) return;
		const draft = drafts[part];
		setDrafts((prev) => ({ ...prev, [part]: null }));
		const source = draft !== null ? parseNumericValue(draft) : range[part];
		if (source === null) {
			if (range[part] !== null) setRange({ ...range, [part]: null });
			return;
		}
		const clamped = clampNumber(source, min, max);
		const next: NumericRangeValue = {
			...range,
			[part]: clamped,
		};
		if (next.min !== null && next.max !== null && next.min > next.max) {
			if (part === 'min') {
				next.max = next.min;
			} else {
				next.min = next.max;
			}
		}
		if (next.min !== range.min || next.max !== range.max) {
			setRange(next);
		}
	};

	return (
		<div data-slot="numeric-range-field" className={cn('flex w-full min-w-0 flex-col gap-2.5', className)}>
			<div className="flex items-center gap-2">
				<div className={variantFieldBoxClass({ invalid: hasError, readOnly, disabled, className: 'flex-1' })}>
					{prefix && (
						<span className="ps-2.5 text-xs font-medium text-muted-foreground select-none">{prefix}</span>
					)}
					<input
						id={id}
						name={name ? `${name}.min` : undefined}
						type="number"
						inputMode="decimal"
						min={min}
						max={max}
						step={step}
						value={drafts.min ?? (range.min === null ? '' : String(range.min))}
						placeholder={minPlaceholder}
						disabled={disabled}
						readOnly={readOnly}
						aria-label="Minimum value"
						aria-invalid={hasError || undefined}
						onChange={(event) => updatePart('min', event.target.value)}
						onBlur={() => commitPart('min')}
						onKeyDown={(event) => {
							if (event.key === 'Enter') commitPart('min');
						}}
						className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-2.5 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
					/>
					{unit && (
						<span className="pe-2.5 text-xs font-medium text-muted-foreground select-none">{unit}</span>
					)}
				</div>

				<span aria-hidden="true" className="shrink-0 text-sm text-muted-foreground select-none">
					–
				</span>

				<div className={variantFieldBoxClass({ invalid: hasError, readOnly, disabled, className: 'flex-1' })}>
					{prefix && (
						<span className="ps-2.5 text-xs font-medium text-muted-foreground select-none">{prefix}</span>
					)}
					<input
						id={id ? `${id}-max` : undefined}
						name={name ? `${name}.max` : undefined}
						type="number"
						inputMode="decimal"
						min={min}
						max={max}
						step={step}
						value={drafts.max ?? (range.max === null ? '' : String(range.max))}
						placeholder={maxPlaceholder}
						disabled={disabled}
						readOnly={readOnly}
						aria-label="Maximum value"
						aria-invalid={hasError || undefined}
						onChange={(event) => updatePart('max', event.target.value)}
						onBlur={() => commitPart('max')}
						onKeyDown={(event) => {
							if (event.key === 'Enter') commitPart('max');
						}}
						className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-2.5 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
					/>
					{unit && (
						<span className="pe-2.5 text-xs font-medium text-muted-foreground select-none">{unit}</span>
					)}
				</div>
			</div>

			{showSlider && (
				<div className="px-0.5 pt-0.5">
					<Slider
						aria-label="Numeric range"
						min={min}
						max={max}
						step={step}
						value={sliderValue}
						disabled={disabled || readOnly}
						onValueChange={(next) => {
							if (Array.isArray(next) && next.length >= 2) {
								setRange({ min: next[0] ?? null, max: next[1] ?? null });
							}
						}}
					/>
					<div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
						<span>
							{prefix ?? ''}
							{min}
							{unit ?? ''}
						</span>
						<span>
							{prefix ?? ''}
							{max}
							{unit ?? ''}
						</span>
					</div>
				</div>
			)}

			{isInverted && (
				<p role="alert" className="text-xs text-destructive">
					Minimum must be less than or equal to maximum.
				</p>
			)}
		</div>
	);
}
