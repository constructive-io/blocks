'use client';

import { AlertCircle, Check, CreditCard, Info } from 'lucide-react';
import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { variantFieldBoxClass } from './shared';

export type CardBrand =
	| 'visa'
	| 'mastercard'
	| 'amex'
	| 'discover'
	| 'diners'
	| 'jcb'
	| 'unionpay'
	| 'unknown';

export interface CardBrandMeta {
	id: Exclude<CardBrand, 'unknown'>;
	label: string;
	maxLength: number;
	cvcLength: number;
	gaps: number[];
}

export const CARD_BRANDS: Record<Exclude<CardBrand, 'unknown'>, CardBrandMeta> = {
	visa: {
		id: 'visa',
		label: 'Visa',
		maxLength: 19,
		cvcLength: 3,
		gaps: [4, 8, 12, 16],
	},
	mastercard: {
		id: 'mastercard',
		label: 'Mastercard',
		maxLength: 16,
		cvcLength: 3,
		gaps: [4, 8, 12],
	},
	amex: {
		id: 'amex',
		label: 'American Express',
		maxLength: 15,
		cvcLength: 4,
		gaps: [4, 10],
	},
	discover: {
		id: 'discover',
		label: 'Discover',
		maxLength: 16,
		cvcLength: 3,
		gaps: [4, 8, 12],
	},
	diners: {
		id: 'diners',
		label: 'Diners Club',
		maxLength: 14,
		cvcLength: 3,
		gaps: [4, 10],
	},
	jcb: {
		id: 'jcb',
		label: 'JCB',
		maxLength: 16,
		cvcLength: 3,
		gaps: [4, 8, 12],
	},
	unionpay: {
		id: 'unionpay',
		label: 'UnionPay',
		maxLength: 19,
		cvcLength: 3,
		gaps: [4, 8, 12, 16],
	},
};

export function detectCardBrand(input: string): CardBrand {
	const digits = input.replace(/\D/g, '');
	if (!digits) return 'unknown';
	if (/^4/.test(digits)) return 'visa';
	if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/.test(digits)) return 'mastercard';
	if (/^3[47]/.test(digits)) return 'amex';
	if (/^(6011|65|64[4-9])/.test(digits)) return 'discover';
	if (/^(30[0-5]|36|38|39)/.test(digits)) return 'diners';
	if (/^35(2[89]|[3-8]\d)/.test(digits)) return 'jcb';
	if (/^62/.test(digits)) return 'unionpay';
	return 'unknown';
}

export function isValidLuhn(input: string): boolean {
	const digits = input.replace(/\D/g, '');
	if (digits.length < 12) return false;
	let sum = 0;
	let doubleNext = false;
	for (let i = digits.length - 1; i >= 0; i--) {
		let d = Number(digits[i]);
		if (doubleNext) {
			d *= 2;
			if (d > 9) d -= 9;
		}
		sum += d;
		doubleNext = !doubleNext;
	}
	return sum % 10 === 0;
}

export function formatCardNumber(
	input: string,
	brandOverride?: CardBrand,
): { raw: string; formatted: string; brand: CardBrand; complete: boolean; luhnValid: boolean } {
	const rawDigits = input.replace(/\D/g, '');
	const brand = brandOverride ?? detectCardBrand(rawDigits);
	const meta = brand === 'unknown' ? null : CARD_BRANDS[brand];
	const maxLen = meta?.maxLength ?? 16;
	const gaps = meta?.gaps ?? [4, 8, 12];
	const raw = rawDigits.slice(0, maxLen);

	const parts: string[] = [];
	let start = 0;
	for (const gap of gaps) {
		if (raw.length <= start) break;
		parts.push(raw.slice(start, gap));
		start = gap;
	}
	if (raw.length > start) {
		parts.push(raw.slice(start));
	}
	const formatted = parts.join(' ');
	const complete =
		brand === 'visa'
			? raw.length === 13 || raw.length === 16 || raw.length === 19
			: brand === 'unionpay'
				? raw.length >= 16 && raw.length <= 19
				: raw.length === maxLen;
	const luhnValid = complete && isValidLuhn(raw);

	return { raw, formatted, brand, complete, luhnValid };
}

