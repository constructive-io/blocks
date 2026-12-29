'use client';

import * as React from 'react';
import { countries as ALL_COUNTRIES, type CountryDefinition } from '@constructive-forms/country-flags/catalog';
import { Check, ChevronDown, Search, X } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { CountryFlagBadge, type FlagRenderer } from './flag-registry';

export interface VatIdValue {
	/** ISO 3166-1 alpha-2 country prefix (e.g. `DE`, `GB`, `FR`), or `''` when unset. */
	countryCode: string;
	/** Tax/VAT identifier digits/alphanumerics without country prefix. */
	number: string;
	/** Combined canonical identifier (e.g. `DE123456789`), or `''` when empty. */
	full: string;
}

export type VatIdVariant = 'default' | 'split';

export interface VatIdFieldProps {
	id?: string;
	name?: string;
	value?: Partial<VatIdValue> | string | null;
	onChange?: (value: VatIdValue) => void;
	/** Optional default country prefix (defaults to `''` for clean empty state). */
	defaultCountry?: string;
	countries?: readonly CountryDefinition[];
	variant?: VatIdVariant;
	clearable?: boolean;
	placeholder?: string;
	renderFlag?: FlagRenderer;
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
		disabled && 'cursor-not-allowed bg-muted/65 text-muted-foreground opacity-70 shadow-none dark:bg-muted/40',
		className,
	);
}

const VAT_PREFIX_BY_COUNTRY: Record<string, string> = {
	GR: 'EL',
};

const COUNTRY_BY_VAT_PREFIX: Record<string, string> = {
	EL: 'GR',
};

export function getVatPrefix(countryCode: string): string {
	const code = countryCode.trim().toUpperCase();
	if (!code) return '';
	return VAT_PREFIX_BY_COUNTRY[code] ?? code;
}

function resolveCountryFromVatPrefix(prefix: string): string {
	const code = prefix.trim().toUpperCase();
	return COUNTRY_BY_VAT_PREFIX[code] ?? code;
}

function buildFullVat(countryCode: string, number: string): string {
	const cleaned = number.replace(/\s+/g, '').toUpperCase();
	if (!cleaned) return '';
	const prefix = getVatPrefix(countryCode);
	return prefix ? `${prefix}${cleaned}` : cleaned;
}

export function normalizeVatIdValue(
	value?: Partial<VatIdValue> | string | null,
	defaultCountry = '',
): VatIdValue {
	if (typeof value === 'string') {
		const trimmed = value.trim().toUpperCase();
		if (!trimmed) {
			const code = resolveCountryFromVatPrefix(defaultCountry);
			return { countryCode: code, number: '', full: '' };
		}
		const match = /^([A-Z]{2})\s*(.+)$/.exec(trimmed);
		if (match) {
			const countryCode = resolveCountryFromVatPrefix(match[1]!);
			return {
				countryCode,
				number: match[2]!,
				full: buildFullVat(countryCode, match[2]!),
			};
		}
		const code = resolveCountryFromVatPrefix(defaultCountry);
		return { countryCode: code, number: trimmed, full: buildFullVat(code, trimmed) };
	}
	const countryCode =
		typeof value?.countryCode === 'string'
			? resolveCountryFromVatPrefix(value.countryCode)
			: resolveCountryFromVatPrefix(defaultCountry);
	const number = typeof value?.number === 'string' ? value.number : '';
	return {
		countryCode,
		number,
		full: buildFullVat(countryCode, number),
	};
}

/**
 * Country-flag prefixed VAT / Tax ID input reusing the modular flag registry.
 */
