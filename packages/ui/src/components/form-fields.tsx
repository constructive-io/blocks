'use client';

import * as React from 'react';
import {
	AlertCircle,
	Bold,
	Calendar as CalendarIcon,
	Check,
	CheckCircle2,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	Clock,
	CloudUpload,
	ExternalLink,
	Eye,
	EyeOff,
	Folder,
	Image as ImageIcon,
	Italic,
	Kanban,
	LayoutGrid,
	Link2,
	List,
	ListOrdered,
	Lock,
	Mail,
	MapPin,
	Minus,
	Plus,
	Search,
	Star,
	Underline,
	X,
} from 'lucide-react';

import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Slider } from './slider';

// ---------------------------------------------------------------------------
// Semantic tones (aligned with blocks-schema UI_TONES)
// ---------------------------------------------------------------------------

export type FormFieldTone =
	| 'neutral'
	| 'primary'
	| 'info'
	| 'success'
	| 'warning'
	| 'danger'
	| 'violet'
	| 'amber';

export interface FormFieldToneStyle {
	pill: string;
	dot: string;
	avatar: string;
}

export const FORM_FIELD_TONES: Record<FormFieldTone, FormFieldToneStyle> = {
	neutral: {
		pill: 'bg-muted text-foreground/85',
		dot: 'bg-muted-foreground',
		avatar: 'bg-muted text-foreground/85',
	},
	primary: {
		pill: 'bg-foreground/10 text-foreground dark:bg-foreground/15',
		dot: 'bg-foreground',
		avatar: 'bg-foreground/12 text-foreground',
	},
	info: {
		pill: 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300',
		dot: 'bg-sky-500 dark:bg-sky-400',
		avatar: 'bg-sky-500/16 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200',
	},
	success: {
		pill: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300',
		dot: 'bg-emerald-500 dark:bg-emerald-400',
		avatar: 'bg-emerald-500/16 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200',
	},
	warning: {
		pill: 'bg-orange-500/14 text-orange-800 dark:bg-orange-400/18 dark:text-orange-300',
		dot: 'bg-orange-500 dark:bg-orange-400',
		avatar: 'bg-orange-500/16 text-orange-800 dark:bg-orange-400/20 dark:text-orange-200',
	},
	danger: {
		pill: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-300',
		dot: 'bg-rose-500 dark:bg-rose-400',
		avatar: 'bg-rose-500/16 text-rose-800 dark:bg-rose-400/20 dark:text-rose-200',
	},
	violet: {
		pill: 'bg-violet-500/12 text-violet-700 dark:bg-violet-400/18 dark:text-violet-300',
		dot: 'bg-violet-500 dark:bg-violet-400',
		avatar: 'bg-violet-500/16 text-violet-800 dark:bg-violet-400/20 dark:text-violet-200',
	},
	amber: {
		pill: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/18 dark:text-amber-300',
		dot: 'bg-amber-500 dark:bg-amber-400',
		avatar: 'bg-amber-500/18 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200',
	},
};

export interface FormFieldOption {
	value: string;
	label: string;
	tone?: FormFieldTone;
	icon?: string;
	avatarUrl?: string;
	initials?: string;
	href?: string;
	disabled?: boolean;
}

const AVATAR_TONE_CYCLE: readonly FormFieldTone[] = ['success', 'violet', 'amber', 'info', 'neutral'];

function toneStyle(tone?: FormFieldTone): FormFieldToneStyle {
	return FORM_FIELD_TONES[tone ?? 'neutral'] ?? FORM_FIELD_TONES.neutral;
}

function deriveInitials(label: string, explicit?: string): string {
	if (explicit && explicit.trim()) return explicit.trim().slice(0, 2).toUpperCase();
	const parts = label.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return '?';
	return parts[0]!.charAt(0).toUpperCase();
}

