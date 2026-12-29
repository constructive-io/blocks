'use client';

import * as React from 'react';
import {
	Check,
	Copy,
	ExternalLink,
	Eye,
	EyeOff,
	Link2,
	Loader2,
	Mail,
	Search,
	X,
} from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { variantFieldBoxClass } from './shared';

// ---------------------------------------------------------------------------
// EnhancedTextField (prefix/suffix, unit pills, clearable, char counter, valid)
// ---------------------------------------------------------------------------

export interface EnhancedTextFieldProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange' | 'prefix'> {
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Leading icon or node inside the input. */
	leadingIcon?: React.ReactNode;
	/** Trailing icon or node inside the input. */
	trailingIcon?: React.ReactNode;
	/** Leading text/adornment (e.g. "https://", "$", "@"). */
	prefix?: React.ReactNode;
	/** Trailing text/adornment (e.g. "EUR", "px", "ms", ".com"). */
	suffix?: React.ReactNode;
	/** Render prefix inside a recessed pill/segment with border separator. */
	prefixPill?: boolean;
	/** Render suffix inside a recessed pill/segment with border separator. */
	suffixPill?: boolean;
	/** Show a clear (X) button when non-empty. */
	clearable?: boolean;
	/** Show a live character counter below the input. */
	showCharCount?: boolean;
	/** Explicit valid (complete) state styling and check indicator. */
	valid?: boolean;
	/** Invalid / error state styling. */
	invalid?: boolean;
}

