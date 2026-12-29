'use client';

import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
	RiAddLine,
	RiArrowLeftLine,
	RiArrowRightSLine,
	RiCheckLine,
	RiPlugLine,
	RiSearchLine,
} from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
import { useOptionalCardStack } from '../stack/stack-context';
import type { CardInjectedProps } from '../stack/stack.types';

import { DEFAULT_INTEGRATIONS } from './default-integrations';
import {
	GoogleFontsIntegrationCard,
	type GoogleFontsIntegrationCardProps,
} from './google-fonts-integration-card';
import { IntegrationConfigCard, type IntegrationConfigCardProps } from './integration-config-card';
import { IntegrationIconBadge } from './integration-icons';
import type { GoogleFontsValue, IntegrationProvider } from './types';

export interface IntegrationsCatalogCardProps extends Pick<IntegrationConfigCardProps, 'onConnect' | 'onDisconnect'> {
	providers?: readonly IntegrationProvider[];
	connectedIds?: readonly string[];
	card?: CardInjectedProps['card'];
	onConfigure?: (provider: IntegrationProvider) => void;
	googleFonts?: Omit<GoogleFontsIntegrationCardProps, 'compactHeader' | 'provider'>;
}

function StackedIntegrationConfigCard({ card, ...props }: IntegrationConfigCardProps & CardInjectedProps) {
	return <IntegrationConfigCard {...props} compactHeader onComplete={card.close} />;
}

function StackedGoogleFontsCard({ card: _card, ...props }: GoogleFontsIntegrationCardProps & CardInjectedProps) {
	return <GoogleFontsIntegrationCard {...props} compactHeader />;
}

const emptyConnectedIds: readonly string[] = [];
const INITIAL_VISIBLE_COUNT = 40;
const VISIBLE_STEP = 40;

type IndexedProvider = {
	provider: IntegrationProvider;
	haystack: string;
};

type IntegrationListProps = IntegrationsCatalogCardProps & {
	connectedOnly?: boolean;
};