export function VatIdField({
	id,
	name,
	value,
	onChange,
	defaultCountry = '',
	countries = ALL_COUNTRIES,
	variant = 'default',
	clearable = true,
	placeholder = 'VAT / Tax ID',
	renderFlag,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: VatIdFieldProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const current = normalizeVatIdValue(value, defaultCountry);
	const selected = countries.find((c) => c.code === current.countryCode) ?? null;

	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return countries;
		return countries.filter(
			(c) =>
				c.name.toLowerCase().includes(q) ||
				c.code.toLowerCase().includes(q) ||
				getVatPrefix(c.code).toLowerCase().includes(q),
		);
	}, [countries, query]);

	const emit = (countryCode: string, number: string) => {
		onChange?.({ countryCode, number, full: buildFullVat(countryCode, number) });
	};

	const prefixTrigger = (triggerClassName: string) => (
		<Popover
			open={open && !disabled && !readOnly}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) setQuery('');
			}}
		>
			<PopoverTrigger asChild>
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label={selected ? `VAT country: ${selected.name} (${selected.code})` : 'Select VAT country'}
					className={triggerClassName}
				>
					<CountryFlagBadge code={selected?.code ?? ''} name={selected?.name} disabled={disabled} renderFlag={renderFlag} />
					<span className={cn('font-mono text-xs font-medium', disabled ? 'text-muted-foreground' : 'text-foreground')}>
						{selected ? getVatPrefix(selected.code) : '—'}
					</span>
					<ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-64 p-0">
				<div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
					<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
					<input
						type="text"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Search country…"
						aria-label="Search country"
						className="h-6 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-subtle-foreground"
					/>
				</div>
				<div role="listbox" className="max-h-56 overflow-y-auto p-1">
					{filtered.map((country) => {
						const isSelected = country.code === selected?.code;
						return (
							<button
								key={country.code}
								type="button"
								role="option"
								aria-selected={isSelected}
								onClick={() => {
									emit(country.code, current.number);
									setOpen(false);
								}}
								className={cn(
									'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
									isSelected && 'bg-accent/70 font-medium',
								)}
							>
								<CountryFlagBadge code={country.code} name={country.name} renderFlag={renderFlag} />
								<span className="min-w-0 flex-1 truncate text-start">{country.name}</span>
								<span className="font-mono text-xs text-muted-foreground">{getVatPrefix(country.code)}</span>
								{isSelected && <Check className="size-3.5 shrink-0" />}
							</button>
						);
					})}
				</div>
			</PopoverContent>
		</Popover>
	);

	const numberInput = (
		<>
			<input
				id={id}
				name={name}
				type="text"
				value={current.number}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onChange={(event) => emit(current.countryCode, event.target.value.toUpperCase())}
				className="h-full w-full min-w-0 flex-1 rounded-e-[inherit] bg-transparent px-3 font-mono text-sm uppercase outline-none placeholder:font-sans placeholder:normal-case placeholder:text-subtle-foreground disabled:cursor-not-allowed"
			/>
			{clearable && current.number && !disabled && !readOnly && (
				<button
					type="button"
					aria-label="Clear VAT ID"
					onClick={() => emit(current.countryCode, '')}
					className="me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				>
					<X className="size-3.5" />
				</button>
			)}
		</>
	);

	if (variant === 'split') {
		return (
			<div
				data-slot="vat-id-field"
				data-variant="split"
				data-disabled={disabled ? '' : undefined}
				className={cn('flex items-center gap-2', className)}
			>
				{prefixTrigger(
					controlBoxClass({
						invalid,
						readOnly,
						disabled,
						className: cn('w-auto shrink-0 gap-2 px-3 outline-none', !disabled && !readOnly && 'cursor-pointer'),
					}),
				)}
				<div className={controlBoxClass({ invalid, readOnly, disabled, className: 'flex-1' })}>
					{numberInput}
				</div>
			</div>
		);
	}

	return (
		<div
			data-slot="vat-id-field"
			data-variant="default"
			data-disabled={disabled ? '' : undefined}
			className={controlBoxClass({ invalid, readOnly, disabled, className })}
		>
			{prefixTrigger(
				'inline-flex h-full shrink-0 cursor-pointer items-center gap-2 rounded-s-[inherit] border-e border-border/70 ps-3 pe-2.5 transition-colors hover:bg-accent/60 outline-none disabled:pointer-events-none',
			)}
			{numberInput}
		</div>
	);
}
