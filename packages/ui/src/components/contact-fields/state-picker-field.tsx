'use client';

import * as React from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { useGeoLists, type SubdivisionListLoader, type SubdivisionOption } from './flag-registry';

export type StatePickerVariant = 'default' | 'code-only';

export interface StatePickerFieldProps {
	id?: string;
	name?: string;
	/** ISO 3166-1 alpha-2 country code driving the dynamic subdivision list (e.g. `US`, `CA`, `JP`). */
	countryCode?: string;
	/** Selected subdivision code or free-text region value. */
	value?: string;
	onChange?: (value: string) => void;
	/** Explicit subdivision options overriding the dynamic loader. */
	options?: readonly SubdivisionOption[];
	/** Dynamic/async loader for subdivisions given a country code. */
	loadOptions?: SubdivisionListLoader;
	/** Display variant when options are available: full name or short code. */
	variant?: StatePickerVariant;
	/** Fall back to a plain text input when the country has no subdivision options. Defaults to true. */
	allowFreeText?: boolean;
	/** Allow clearing the selected state/province. Defaults to true. */
	clearable?: boolean;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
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
		disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25',
		className,
	);
}

async function defaultLoadSubdivisions(countryCode: string): Promise<readonly SubdivisionOption[]> {
	if (!countryCode) return [];
	const mod = await import('@constructive-forms/country-flags/subdivisions');
	return mod.getSubdivisions(countryCode);
}