export interface CreditCardBrandBadgeProps {
	brand: CardBrand;
	className?: string;
}

export function CreditCardBrandBadge({ brand, className }: CreditCardBrandBadgeProps) {
	const baseClass = cn(
		'inline-flex h-6 min-w-10 items-center justify-center rounded border border-border/80 bg-background px-1.5 select-none dark:bg-card',
		className,
	);

	switch (brand) {
		case 'visa':
			return (
				<span data-slot="card-brand-badge" data-brand="visa" aria-label="Visa" className={baseClass}>
					<svg viewBox="0 0 40 14" className="h-3.5 w-auto" aria-hidden="true">
						<text
							x="20"
							y="11"
							textAnchor="middle"
							fontFamily="system-ui, -apple-system, sans-serif"
							fontWeight="800"
							fontStyle="italic"
							fontSize="12"
							letterSpacing="-0.4"
							fill="#1A1F71"
							className="dark:fill-[#6B8CFF]"
						>
							VISA
						</text>
					</svg>
				</span>
			);
		case 'mastercard':
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="mastercard"
					aria-label="Mastercard"
					className={baseClass}
				>
					<svg viewBox="0 0 28 18" className="h-3.5 w-auto" aria-hidden="true">
						<circle cx="10.5" cy="9" r="6.5" fill="#EB001B" />
						<circle cx="17.5" cy="9" r="6.5" fill="#F79E1B" fillOpacity="0.9" />
					</svg>
				</span>
			);
		case 'amex':
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="amex"
					aria-label="American Express"
					className={cn(baseClass, 'border-[#006FCF]/30 bg-[#006FCF] text-white dark:bg-[#006FCF]')}
				>
					<span className="font-sans text-[0.6rem] font-extrabold tracking-tight">AMEX</span>
				</span>
			);
		case 'discover':
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="discover"
					aria-label="Discover"
					className={baseClass}
				>
					<span className="inline-flex items-center gap-0.5 font-sans text-[0.58rem] font-bold tracking-tight text-foreground">
						DISC
						<span className="inline-block size-2 rounded-full bg-[#F47216]" aria-hidden="true" />
						VER
					</span>
				</span>
			);
		case 'diners':
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="diners"
					aria-label="Diners Club"
					className={baseClass}
				>
					<span className="font-sans text-[0.58rem] font-bold tracking-tight text-[#0079BE] dark:text-[#4DB4F2]">
						DINERS
					</span>
				</span>
			);
		case 'jcb':
			return (
				<span data-slot="card-brand-badge" data-brand="jcb" aria-label="JCB" className={baseClass}>
					<span className="inline-flex items-center gap-0.5 font-sans text-[0.62rem] font-extrabold">
						<span className="text-[#0E4C96] dark:text-[#5B9BFF]">J</span>
						<span className="text-[#CC0000] dark:text-[#FF6B6B]">C</span>
						<span className="text-[#007B40] dark:text-[#4ADE80]">B</span>
					</span>
				</span>
			);
		case 'unionpay':
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="unionpay"
					aria-label="UnionPay"
					className={baseClass}
				>
					<span className="inline-flex items-center gap-0.5 font-sans text-[0.58rem] font-bold">
						<span className="inline-block size-1.5 rounded-xs bg-[#E21836]" aria-hidden="true" />
						<span className="inline-block size-1.5 rounded-xs bg-[#00447C]" aria-hidden="true" />
						<span className="inline-block size-1.5 rounded-xs bg-[#007B84]" aria-hidden="true" />
						<span className="ms-0.5 text-foreground">UP</span>
					</span>
				</span>
			);
		default:
			return (
				<span
					data-slot="card-brand-badge"
					data-brand="unknown"
					aria-label="Card"
					className={cn(baseClass, 'text-muted-foreground')}
				>
					<CreditCard className="size-3.5" aria-hidden="true" />
				</span>
			);
	}
}

