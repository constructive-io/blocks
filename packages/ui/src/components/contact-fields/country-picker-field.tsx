'use client';

import * as React from 'react';
import { countries as ALL_COUNTRIES, type CountryDefinition } from '@constructive-forms/country-flags/catalog';
import { Check, ChevronDown, Search, X } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { CountryFlagBadge, useGeoLists, type CountryListLoader, type FlagRenderer } from './flag-registry';

export type CountryPickerVariant = 'default' | 'with-dial-code' | 'code-only';

export interface CountryPickerFieldProps {
	id?: string;
	name?: string;
	/** ISO 3166-1 alpha-2 country code (e.g. `US`, `GB`, `JP`), or `''` when empty. */
	value?: string;
	onChange?: (countryCode: string) => void;
	/** Custom subset of countries. Defaults to the full ISO 3166-1 alpha-2 catalog. */
	countries?: readonly CountryDefinition[];
	/** Dynamic/async loader for countries (overrides the built-in catalog). */
	loadCountries?: CountryListLoader;
	/** Display variant: full country name, name + dial code, or compact ISO code. */
	variant?: CountryPickerVariant;
	/** Allow clearing the selected country. Defaults to true. */
	clearable?: boolean;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	/** Optional custom flag renderer overriding the modular default. */
	renderFlag?: FlagRenderer;
	/** Controlled popover open state (optional). */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	disabled?: boolean;
	readOnly?: boolean;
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

export function CountryPickerField({
	id,
	name,
	value = '',
	onChange,
	countries,
	loadCountries,
	variant = 'default',
	clearable = true,
	placeholder = 'Select country',
	searchPlaceholder = 'Search countries…',
	emptyLabel = 'No country found.',
	renderFlag,
	open: controlledOpen,
	onOpenChange,
	disabled,
	readOnly,
	invalid,
	className,
}: CountryPickerFieldProps) {
	const geoLists = useGeoLists();
	const resolvedLoader = loadCountries ?? geoLists.loadCountries;
	const [dynamicCountries, setDynamicCountries] = React.useState<readonly CountryDefinition[] | null>(null);
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');

	React.useEffect(() => {
		if (countries || !resolvedLoader) {
			setDynamicCountries(null);
			return;
		}
		let cancelled = false;
		Promise.resolve(resolvedLoader(query))
			.then((loaded) => {
				if (!cancelled) setDynamicCountries(loaded);
			})
			.catch(() => {
				if (!cancelled) setDynamicCountries([]);
			});
		return () => {
			cancelled = true;
		};
	}, [countries, resolvedLoader, query]);

	const resolvedCountries = countries ?? dynamicCountries ?? ALL_COUNTRIES;

	const isOpen = (controlledOpen ?? uncontrolledOpen) && !disabled && !readOnly;
	const setOpen = (next: boolean) => {
		if (controlledOpen === undefined) setUncontrolledOpen(next);
		onOpenChange?.(next);
		if (!next) setQuery('');
	};

	const normalizedValue = value.trim().toUpperCase();
	const selected = React.useMemo(
		() => resolvedCountries.find((c) => c.code === normalizedValue) ?? null,
		[resolvedCountries, normalizedValue],
	);

	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return resolvedCountries;
		const qDigits = q.replace(/^\+/, '');
		return resolvedCountries.filter((country) => {
			if (country.name.toLowerCase().includes(q)) return true;
			if (country.code.toLowerCase().includes(q)) return true;
			if (country.dialCode) {
				if (country.dialCode.includes(q)) return true;
				if (qDigits && country.dialCode.slice(1).startsWith(qDigits)) return true;
			}
			return false;
		});
	}, [resolvedCountries, query]);

	return (
		<div
			data-slot="country-picker-field"
			data-variant={variant}
			data-disabled={disabled ? '' : undefined}
			className={controlBoxClass({
				invalid,
				readOnly,
				disabled,
				className: cn('justify-between gap-1 ps-3 pe-2', className),
			})}
		>
			{name && <input type="hidden" name={name} value={selected?.code ?? ''} />}
			<Popover open={isOpen} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button
						id={id}
						type="button"
						disabled={disabled}
						aria-invalid={invalid || undefined}
						aria-expanded={isOpen}
						className="flex h-full min-w-0 flex-1 items-center gap-2 text-start outline-none disabled:cursor-not-allowed"
					>
						{selected ? (
							<>
								<CountryFlagBadge code={selected.code} name={selected.name} disabled={disabled} renderFlag={renderFlag} />
								<span className="truncate">
									{variant === 'code-only' ? selected.code : selected.name}
								</span>
								{variant === 'with-dial-code' && selected.dialCode && (
									<span className="shrink-0 text-xs tabular-nums text-muted-foreground">
										{selected.dialCode}
									</span>
								)}
							</>
						) : (
							<span className="truncate text-subtle-foreground">{placeholder}</span>
						)}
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
								const isSelected = country.code === selected?.code;
								return (
									<button
										key={country.code}
										type="button"
										role="option"
										aria-selected={isSelected}
										onClick={() => {
											onChange?.(country.code);
											setOpen(false);
										}}
										className={cn(
											'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
											isSelected && 'bg-accent/70 font-medium',
										)}
									>
										<CountryFlagBadge code={country.code} name={country.name} renderFlag={renderFlag} />
										<span className="min-w-0 flex-1 truncate text-start">{country.name}</span>
										{variant === 'with-dial-code' && country.dialCode ? (
											<span className="shrink-0 text-xs tabular-nums text-muted-foreground">
												{country.dialCode}
											</span>
										) : (
											<span className="shrink-0 text-xs font-mono text-muted-foreground">
												{country.code}
											</span>
										)}
										{isSelected && <Check className="size-3.5 shrink-0 text-foreground" />}
									</button>
								);
							})
						)}
					</div>
				</PopoverContent>
			</Popover>
			<div className="flex shrink-0 items-center gap-0.5">
				{clearable && selected && !disabled && !readOnly && (
					<button
						type="button"
						aria-label="Clear country"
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
				<button
					type="button"
					disabled={disabled || readOnly}
					aria-label="Choose country"
					onClick={() => setOpen(!isOpen)}
					className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					<ChevronDown className="size-3.5" />
				</button>
			</div>
		</div>
	);
}