function IntegrationList({
	providers = DEFAULT_INTEGRATIONS,
	connectedIds = emptyConnectedIds,
	card,
	onConnect,
	onDisconnect,
	onConfigure,
	googleFonts,
	connectedOnly = false,
}: IntegrationListProps) {
	const [search, setSearch] = useState('');
	const deferredSearch = useDeferredValue(search);
	const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
	const sentinelRef = useRef<HTMLDivElement>(null);
	const headingId = useId();

	const connected = useMemo(() => new Set(connectedIds), [connectedIds]);

	const indexedProviders = useMemo<readonly IndexedProvider[]>(
		() =>
			providers.map((provider) => ({
				provider,
				haystack: `${provider.name}\0${provider.description}\0${provider.category ?? ''}\0${provider.id}`.toLowerCase(),
			})),
		[providers],
	);

	const baseList = useMemo(
		() => (connectedOnly ? indexedProviders.filter((entry) => connected.has(entry.provider.id)) : indexedProviders),
		[connectedOnly, indexedProviders, connected],
	);

	const showSearch = !connectedOnly || baseList.length >= 5;
	const query = showSearch ? deferredSearch.trim().toLowerCase() : '';

	const matches = useMemo(
		() =>
			query === ''
				? baseList.map((entry) => entry.provider)
				: baseList.filter((entry) => entry.haystack.includes(query)).map((entry) => entry.provider),
		[baseList, query],
	);

	// Reset scroll window when the query changes so filtered results start cleanly at the top.
	useEffect(() => {
		setVisibleCount(INITIAL_VISIBLE_COUNT);
	}, [query, connectedOnly]);

	const hasMore = matches.length > visibleCount;

	useEffect(() => {
		if (!hasMore || typeof IntersectionObserver === 'undefined') return;
		const node = sentinelRef.current;
		if (!node) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setVisibleCount((current) => Math.min(matches.length, current + VISIBLE_STEP));
				}
			},
			{ rootMargin: '300px 0px' },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [hasMore, matches.length]);

	const visibleMatches = useMemo(
		() => (hasMore ? matches.slice(0, visibleCount) : matches),
		[matches, hasMore, visibleCount],
	);

	const groups = useMemo(() => {
		const map = new Map<string, IntegrationProvider[]>();
		for (const provider of visibleMatches) {
			const category = provider.category || 'Other';
			const group = map.get(category);
			if (group) group.push(provider);
			else map.set(category, [provider]);
		}
		return Array.from(map.entries());
	}, [visibleMatches]);

	function configure(provider: IntegrationProvider) {
		if (onConfigure) {
			onConfigure(provider);
		} else if (card) {
			if (provider.id === 'google-fonts') {
				card.push({
					id: `integration-${provider.id}`,
					title: provider.name,
					description: 'Free fonts library',
					icon: <IntegrationIconBadge provider={provider} bare />,
					headerSize: 'lg',
					Component: StackedGoogleFontsCard,
					props: {
						provider,
						...googleFonts,
					},
				});
				return;
			}
			card.push({
				id: `integration-${provider.id}`,
				title: provider.name,
				description: provider.category ?? (connected.has(provider.id) ? 'Connected service' : 'Connect integration'),
				icon: <IntegrationIconBadge provider={provider} bare />,
				headerSize: 'lg',
				Component: StackedIntegrationConfigCard,
				props: {
					provider,
					connected: connected.has(provider.id),
					onConnect,
					onDisconnect,
				},
			});
		}
	}

	return (
		<>
			{showSearch && (
				<div className="relative">
					<RiSearchLine aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 z-1 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="search"
						size="lg"
						aria-label={connectedOnly ? 'Search connected integrations' : 'Search integrations'}
						placeholder="Search integrations"
						value={search}
						onChange={(event) => setSearch(event.currentTarget.value)}
						className="[&_input]:ps-9"
					/>
				</div>
			)}
			<div className={`flex items-center justify-between gap-2 ${showSearch ? 'mt-5' : 'mt-1'}`}>
				<h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
					{connectedOnly ? 'Connected services' : 'Integration catalog'}
				</h3>
				<span className="text-xs tabular-nums text-muted-foreground">
					{matches.length} {matches.length === 1 ? 'service' : 'services'}
				</span>
			</div>
			{groups.length > 0 ? (
				<div className="mt-3 grid gap-4">
					{groups.map(([category, group], index) => (
						<div key={category}>
							<h4 className="mb-1.5 text-xs font-medium text-muted-foreground" id={`${headingId}-${index}`}>{category}</h4>
							<ul aria-labelledby={`${headingId}-${index}`} className="divide-y overflow-hidden rounded-xl border">
								{group.map((provider) => {
									const isConnected = connected.has(provider.id);
									return (
										<li key={provider.id}>
											<Button
												variant="ghost"
												static
												className="h-auto w-full min-w-0 justify-start gap-3 rounded-none border-0 px-2.5 py-2.5 text-start before:rounded-none focus-visible:ring-inset"
												aria-label={`${isConnected ? 'Manage' : 'Add'} ${provider.name}`}
												disabled={!card && !onConfigure}
												onClick={() => configure(provider)}
											>
												<IntegrationIconBadge provider={provider} />
												<span className="grid min-w-0 flex-1">
													<span className="truncate font-semibold">{provider.name}</span>
													<span className="truncate text-xs text-muted-foreground" title={provider.description}>{provider.description}</span>
												</span>
												<span aria-hidden="true" className="me-1 inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs text-muted-foreground">
													{isConnected ? <><RiCheckLine /> Connected</> : <RiAddLine />}
												</span>
											</Button>
										</li>
									);
								})}
							</ul>
						</div>
					))}
					{hasMore && (
						<div ref={sentinelRef} className="flex justify-center pt-1">
							<Button
								variant="outline"
								size="sm"
								onClick={() => setVisibleCount((current) => Math.min(matches.length, current + VISIBLE_STEP))}
							>
								Show more ({matches.length - visibleCount} remaining)
							</Button>
						</div>
					)}
				</div>
			) : (
				<div role="status" className="mt-3 grid justify-items-center gap-2 rounded-xl border border-dashed p-8 text-center">
					<RiPlugLine aria-hidden="true" className="size-6 text-muted-foreground" />
					<p className="text-sm font-semibold">{query ? 'No matching integrations' : connectedOnly ? 'No connected integrations yet' : 'No integrations available'}</p>
					<p className="max-w-[260px] text-sm text-muted-foreground">
						{query
							? 'Try a different search.'
							: connectedOnly
								? 'Connect a service from Integrations to manage it here.'
								: 'Services will appear here when available.'}
					</p>
				</div>
			)}
		</>
	);
}

function MyIntegrationsCard({ card, ...props }: IntegrationsCatalogCardProps & CardInjectedProps) {
	return (
		<div className="px-4 py-5">
			<IntegrationList {...props} card={card} connectedOnly />
		</div>
	);
}

