'use client';

import * as React from 'react';
import { getCachedFlagDataUri, loadFlagDataUri } from '@constructive-forms/country-flags/browser';
import type { CountryDefinition } from '@constructive-forms/country-flags/catalog';
import { Globe } from 'lucide-react';

import { cn } from '../../lib/utils';

export interface SubdivisionOption {
	/** Subdivision code (e.g. `CA`, `TX`, `ON`, `13`). */
	code: string;
	/** Display name (e.g. `California`, `Ontario`, `Tokyo`). */
	name: string;
}

export type CountryListLoader = (
	query?: string,
) => Promise<readonly CountryDefinition[]> | readonly CountryDefinition[];

export type SubdivisionListLoader = (
	countryCode: string,
) => Promise<readonly SubdivisionOption[]> | readonly SubdivisionOption[];

export interface GeoListsContextValue {
	/** Dynamic/async loader for countries (e.g. from an API or database table). */
	loadCountries?: CountryListLoader;
	/** Dynamic/async loader for states/provinces/regions for a given ISO country code. */
	loadSubdivisions?: SubdivisionListLoader;
	/** Optional localized subdivision label resolver for a given ISO country code. */
	getSubdivisionLabel?: (countryCode: string) => string;
}

const GeoListsContext = React.createContext<GeoListsContextValue>({});

/**
 * Provide dynamic country and state/province/region loaders to descendant
 * `CountryPickerField`, `StatePickerField`, `PhoneNumberField`, and `AddressField`
 * controls. Falls back to the lazy `@constructive-forms/country-flags` modules when omitted.
 */
export function GeoListsProvider({
	loadCountries,
	loadSubdivisions,
	getSubdivisionLabel,
	children,
}: GeoListsContextValue & { children: React.ReactNode }) {
	const value = React.useMemo(
		() => ({ loadCountries, loadSubdivisions, getSubdivisionLabel }),
		[loadCountries, loadSubdivisions, getSubdivisionLabel],
	);
	return <GeoListsContext.Provider value={value}>{children}</GeoListsContext.Provider>;
}

export function useGeoLists(): GeoListsContextValue {
	return React.useContext(GeoListsContext);
}

export interface FlagRenderProps {
	/** ISO 3166-1 alpha-2 country code (e.g. `US`, `GB`, `JP`). */
	code: string;
	/** Optional country display name for accessible alt text. */
	name?: string;
	/** Render the flag in a muted grayscale disabled state. */
	disabled?: boolean;
	className?: string;
}

export type FlagRenderer = (props: FlagRenderProps) => React.ReactNode;

const FlagRendererContext = React.createContext<FlagRenderer | null>(null);

/**
 * Provide a custom modular flag renderer for all descendant contact, phone,
 * country, address, and VAT fields. When omitted, fields lazily load 3:2 SVGs
 * from `@constructive-forms/country-flags/browser` on demand.
 */
export function FlagRendererProvider({
	renderFlag,
	children,
}: {
	renderFlag: FlagRenderer;
	children: React.ReactNode;
}) {
	return <FlagRendererContext.Provider value={renderFlag}>{children}</FlagRendererContext.Provider>;
}

export function useFlagRenderer(override?: FlagRenderer): FlagRenderer | null {
	const contextRenderer = React.useContext(FlagRendererContext);
	return override ?? contextRenderer;
}

function DefaultCountryFlag({ code, name, disabled, className }: FlagRenderProps) {
	const normalized = code.trim().toUpperCase();
	const [uri, setUri] = React.useState<string | undefined>(() =>
		normalized ? getCachedFlagDataUri(normalized) : undefined,
	);

	React.useEffect(() => {
		if (!normalized) {
			setUri(undefined);
			return;
		}
		const cached = getCachedFlagDataUri(normalized);
		if (cached) {
			setUri(cached);
			return;
		}
		let cancelled = false;
		void loadFlagDataUri(normalized).then((loaded) => {
			if (!cancelled) setUri(loaded);
		});
		return () => {
			cancelled = true;
		};
	}, [normalized]);

	if (!normalized) {
		return (
			<span
				data-slot="country-flag-badge"
				data-disabled={disabled ? '' : undefined}
				className={cn(
					'inline-flex h-3.5 w-5 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground',
					disabled && 'grayscale opacity-50',
					className,
				)}
			>
				<Globe aria-hidden="true" className="size-3.5" />
			</span>
		);
	}

	return (
		<span
			data-slot="country-flag-badge"
			data-country-code={normalized}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'relative inline-flex h-3.5 w-5 shrink-0 overflow-hidden rounded-[2px] bg-muted after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:outline after:-outline-offset-1 after:outline-black/10 dark:after:outline-white/15',
				disabled && 'grayscale opacity-50',
				className,
			)}
		>
			{uri ? (
				<img
					src={uri}
					alt={name ?? normalized}
					draggable={false}
					className="size-full object-cover"
				/>
			) : null}
		</span>
	);
}

export interface CountryFlagBadgeProps extends FlagRenderProps {
	/** Optional per-instance override for rendering the flag. */
	renderFlag?: FlagRenderer;
}

/**
 * Crisp 3:2 country flag badge backed by `@constructive-forms/country-flags/browser`
 * or an injected `FlagRenderer`.
 */
export function CountryFlagBadge({ code, name, disabled, className, renderFlag }: CountryFlagBadgeProps) {
	const resolved = useFlagRenderer(renderFlag);
	if (resolved) {
		return <>{resolved({ code, name, disabled, className: cn(disabled && 'grayscale opacity-50', className) })}</>;
	}
	return <DefaultCountryFlag code={code} name={name} disabled={disabled} className={className} />;
}