export interface CreditCardInputFieldProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange'> {
	value?: string;
	defaultValue?: string;
	onChange?: (rawDigits: string, meta: { formatted: string; brand: CardBrand; complete: boolean; luhnValid: boolean }) => void;
	/** Show compact accepted-brand strip below when no brand is detected yet. */
	showAcceptedBrands?: boolean;
	acceptedBrands?: Array<Exclude<CardBrand, 'unknown'>>;
	/** Validate with Luhn check once full card length is entered. Defaults to true. */
	validateLuhn?: boolean;
	valid?: boolean;
	invalid?: boolean;
}

const DEFAULT_ACCEPTED_BRANDS: Array<Exclude<CardBrand, 'unknown'>> = [
	'visa',
	'mastercard',
	'amex',
	'discover',
	'diners',
	'jcb',
	'unionpay',
];

export const CreditCardInputField = React.forwardRef<HTMLInputElement, CreditCardInputFieldProps>(
	function CreditCardInputField(
		{
			value,
			defaultValue = '',
			onChange,
			showAcceptedBrands = false,
			acceptedBrands = DEFAULT_ACCEPTED_BRANDS,
			validateLuhn = true,
			valid,
			invalid,
			disabled,
			readOnly,
			placeholder = '0000 0000 0000 0000',
			className,
			...rest
		},
		ref,
	) {
		const [current = '', setCurrent] = useControllableState<string>({
			prop: value,
			defaultProp: defaultValue,
		});

		const parsed = React.useMemo(() => formatCardNumber(current), [current]);
		const showInvalid = invalid ?? (validateLuhn && parsed.complete && !parsed.luhnValid);
		const showValid = valid ?? (validateLuhn && parsed.complete && parsed.luhnValid);

		const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
			const next = formatCardNumber(e.target.value);
			setCurrent(next.raw);
			onChange?.(next.raw, {
				formatted: next.formatted,
				brand: next.brand,
				complete: next.complete,
				luhnValid: next.luhnValid,
			});
		};

		return (
			<div data-slot="credit-card-input-field" className={cn('flex w-full min-w-0 flex-col gap-1.5', className)}>
				<div
					data-slot="credit-card-input-box"
					data-brand={parsed.brand}
					data-valid={showValid ? 'true' : undefined}
					data-invalid={showInvalid ? 'true' : undefined}
					className={variantFieldBoxClass({
						valid: showValid,
						invalid: showInvalid,
						readOnly,
						disabled,
					})}
				>
					<input
						ref={ref}
						type="text"
						inputMode="numeric"
						autoComplete="cc-number"
						value={parsed.formatted}
						disabled={disabled}
						readOnly={readOnly}
						placeholder={placeholder}
						aria-invalid={showInvalid || undefined}
						onChange={handleChange}
						className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 pe-2 font-mono text-sm tabular-nums tracking-wide outline-none placeholder:font-sans placeholder:tracking-normal placeholder:text-subtle-foreground disabled:cursor-not-allowed"
						{...rest}
					/>
					{showValid ? (
						<span
							data-slot="field-valid-indicator"
							aria-label="Valid card number"
							className="me-1.5 flex shrink-0 items-center text-emerald-600 dark:text-emerald-400"
						>
							<Check className="size-4" aria-hidden="true" />
						</span>
					) : showInvalid ? (
						<span
							data-slot="field-invalid-indicator"
							aria-label="Invalid card number"
							className="me-1.5 flex shrink-0 items-center text-destructive"
						>
							<AlertCircle className="size-4" aria-hidden="true" />
						</span>
					) : null}
					<div className="me-2 flex shrink-0 items-center">
						<CreditCardBrandBadge brand={parsed.brand} />
					</div>
				</div>

				{showAcceptedBrands ? (
					<div
						data-slot="credit-card-accepted-brands"
						className="flex flex-wrap items-center gap-1"
					>
						{acceptedBrands.map((b) => {
							const active = parsed.brand === b;
							return (
								<CreditCardBrandBadge
									key={b}
									brand={b}
									className={cn(
										'h-5 min-w-8 px-1 transition-opacity',
										parsed.brand !== 'unknown' && !active ? 'opacity-35' : 'opacity-100',
										active && 'border-foreground/50 ring-1 ring-ring/30',
									)}
								/>
							);
						})}
					</div>
				) : null}
			</div>
		);
	},
);

