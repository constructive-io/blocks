'use client';

import * as React from 'react';
import {
	countries as ALL_COUNTRIES,
	type CountryDefinition,
} from '@constructive-forms/country-flags/catalog';
import { Check, ChevronDown, Search, X } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { CountryFlagBadge, type FlagRenderer } from './flag-registry';

export interface PhoneNumberValue {
	/** ISO 3166-1 alpha-2 country code (e.g. `US`). */
	countryCode: string;
	/** E.164 calling code (e.g. `+1`). */
	dialCode: string;
	/** User-entered national/local number string (e.g. `512 289-6950`). */
	number: string;
	/** Normalized E.164 string (e.g. `+15122896950`), or `''` when `number` has no digits. */
	e164: string;
}

export type PhoneNumberVariant = 'default' | 'split';

export interface PhoneNumberFieldProps {
	id?: string;
	name?: string;
	/** Structured phone object or E.164 string. */
	value?: Partial<PhoneNumberValue> | string | null;
	onChange?: (value: PhoneNumberValue) => void;
	/** Optional callback receiving only the E.164 string (or `''` when empty). */
	onE164Change?: (e164: string) => void;
	/** Default ISO alpha-2 country code when value has no country. Defaults to `'US'`. */
	defaultCountry?: string;
	/** Custom list of countries with dial codes. */
	countries?: readonly CountryDefinition[];
	/** Visual variant: single unified bordered control (`default`) or separate country + number boxes (`split`). */
	variant?: PhoneNumberVariant;
	/** Allow clearing the entered number. Defaults to true. */
	clearable?: boolean;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	/** Optional custom flag renderer overriding the modular default. */
	renderFlag?: FlagRenderer;
	/** Controlled country picker open state (optional). */
	pickerOpen?: boolean;
	onPickerOpenChange?: (open: boolean) => void;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

const DIAL_COUNTRIES = ALL_COUNTRIES.filter((c) => Boolean(c.dialCode));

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
		disabled && 'cursor-not-allowed bg-muted/65 text-muted-foreground opacity-70 shadow-none dark:bg-muted/40',
		className,
	);
}

/** Build an E.164 string from a dial code and national number; returns `''` when no digits are present. */
export function buildE164(dialCode: string, number: string): string {
	const cleanDial = dialCode.startsWith('+') ? dialCode : `+${dialCode.replace(/\D/g, '')}`;
	const trimmed = number.trim();
	const withoutDial = trimmed.startsWith(cleanDial) ? trimmed.slice(cleanDial.length) : trimmed;
	const digits = withoutDial.replace(/\D/g, '');
	if (!digits) return '';
	const nationalDigits = cleanDial === '+39' ? digits : digits.replace(/^0+/, '');
	if (!nationalDigits) return '';
	return `${cleanDial}${nationalDigits}`;
}

/** Normalize either a structured PhoneNumberValue or an E.164 string into a full PhoneNumberValue. */
export function normalizePhoneNumberValue(
	value: Partial<PhoneNumberValue> | string | null | undefined,
	defaultCountry = 'US',
	countryList: readonly CountryDefinition[] = DIAL_COUNTRIES,
): PhoneNumberValue {
	const defaultCode = defaultCountry.trim().toUpperCase() || 'US';
	const fallbackCountry: CountryDefinition =
		countryList.find((c) => c.code === defaultCode) ??
		countryList.find((c) => c.code === 'US') ??
		countryList[0] ?? {
			code: defaultCode,
			name: defaultCode,
			dialCode: '+1',
		};

	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (!trimmed) {
			return {
				countryCode: fallbackCountry.code,
				dialCode: fallbackCountry.dialCode ?? '+1',
				number: '',
				e164: '',
			};
		}
		if (trimmed.startsWith('+')) {
			// Match longest dial code first (e.g. +1876 vs +1)
			const sortedByDialLen = [...countryList]
				.filter((c) => c.dialCode)
				.sort((a, b) => (b.dialCode?.length ?? 0) - (a.dialCode?.length ?? 0));
			const matched =
				sortedByDialLen.find((c) => c.dialCode && trimmed.startsWith(c.dialCode) && c.code === fallbackCountry.code) ??
				sortedByDialLen.find((c) => c.dialCode && trimmed.startsWith(c.dialCode));
			if (matched?.dialCode) {
				const local = trimmed.slice(matched.dialCode.length).trim();
				return {
					countryCode: matched.code,
					dialCode: matched.dialCode,
					number: local,
					e164: buildE164(matched.dialCode, local),
				};
			}
		}
		const dial = fallbackCountry.dialCode ?? '+1';
		return {
			countryCode: fallbackCountry.code,
			dialCode: dial,
			number: trimmed,
			e164: buildE164(dial, trimmed),
		};
	}

	const requestedCode = typeof value?.countryCode === 'string' ? value.countryCode.trim().toUpperCase() : '';
	const country = countryList.find((c) => c.code === requestedCode) ?? fallbackCountry;
	const dialCode =
		typeof value?.dialCode === 'string' && value.dialCode.trim()
			? value.dialCode.trim()
			: (country.dialCode ?? '+1');
	const number = typeof value?.number === 'string' ? value.number : '';
	const e164 =
		typeof value?.e164 === 'string' && value.e164.trim()
			? value.e164.trim()
			: buildE164(dialCode, number);

	return {
		countryCode: country.code,
		dialCode,
		number,
		e164,
	};
}