export function IntegrationsCatalogCard({
	providers = DEFAULT_INTEGRATIONS,
	connectedIds = emptyConnectedIds,
	card,
	onConnect,
	onDisconnect,
	onConfigure,
	googleFonts,
}: IntegrationsCatalogCardProps) {
	const [showingMine, setShowingMine] = useState(false);
	const [uncontrolledGoogleFonts, setUncontrolledGoogleFonts] = useState<GoogleFontsValue>(
		() => googleFonts?.defaultValue ?? { enabled: true, fonts: [] },
	);
	const isGoogleFontsControlled = googleFonts?.value !== undefined;
	const googleFontsValue = isGoogleFontsControlled ? googleFonts.value : uncontrolledGoogleFonts;
	const externalOnGoogleFontsChange = googleFonts?.onChange;
	const handleGoogleFontsChange = useCallback(
		(next: GoogleFontsValue) => {
			if (!isGoogleFontsControlled) {
				setUncontrolledGoogleFonts(next);
			}
			externalOnGoogleFontsChange?.(next);
		},
		[isGoogleFontsControlled, externalOnGoogleFontsChange],
	);
	const googleFontsStylesheetKey = googleFonts?.stylesheetKey;
	const googleFontsDefaultValue = googleFonts?.defaultValue;
	const resolvedGoogleFonts = useMemo<IntegrationsCatalogCardProps['googleFonts']>(
		() => ({
			defaultValue: googleFontsDefaultValue,
			stylesheetKey: googleFontsStylesheetKey,
			value: googleFontsValue,
			onChange: handleGoogleFontsChange,
		}),
		[googleFontsDefaultValue, googleFontsStylesheetKey, googleFontsValue, handleGoogleFontsChange],
	);
	const stack = useOptionalCardStack();
	const mineCardId = card ? `${card.id}-mine` : undefined;
	const googleFontsCardId = 'integration-google-fonts';
	const connectedCount = useMemo(
		() => providers.filter((provider) => connectedIds.includes(provider.id)).length,
		[providers, connectedIds],
	);

	useEffect(() => {
		if (mineCardId && stack?.has(mineCardId)) {
			stack.updateProps<IntegrationsCatalogCardProps>(mineCardId, {
				providers,
				connectedIds,
				onConnect,
				onDisconnect,
				onConfigure,
				googleFonts: resolvedGoogleFonts,
			});
		}
	}, [mineCardId, stack, providers, connectedIds, onConnect, onDisconnect, onConfigure, resolvedGoogleFonts]);

	useEffect(() => {
		if (resolvedGoogleFonts && stack?.has(googleFontsCardId)) {
			stack.updateProps<GoogleFontsIntegrationCardProps>(googleFontsCardId, {
				...resolvedGoogleFonts,
			});
		}
	}, [stack, resolvedGoogleFonts]);

	function openMyIntegrations() {
		if (!card) {
			setShowingMine(true);
			return;
		}
		card.push({
			id: mineCardId,
			title: 'My integrations',
			description: 'Connected services for this workspace',
			icon: <RiPlugLine className="size-5" />,
			headerSize: 'lg',
			Component: MyIntegrationsCard,
			props: { providers, connectedIds, onConnect, onDisconnect, onConfigure, googleFonts: resolvedGoogleFonts },
		});
	}

	if (!card && showingMine) {
		return (
			<div className="space-y-4 px-4 py-5">
				<Button variant="ghost" size="sm" className="-ms-2" onClick={() => setShowingMine(false)}>
					<RiArrowLeftLine aria-hidden="true" /> Back to all integrations
				</Button>
				<IntegrationList
					{...{ providers, connectedIds, card, onConnect, onDisconnect, onConfigure, googleFonts: resolvedGoogleFonts }}
					connectedOnly
				/>
			</div>
		);
	}

	return (
		<div className="space-y-4 px-4 py-5">
			<Button
				variant="outline"
				size="lg"
				aria-label="My integrations"
				className="h-11 w-full justify-between rounded-xl border-border/80 bg-card px-3.5 text-foreground shadow-2xs hover:bg-muted/60"
				onClick={openMyIntegrations}
			>
				<span className="inline-flex items-center gap-2.5 text-sm font-medium">
					<RiPlugLine aria-hidden="true" className="size-4 text-muted-foreground" />
					My integrations
				</span>
				<span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
					<span className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-foreground">
						{connectedCount}
					</span>
					<RiArrowRightSLine aria-hidden="true" className="size-4" />
				</span>
			</Button>
			<IntegrationList
				{...{ providers, connectedIds, card, onConnect, onDisconnect, onConfigure, googleFonts: resolvedGoogleFonts }}
			/>
		</div>
	);
}