export function formatCardExpiry(input: string): {
	raw: string;
	formatted: string;
	month: number | null;
	year: number | null;
	complete: boolean;
} {
	const digits = input.replace(/\D/g, '').slice(0, 4);
	const mm = digits.slice(0, 2);
	const yy = digits.slice(2, 4);
	const formatted = digits.length > 2 ? `${mm} / ${yy}` : mm;
	const month = mm.length === 2 ? Number(mm) : null;
	const year = yy.length === 2 ? Number(yy) : null;
	return { raw: digits, formatted, month, year, complete: digits.length === 4 };
}

export function validateCardExpiry(input: string, now: Date = new Date()): { valid: boolean; reason?: string } {
	const parsed = formatCardExpiry(input);
	if (!parsed.complete || parsed.month === null || parsed.year === null) {
		return { valid: false, reason: 'Incomplete expiration date' };
	}
	if (parsed.month < 1 || parsed.month > 12) {
		return { valid: false, reason: 'Invalid month' };
	}
	const fullYear = 2000 + parsed.year;
	const currentYear = now.getFullYear();
	const currentMonth = now.getMonth() + 1;
	if (fullYear < currentYear || (fullYear === currentYear && parsed.month < currentMonth)) {
		return { valid: false, reason: 'Card expired' };
	}
	return { valid: true };
}

export interface CardExpiryInputFieldProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange'> {
	value?: string;
	defaultValue?: string;
	onChange?: (raw: string, meta: { formatted: string; complete: boolean; valid: boolean }) => void;
	valid?: boolean;
	invalid?: boolean;
}

export const CardExpiryInputField = React.forwardRef<HTMLInputElement, CardExpiryInputFieldProps>(
	function CardExpiryInputField(
		{
			value,
			defaultValue = '',
			onChange,
			valid,
			invalid,
			disabled,
			readOnly,
			placeholder = 'MM / YY',
			className,
			...rest
		},
		ref,
	) {
		const [current = '', setCurrent] = useControllableState<string>({
			prop: value,
			defaultProp: defaultValue,
		});

		const parsed = React.useMemo(() => formatCardExpiry(current), [current]);
		const validation = React.useMemo(() => validateCardExpiry(current), [current]);
		const showInvalid = invalid ?? (parsed.complete && !validation.valid);
		const showValid = valid ?? (parsed.complete && validation.valid);

		const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
			const next = formatCardExpiry(e.target.value);
			const nextVal = validateCardExpiry(next.raw);
			setCurrent(next.raw);
			onChange?.(next.raw, {
				formatted: next.formatted,
				complete: next.complete,
				valid: nextVal.valid,
			});
		};

		return (
			<div
				data-slot="card-expiry-input-field"
				data-valid={showValid ? 'true' : undefined}
				data-invalid={showInvalid ? 'true' : undefined}
				className={variantFieldBoxClass({
					valid: showValid,
					invalid: showInvalid,
					readOnly,
					disabled,
					className,
				})}
			>
				<input
					ref={ref}
					type="text"
					inputMode="numeric"
					autoComplete="cc-exp"
					value={parsed.formatted}
					disabled={disabled}
					readOnly={readOnly}
					placeholder={placeholder}
					aria-invalid={showInvalid || undefined}
					onChange={handleChange}
					className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 pe-2 font-mono text-sm tabular-nums outline-none placeholder:font-sans placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					{...rest}
				/>
				{showValid ? (
					<span
						data-slot="field-valid-indicator"
						aria-label="Valid expiration date"
						className="me-2.5 flex shrink-0 items-center text-emerald-600 dark:text-emerald-400"
					>
						<Check className="size-4" aria-hidden="true" />
					</span>
				) : showInvalid ? (
					<span
						data-slot="field-invalid-indicator"
						aria-label="Invalid expiration date"
						className="me-2.5 flex shrink-0 items-center text-destructive"
					>
						<AlertCircle className="size-4" aria-hidden="true" />
					</span>
				) : null}
			</div>
		);
	},
);

