'use client';

import * as React from 'react';
import { type CountryDefinition } from '@constructive-forms/country-flags/catalog';
import { MapPin } from 'lucide-react';

import { cn } from '../../lib/utils';
import { CountryPickerField } from './country-picker-field';
import {
	useGeoLists,
	type CountryListLoader,
	type FlagRenderer,
	type SubdivisionListLoader,
	type SubdivisionOption,
} from './flag-registry';
import { StatePickerField } from './state-picker-field';

export interface AddressValue {
	line1: string;
	line2?: string;
	city: string;
	state: string;
	postalCode: string;
	/** ISO 3166-1 alpha-2 country code (e.g. `US`), or `''` when empty. */
	country: string;
}

export type AddressVariant = 'default' | 'compact' | 'single-line' | 'single-column';

export const EMPTY_ADDRESS: AddressValue = {
	line1: '',
	line2: '',
	city: '',
	state: '',
	postalCode: '',
	country: '',
};

export interface AddressLabels {
	line1?: string;
	line2?: string;
	city?: string;
	state?: string;
	postalCode?: string;
	country?: string;
}

export interface AddressPlaceholders {
	line1?: string;
	line2?: string;
	city?: string;
	state?: string;
	postalCode?: string;
	country?: string;
}

export interface AddressFieldProps {
	id?: string;
	name?: string;
	value?: Partial<AddressValue> | null;
	onChange?: (value: AddressValue) => void;
	/** Layout variant: multi-line `default`, `compact` (hides line 2 by default), `single-line`, or `single-column`. */
	variant?: AddressVariant;
	/** Show Address Line 2 input. Defaults to true for `default`/`single-column`, false for `compact`. */
	showLine2?: boolean;
	/** Show trailing location pin icon on Address Line 1. Defaults to true. */
	showLocationPin?: boolean;
	/** Optional callback invoked when the user clicks the location pin (e.g. geolocation or autocomplete trigger). */
	onLocationClick?: (current: AddressValue) => void;
	/** Optional custom subset of countries for the Country picker. */
	countries?: readonly CountryDefinition[];
	/** Dynamic/async loader for countries (overrides the built-in catalog). */
	loadCountries?: CountryListLoader;
	/** Optional explicit state/province options for the State field. */
	subdivisions?: readonly SubdivisionOption[];
	/** Dynamic/async loader for states/provinces given the selected country code. */
	loadSubdivisions?: SubdivisionListLoader;
	/** Optional custom flag renderer passed to the embedded CountryPickerField. */
	renderFlag?: FlagRenderer;
	/** Controlled open state for the embedded CountryPickerField (optional). */
	countryPickerOpen?: boolean;
	onCountryPickerOpenChange?: (open: boolean) => void;
	labels?: AddressLabels;
	placeholders?: AddressPlaceholders;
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

export function normalizeAddressValue(value?: Partial<AddressValue> | null): AddressValue {
	return {
		line1: typeof value?.line1 === 'string' ? value.line1 : '',
		line2: typeof value?.line2 === 'string' ? value.line2 : '',
		city: typeof value?.city === 'string' ? value.city : '',
		state: typeof value?.state === 'string' ? value.state : '',
		postalCode: typeof value?.postalCode === 'string' ? value.postalCode : '',
		country: typeof value?.country === 'string' ? value.country : '',
	};
}

export function AddressField({
	id,
	name,
	value,
	onChange,
	variant = 'default',
	showLine2,
	showLocationPin = true,
	onLocationClick,
	countries,
	loadCountries,
	subdivisions,
	loadSubdivisions,
	renderFlag,
	countryPickerOpen,
	onCountryPickerOpenChange,
	labels,
	placeholders,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: AddressFieldProps) {
	const geoLists = useGeoLists();
	const current = normalizeAddressValue(value);
	const resolvedShowLine2 = showLine2 ?? variant !== 'compact';
	const baseId = id ?? name ?? 'address';
	const [dynamicStateLabel, setDynamicStateLabel] = React.useState('State / Province');

	React.useEffect(() => {
		if (labels?.state) return;
		if (!current.country) {
			setDynamicStateLabel('State / Province');
			return;
		}
		if (geoLists.getSubdivisionLabel) {
			setDynamicStateLabel(geoLists.getSubdivisionLabel(current.country));
			return;
		}
		let cancelled = false;
		void import('@constructive-forms/country-flags/subdivisions')
			.then((mod) => {
				if (!cancelled) setDynamicStateLabel(mod.getSubdivisionLabel(current.country));
			})
			.catch(() => {
				if (!cancelled) setDynamicStateLabel('State / Province');
			});
		return () => {
			cancelled = true;
		};
	}, [current.country, geoLists, labels?.state]);

	const resolvedLabels = {
		line1: labels?.line1 ?? 'Address Line 1',
		line2: labels?.line2 ?? 'Address Line 2',
		city: labels?.city ?? 'City / District',
		state: labels?.state ?? dynamicStateLabel,
		postalCode: labels?.postalCode ?? 'Postal Code',
		country: labels?.country ?? 'Country',
	};

	const update = (patch: Partial<AddressValue>) => {
		onChange?.({ ...current, ...patch });
	};

	const line1Input = (
		<div className={controlBoxClass({ invalid, readOnly, disabled })}>
			<input
				id={`${baseId}-line1`}
				name={name ? `${name}.line1` : undefined}
				type="text"
				autoComplete="address-line1"
				value={current.line1}
				placeholder={placeholders?.line1 ?? (variant === 'single-line' ? 'Enter street address…' : '')}
				disabled={disabled}
				readOnly={readOnly}
				required={required}
				aria-invalid={invalid || undefined}
				onChange={(event) => update({ line1: event.target.value })}
				className={cn(
					'h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent ps-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
					showLocationPin ? 'pe-2' : 'pe-3',
				)}
			/>
			{showLocationPin &&
				(onLocationClick ? (
					<button
						type="button"
						disabled={disabled || readOnly}
						aria-label="Pick location"
						onClick={() => onLocationClick(current)}
						className="me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<MapPin className="size-4" />
					</button>
				) : (
					<span
						aria-hidden="true"
						className="pointer-events-none flex shrink-0 items-center pe-3 text-muted-foreground"
					>
						<MapPin className="size-4" />
					</span>
				))}
		</div>
	);

	if (variant === 'single-line') {
		return (
			<div data-slot="address-field" data-variant="single-line" className={cn('w-full', className)}>
				{line1Input}
			</div>
		);
	}

	const twoColClass = variant === 'single-column' ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-2';

	return (
		<div
			data-slot="address-field"
			data-variant={variant}
			data-disabled={disabled ? '' : undefined}
			className={cn('flex flex-col gap-3', className)}
		>
			<div className="flex flex-col">
				{line1Input}
				<label htmlFor={`${baseId}-line1`} className="mt-1.5 text-xs text-muted-foreground">
					{resolvedLabels.line1}
				</label>
			</div>

			{resolvedShowLine2 && (
				<div className="flex flex-col">
					<div className={controlBoxClass({ invalid, readOnly, disabled })}>
						<input
							id={`${baseId}-line2`}
							name={name ? `${name}.line2` : undefined}
							type="text"
							autoComplete="address-line2"
							value={current.line2 ?? ''}
							placeholder={placeholders?.line2 ?? ''}
							disabled={disabled}
							readOnly={readOnly}
							aria-invalid={invalid || undefined}
							onChange={(event) => update({ line2: event.target.value })}
							className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
						/>
					</div>
					<label htmlFor={`${baseId}-line2`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.line2}
					</label>
				</div>
			)}

			<div className={twoColClass}>
				<div className="flex min-w-0 flex-col">
					<div className={controlBoxClass({ invalid, readOnly, disabled })}>
						<input
							id={`${baseId}-city`}
							name={name ? `${name}.city` : undefined}
							type="text"
							autoComplete="address-level2"
							value={current.city}
							placeholder={placeholders?.city ?? ''}
							disabled={disabled}
							readOnly={readOnly}
							required={required}
							aria-invalid={invalid || undefined}
							onChange={(event) => update({ city: event.target.value })}
							className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
						/>
					</div>
					<label htmlFor={`${baseId}-city`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.city}
					</label>
				</div>

				<div className="flex min-w-0 flex-col">
					<StatePickerField
						id={`${baseId}-state`}
						name={name ? `${name}.state` : undefined}
						countryCode={current.country}
						value={current.state}
						onChange={(state) => update({ state })}
						options={subdivisions}
						loadOptions={loadSubdivisions}
						placeholder={placeholders?.state}
						disabled={disabled}
						readOnly={readOnly}
						invalid={invalid}
					/>
					<label htmlFor={`${baseId}-state`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.state}
					</label>
				</div>
			</div>

			<div className={twoColClass}>
				<div className="flex min-w-0 flex-col">
					<div className={controlBoxClass({ invalid, readOnly, disabled })}>
						<input
							id={`${baseId}-postal`}
							name={name ? `${name}.postalCode` : undefined}
							type="text"
							autoComplete="postal-code"
							value={current.postalCode}
							placeholder={placeholders?.postalCode ?? ''}
							disabled={disabled}
							readOnly={readOnly}
							aria-invalid={invalid || undefined}
							onChange={(event) => update({ postalCode: event.target.value })}
							className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm tabular-nums outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
						/>
					</div>
					<label htmlFor={`${baseId}-postal`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.postalCode}
					</label>
				</div>

				<div className="flex min-w-0 flex-col">
					<CountryPickerField
						id={`${baseId}-country`}
						name={name ? `${name}.country` : undefined}
						value={current.country}
						onChange={(country) => {
							const countryChanged = country.toUpperCase() !== current.country.toUpperCase();
							update({ country, ...(countryChanged ? { state: '' } : {}) });
						}}
						countries={countries}
						loadCountries={loadCountries}
						renderFlag={renderFlag}
						open={countryPickerOpen}
						onOpenChange={onCountryPickerOpenChange}
						placeholder={placeholders?.country ?? 'Select country'}
						disabled={disabled}
						readOnly={readOnly}
						invalid={invalid}
					/>
					<label htmlFor={`${baseId}-country`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.country}
					</label>
				</div>
			</div>
		</div>
	);
}