export function StatePickerField({
	id,
	name,
	countryCode = '',
	value = '',
	onChange,
	options: explicitOptions,
	loadOptions,
	variant = 'default',
	allowFreeText = true,
	clearable = true,
	placeholder,
	searchPlaceholder = 'Search states or regions…',
	emptyLabel = 'No matching region.',
	open: controlledOpen,
	onOpenChange,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: StatePickerFieldProps) {
	const geoLists = useGeoLists();
	const resolvedLoader = loadOptions ?? geoLists.loadSubdivisions ?? defaultLoadSubdivisions;
	const normalizedCountry = countryCode.trim().toUpperCase();

	const [dynamicOptions, setDynamicOptions] = React.useState<readonly SubdivisionOption[]>([]);
	const [loading, setLoading] = React.useState(false);
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');

	React.useEffect(() => {
		if (explicitOptions) {
			setDynamicOptions(explicitOptions);
			setLoading(false);
			return;
		}
		if (!normalizedCountry) {
			setDynamicOptions([]);
			setLoading(false);
			return;
		}
		let cancelled = false;
		setLoading(true);
		Promise.resolve(resolvedLoader(normalizedCountry))
			.then((loaded) => {
				if (!cancelled) {
					setDynamicOptions(loaded ?? []);
					setLoading(false);
				}
			})
			.catch(() => {
				if (!cancelled) {
					setDynamicOptions([]);
					setLoading(false);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [explicitOptions, normalizedCountry, resolvedLoader]);

	const items = explicitOptions ?? dynamicOptions;
	const isOpen = (controlledOpen ?? uncontrolledOpen) && !disabled && !readOnly;
	const setOpen = (next: boolean) => {
		if (controlledOpen === undefined) setUncontrolledOpen(next);
		onOpenChange?.(next);
		if (!next) setQuery('');
	};

	const normalizedValue = value.trim();
	const selected = React.useMemo(() => {
		if (!normalizedValue) return null;
		const upper = normalizedValue.toUpperCase();
		const lower = normalizedValue.toLowerCase();
		return (
			items.find((item) => item.code.toUpperCase() === upper || item.name.toLowerCase() === lower) ?? null
		);
	}, [items, normalizedValue]);

	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return items;
		return items.filter(
			(item) => item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q),
		);
	}, [items, query]);

	// When no subdivision list is available for the current country, fall back to a clean text input.
	if (items.length === 0 && !loading && allowFreeText) {
		return (
			<div
				data-slot="state-picker-field"
				data-mode="text"
				className={controlBoxClass({ invalid, readOnly, disabled, className })}
			>
				<input
					id={id}
					name={name}
					type="text"
					autoComplete="address-level1"
					value={value}
					placeholder={placeholder ?? ''}
					disabled={disabled}
					readOnly={readOnly}
					required={required}
					aria-invalid={invalid || undefined}
					onChange={(event) => onChange?.(event.target.value)}
					className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
				/>
			</div>
		);
	}

	const resolvedPlaceholder = placeholder ?? (loading ? 'Loading…' : 'Select state');

	return (
		<div
			data-slot="state-picker-field"
			data-mode="select"
			data-variant={variant}
			className={controlBoxClass({ invalid, readOnly, disabled, className })}
		>
			{name ? <input type="hidden" name={name} value={selected?.code ?? value} /> : null}
			<Popover open={isOpen} onOpenChange={setOpen}>
				<PopoverTrigger
					render={
						<button
							id={id}
							type="button"
							role="combobox"
							aria-expanded={isOpen}
							aria-haspopup="listbox"
							aria-invalid={invalid || undefined}
							disabled={disabled}
							className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-[inherit] px-3 text-start text-sm outline-none disabled:cursor-not-allowed"
						/>
					}
				>
					{selected ? (
						<span className="flex min-w-0 flex-1 items-center gap-2 truncate">
							{variant === 'code-only' ? (
								<span className="font-mono text-xs font-medium text-foreground">{selected.code}</span>
							) : (
								<>
									<span className="truncate text-foreground">{selected.name}</span>
									<span className="shrink-0 font-mono text-[11px] text-muted-foreground">
										{selected.code}
									</span>
								</>
							)}
						</span>
					) : normalizedValue ? (
						<span className="min-w-0 flex-1 truncate text-foreground">{normalizedValue}</span>
					) : (
						<span className="min-w-0 flex-1 truncate text-subtle-foreground">{resolvedPlaceholder}</span>
					)}
				</PopoverTrigger>

				{clearable && normalizedValue && !disabled && !readOnly ? (
					<button
						type="button"
						aria-label="Clear state"
						onClick={(event) => {
							event.stopPropagation();
							onChange?.('');
						}}
						className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				) : null}

				<button
					type="button"
					tabIndex={-1}
					aria-hidden="true"
					disabled={disabled || readOnly}
					onClick={() => setOpen(!isOpen)}
					className="me-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none"
				>
					<ChevronDown className={cn('size-4 transition-transform', isOpen && 'rotate-180')} />
				</button>

				<PopoverContent
					align="start"
					sideOffset={6}
					className="w-72 p-0"
				>
					<div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
						<Search aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
						<input
							type="text"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder={searchPlaceholder}
							aria-label={searchPlaceholder}
							autoFocus
							className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
						/>
						{query ? (
							<button
								type="button"
								aria-label="Clear search"
								onClick={() => setQuery('')}
								className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
							>
								<X className="size-3" />
							</button>
						) : null}
					</div>

					<div role="listbox" className="max-h-60 overflow-y-auto p-1">
						{filtered.length === 0 ? (
							<div className="px-2.5 py-6 text-center text-xs text-muted-foreground">{emptyLabel}</div>
						) : (
							filtered.map((item) => {
								const isSelected = selected?.code === item.code;
								return (
									<button
										key={item.code}
										type="button"
										role="option"
										aria-selected={isSelected}
										onClick={() => {
											onChange?.(item.code);
											setOpen(false);
										}}
										className={cn(
											'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
											isSelected && 'bg-accent/70 font-medium',
										)}
									>
										<span className="min-w-0 flex-1 truncate">{item.name}</span>
										<span className="shrink-0 font-mono text-[11px] text-muted-foreground">
											{item.code}
										</span>
										{isSelected ? <Check className="size-3.5 shrink-0 text-foreground" /> : null}
									</button>
								);
							})
						)}
					</div>
				</PopoverContent>
			</Popover>
		</div>
	);
}