export function EnhancedTextField({
	id,
	name,
	type = 'text',
	value: valueProp,
	defaultValue = '',
	onChange,
	leadingIcon,
	trailingIcon,
	prefix,
	suffix,
	prefixPill = false,
	suffixPill = false,
	clearable = false,
	showCharCount = false,
	maxLength,
	valid = false,
	invalid = false,
	disabled = false,
	readOnly = false,
	placeholder,
	className,
	...props
}: EnhancedTextFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const inputRef = React.useRef<HTMLInputElement>(null);

	const canClear = clearable && !disabled && !readOnly && value.length > 0;
	const nearLimit = maxLength !== undefined && value.length >= Math.floor(maxLength * 0.9);
	const atLimit = maxLength !== undefined && value.length >= maxLength;

	const handleClear = () => {
		setValue('');
		inputRef.current?.focus();
	};

	return (
		<div className={cn('flex w-full min-w-0 flex-col gap-1.5', className)}>
			<div
				data-slot="enhanced-text-field"
				data-valid={valid && !invalid ? 'true' : undefined}
				className={variantFieldBoxClass({ valid, invalid, readOnly, disabled })}
			>
				{prefix !== undefined && prefix !== null && prefix !== '' && (
					<span
						data-slot="field-prefix"
						className={cn(
							'flex h-full shrink-0 items-center text-xs font-medium text-muted-foreground select-none',
							prefixPill
								? 'rounded-s-[inherit] border-e border-border/70 bg-muted/60 px-2.5 dark:bg-muted/35'
								: 'ps-3 pe-1',
						)}
					>
						{prefix}
					</span>
				)}
				{leadingIcon && (
					<span
						aria-hidden="true"
						className="pointer-events-none flex shrink-0 items-center ps-3 text-muted-foreground"
					>
						{leadingIcon}
					</span>
				)}
				<input
					ref={inputRef}
					id={id}
					name={name}
					type={type}
					value={value}
					maxLength={maxLength}
					placeholder={placeholder}
					disabled={disabled}
					readOnly={readOnly}
					aria-invalid={invalid || undefined}
					onChange={(event) => setValue(event.target.value)}
					className={cn(
						'h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
						leadingIcon || (prefix && !prefixPill) ? 'ps-2' : 'ps-3',
						trailingIcon || canClear || (valid && !invalid) || suffix ? 'pe-2' : 'pe-3',
					)}
					{...props}
				/>
				{canClear && (
					<button
						type="button"
						aria-label="Clear input"
						onClick={handleClear}
						className="me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
					>
						<X className="size-3.5" />
					</button>
				)}
				{valid && !invalid && (
					<span
						aria-label="Valid"
						data-slot="field-valid-indicator"
						className={cn(
							'flex shrink-0 items-center text-emerald-600 dark:text-emerald-400',
							trailingIcon || suffix ? 'me-1.5' : 'me-2.5',
						)}
					>
						<Check className="size-4" />
					</span>
				)}
				{trailingIcon && (
					<span
						aria-hidden="true"
						className={cn(
							'pointer-events-none flex shrink-0 items-center text-muted-foreground',
							suffix ? 'pe-1.5' : 'pe-3',
						)}
					>
						{trailingIcon}
					</span>
				)}
				{suffix !== undefined && suffix !== null && suffix !== '' && (
					<span
						data-slot="field-suffix"
						className={cn(
							'flex h-full shrink-0 items-center text-xs font-medium text-muted-foreground select-none',
							suffixPill
								? 'rounded-e-[inherit] border-s border-border/70 bg-muted/60 px-2.5 dark:bg-muted/35'
								: 'ps-1 pe-3',
						)}
					>
						{suffix}
					</span>
				)}
			</div>
			{showCharCount && (
				<div className="flex items-center justify-end text-xs tabular-nums">
					<span
						data-slot="char-count"
						className={cn(
							'text-muted-foreground',
							nearLimit && !atLimit && 'text-amber-600 dark:text-amber-400',
							atLimit && 'font-medium text-destructive',
						)}
					>
						{maxLength !== undefined ? `${value.length} / ${maxLength}` : `${value.length}`}
					</span>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// MaskedInputField (postal codes, license keys, card/account, custom masks)
// ---------------------------------------------------------------------------

export const MASK_PRESETS = {
	'postal-us': '#####-####',
	'postal-ca': 'A#A #A#',
	'license-key': '****-****-****-****',
	card: '#### #### #### ####',
	'account-code': 'AAA-####-##',
} as const;

export type MaskPreset = keyof typeof MASK_PRESETS;

function matchesMaskToken(token: string, char: string): boolean {
	if (token === '#') return /^[0-9]$/.test(char);
	if (token === 'A') return /^[a-zA-Z]$/.test(char);
	if (token === '*') return /^[a-zA-Z0-9]$/.test(char);
	return false;
}

function isMaskToken(token: string): boolean {
	return token === '#' || token === 'A' || token === '*';
}

/** Extracts raw characters that fit the mask tokens and returns both raw and formatted strings. */
export function applyInputMask(
	input: string,
	mask: string,
	uppercase = false,
	fromRaw = false,
): { raw: string; formatted: string; complete: boolean } {
	const rawChars: string[] = [];
	let inputIndex = 0;
	let formatted = '';
	let totalTokens = 0;

	for (let i = 0; i < mask.length; i++) {
		if (isMaskToken(mask[i]!)) totalTokens++;
	}

	let maskIndex = 0;
	while (maskIndex < mask.length && inputIndex < input.length) {
		const maskChar = mask[maskIndex]!;
		const ch = input[inputIndex]!;

		if (isMaskToken(maskChar)) {
			if (matchesMaskToken(maskChar, ch)) {
				const normalized = uppercase ? ch.toUpperCase() : ch;
				rawChars.push(normalized);
				formatted += normalized;
				maskIndex++;
				inputIndex++;
			} else {
				inputIndex++;
			}
		} else {
			formatted += maskChar;
			if (!fromRaw && ch === maskChar) {
				inputIndex++;
			}
			maskIndex++;
		}
	}

	return {
		raw: rawChars.join(''),
		formatted,
		complete: totalTokens > 0 && rawChars.length === totalTokens,
	};
}

export interface MaskedInputFieldProps {
	id?: string;
	name?: string;
	/** Custom mask pattern: `#` = digit, `A` = letter, `*` = alphanumeric; all other chars are literals. */
	mask?: string;
	/** Built-in mask preset (used when `mask` is not provided). */
	preset?: MaskPreset;
	/** Raw (unmasked) or formatted value depending on `emitFormatted`. */
	value?: string;
	defaultValue?: string;
	/** Called with `(value, meta)` where `value` is raw by default (or formatted if `emitFormatted`). */
	onChange?: (value: string, meta: { raw: string; formatted: string; complete: boolean }) => void;
	/** When true, `onChange` emits the formatted string instead of raw characters. */
	emitFormatted?: boolean;
	/** Automatically uppercase matched letters. */
	uppercase?: boolean;
	placeholder?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function MaskedInputField({
	id,
	name,
	mask,
	preset = 'license-key',
	value: valueProp,
	defaultValue = '',
	onChange,
	emitFormatted = false,
	uppercase = true,
	placeholder,
	clearable = true,
	disabled = false,
	readOnly = false,
	required = false,
	invalid = false,
	className,
}: MaskedInputFieldProps) {
	const resolvedMask = mask ?? MASK_PRESETS[preset];
	const [internalValue, setInternalValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
	});

	const applied = React.useMemo(
		() => applyInputMask(internalValue, resolvedMask, uppercase, !emitFormatted),
		[internalValue, resolvedMask, uppercase, emitFormatted],
	);

	const derivedPlaceholder = React.useMemo(() => {
		if (placeholder) return placeholder;
		return resolvedMask.replace(/#/g, '0').replace(/A/g, 'A').replace(/\*/g, 'X');
	}, [placeholder, resolvedMask]);

	const handleChange = (nextInput: string) => {
		const next = applyInputMask(nextInput, resolvedMask, uppercase);
		const emitted = emitFormatted ? next.formatted : next.raw;
		setInternalValue(emitted);
		onChange?.(emitted, next);
	};

	return (
		<EnhancedTextField
			id={id}
			name={name}
			value={applied.formatted}
			onChange={handleChange}
			placeholder={derivedPlaceholder}
			clearable={clearable}
			valid={applied.complete}
			invalid={invalid}
			disabled={disabled}
			readOnly={readOnly}
			required={required}
			autoComplete="off"
			spellCheck={false}
			className={cn('[&_input]:font-mono [&_input]:tracking-wide', className)}
		/>
	);
}

// ---------------------------------------------------------------------------
// PasswordStrengthField (visibility toggle + live meter + requirement list)
// ---------------------------------------------------------------------------

export interface PasswordRequirement {
	id: string;
	label: string;
	test: (value: string) => boolean;
}

export const DEFAULT_PASSWORD_REQUIREMENTS: readonly PasswordRequirement[] = [
	{ id: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
	{ id: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
	{ id: 'lower', label: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },
	{ id: 'number', label: 'One number', test: (v) => /[0-9]/.test(v) },
	{ id: 'symbol', label: 'One special character', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export interface PasswordStrengthResult {
	score: 0 | 1 | 2 | 3 | 4;
	label: 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong';
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
	if (!password) return { score: 0, label: 'Empty' };
	let points = 0;
	if (password.length >= 8) points++;
	if (password.length >= 12) points++;
	if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
	if (/[0-9]/.test(password)) points++;
	if (/[^A-Za-z0-9]/.test(password)) points++;

	if (points <= 1) return { score: 1, label: 'Weak' };
	if (points === 2) return { score: 2, label: 'Fair' };
	if (points === 3 || points === 4) return { score: 3, label: 'Good' };
	return { score: 4, label: 'Strong' };
}

export interface PasswordStrengthFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	placeholder?: string;
	showRequirements?: boolean;
	requirements?: readonly PasswordRequirement[];
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

const STRENGTH_BAR_COLORS: Record<1 | 2 | 3 | 4, string> = {
	1: 'bg-destructive',
	2: 'bg-amber-500 dark:bg-amber-400',
	3: 'bg-foreground/75',
	4: 'bg-emerald-600 dark:bg-emerald-400',
};

export function PasswordStrengthField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	placeholder = 'Enter password',
	showRequirements = true,
	requirements = DEFAULT_PASSWORD_REQUIREMENTS,
	disabled = false,
	readOnly = false,
	required = false,
	invalid = false,
	className,
}: PasswordStrengthFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [visible, setVisible] = React.useState(false);

	const strength = React.useMemo(() => evaluatePasswordStrength(value), [value]);
	const allPassed = value.length > 0 && requirements.every((req) => req.test(value));

	return (
		<div data-slot="password-strength-field" className={cn('flex w-full min-w-0 flex-col gap-2', className)}>
			<div className={variantFieldBoxClass({ valid: allPassed, invalid, readOnly, disabled })}>
				<input
					id={id}
					name={name}
					type={visible ? 'text' : 'password'}
					value={value}
					placeholder={placeholder}
					disabled={disabled}
					readOnly={readOnly}
					required={required}
					aria-invalid={invalid || undefined}
					onChange={(event) => setValue(event.target.value)}
					className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 pe-2 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
				/>
				<button
					type="button"
					disabled={disabled}
					aria-label={visible ? 'Hide password' : 'Show password'}
					aria-pressed={visible}
					onClick={() => setVisible((prev) => !prev)}
					className="me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none"
				>
					{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
				</button>
			</div>

			<div className="flex flex-col gap-1.5">
				<div className="flex items-center gap-1.5" role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={strength.score}>
					{[1, 2, 3, 4].map((segment) => (
						<span
							key={segment}
							className={cn(
								'h-1.5 flex-1 rounded-full transition-colors',
								strength.score !== 0 && strength.score >= segment
									? STRENGTH_BAR_COLORS[strength.score]
									: 'bg-muted',
							)}
						/>
					))}
					<span className="ms-1 min-w-12 text-right text-xs font-medium text-muted-foreground">
						{strength.score > 0 ? strength.label : '—'}
					</span>
				</div>

				{showRequirements && (
					<ul className="grid grid-cols-1 gap-1 pt-0.5 sm:grid-cols-2">
						{requirements.map((req) => {
							const passed = req.test(value);
							return (
								<li
									key={req.id}
									className={cn(
										'flex items-center gap-1.5 text-xs transition-colors',
										passed ? 'text-foreground' : 'text-muted-foreground',
									)}
								>
									<span
										aria-hidden="true"
										className={cn(
											'inline-flex size-3.5 shrink-0 items-center justify-center rounded-full border transition-colors',
											passed
												? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-zinc-950'
												: 'border-border bg-transparent',
										)}
									>
										{passed && <Check className="size-2.5 stroke-[3]" />}
									</span>
									<span>{req.label}</span>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// SearchInputField (leading search icon, clear button, shortcut hint, spinner)
// ---------------------------------------------------------------------------

export interface SearchInputFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	onSubmit?: (value: string) => void;
	placeholder?: string;
	/** Keyboard shortcut hint displayed when empty (e.g. "⌘K" or "/"). */
	shortcut?: string;
	/** Show a loading spinner in place of the search icon. */
	loading?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function SearchInputField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	onSubmit,
	placeholder = 'Search…',
	shortcut,
	loading = false,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: SearchInputFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const inputRef = React.useRef<HTMLInputElement>(null);

	const canClear = !disabled && !readOnly && value.length > 0;

	return (
		<div
			data-slot="search-input-field"
			className={variantFieldBoxClass({ invalid, readOnly, disabled, className })}
		>
			<span
				aria-hidden="true"
				className="pointer-events-none flex shrink-0 items-center ps-3 text-muted-foreground"
			>
				{loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
			</span>
			<input
				ref={inputRef}
				id={id}
				name={name}
				type="search"
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				aria-invalid={invalid || undefined}
				onChange={(event) => setValue(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === 'Enter' && onSubmit) {
						onSubmit(value);
					}
				}}
				className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-2 pe-2 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
			/>
			{canClear ? (
				<button
					type="button"
					aria-label="Clear search"
					onClick={() => {
						setValue('');
						inputRef.current?.focus();
					}}
					className="me-1.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
				>
					<X className="size-3.5" />
				</button>
			) : shortcut ? (
				<kbd
					data-slot="search-shortcut"
					className="me-2 inline-flex h-5 shrink-0 items-center rounded border border-border bg-muted/70 px-1.5 font-mono text-[11px] font-medium text-muted-foreground select-none"
				>
					{shortcut}
				</kbd>
			) : null}
		</div>
	);
}

// ---------------------------------------------------------------------------
// UrlInputField (protocol prefix, inline validation, copy & open actions)
// ---------------------------------------------------------------------------

function normalizeUrlForCheck(raw: string, protocol: string): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `${protocol}${trimmed}`;
	try {
		const parsed = new URL(candidate);
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
		if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
		return parsed.toString();
	} catch {
		return null;
	}
}

export interface UrlInputFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	protocol?: 'https://' | 'http://';
	placeholder?: string;
	showActions?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function UrlInputField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	protocol = 'https://',
	placeholder = 'example.com/path',
	showActions = true,
	disabled = false,
	readOnly = false,
	required = false,
	invalid = false,
	className,
}: UrlInputFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [copied, setCopied] = React.useState(false);

	const validUrl = React.useMemo(() => normalizeUrlForCheck(value, protocol), [value, protocol]);
	const hasValue = value.trim().length > 0;
	const isInlineInvalid = invalid || (hasValue && !validUrl);
	const isInlineValid = !invalid && Boolean(validUrl);

	const handleCopy = () => {
		const toCopy = validUrl ?? (value.trim() ? `${protocol}${value.trim()}` : '');
		if (!toCopy) return;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(toCopy);
		}
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1500);
	};

	const handleInputChange = (next: string) => {
		// Strip duplicate protocol if user pastes a full URL matching the prefix
		const stripped = next.startsWith(protocol) ? next.slice(protocol.length) : next;
		setValue(stripped);
	};

	return (
		<div
			data-slot="url-input-field"
			className={variantFieldBoxClass({
				valid: isInlineValid,
				invalid: isInlineInvalid,
				readOnly,
				disabled,
				className,
			})}
		>
			<span className="flex h-full shrink-0 items-center gap-1.5 rounded-s-[inherit] border-e border-border/70 bg-muted/60 px-2.5 text-xs font-medium text-muted-foreground select-none dark:bg-muted/35">
				<Link2 className="size-3.5" aria-hidden="true" />
				<span>{protocol}</span>
			</span>
			<input
				id={id}
				name={name}
				type="text"
				inputMode="url"
				dir="ltr"
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={isInlineInvalid || undefined}
				onChange={(event) => handleInputChange(event.target.value)}
				className="h-full w-full min-w-0 flex-1 bg-transparent ps-2.5 pe-2 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			{showActions && hasValue && (
				<div className="me-1 flex shrink-0 items-center gap-0.5">
					<button
						type="button"
						aria-label={copied ? 'Copied URL' : 'Copy URL'}
						onClick={handleCopy}
						className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
					>
						{copied ? (
							<Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
						) : (
							<Copy className="size-3.5" />
						)}
					</button>
					{validUrl && (
						<a
							href={validUrl}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Open URL in new tab"
							className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
						>
							<ExternalLink className="size-3.5" />
						</a>
					)}
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// EmailInputField (mail icon, inline validation, copy & clear actions)
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface EmailInputFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	placeholder?: string;
	copyable?: boolean;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

export function EmailInputField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	placeholder = 'name@example.com',
	copyable = true,
	clearable = false,
	disabled = false,
	readOnly = false,
	required = false,
	invalid = false,
	className,
}: EmailInputFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [copied, setCopied] = React.useState(false);

	const trimmed = value.trim();
	const hasValue = trimmed.length > 0;
	const isValidEmail = hasValue && EMAIL_PATTERN.test(trimmed);
	const isInlineInvalid = invalid || (hasValue && !isValidEmail);
	const isInlineValid = !invalid && isValidEmail;

	const handleCopy = () => {
		if (!trimmed) return;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(trimmed);
		}
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1500);
	};

	return (
		<div
			data-slot="email-input-field"
			className={variantFieldBoxClass({
				valid: isInlineValid,
				invalid: isInlineInvalid,
				readOnly,
				disabled,
				className,
			})}
		>
			<input
				id={id}
				name={name}
				type="email"
				dir="ltr"
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={isInlineInvalid || undefined}
				onChange={(event) => setValue(event.target.value)}
				className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 pe-2 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			<div className="me-1.5 flex shrink-0 items-center gap-0.5">
				{clearable && hasValue && !disabled && !readOnly && (
					<button
						type="button"
						aria-label="Clear email"
						onClick={() => setValue('')}
						className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
					>
						<X className="size-3.5" />
					</button>
				)}
				{copyable && isValidEmail && (
					<button
						type="button"
						aria-label={copied ? 'Copied email' : 'Copy email'}
						onClick={handleCopy}
						className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
					>
						{copied ? (
							<Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
						) : (
							<Copy className="size-3.5" />
						)}
					</button>
				)}
				<span
					aria-hidden="true"
					className={cn(
						'inline-flex size-7 items-center justify-center text-muted-foreground',
						isInlineValid && 'text-emerald-600 dark:text-emerald-400',
					)}
				>
					<Mail className="size-4" />
				</span>
			</div>
		</div>
	);
}