export interface CardCvcInputFieldProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'value' | 'defaultValue' | 'onChange'> {
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Card brand to adapt CVC length (4 digits for Amex, 3 otherwise). */
	brand?: CardBrand;
	valid?: boolean;
	invalid?: boolean;
}

export const CardCvcInputField = React.forwardRef<HTMLInputElement, CardCvcInputFieldProps>(
	function CardCvcInputField(
		{
			value,
			defaultValue = '',
			onChange,
			brand = 'unknown',
			valid,
			invalid,
			disabled,
			readOnly,
			placeholder = 'CVC',
			className,
			...rest
		},
		ref,
	) {
		const [current = '', setCurrent] = useControllableState<string>({
			prop: value,
			defaultProp: defaultValue,
		});

		const expectedLength = brand === 'amex' ? 4 : 3;
		const maxDigits = brand === 'amex' || brand === 'unknown' ? 4 : 3;
		const rawDigits = current.replace(/\D/g, '');
		const digits = disabled || readOnly ? rawDigits : rawDigits.slice(0, maxDigits);

		React.useEffect(() => {
			if (!disabled && !readOnly && rawDigits.length > maxDigits) {
				setCurrent(digits);
				onChange?.(digits);
			}
		}, [disabled, readOnly, rawDigits, maxDigits, digits, setCurrent, onChange]);
		const showValid =
			valid ??
			(brand === 'unknown'
				? digits.length >= 3 && digits.length <= 4
				: digits.length === expectedLength);
		const showInvalid = Boolean(invalid);
		const hint =
			brand === 'amex'
				? '4-digit security code on the front of your American Express card'
				: brand === 'unknown'
					? '3- or 4-digit security code on your card'
					: '3-digit security code on the back of your card';

		const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
			const next = e.target.value.replace(/\D/g, '').slice(0, maxDigits);
			setCurrent(next);
			onChange?.(next);
		};

		return (
			<div
				data-slot="card-cvc-input-field"
				data-valid={showValid ? 'true' : undefined}
				data-invalid={showInvalid ? 'true' : undefined}
				className={variantFieldBoxClass({
					valid: showValid,
					invalid: showInvalid,
					readOnly,
					disabled,
					className,
				})}
			>
				<input
					ref={ref}
					type="text"
					inputMode="numeric"
					autoComplete="cc-csc"
					value={digits}
					disabled={disabled}
					readOnly={readOnly}
					placeholder={placeholder}
					aria-invalid={showInvalid || undefined}
					onChange={handleChange}
					className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 pe-2 font-mono text-sm tabular-nums outline-none placeholder:font-sans placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					{...rest}
				/>
				{showInvalid ? (
					<span
						data-slot="field-invalid-indicator"
						aria-label="Invalid security code"
						className="me-2.5 flex shrink-0 items-center text-destructive"
					>
						<AlertCircle className="size-4" aria-hidden="true" />
					</span>
				) : (
					<span
						title={hint}
						aria-label={hint}
						className="me-2.5 flex shrink-0 items-center text-muted-foreground"
					>
						<Info className="size-4" aria-hidden="true" />
					</span>
				)}
			</div>
		);
	},
);
