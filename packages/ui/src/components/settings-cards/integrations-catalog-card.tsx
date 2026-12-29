'use client';

import { useEffect, useId, useState } from 'react';
import { RiAddLine, RiArrowLeftLine, RiCheckLine, RiPlugLine, RiSearchLine } from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
import { useOptionalCardStack } from '../stack/stack-context';
import type { CardInjectedProps } from '../stack/stack.types';

import { DEFAULT_INTEGRATIONS } from './default-integrations';
import { IntegrationConfigCard, type IntegrationConfigCardProps } from './integration-config-card';
import { IntegrationIconBadge } from './integration-icons';
import type { IntegrationProvider } from './types';

export interface IntegrationsCatalogCardProps extends Pick<IntegrationConfigCardProps, 'onConnect' | 'onDisconnect'> {
	providers?: readonly IntegrationProvider[];
	connectedIds?: readonly string[];
	card?: CardInjectedProps['card'];
	onConfigure?: (provider: IntegrationProvider) => void;
}

function StackedIntegrationConfigCard({ card, ...props }: IntegrationConfigCardProps & CardInjectedProps) {
	return <IntegrationConfigCard {...props} onComplete={card.close} />;
}

const emptyConnectedIds: readonly string[] = [];

type IntegrationListProps = IntegrationsCatalogCardProps & {
	connectedOnly?: boolean;
	onAddIntegration?: () => void;
};

function IntegrationList({
	providers = DEFAULT_INTEGRATIONS,
	connectedIds = emptyConnectedIds,
	card,
	onConnect,
	onDisconnect,
	onConfigure,
	connectedOnly = false,
	onAddIntegration,
}: IntegrationListProps) {
	const [search, setSearch] = useState('');
	const headingId = useId();
	const connected = new Set(connectedIds);
	const baseList = connectedOnly
		? providers.filter((provider) => connected.has(provider.id))
		: providers;
	const showSearch = !connectedOnly || baseList.length >= 5;
	const query = showSearch ? search.trim().toLowerCase() : '';
	const matches = baseList.filter((provider) =>
		query === '' ||
		[provider.name, provider.description, provider.category].some((text) => text?.toLowerCase().includes(query)),
	);
	const groups = new Map<string, IntegrationProvider[]>();
	for (const provider of matches) {
		const category = provider.category || 'Other';
		const group = groups.get(category);
		if (group) group.push(provider);
		else groups.set(category, [provider]);
	}

	function configure(provider: IntegrationProvider) {
		if (onConfigure) {
			onConfigure(provider);
		} else if (card) {
			card.push({
				id: `integration-${provider.id}`,
				title: `${connected.has(provider.id) ? 'Manage' : 'Connect'} ${provider.name}`,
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
				<span className="text-xs text-muted-foreground">{matches.length} {matches.length === 1 ? 'service' : 'services'}</span>
			</div>
			{groups.size > 0 ? (
				<div className="mt-3 grid gap-4">
					{Array.from(groups, ([category, group], index) => (
						<div key={category}>
							<h4 className="mb-1.5 text-xs font-medium text-muted-foreground" id={`${headingId}-${index}`}>{category}</h4>
							<ul aria-labelledby={`${headingId}-${index}`} className="divide-y rounded-xl border">
								{group.map((provider) => {
									const isConnected = connected.has(provider.id);
									return (
										<li key={provider.id}>
											<Button
												variant="ghost"
												static
												className="h-auto w-full min-w-0 justify-start gap-3 px-1 py-2.5 text-start first:rounded-xl"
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
				</div>
			) : (
				<div role="status" className="mt-3 grid justify-items-center gap-2.5 rounded-xl border border-dashed p-8 text-center">
					<RiPlugLine aria-hidden="true" className="size-6 text-muted-foreground" />
					<p className="text-sm font-semibold">{query ? 'No matching integrations' : connectedOnly ? 'No connected integrations yet' : 'No integrations available'}</p>
					<p className="max-w-[260px] text-sm text-muted-foreground">
						{query
							? 'Try a different search.'
							: connectedOnly
								? 'Connect a service to sync data and authentication with your workspace.'
								: 'Services will appear here when available.'}
					</p>
					{connectedOnly && !query && onAddIntegration && (
						<Button size="sm" className="mt-1" onClick={onAddIntegration}>
							<RiAddLine aria-hidden="true" /> Add integration
						</Button>
					)}
				</div>
			)}
		</>
	);
}

function AddIntegrationCatalogCard({ card, ...props }: IntegrationsCatalogCardProps & CardInjectedProps) {
	return (
		<div className="px-4 py-5">
			<IntegrationList {...props} card={card} />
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
}: IntegrationsCatalogCardProps) {
	const [showingCatalog, setShowingCatalog] = useState(false);
	const stack = useOptionalCardStack();
	const catalogCardId = card ? `${card.id}-catalog` : undefined;
	const connectedCount = providers.filter((provider) => connectedIds.includes(provider.id)).length;

	useEffect(() => {
		if (catalogCardId && stack?.has(catalogCardId)) {
			stack.updateProps<IntegrationsCatalogCardProps>(catalogCardId, {
				providers,
				connectedIds,
				onConnect,
				onDisconnect,
				onConfigure,
			});
		}
	}, [catalogCardId, stack, providers, connectedIds, onConnect, onDisconnect, onConfigure]);

	function openCatalog() {
		if (!card) {
			setShowingCatalog(true);
			return;
		}
		card.push({
			id: catalogCardId,
			title: 'Add integration',
			description: 'Browse and connect available services',
			headerSize: 'lg',
			Component: AddIntegrationCatalogCard,
			props: { providers, connectedIds, onConnect, onDisconnect, onConfigure },
		});
	}

	if (!card && showingCatalog) {
		return (
			<div className="space-y-4 px-4 py-5">
				<Button variant="ghost" size="sm" className="-ms-2" onClick={() => setShowingCatalog(false)}>
					<RiArrowLeftLine aria-hidden="true" /> Back to connected
				</Button>
				<IntegrationList
					{...{ providers, connectedIds, card, onConnect, onDisconnect, onConfigure }}
				/>
			</div>
		);
	}

	return (
		<div className="space-y-5 px-4 py-5">
			{connectedCount > 0 && (
				<Button variant="outline" size="lg" className="w-full" onClick={openCatalog}>
					<RiAddLine aria-hidden="true" /> Add integration
				</Button>
			)}
			<IntegrationList
				{...{ providers, connectedIds, card, onConnect, onDisconnect, onConfigure }}
				connectedOnly
				onAddIntegration={openCatalog}
			/>
		</div>
	);
}