export function PhoneNumberField({
	id,
	name,
	value,
	onChange,
	onE164Change,
	defaultCountry = 'US',
	countries,
	variant = 'default',
	clearable = true,
	placeholder = '',
	searchPlaceholder = 'Search country or dial code…',
	emptyLabel = 'No country found.',
	renderFlag,
	pickerOpen: controlledOpen,
	onPickerOpenChange,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: PhoneNumberFieldProps) {
	const availableCountries = React.useMemo(
		() => (countries ? countries.filter((c) => Boolean(c.dialCode)) : DIAL_COUNTRIES),
		[countries],
	);

	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');

	const isOpen = (controlledOpen ?? uncontrolledOpen) && !disabled && !readOnly;
	const setOpen = (next: boolean) => {
		if (controlledOpen === undefined) setUncontrolledOpen(next);
		onPickerOpenChange?.(next);
		if (!next) setQuery('');
	};

	const current = normalizePhoneNumberValue(value, defaultCountry, availableCountries);
	const selectedCountry: CountryDefinition =
		availableCountries.find((c) => c.code === current.countryCode) ??
		availableCountries[0] ?? {
			code: current.countryCode,
			name: current.countryCode,
			dialCode: current.dialCode,
		};

	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return availableCountries;
		const qDigits = q.replace(/^\+/, '');
		return availableCountries.filter((country) => {
			if (country.name.toLowerCase().includes(q)) return true;
			if (country.code.toLowerCase().includes(q)) return true;
			if (country.dialCode) {
				if (country.dialCode.includes(q)) return true;
				if (qDigits && country.dialCode.slice(1).startsWith(qDigits)) return true;
			}
			return false;
		});
	}, [availableCountries, query]);

	const emit = (next: PhoneNumberValue) => {
		onChange?.(next);
		onE164Change?.(next.e164);
	};

	const handleCountrySelect = (country: CountryDefinition) => {
		const dialCode = country.dialCode ?? '+1';
		const next: PhoneNumberValue = {
			countryCode: country.code,
			dialCode,
			number: current.number,
			e164: buildE164(dialCode, current.number),
		};
		emit(next);
		setOpen(false);
	};

	const handleNumberChange = (nextNumber: string) => {
		emit({
			countryCode: selectedCountry.code,
			dialCode: current.dialCode,
			number: nextNumber,
			e164: buildE164(current.dialCode, nextNumber),
		});
	};

	const handleNumberPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
		if (disabled || readOnly) return;
		const pasted = event.clipboardData.getData('text').trim();
		if (!pasted.startsWith('+')) return;
		const input = event.currentTarget;
		const replacesAll =
			input.selectionStart === 0 && input.selectionEnd === input.value.length;
		if (input.value && !replacesAll) return;
		event.preventDefault();
		emit(normalizePhoneNumberValue(pasted, selectedCountry.code, availableCountries));
	};

	const pickerPopover = (triggerClassName: string) => (
		<Popover open={isOpen} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label={`Country dial code: ${selectedCountry.name} (${current.dialCode})`}
					aria-expanded={isOpen}
					data-slot="phone-number-country-trigger"
					className={triggerClassName}
				>
					<CountryFlagBadge
						code={selectedCountry.code}
						name={selectedCountry.name}
						disabled={disabled}
						renderFlag={renderFlag}
					/>
					<span
						dir="ltr"
						className={cn(
							'text-sm tabular-nums [unicode-bidi:isolate]',
							disabled ? 'text-muted-foreground' : 'text-foreground',
						)}
					>
						{current.dialCode}
					</span>
					<ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-72 p-0">
				<div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
					<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					<input
						type="text"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={searchPlaceholder}
						aria-label={searchPlaceholder}
						className="h-6 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-subtle-foreground"
					/>
					{query && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => setQuery('')}
							className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
						>
							<X className="size-3" />
						</button>
					)}
				</div>
				<div role="listbox" className="max-h-60 overflow-y-auto p-1">
					{filtered.length === 0 ? (
						<div className="px-2.5 py-6 text-center text-xs text-muted-foreground">{emptyLabel}</div>
					) : (
						filtered.map((country) => {
							const isSelected = country.code === selectedCountry.code;
							return (
								<button
									key={country.code}
									type="button"
									role="option"
									aria-selected={isSelected}
									onClick={() => handleCountrySelect(country)}
									className={cn(
										'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
										isSelected && 'bg-accent/70 font-medium',
									)}
								>
									<CountryFlagBadge code={country.code} name={country.name} renderFlag={renderFlag} />
									<span className="min-w-0 flex-1 truncate text-start">{country.name}</span>
									<span
										dir="ltr"
										className="shrink-0 text-xs tabular-nums text-muted-foreground [unicode-bidi:isolate]"
									>
										{country.dialCode}
									</span>
									{isSelected && <Check className="size-3.5 shrink-0 text-foreground" />}
								</button>
							);
						})
					)}
				</div>
			</PopoverContent>
		</Popover>
	);

	if (variant === 'split') {
		return (
			<div
				data-slot="phone-number-field"
				data-variant="split"
				data-disabled={disabled ? '' : undefined}
				className={cn('flex items-center gap-2', className)}
			>
				{pickerPopover(
					controlBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('w-auto shrink-0 gap-2 px-3 outline-none', !disabled && !readOnly && 'cursor-pointer'),
					}),
				)}
				<div className={controlBoxClass({ invalid, readOnly, disabled, className: 'flex-1' })}>
					<input
						id={id}
						name={name}
						type="tel"
						inputMode="tel"
						autoComplete="tel-national"
						value={current.number}
						placeholder={placeholder}
						disabled={disabled}
						readOnly={readOnly}
						required={required}
						aria-invalid={invalid || undefined}
						onChange={(event) => handleNumberChange(event.target.value)}
						onPaste={handleNumberPaste}
						className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					/>
					{clearable && current.number && !disabled && !readOnly && (
						<button
							type="button"
							aria-label="Clear phone number"
							onClick={() => handleNumberChange('')}
							className="me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						>
							<X className="size-3.5" />
						</button>
					)}
				</div>
			</div>
		);
	}

	return (
		<div
			data-slot="phone-number-field"
			data-variant="default"
			data-disabled={disabled ? '' : undefined}
			className={controlBoxClass({ invalid, readOnly, disabled, className })}
		>
			{pickerPopover(
				'inline-flex h-full shrink-0 cursor-pointer items-center gap-2 rounded-s-[inherit] border-e border-border/70 ps-3 pe-2.5 transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 outline-none disabled:pointer-events-none',
			)}
			<input
				id={id}
				name={name}
				type="tel"
				inputMode="tel"
				autoComplete="tel-national"
				value={current.number}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onChange={(event) => handleNumberChange(event.target.value)}
				onPaste={handleNumberPaste}
				className="h-full w-full min-w-0 flex-1 rounded-e-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			{clearable && current.number && !disabled && !readOnly && (
				<button
					type="button"
					aria-label="Clear phone number"
					onClick={() => handleNumberChange('')}
					className="me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				>
					<X className="size-3.5" />
				</button>
			)}
		</div>
	);
}