export function fieldBoxClass({
	invalid,
	valid,
	success,
	readOnly,
	disabled,
	appearance = 'outline',
	className,
}: {
	invalid?: boolean;
	valid?: boolean;
	success?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	appearance?: 'outline' | 'filled' | 'underline' | 'floating-label' | 'inline-label';
	className?: string;
}) {
	const isSuccess = Boolean(success || valid);
	return cn(
		'relative inline-flex h-10 w-full min-w-0 items-center text-sm text-foreground transition-[border-color,box-shadow,background-color]',
		(appearance === 'outline' || appearance === 'floating-label') && [
			'rounded-lg border border-input bg-background bg-clip-padding shadow-2xs dark:bg-input/32 dark:bg-clip-border',
			!disabled && !readOnly && !invalid && !isSuccess && 'hover:border-foreground/25',
			!disabled && !readOnly && !invalid && !isSuccess && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
		],
		appearance === 'filled' && [
			'rounded-lg border border-transparent bg-muted/75 shadow-none dark:bg-muted/45',
			!disabled && !readOnly && !invalid && !isSuccess && 'hover:bg-muted dark:hover:bg-muted/60',
			!disabled && !readOnly && 'focus-within:border-ring focus-within:bg-background focus-within:ring-2 focus-within:ring-ring/25 dark:focus-within:bg-input/32',
		],
		appearance === 'underline' && [
			'rounded-none border-0 border-b border-input bg-transparent shadow-none',
			!disabled && !readOnly && !invalid && !isSuccess && 'hover:border-b-foreground/40',
			!disabled && !readOnly && 'focus-within:border-b-ring focus-within:shadow-[0_1px_0_0_var(--color-ring)]',
		],
		appearance === 'inline-label' && [
			'h-7 rounded-md border-0 bg-transparent shadow-none',
		],
		isSuccess &&
			!invalid &&
			(appearance === 'underline'
				? 'border-b-emerald-600 dark:border-b-emerald-400'
				: appearance !== 'inline-label' &&
					'border-emerald-500/75 shadow-none focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-emerald-400/70 dark:focus-within:ring-emerald-400/24'),
		invalid &&
			(appearance === 'underline'
				? 'border-b-destructive shadow-[0_1px_0_0_var(--color-destructive)]'
				: appearance !== 'inline-label' &&
					'border-destructive/80 shadow-none focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20 dark:border-destructive/80 dark:focus-within:ring-destructive/24'),
		readOnly && !disabled && appearance !== 'underline' && appearance !== 'inline-label' && 'bg-muted/55 text-foreground/90 shadow-none dark:bg-muted/30',
		disabled &&
			(appearance === 'underline' || appearance === 'inline-label'
				? 'cursor-not-allowed text-muted-foreground opacity-64 shadow-none'
				: 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25'),
		className,
	);
}

// ---------------------------------------------------------------------------
// StatusPill
// ---------------------------------------------------------------------------

export interface StatusPillProps {
	label: string;
	tone?: FormFieldTone;
	showDot?: boolean;
	onRemove?: () => void;
	disabled?: boolean;
	className?: string;
}

export function StatusPill({ label, tone = 'neutral', showDot = false, onRemove, disabled, className }: StatusPillProps) {
	const styles = toneStyle(tone);
	return (
		<span
			data-slot="status-pill"
			data-tone={tone}
			className={cn(
				'inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5',
				styles.pill,
				className,
			)}
		>
			{showDot && <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', styles.dot)} />}
			<span className="truncate">{label}</span>
			{onRemove && !disabled && (
				<button
					type="button"
					aria-label={`Remove ${label}`}
					onClick={(event) => {
						event.preventDefault();
						event.stopPropagation();
						onRemove();
					}}
					className="-me-0.5 inline-flex size-3.5 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
				>
					<X className="size-3" />
				</button>
			)}
		</span>
	);
}

// ---------------------------------------------------------------------------
// TextFieldInput (Text, Email, Password, Phone, URL, Search, Location, ReadOnly)
// ---------------------------------------------------------------------------

export type TextFieldIconPlacement = 'leading' | 'trailing' | 'trailing-box';

export interface TextFieldInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
	leadingIcon?: React.ReactNode;
	trailingIcon?: React.ReactNode;
	/** Position of the auto or custom icon: `leading` (default), `trailing`, or `trailing-box` (bordered end cap). */
	iconPlacement?: TextFieldIconPlacement;
	invalid?: boolean;
	valid?: boolean;
	success?: boolean;
	suffix?: string;
	clearable?: boolean;
	onClear?: () => void;
	appearance?: 'outline' | 'filled' | 'underline' | 'floating-label' | 'inline-label';
}

export function TextFieldInput({
	type = 'text',
	leadingIcon,
	trailingIcon,
	iconPlacement = 'leading',
	invalid,
	valid,
	success,
	suffix,
	clearable,
	onClear,
	appearance = 'outline',
	disabled,
	readOnly,
	className,
	...props
}: TextFieldInputProps) {
	const [showPassword, setShowPassword] = React.useState(false);
	const isPassword = type === 'password';
	const resolvedType = isPassword && showPassword ? 'text' : type;
	const hasValue = typeof props.value === 'string' ? props.value.length > 0 : props.value !== undefined && props.value !== null && String(props.value).length > 0;
	const showClear = Boolean(clearable && hasValue && !disabled && !readOnly && onClear);
	const isFlush = appearance === 'underline' || appearance === 'inline-label';

	const autoIcon = React.useMemo(() => {
		if (leadingIcon !== undefined) return leadingIcon;
		if (readOnly && !suffix) return <Lock className="size-4" />;
		if (type === 'email') return <Mail className="size-4" />;
		if (type === 'url') return <Link2 className="size-4" />;
		if (type === 'search') return <Search className="size-4" />;
		return null;
	}, [leadingIcon, readOnly, suffix, type]);

	const hasTrailing = isPassword || Boolean(suffix) || Boolean(invalid) || Boolean(valid) || Boolean(success) || showClear;

	const resolvedLeading = iconPlacement === 'leading' ? autoIcon : leadingIcon;
	const resolvedTrailing =
		trailingIcon !== undefined
			? trailingIcon
			: iconPlacement !== 'leading'
				? autoIcon
				: null;

	return (
		<div
			data-slot="text-field-input"
			data-icon-placement={iconPlacement}
			data-appearance={appearance}
			className={fieldBoxClass({ invalid, valid, success, readOnly, disabled, appearance, className })}
		>
			{resolvedLeading && (
				<span
					aria-hidden="true"
					className={cn(
						'pointer-events-none flex shrink-0 items-center text-muted-foreground',
						isFlush ? 'ps-0' : 'ps-3',
					)}
				>
					{resolvedLeading}
				</span>
			)}
			<input
				type={resolvedType}
				disabled={disabled}
				readOnly={readOnly}
				aria-invalid={invalid || undefined}
				className={cn(
					'h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
					resolvedLeading ? 'ps-2' : isFlush ? 'ps-0' : 'ps-3',
					hasTrailing || resolvedTrailing ? 'pe-2' : isFlush ? 'pe-0' : 'pe-3',
					type === 'search' &&
						'[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none',
				)}
				{...props}
			/>
			{showClear && (
				<button
					type="button"
					disabled={disabled}
					aria-label="Clear input"
					onClick={onClear}
					className="me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none"
				>
					<X className="size-3.5" />
				</button>
			)}
			{suffix && (
				<span className="me-1.5 inline-flex h-7 shrink-0 items-center rounded-md bg-muted px-2 text-xs font-medium text-muted-foreground">
					{suffix}
				</span>
			)}
			{!isPassword && !suffix && invalid && (
				<span aria-hidden="true" className="pointer-events-none me-2.5 flex shrink-0 items-center text-destructive">
					<AlertCircle className="size-4" />
				</span>
			)}
			{!isPassword && !suffix && !invalid && (valid || success) && (
				<span
					aria-hidden="true"
					className="pointer-events-none me-2.5 flex shrink-0 items-center text-emerald-600 dark:text-emerald-400"
				>
					<CheckCircle2 className="size-4" />
				</span>
			)}
			{isPassword && (
				<button
					type="button"
					disabled={disabled}
					aria-label={showPassword ? 'Hide password' : 'Show password'}
					aria-pressed={showPassword}
					onClick={() => setShowPassword((prev) => !prev)}
					className="me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none"
				>
					{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
				</button>
			)}
			{!isPassword && resolvedTrailing && (
				<span
					aria-hidden="true"
					className={cn(
						'pointer-events-none flex shrink-0 items-center justify-center text-muted-foreground',
						iconPlacement === 'trailing-box'
							? 'h-full border-s border-border/70 px-3'
							: 'pe-3',
					)}
				>
					{resolvedTrailing}
				</span>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// QuantityInput (- | value | +)
// ---------------------------------------------------------------------------

export interface QuantityInputProps {
	id?: string;
	name?: string;
	value: number | null;
	onChange?: (value: number | null) => void;
	min?: number;
	max?: number;
	step?: number;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function QuantityInput({
	id,
	name,
	value,
	onChange,
	min,
	max,
	step = 1,
	placeholder = '0',
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: QuantityInputProps) {
	const current = typeof value === 'number' && Number.isFinite(value) ? value : 0;
	const clamp = (next: number) => {
		let clamped = next;
		if (min !== undefined && clamped < min) clamped = min;
		if (max !== undefined && clamped > max) clamped = max;
		return clamped;
	};

	const canDecrement = !disabled && !readOnly && (min === undefined || current > min);
	const canIncrement = !disabled && !readOnly && (max === undefined || current < max);

	const [focused, setFocused] = React.useState(false);
	const [draft, setDraft] = React.useState(value === null || value === undefined ? '' : String(value));

	React.useEffect(() => {
		if (!focused) {
			setDraft(value === null || value === undefined ? '' : String(value));
		}
	}, [value, focused]);

	const stepBy = (delta: number) => {
		const next = clamp(current + delta);
		setDraft(String(next));
		onChange?.(next);
	};

	return (
		<div data-slot="quantity-input" className={fieldBoxClass({ invalid, readOnly, disabled, className })}>
			<button
				type="button"
				aria-label="Decrease quantity"
				disabled={!canDecrement}
				onClick={() => stepBy(-step)}
				className="inline-flex h-full w-10 shrink-0 items-center justify-center rounded-s-[inherit] border-e border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
			>
				<Minus className="size-4" />
			</button>
			<input
				id={id}
				name={name}
				type="text"
				inputMode="decimal"
				value={focused ? draft : value === null || value === undefined ? '' : String(value)}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onFocus={() => {
					setFocused(true);
					setDraft(value === null || value === undefined ? '' : String(value));
				}}
				onBlur={() => {
					setFocused(false);
					if (readOnly || disabled) return;
					const raw = draft.trim();
					if (raw === '') {
						onChange?.(null);
						return;
					}
					const parsed = Number(raw);
					if (Number.isFinite(parsed)) {
						const clamped = clamp(parsed);
						setDraft(String(clamped));
						onChange?.(clamped);
					} else {
						setDraft(value === null || value === undefined ? '' : String(value));
					}
				}}
				onChange={(event) => {
					if (readOnly || disabled) return;
					const raw = event.target.value;
					setDraft(raw);
					const trimmed = raw.trim();
					if (trimmed === '') {
						onChange?.(null);
						return;
					}
					if (trimmed !== '-' && trimmed !== '.' && trimmed !== '-.' && !/[eE][+-]?$/.test(trimmed)) {
						const parsed = Number(trimmed);
						if (Number.isFinite(parsed)) {
							onChange?.(clamp(parsed));
						}
					}
				}}
				className="h-full w-full min-w-0 flex-1 bg-transparent px-2 text-center text-sm font-medium tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			<button
				type="button"
				aria-label="Increase quantity"
				disabled={!canIncrement}
				onClick={() => stepBy(step)}
				className="inline-flex h-full w-10 shrink-0 items-center justify-center rounded-e-[inherit] border-s border-border/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
			>
				<Plus className="size-4" />
			</button>
		</div>
	);
}

// ---------------------------------------------------------------------------
// CurrencyInput ($ 2,500.00 | USD v)
// ---------------------------------------------------------------------------

export interface CurrencyOption {
	code: string;
	symbol: string;
}

export const DEFAULT_CURRENCIES: readonly CurrencyOption[] = [
	{ code: 'USD', symbol: '$' },
	{ code: 'EUR', symbol: '€' },
	{ code: 'GBP', symbol: '£' },
	{ code: 'JPY', symbol: '¥' },
	{ code: 'CAD', symbol: 'CA$' },
];

export interface CurrencyValue {
	amount: number | null;
	currency: string;
}

export interface CurrencyInputProps {
	id?: string;
	name?: string;
	value: CurrencyValue;
	onChange?: (value: CurrencyValue) => void;
	currencies?: readonly CurrencyOption[];
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

function formatAmount(amount: number | null): string {
	if (amount === null || !Number.isFinite(amount)) return '';
	return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function CurrencyInput({
	id,
	name,
	value,
	onChange,
	currencies = DEFAULT_CURRENCIES,
	placeholder = '0.00',
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: CurrencyInputProps) {
	const [focused, setFocused] = React.useState(false);
	const [draft, setDraft] = React.useState('');
	const [open, setOpen] = React.useState(false);

	const activeCurrency = currencies.find((c) => c.code === value.currency) ?? currencies[0] ?? DEFAULT_CURRENCIES[0]!;

	const displayValue = focused ? draft : formatAmount(value.amount);

	return (
		<div data-slot="currency-input" className={fieldBoxClass({ invalid, readOnly, disabled, className })}>
			<span
				aria-hidden="true"
				className="pointer-events-none shrink-0 ps-3 text-sm font-medium text-muted-foreground"
			>
				{activeCurrency.symbol}
			</span>
			<input
				id={id}
				name={name}
				type="text"
				inputMode="decimal"
				value={displayValue}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onFocus={() => {
					setFocused(true);
					setDraft(value.amount === null ? '' : String(value.amount));
				}}
				onBlur={() => {
					setFocused(false);
				}}
				onChange={(event) => {
					const raw = event.target.value;
					setDraft(raw);
					const cleaned = raw.replace(/,/g, '').trim();
					if (cleaned === '') {
						onChange?.({ amount: null, currency: activeCurrency.code });
						return;
					}
					const parsed = Number(cleaned);
					if (Number.isFinite(parsed)) {
						onChange?.({ amount: parsed, currency: activeCurrency.code });
					}
				}}
				className="h-full w-full min-w-0 flex-1 bg-transparent ps-1.5 pe-2 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			<span aria-hidden="true" className="h-5 w-px shrink-0 bg-border" />
			<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button
						type="button"
						disabled={disabled || readOnly}
						aria-label="Currency"
						className="inline-flex h-full shrink-0 items-center gap-1 rounded-e-[inherit] px-2.5 text-xs font-medium text-foreground/85 transition-colors hover:bg-accent disabled:pointer-events-none"
					>
						<span>{activeCurrency.code}</span>
						<ChevronDown className="size-3.5 text-muted-foreground" />
					</button>
				</PopoverTrigger>
				<PopoverContent align="end" className="w-32 p-1">
					{currencies.map((option) => (
						<button
							key={option.code}
							type="button"
							onClick={() => {
								onChange?.({ amount: value.amount, currency: option.code });
								setOpen(false);
							}}
							className={cn(
								'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium transition-colors hover:bg-accent',
								option.code === activeCurrency.code && 'bg-accent/70',
							)}
						>
							<span>
								{option.symbol} {option.code}
							</span>
							{option.code === activeCurrency.code && <Check className="size-3.5" />}
						</button>
					))}
				</PopoverContent>
			</Popover>
		</div>
	);
}

// ---------------------------------------------------------------------------
// ProgressSlider (Slider + %)
// ---------------------------------------------------------------------------

export interface ProgressSliderProps {
	id?: string;
	value: number;
	onChange?: (value: number) => void;
	min?: number;
	max?: number;
	step?: number;
	unit?: string;
	ariaLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function ProgressSlider({
	id,
	value,
	onChange,
	min = 0,
	max = 100,
	step = 1,
	unit = '%',
	ariaLabel,
	disabled,
	readOnly,
	invalid,
	className,
}: ProgressSliderProps) {
	const numeric = Number.isFinite(value) ? value : min;
	return (
		<div
			id={id}
			data-slot="progress-slider"
			className={fieldBoxClass({ invalid, readOnly, disabled, className: cn('gap-3 px-3', className) })}
		>
			<div className="min-w-0 flex-1">
				<Slider
					value={numeric}
					min={min}
					max={max}
					step={step}
					disabled={disabled || readOnly}
					aria-label={ariaLabel}
					onValueChange={(next) => {
						const val = Array.isArray(next) ? next[0] : next;
						if (typeof val === 'number' && Number.isFinite(val)) {
							onChange?.(val);
						}
					}}
				/>
			</div>
			<span className="shrink-0 text-sm font-medium tabular-nums text-foreground/90">
				{numeric}
				{unit}
			</span>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Lightweight Date / Time / DateRange pickers (zero external date-lib overhead)
// ---------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function parseIsoDate(iso: string | null | undefined): { year: number; month: number; day: number } | null {
	if (!iso) return null;
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
	if (!match) return null;
	return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

function toIsoDate(year: number, month: number, day: number): string {
	const m = String(month + 1).padStart(2, '0');
	const d = String(day).padStart(2, '0');
	return `${year}-${m}-${d}`;
}

function formatDisplayDate(iso: string | null | undefined, includeYear = true): string {
	const parsed = parseIsoDate(iso);
	if (!parsed) return '';
	const month = MONTHS[parsed.month] ?? '';
	return includeYear ? `${month} ${parsed.day}, ${parsed.year}` : `${month} ${parsed.day}`;
}

function formatDisplayTime(value: string | null | undefined): string {
	if (!value) return '';
	const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
	if (!match) return value;
	const hours24 = Number(match[1]);
	const minutes = match[2];
	const period = hours24 >= 12 ? 'PM' : 'AM';
	const hours12 = hours24 % 12 || 12;
	return `${hours12}:${minutes} ${period}`;
}

function MiniMonthCalendar({
	selected,
	rangeEnd,
	onSelect,
}: {
	selected: string | null;
	rangeEnd?: string | null;
	onSelect: (iso: string) => void;
}) {
	const initial = parseIsoDate(selected) ?? { year: 2027, month: 4, day: 1 };
	const [viewYear, setViewYear] = React.useState(initial.year);
	const [viewMonth, setViewMonth] = React.useState(initial.month);

	const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
	const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

	const prevMonth = () => {
		if (viewMonth === 0) {
			setViewMonth(11);
			setViewYear((y) => y - 1);
		} else {
			setViewMonth((m) => m - 1);
		}
	};

	const nextMonth = () => {
		if (viewMonth === 11) {
			setViewMonth(0);
			setViewYear((y) => y + 1);
		} else {
			setViewMonth((m) => m + 1);
		}
	};

	const cells: Array<number | null> = [
		...Array.from({ length: firstWeekday }, () => null),
		...Array.from({ length: daysInMonth }, (_, i) => i + 1),
	];

	return (
		<div className="w-64 p-2.5">
			<div className="mb-2 flex items-center justify-between">
				<button
					type="button"
					aria-label="Previous month"
					onClick={prevMonth}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
				>
					<ChevronLeft className="size-4" />
				</button>
				<span className="text-xs font-semibold">
					{MONTHS[viewMonth]} {viewYear}
				</span>
				<button
					type="button"
					aria-label="Next month"
					onClick={nextMonth}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
				>
					<ChevronRight className="size-4" />
				</button>
			</div>
			<div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
				{WEEKDAYS.map((day) => (
					<span key={day} className="py-1">
						{day}
					</span>
				))}
			</div>
			<div className="grid grid-cols-7 gap-0.5 text-center">
				{cells.map((day, idx) => {
					if (day === null) return <span key={`empty-${idx}`} className="size-8" />;
					const iso = toIsoDate(viewYear, viewMonth, day);
					const isStart = selected === iso;
					const isEnd = rangeEnd === iso;
					const inRange = Boolean(selected && rangeEnd && iso > selected && iso < rangeEnd);
					return (
						<button
							key={iso}
							type="button"
							onClick={() => onSelect(iso)}
							className={cn(
								'inline-flex size-8 items-center justify-center rounded-md text-xs tabular-nums transition-colors hover:bg-accent',
								inRange && 'bg-accent/70 text-foreground',
								(isStart || isEnd) && 'bg-foreground text-background hover:bg-foreground/90 font-medium',
							)}
						>
							{day}
						</button>
					);
				})}
			</div>
		</div>
	);
}

export interface DateFieldInputProps {
	id?: string;
	value: string | null;
	onChange?: (value: string | null) => void;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function DateFieldInput({
	id,
	value,
	onChange,
	placeholder = 'Pick a date',
	disabled,
	readOnly,
	invalid,
	className,
}: DateFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const formatted = formatDisplayDate(value, true);

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					disabled={disabled}
					aria-invalid={invalid || undefined}
					data-slot="date-field-input"
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('justify-between gap-2 px-3 text-start outline-none', className),
					})}
				>
					<span className="flex min-w-0 items-center gap-2">
						<CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
						<span className={cn('truncate', !formatted && 'text-subtle-foreground')}>
							{formatted || placeholder}
						</span>
					</span>
					<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-auto p-0">
				<MiniMonthCalendar
					selected={value}
					onSelect={(iso) => {
						onChange?.(iso);
						setOpen(false);
					}}
				/>
				{value && (
					<div className="flex justify-end border-t border-border px-2.5 py-1.5">
						<button
							type="button"
							onClick={() => {
								onChange?.(null);
								setOpen(false);
							}}
							className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							Clear
						</button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

const TIME_SLOTS = [
	'08:00',
	'08:30',
	'09:00',
	'09:30',
	'10:00',
	'10:30',
	'11:00',
	'11:30',
	'12:00',
	'13:00',
	'14:00',
	'15:00',
	'16:00',
	'17:00',
	'18:00',
] as const;

export interface TimeFieldInputProps {
	id?: string;
	value: string | null;
	onChange?: (value: string | null) => void;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function TimeFieldInput({
	id,
	value,
	onChange,
	placeholder = 'Pick a time',
	disabled,
	readOnly,
	invalid,
	className,
}: TimeFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const formatted = formatDisplayTime(value);

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					disabled={disabled}
					aria-invalid={invalid || undefined}
					data-slot="time-field-input"
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('justify-between gap-2 px-3 text-start outline-none', className),
					})}
				>
					<span className="flex min-w-0 items-center gap-2">
						<Clock aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
						<span className={cn('truncate tabular-nums', !formatted && 'text-subtle-foreground')}>
							{formatted || placeholder}
						</span>
					</span>
					<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-48 p-1.5">
				<div className="mb-1.5 border-b border-border pb-1.5">
					<input
						type="time"
						value={value ?? ''}
						onChange={(event) => onChange?.(event.target.value || null)}
						className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs tabular-nums outline-none focus-visible:border-ring"
					/>
				</div>
				<div className="max-h-48 overflow-y-auto">
					{TIME_SLOTS.map((slot) => (
						<button
							key={slot}
							type="button"
							onClick={() => {
								onChange?.(slot);
								setOpen(false);
							}}
							className={cn(
								'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs tabular-nums hover:bg-accent',
								value === slot && 'bg-accent/70 font-medium',
							)}
						>
							<span>{formatDisplayTime(slot)}</span>
							{value === slot && <Check className="size-3.5" />}
						</button>
					))}
				</div>
			</PopoverContent>
		</Popover>
	);
}

export interface DateRangeValue {
	start: string | null;
	end: string | null;
}

export interface DateRangeFieldInputProps {
	id?: string;
	value: DateRangeValue;
	onChange?: (value: DateRangeValue) => void;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function DateRangeFieldInput({
	id,
	value,
	onChange,
	placeholder = 'Pick a date range',
	disabled,
	readOnly,
	invalid,
	className,
}: DateRangeFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const [draftStart, setDraftStart] = React.useState<string | null>(null);

	const startFormatted = formatDisplayDate(value.start, false);
	const endFormatted = formatDisplayDate(value.end, false);
	const label =
		startFormatted && endFormatted
			? `${startFormatted} – ${endFormatted}`
			: startFormatted || '';

	return (
		<Popover
			open={open && !disabled && !readOnly}
			onOpenChange={(nextOpen) => {
				setOpen(nextOpen);
				if (!nextOpen) setDraftStart(null);
			}}
		>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					disabled={disabled}
					aria-invalid={invalid || undefined}
					data-slot="date-range-field-input"
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('justify-between gap-2 px-3 text-start outline-none', className),
					})}
				>
					<span className="flex min-w-0 items-center gap-2">
						<CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
						<span className={cn('truncate', !label && 'text-subtle-foreground')}>
							{label || placeholder}
						</span>
					</span>
					<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-auto p-0">
				<MiniMonthCalendar
					selected={draftStart ?? value.start}
					rangeEnd={draftStart ? null : value.end}
					onSelect={(iso) => {
						if (!draftStart) {
							setDraftStart(iso);
						} else {
							const [start, end] = iso < draftStart ? [iso, draftStart] : [draftStart, iso];
							onChange?.({ start, end });
							setDraftStart(null);
							setOpen(false);
						}
					}}
				/>
				{(value.start || value.end) && (
					<div className="flex justify-end border-t border-border px-2.5 py-1.5">
						<button
							type="button"
							onClick={() => {
								onChange?.({ start: null, end: null });
								setDraftStart(null);
								setOpen(false);
							}}
							className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							Clear
						</button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

// ---------------------------------------------------------------------------
// StatusSelect (Select with tone status-dot pills)
// ---------------------------------------------------------------------------

export interface StatusSelectProps {
	id?: string;
	value: string;
	onChange?: (value: string) => void;
	options: readonly FormFieldOption[];
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function StatusSelect({
	id,
	value,
	onChange,
	options,
	placeholder = 'Select…',
	disabled,
	readOnly,
	invalid,
	className,
}: StatusSelectProps) {
	const [open, setOpen] = React.useState(false);
	const selected = options.find((opt) => opt.value === value);

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					role="combobox"
					aria-expanded={open}
					disabled={disabled}
					aria-invalid={invalid || undefined}
					data-slot="status-select"
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('justify-between gap-2 px-2.5 text-start outline-none', className),
					})}
				>
					<span className="flex min-w-0 items-center">
						{selected ? (
							selected.tone ? (
								<StatusPill label={selected.label} tone={selected.tone} showDot />
							) : (
								<span className="truncate ps-0.5">{selected.label}</span>
							)
						) : (
							<span className="truncate ps-0.5 text-subtle-foreground">{placeholder}</span>
						)}
					</span>
					<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-56 p-1">
				{options.map((option) => (
					<button
						key={option.value}
						type="button"
						disabled={option.disabled}
						onClick={() => {
							onChange?.(option.value);
							setOpen(false);
						}}
						className={cn(
							'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50',
							option.value === value && 'bg-accent/70',
						)}
					>
						{option.tone ? (
							<StatusPill label={option.label} tone={option.tone} showDot />
						) : (
							<span className="truncate">{option.label}</span>
						)}
						{option.value === value && <Check className="size-3.5 shrink-0 text-foreground" />}
					</button>
				))}
			</PopoverContent>
		</Popover>
	);
}

// ---------------------------------------------------------------------------
// TagFieldInput (Removable colored pills + popover selector)
// ---------------------------------------------------------------------------

export interface TagFieldInputProps {
	id?: string;
	value: string[];
	onChange?: (value: string[]) => void;
	options: readonly FormFieldOption[];
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function TagFieldInput({
	id,
	value,
	onChange,
	options,
	placeholder = 'Add tags…',
	disabled,
	readOnly,
	invalid,
	className,
}: TagFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const [draft, setDraft] = React.useState('');
	const optionMap = React.useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
	const allowFreeform = options.length === 0;

	const toggle = (tagValue: string) => {
		if (disabled || readOnly) return;
		const exists = value.includes(tagValue);
		onChange?.(exists ? value.filter((v) => v !== tagValue) : [...value, tagValue]);
	};

	const commitDraft = () => {
		if (disabled || readOnly) return;
		const trimmed = draft.trim();
		if (!trimmed) return;
		if (!value.includes(trimmed)) {
			onChange?.([...value, trimmed]);
		}
		setDraft('');
	};

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<PopoverTrigger asChild nativeButton={false}>
				<div
					id={id}
					role="combobox"
					aria-expanded={open}
					tabIndex={disabled ? -1 : 0}
					aria-invalid={invalid || undefined}
					data-slot="tag-field-input"
					onKeyDown={(event) => {
						if (event.target !== event.currentTarget) return;
						if (event.key === 'Enter' || event.key === ' ') {
							event.preventDefault();
							if (!disabled && !readOnly) setOpen((prev) => !prev);
						}
					}}
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('h-auto min-h-10 cursor-pointer justify-between gap-2 px-2 py-1.5 outline-none', className),
					})}
				>
					<div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
						{value.length > 0 ? (
							value.map((tagVal) => {
								const opt = optionMap.get(tagVal);
								return (
									<StatusPill
										key={tagVal}
										label={opt?.label ?? tagVal}
										tone={opt?.tone ?? 'neutral'}
										disabled={disabled || readOnly}
										onRemove={() => toggle(tagVal)}
									/>
								);
							})
						) : (
							<span className="ps-1 text-subtle-foreground">{placeholder}</span>
						)}
					</div>
					<ChevronDown aria-hidden="true" className="me-1 size-4 shrink-0 text-muted-foreground" />
				</div>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-60 p-1.5">
				{allowFreeform && (
					<div className="flex items-center gap-1 p-1">
						<input
							type="text"
							value={draft}
							onChange={(event) => setDraft(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
									event.preventDefault();
									commitDraft();
								}
							}}
							placeholder="Type a tag and press Enter…"
							aria-label="Add tag"
							className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:border-ring"
						/>
						<button
							type="button"
							disabled={!draft.trim()}
							onClick={commitDraft}
							className="inline-flex h-8 shrink-0 items-center rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
						>
							Add
						</button>
					</div>
				)}
				{options.map((option) => {
					const selected = value.includes(option.value);
					return (
						<button
							key={option.value}
							type="button"
							disabled={option.disabled}
							onClick={() => toggle(option.value)}
							className={cn(
								'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
								selected && 'bg-accent/60',
							)}
						>
							<StatusPill label={option.label} tone={option.tone ?? 'neutral'} />
							{selected && <Check className="size-3.5 shrink-0" />}
						</button>
					);
				})}
			</PopoverContent>
		</Popover>
	);
}

// ---------------------------------------------------------------------------
// RelationFieldInput (icon + value + open-in-new + chevron)
// ---------------------------------------------------------------------------

export type RelationFieldVariant = 'default' | 'minimal';

export interface RelationFieldInputProps {
	id?: string;
	value: string;
	onChange?: (value: string) => void;
	options: readonly FormFieldOption[];
	placeholder?: string;
	onOpenRecord?: (option: FormFieldOption) => void;
	/** Show a clear (`×`) button when a record is selected. Defaults to true. */
	clearable?: boolean;
	/** Visual variant: `default` (folder icon + open link) or `minimal` (clean lookup dropdown). */
	variant?: RelationFieldVariant;
	/** Show a search filter input inside the dropdown popover. */
	searchable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function RelationFieldInput({
	id,
	value,
	onChange,
	options,
	placeholder = 'Select record…',
	onOpenRecord,
	clearable = true,
	variant = 'default',
	searchable,
	disabled,
	readOnly,
	invalid,
	className,
}: RelationFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const selected = options.find((o) => o.value === value);
	const showSearch = searchable ?? options.length > 8;
	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return options;
		return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
	}, [options, query]);

	return (
		<div
			data-slot="relation-field-input"
			data-variant={variant}
			className={fieldBoxClass({ invalid, readOnly, disabled, className: cn('justify-between gap-1 ps-3 pe-2', className) })}
		>
			<Popover
				open={open && !disabled && !readOnly}
				onOpenChange={(next) => {
					setOpen(next);
					if (!next) setQuery('');
				}}
			>
				<PopoverTrigger asChild>
					<button
						id={id}
						type="button"
						disabled={disabled}
						aria-invalid={invalid || undefined}
						className="flex h-full min-w-0 flex-1 items-center gap-2 text-start outline-none"
					>
						{variant === 'default' && (
							<Folder aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
						)}
						<span className={cn('truncate', !selected && 'text-subtle-foreground')}>
							{selected?.label ?? placeholder}
						</span>
					</button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-64 p-1">
					{showSearch && (
						<div className="mb-1 flex items-center gap-1.5 border-b border-border px-2 pb-1.5">
							<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
							<input
								type="text"
								value={query}
								onChange={(event) => setQuery(event.target.value)}
								placeholder="Search…"
								aria-label="Search options"
								className="h-6 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-subtle-foreground"
							/>
						</div>
					)}
					<div className="max-h-56 overflow-y-auto">
						{filtered.length === 0 ? (
							<div className="px-2 py-4 text-center text-xs text-muted-foreground">No matches</div>
						) : (
							filtered.map((option) => (
								<button
									key={option.value}
									type="button"
									onClick={() => {
										onChange?.(option.value);
										setOpen(false);
									}}
									className={cn(
										'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
										option.value === value && 'bg-accent/70 font-medium',
									)}
								>
									<span className="flex min-w-0 items-center gap-2">
										{variant === 'default' && (
											<Folder className="size-3.5 shrink-0 text-muted-foreground" />
										)}
										<span className="truncate">{option.label}</span>
									</span>
									{option.value === value && <Check className="size-3.5 shrink-0" />}
								</button>
							))
						)}
					</div>
				</PopoverContent>
			</Popover>
			<div className="flex shrink-0 items-center gap-0.5">
				{clearable && selected && !disabled && !readOnly && (
					<button
						type="button"
						aria-label={`Clear ${selected.label}`}
						onClick={(event) => {
							event.preventDefault();
							event.stopPropagation();
							onChange?.('');
						}}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
				{variant === 'default' && selected && (onOpenRecord || selected.href) && (
					<button
						type="button"
						disabled={disabled}
						aria-label={`Open ${selected.label}`}
						onClick={() => {
							if (onOpenRecord) {
								onOpenRecord(selected);
							} else if (selected.href) {
								window.open(selected.href, '_blank', 'noopener,noreferrer');
							}
						}}
						className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<ExternalLink className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Choose related record"
					onClick={() => setOpen((prev) => !prev)}
					className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					<ChevronDown className="size-3.5" />
				</button>
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// AssigneeFieldInput (avatar + name + chevron)
// ---------------------------------------------------------------------------

function PersonAvatar({
	option,
	index = 0,
	size = 'sm',
}: {
	option: FormFieldOption;
	index?: number;
	size?: 'sm' | 'xs';
}) {
	const tone = option.tone ?? AVATAR_TONE_CYCLE[index % AVATAR_TONE_CYCLE.length]!;
	const styles = toneStyle(tone);
	const sizeClass = size === 'xs' ? 'size-6 text-[11px]' : 'size-6 text-xs';

	if (option.avatarUrl) {
		return (
			<img
				src={option.avatarUrl}
				alt={option.label}
				className={cn('shrink-0 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15', sizeClass)}
			/>
		);
	}
	return (
		<span
			aria-hidden="true"
			className={cn(
				'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
				sizeClass,
				styles.avatar,
			)}
		>
			{deriveInitials(option.label, option.initials)}
		</span>
	);
}

export interface AssigneeFieldInputProps {
	id?: string;
	value: string;
	onChange?: (value: string) => void;
	options: readonly FormFieldOption[];
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function AssigneeFieldInput({
	id,
	value,
	onChange,
	options,
	placeholder = 'Unassigned',
	disabled,
	readOnly,
	invalid,
	className,
}: AssigneeFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const selectedIndex = options.findIndex((o) => o.value === value);
	const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					disabled={disabled}
					aria-invalid={invalid || undefined}
					data-slot="assignee-field-input"
					className={fieldBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('justify-between gap-2 px-2.5 text-start outline-none', className),
					})}
				>
					<span className="flex min-w-0 items-center gap-2">
						{selected ? (
							<>
								<PersonAvatar option={selected} index={selectedIndex} />
								<span className="truncate">{selected.label}</span>
							</>
						) : (
							<span className="truncate ps-0.5 text-subtle-foreground">{placeholder}</span>
						)}
					</span>
					<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-56 p-1">
				{options.map((option, idx) => (
					<button
						key={option.value}
						type="button"
						onClick={() => {
							onChange?.(option.value);
							setOpen(false);
						}}
						className={cn(
							'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
							option.value === value && 'bg-accent/70 font-medium',
						)}
					>
						<span className="flex min-w-0 items-center gap-2">
							<PersonAvatar option={option} index={idx} />
							<span className="truncate">{option.label}</span>
						</span>
						{option.value === value && <Check className="size-3.5 shrink-0" />}
					</button>
				))}
			</PopoverContent>
		</Popover>
	);
}

// ---------------------------------------------------------------------------
// TeamFieldInput (avatar stack +N + '+')
// ---------------------------------------------------------------------------

export interface TeamFieldInputProps {
	id?: string;
	value: string[];
	onChange?: (value: string[]) => void;
	options: readonly FormFieldOption[];
	maxVisible?: number;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function TeamFieldInput({
	id,
	value,
	onChange,
	options,
	maxVisible = 3,
	placeholder = 'Add team members…',
	disabled,
	readOnly,
	invalid,
	className,
}: TeamFieldInputProps) {
	const [open, setOpen] = React.useState(false);
	const optionMap = React.useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
	const members = value.map((v) => optionMap.get(v) ?? { value: v, label: v });
	const visible = members.slice(0, maxVisible);
	const overflow = Math.max(0, members.length - maxVisible);

	const toggle = (memberVal: string) => {
		if (disabled || readOnly) return;
		const exists = value.includes(memberVal);
		onChange?.(exists ? value.filter((v) => v !== memberVal) : [...value, memberVal]);
	};

	return (
		<Popover open={open && !disabled && !readOnly} onOpenChange={setOpen}>
			<div
				id={id}
				data-slot="team-field-input"
				aria-invalid={invalid || undefined}
				className={fieldBoxClass({
					invalid,
					readOnly,
					disabled,
					className: cn('justify-between gap-2 px-2.5', className),
				})}
			>
				<div className="flex min-w-0 items-center gap-1.5">
					{visible.length > 0 ? (
						<>
							{visible.map((member, idx) => (
								<PersonAvatar key={member.value} option={member} index={idx} size="xs" />
							))}
							{overflow > 0 && (
								<span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
									+{overflow}
								</span>
							)}
						</>
					) : (
						<span className="truncate ps-0.5 text-subtle-foreground">{placeholder}</span>
					)}
				</div>
				<PopoverTrigger asChild>
					<button
						type="button"
						disabled={disabled || readOnly}
						aria-label="Manage team members"
						className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-input bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<Plus className="size-3.5" />
					</button>
				</PopoverTrigger>
			</div>
			<PopoverContent align="end" className="w-56 p-1">
				{options.map((option, idx) => {
					const selected = value.includes(option.value);
					return (
						<button
							key={option.value}
							type="button"
							onClick={() => toggle(option.value)}
							className={cn(
								'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
								selected && 'bg-accent/60',
							)}
						>
							<span className="flex min-w-0 items-center gap-2">
								<PersonAvatar option={option} index={idx} size="xs" />
								<span className="truncate">{option.label}</span>
							</span>
							{selected && <Check className="size-3.5 shrink-0" />}
						</button>
					);
				})}
			</PopoverContent>
		</Popover>
	);
}

// ---------------------------------------------------------------------------
// RatingInput (Star rating)
// ---------------------------------------------------------------------------

export interface RatingInputProps {
	id?: string;
	value: number;
	onChange?: (value: number) => void;
	max?: number;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function RatingInput({
	id,
	value,
	onChange,
	max = 5,
	disabled,
	readOnly,
	invalid,
	className,
}: RatingInputProps) {
	const [hovered, setHovered] = React.useState<number | null>(null);
	const display = hovered ?? value;

	return (
		<div
			id={id}
			role="radiogroup"
			aria-label="Rating"
			aria-invalid={invalid || undefined}
			data-slot="rating-input"
			onMouseLeave={() => setHovered(null)}
			className={fieldBoxClass({ invalid, readOnly, disabled, className: cn('gap-1 px-3', className) })}
		>
			{Array.from({ length: max }, (_, idx) => {
				const star = idx + 1;
				const filled = star <= display;
				return (
					<button
						key={star}
						type="button"
						role="radio"
						aria-checked={value === star}
						aria-label={`${star} of ${max} stars`}
						disabled={disabled || readOnly}
						onMouseEnter={() => {
							if (!disabled && !readOnly) setHovered(star);
						}}
						onClick={() => onChange?.(value === star ? 0 : star)}
						className="inline-flex size-6 items-center justify-center rounded-sm transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none"
					>
						<Star
							className={cn(
								'size-4 transition-colors',
								filled
									? 'fill-amber-400 text-amber-400 dark:fill-amber-400 dark:text-amber-400'
									: 'fill-transparent text-muted-foreground/60',
							)}
						/>
					</button>
				);
			})}
		</div>
	);
}

// ---------------------------------------------------------------------------
// SegmentedControl (View: List / Grid / Board)
// ---------------------------------------------------------------------------

function resolveSegmentIcon(icon?: string): React.ReactNode {
	switch (icon) {
		case 'list':
			return <List className="size-3.5" />;
		case 'grid':
			return <LayoutGrid className="size-3.5" />;
		case 'board':
			return <Kanban className="size-3.5" />;
		default:
			return null;
	}
}

export interface SegmentedControlProps {
	id?: string;
	value: string;
	onChange?: (value: string) => void;
	options: readonly FormFieldOption[];
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function SegmentedControl({
	id,
	value,
	onChange,
	options,
	disabled,
	readOnly,
	invalid,
	className,
}: SegmentedControlProps) {
	return (
		<div
			id={id}
			role="radiogroup"
			aria-invalid={invalid || undefined}
			data-slot="segmented-control"
			className={fieldBoxClass({ invalid, readOnly, disabled, className: cn('gap-1 p-1', className) })}
		>
			{options.map((option) => {
				const active = option.value === value;
				const icon = resolveSegmentIcon(option.icon);
				return (
					<button
						key={option.value}
						type="button"
						role="radio"
						aria-checked={active}
						disabled={disabled || readOnly || option.disabled}
						onClick={() => onChange?.(option.value)}
						className={cn(
							'inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none',
							active
								? 'bg-accent text-foreground shadow-2xs dark:bg-foreground/15'
								: 'text-muted-foreground hover:text-foreground',
						)}
					>
						{icon}
						<span className="truncate">{option.label}</span>
					</button>
				);
			})}
		</div>
	);
}

// ---------------------------------------------------------------------------
// RichTextFieldInput (Formatting toolbar + editor)
// ---------------------------------------------------------------------------

export interface RichTextFieldInputProps {
	id?: string;
	name?: string;
	value: string;
	onChange?: (value: string) => void;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function RichTextFieldInput({
	id,
	name,
	value,
	onChange,
	placeholder = 'Write something…',
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: RichTextFieldInputProps) {
	const textareaRef = React.useRef<HTMLTextAreaElement>(null);

	const wrapSelection = (before: string, after = before) => {
		const el = textareaRef.current;
		if (!el || disabled || readOnly) return;
		const start = el.selectionStart ?? value.length;
		const end = el.selectionEnd ?? value.length;
		const selected = value.slice(start, end);
		const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
		onChange?.(next);
		requestAnimationFrame(() => {
			el.focus();
			el.setSelectionRange(start + before.length, end + before.length);
		});
	};

	const prefixLine = (prefix: string) => {
		const el = textareaRef.current;
		if (!el || disabled || readOnly) return;
		const start = el.selectionStart ?? value.length;
		const lineStart = value.lastIndexOf('\n', start - 1) + 1;
		const next = `${value.slice(0, lineStart)}${prefix}${value.slice(lineStart)}`;
		onChange?.(next);
		requestAnimationFrame(() => {
			el.focus();
			el.setSelectionRange(start + prefix.length, start + prefix.length);
		});
	};

	return (
		<div
			data-slot="rich-text-field-input"
			className={cn(
				'flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-input bg-background shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
				!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
				!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
				invalid && 'border-destructive/80 shadow-none focus-within:border-destructive focus-within:ring-destructive/20',
				disabled && 'cursor-not-allowed opacity-64',
				className,
			)}
		>
			<div
				role="toolbar"
				aria-label="Formatting"
				className="flex h-9 items-center gap-0.5 border-b border-border/80 bg-muted/25 px-2 dark:bg-muted/20"
			>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Bold"
					onClick={() => wrapSelection('**')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<Bold className="size-3.5" />
				</button>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Italic"
					onClick={() => wrapSelection('_')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<Italic className="size-3.5" />
				</button>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Underline"
					onClick={() => wrapSelection('<u>', '</u>')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<Underline className="size-3.5" />
				</button>
				<span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Bullet list"
					onClick={() => prefixLine('- ')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<List className="size-3.5" />
				</button>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Numbered list"
					onClick={() => prefixLine('1. ')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<ListOrdered className="size-3.5" />
				</button>
				<span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Insert link"
					onClick={() => wrapSelection('[', '](https://)')}
					className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					<Link2 className="size-3.5" />
				</button>
			</div>
			<textarea
				ref={textareaRef}
				id={id}
				name={name}
				rows={3}
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onChange={(event) => onChange?.(event.target.value)}
				className="min-h-[4.5rem] w-full resize-y bg-transparent px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
		</div>
	);
}

// ---------------------------------------------------------------------------
// AttachmentDropzone (Dashed dropzone + Browse files, backed by real <input type="file">)
// ---------------------------------------------------------------------------

export interface AttachmentDropzoneProps {
	id?: string;
	name?: string;
	value: string | string[] | null;
	onChange?: (value: string | string[] | null) => void;
	accept?: string;
	multiple?: boolean;
	browseLabel?: string;
	/** Show a "Use External Link" button alongside browsing local files. Defaults to `true`. */
	allowExternalLink?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

function parseExternalUploadUrl(raw: string): { url: string; name: string } | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
		const segment = parsed.pathname.split('/').filter(Boolean).pop();
		const name = segment ? decodeURIComponent(segment) : parsed.hostname;
		return { url: parsed.toString(), name };
	} catch {
		return null;
	}
}

export function AttachmentDropzone({
	id,
	name,
	value,
	onChange,
	accept,
	multiple = false,
	browseLabel = 'Browse Computer',
	allowExternalLink = true,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: AttachmentDropzoneProps) {
	const files = Array.isArray(value) ? value : value ? [value] : [];
	const [linkMode, setLinkMode] = React.useState(false);
	const [linkInput, setLinkInput] = React.useState('');
	const [linkError, setLinkError] = React.useState<string | null>(null);
	const inputRef = React.useRef<HTMLInputElement | null>(null);
	const locked = Boolean(disabled || readOnly);

	const handleFiles = (fileList: FileList | null) => {
		const picked = Array.from(fileList ?? []);
		if (picked.length === 0) return;
		if (multiple) {
			const merged = [...files];
			for (const file of picked) {
				if (!merged.includes(file.name)) merged.push(file.name);
			}
			onChange?.(merged);
		} else {
			onChange?.(picked[0]?.name ?? null);
		}
	};

	const handleAddExternalLink = () => {
		if (locked) return;
		const parsed = parseExternalUploadUrl(linkInput);
		if (!parsed) {
			setLinkError('Enter a valid http:// or https:// URL.');
			return;
		}
		setLinkError(null);
		setLinkMode(false);
		setLinkInput('');
		if (multiple) {
			onChange?.(files.includes(parsed.url) ? files : [...files, parsed.url]);
		} else {
			onChange?.(parsed.url);
		}
	};

	return (
		<div
			data-slot="attachment-dropzone"
			onDragOver={(event) => {
				if (!locked) event.preventDefault();
			}}
			onDrop={(event) => {
				if (locked) return;
				event.preventDefault();
				handleFiles(event.dataTransfer.files);
			}}
			className={cn(
				'relative flex min-h-[7.25rem] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input bg-muted/20 px-4 py-4 text-center transition-colors dark:bg-input/20',
				!locked && !invalid && 'hover:border-foreground/30 hover:bg-muted/35',
				(invalid || linkError) && 'border-destructive/80',
				disabled && 'cursor-not-allowed opacity-64',
				className,
			)}
		>
			<input
				ref={inputRef}
				id={id}
				name={name}
				type="file"
				accept={accept}
				multiple={multiple}
				disabled={locked}
				required={required}
				aria-invalid={invalid || Boolean(linkError) || undefined}
				onChange={(event) => {
					handleFiles(event.target.files);
					event.target.value = '';
				}}
				className="sr-only"
			/>
			<CloudUpload aria-hidden="true" className="size-5 text-muted-foreground" />
			<span className="text-sm font-medium text-foreground">Drag and drop your file</span>
			{linkMode ? (
				<div className="flex w-full max-w-md items-center gap-1.5">
					<input
						type="url"
						value={linkInput}
						disabled={locked}
						onChange={(event) => {
							setLinkInput(event.target.value);
							if (linkError) setLinkError(null);
						}}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								handleAddExternalLink();
							} else if (event.key === 'Escape') {
								setLinkMode(false);
								setLinkInput('');
								setLinkError(null);
							}
						}}
						placeholder="https://example.com/file.pdf"
						aria-label="External file URL"
						className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
					/>
					<button
						type="button"
						disabled={locked}
						onClick={handleAddExternalLink}
						className="inline-flex h-8 shrink-0 items-center rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
					>
						Add Link
					</button>
					<button
						type="button"
						onClick={() => {
							setLinkMode(false);
							setLinkInput('');
							setLinkError(null);
						}}
						className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground dark:bg-card/60"
					>
						Cancel
					</button>
				</div>
			) : (
				!locked && (
					<div className="flex flex-wrap items-center justify-center gap-2">
						<button
							type="button"
							onClick={() => inputRef.current?.click()}
							className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
						>
							{browseLabel}
						</button>
						{allowExternalLink && (
							<button
								type="button"
								onClick={() => {
									setLinkError(null);
									setLinkMode(true);
								}}
								className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card/60"
							>
								<Link2 aria-hidden="true" className="size-3.5" />
								<span>Use External Link</span>
							</button>
						)}
					</div>
				)
			)}
			{linkError && (
				<p role="alert" className="text-xs text-destructive">
					{linkError}
				</p>
			)}
			{files.length > 0 && (
				<div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
					{files.map((fileName) => (
						<StatusPill
							key={fileName}
							label={fileName}
							tone="neutral"
							disabled={locked}
							onRemove={() => {
								if (multiple) {
									const remaining = files.filter((f) => f !== fileName);
									onChange?.(remaining.length > 0 ? remaining : null);
								} else {
									onChange?.(null);
								}
							}}
						/>
					))}
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// CompactImageUpload (thumbnail + filename + clear)
// ---------------------------------------------------------------------------

export interface ImageFieldValue {
	name: string;
	url?: string;
}

export interface CompactImageUploadProps {
	id?: string;
	name?: string;
	value: ImageFieldValue | null;
	onChange?: (value: ImageFieldValue | null) => void;
	accept?: string;
	placeholder?: string;
	/** Show a "Use External Link" toggle to paste an image URL directly. Defaults to `true`. */
	allowExternalLink?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function CompactImageUpload({
	id,
	name,
	value,
	onChange,
	accept = 'image/*',
	placeholder = 'Choose image…',
	allowExternalLink = true,
	disabled,
	readOnly,
	invalid,
	className,
}: CompactImageUploadProps) {
	const objectUrlRef = React.useRef<string | null>(null);
	const [linkMode, setLinkMode] = React.useState(false);
	const [linkInput, setLinkInput] = React.useState('');
	const [linkError, setLinkError] = React.useState<string | null>(null);
	const locked = Boolean(disabled || readOnly);

	const revokeOwnedUrl = React.useCallback(() => {
		if (objectUrlRef.current && typeof URL !== 'undefined' && URL.revokeObjectURL) {
			URL.revokeObjectURL(objectUrlRef.current);
			objectUrlRef.current = null;
		}
	}, []);

	React.useEffect(() => revokeOwnedUrl, [revokeOwnedUrl]);

	const handleSubmitExternalLink = () => {
		if (locked) return;
		const parsed = parseExternalUploadUrl(linkInput);
		if (!parsed) {
			setLinkError('Enter a valid http:// or https:// URL.');
			return;
		}
		revokeOwnedUrl();
		setLinkError(null);
		setLinkMode(false);
		setLinkInput('');
		onChange?.({ name: parsed.name, url: parsed.url });
	};

	return (
		<div className="w-full space-y-1.5">
			<div
				data-slot="compact-image-upload"
				className={fieldBoxClass({ invalid: invalid || Boolean(linkError), readOnly, disabled, className: cn('justify-between gap-2 px-1.5', className) })}
			>
				<input
					id={id}
					name={name}
					type="file"
					accept={accept}
					disabled={locked}
					aria-invalid={invalid || Boolean(linkError) || undefined}
					onChange={(event) => {
						const file = event.target.files?.[0];
						event.target.value = '';
						if (!file) return;
						revokeOwnedUrl();
						const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : undefined;
						if (url) objectUrlRef.current = url;
						setLinkError(null);
						setLinkMode(false);
						onChange?.({ name: file.name, url });
					}}
					className="sr-only"
				/>
				{linkMode ? (
					<div className="flex h-full min-w-0 flex-1 items-center gap-1.5 ps-1">
						<input
							type="url"
							value={linkInput}
							disabled={locked}
							onChange={(event) => {
								setLinkInput(event.target.value);
								if (linkError) setLinkError(null);
							}}
							onKeyDown={(event) => {
								if (event.key === 'Enter') {
									event.preventDefault();
									handleSubmitExternalLink();
								} else if (event.key === 'Escape') {
									setLinkMode(false);
									setLinkInput('');
									setLinkError(null);
								}
							}}
							placeholder="https://example.com/image.png"
							aria-label="External image URL"
							className="h-7 min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
						/>
						<button
							type="button"
							disabled={locked}
							onClick={handleSubmitExternalLink}
							className="inline-flex h-7 shrink-0 items-center rounded-md bg-foreground px-2 text-xs font-medium text-background transition-opacity hover:opacity-90"
						>
							Add
						</button>
						<button
							type="button"
							aria-label="Cancel external image link"
							onClick={() => {
								setLinkMode(false);
								setLinkInput('');
								setLinkError(null);
							}}
							className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							<X className="size-3.5" />
						</button>
					</div>
				) : (
					<>
						<label
							htmlFor={id}
							className={cn(
								'flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5',
								locked && 'pointer-events-none',
							)}
						>
							{value ? (
								<>
									{value.url ? (
										<img
											src={value.url}
											alt={value.name}
											className="h-7 w-12 shrink-0 rounded-md object-cover ring-1 ring-black/10 dark:ring-white/15"
										/>
									) : (
										<span
											aria-hidden="true"
											className="inline-flex h-7 w-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
										>
											<ImageIcon className="size-4" />
										</span>
									)}
									<span className="truncate text-sm text-foreground">{value.name}</span>
								</>
							) : (
								<span className="flex items-center gap-2 ps-1.5 text-subtle-foreground">
									<ImageIcon aria-hidden="true" className="size-4 shrink-0" />
									<span className="truncate">{placeholder}</span>
								</span>
							)}
						</label>
						{!value && allowExternalLink && !locked && (
							<button
								type="button"
								onClick={() => {
									setLinkError(null);
									setLinkMode(true);
								}}
								className="me-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground dark:bg-card/60"
							>
								<Link2 aria-hidden="true" className="size-3" />
								<span>Use External Link</span>
							</button>
						)}
						{value && !locked && (
							<button
								type="button"
								aria-label={`Clear ${value.name}`}
								onClick={() => {
									revokeOwnedUrl();
									onChange?.(null);
								}}
								className="me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
							>
								<X className="size-3.5" />
							</button>
						)}
					</>
				)}
			</div>
			{linkError && (
				<p role="alert" className="text-xs text-destructive">
					{linkError}
				</p>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// JsonFieldInput (Compact single-line or multiline monospace JSON input)
// ---------------------------------------------------------------------------

export interface JsonFieldInputProps {
	id?: string;
	name?: string;
	value: string;
	onChange?: (value: string) => void;
	placeholder?: string;
	multiline?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function JsonFieldInput({
	id,
	name,
	value,
	onChange,
	placeholder = '{}',
	multiline = false,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: JsonFieldInputProps) {
	const syntaxInvalid = React.useMemo(() => {
		const trimmed = value.trim();
		if (!trimmed) return false;
		try {
			JSON.parse(trimmed);
			return false;
		} catch {
			return true;
		}
	}, [value]);

	const isInvalid = Boolean(invalid || syntaxInvalid);

	if (multiline) {
		return (
			<textarea
				id={id}
				name={name}
				rows={6}
				spellCheck={false}
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={isInvalid || undefined}
				data-slot="json-field-input"
				onChange={(event) => onChange?.(event.target.value)}
				className={cn(
					'w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs leading-relaxed text-foreground shadow-2xs outline-none transition-[border-color,box-shadow] placeholder:text-subtle-foreground dark:bg-input/32',
					!disabled && !readOnly && !isInvalid && 'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
					isInvalid && 'border-destructive/80 focus-visible:border-destructive focus-visible:ring-2 focus-visible:ring-destructive/20',
					disabled && 'cursor-not-allowed opacity-64',
					className,
				)}
			/>
		);
	}

	return (
		<div data-slot="json-field-input" className={fieldBoxClass({ invalid: isInvalid, readOnly, disabled, className })}>
			<input
				id={id}
				name={name}
				type="text"
				spellCheck={false}
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={isInvalid || undefined}
				onChange={(event) => onChange?.(event.target.value)}
				className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-3 font-mono text-[13px] outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
		</div>
	);
}

// ---------------------------------------------------------------------------
// LocationFieldInput (Leading MapPin icon)
// ---------------------------------------------------------------------------

export type LocationFieldInputProps = Omit<TextFieldInputProps, 'leadingIcon' | 'type'>;

export function LocationFieldInput(props: LocationFieldInputProps) {
	return <TextFieldInput type="text" leadingIcon={<MapPin className="size-4" />} {...props} />;
}
