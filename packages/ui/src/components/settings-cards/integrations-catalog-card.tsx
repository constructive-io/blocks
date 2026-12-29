'use client';

import { useEffect, useId, useState } from 'react';
import { RiAddLine, RiCheckLine, RiPlugLine, RiSearchLine } from '@remixicon/react';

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

type IntegrationListProps = IntegrationsCatalogCardProps & { connectedOnly?: boolean };

function IntegrationList({
	providers = DEFAULT_INTEGRATIONS,
	connectedIds = emptyConnectedIds,
	card,
	onConnect,
	onDisconnect,
	onConfigure,
	connectedOnly = false,
}: IntegrationListProps) {
	const [search, setSearch] = useState('');
	const headingId = useId();
	const connected = new Set(connectedIds);
	const query = search.trim().toLowerCase();
	const matches = providers.filter((provider) =>
		(!connectedOnly || connected.has(provider.id)) &&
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
			<div className="relative mt-4">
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
			<div className="mt-6 flex items-center justify-between gap-2">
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
				<div role="status" className="mt-2 grid justify-items-center gap-2 rounded-xl border border-dashed p-8 text-center">
					<RiPlugLine aria-hidden="true" className="size-6 text-muted-foreground" />
					<p className="text-sm font-semibold">{query ? 'No matching integrations' : connectedOnly ? 'No connected integrations yet' : 'No integrations available'}</p>
					<p className="text-sm text-muted-foreground">{query ? 'Try a different search.' : connectedOnly ? 'Choose a service under Add Integrations to get started.' : 'Services will appear here when available.'}</p>
				</div>
			)}
		</>
	);
}

function ConnectedIntegrationsCard({ card, ...props }: IntegrationsCatalogCardProps & CardInjectedProps) {
	return (
		<div className="px-4 py-5">
			<Button variant="outline" onClick={card.close}><RiAddLine aria-hidden="true" /> Add New</Button>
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
}: IntegrationsCatalogCardProps) {
	const [connectedOnly, setConnectedOnly] = useState(false);
	const stack = useOptionalCardStack();
	const myIntegrationsId = card ? `${card.id}-connected` : undefined;
	const connectedCount = providers.filter((provider) => connectedIds.includes(provider.id)).length;

	useEffect(() => {
		if (myIntegrationsId && stack?.has(myIntegrationsId)) {
			stack.updateProps<IntegrationsCatalogCardProps>(myIntegrationsId, { providers, connectedIds, onConnect, onDisconnect, onConfigure });
		}
	}, [myIntegrationsId, stack, providers, connectedIds, onConnect, onDisconnect, onConfigure]);

	return (
		<div className="px-4 py-5">
			<div className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1" role="group" aria-label="Integration view">
				<Button
					variant={connectedOnly ? 'ghost' : 'outline'}
					size="lg"
					wrap
					aria-pressed={!connectedOnly}
					className="min-w-0 rounded-lg"
					onClick={() => card && stack ? stack.popTo(card.id) : setConnectedOnly(false)}
				>
					Add Integrations
				</Button>
				<Button
					variant={connectedOnly ? 'outline' : 'ghost'}
					size="lg"
					wrap
					aria-pressed={card ? undefined : connectedOnly}
					aria-label={`My Integrations (${connectedCount})`}
					className="min-w-0 rounded-lg"
					onClick={() => {
						if (!card) {
							setConnectedOnly(true);
							return;
						}
						card.push({
							id: myIntegrationsId,
							title: 'My Integrations',
							headerSize: 'lg',
							Component: ConnectedIntegrationsCard,
							props: { providers, connectedIds, onConnect, onDisconnect, onConfigure },
						});
					}}
				>
					My Integrations <span className="rounded-md bg-muted px-1.5 text-xs text-muted-foreground">{connectedCount}</span>
				</Button>
			</div>
			<IntegrationList
				{...{ providers, connectedIds, card, onConnect, onDisconnect, onConfigure, connectedOnly }}
			/>
		</div>
	);
}
