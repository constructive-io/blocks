'use client';

import { useState } from 'react';
import { RiAddLine, RiCheckLine, RiPlugLine, RiSearchLine } from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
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

export function IntegrationsCatalogCard({
	providers = DEFAULT_INTEGRATIONS,
	connectedIds = [],
	card,
	onConnect,
	onDisconnect,
	onConfigure,
}: IntegrationsCatalogCardProps) {
	const [connectedOnly, setConnectedOnly] = useState(false);
	const [search, setSearch] = useState('');
	const connected = new Set(connectedIds);
	const query = search.trim().toLowerCase();
	const connectedCount = providers.filter((provider) => connected.has(provider.id)).length;
	const matches = providers.filter((provider) =>
		(!connectedOnly || connected.has(provider.id)) &&
		[provider.name, provider.description, provider.category].some((text) => text?.toLowerCase().includes(query)),
	);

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
		<div className="px-5 py-5 sm:px-6">
			<div className="grid grid-cols-2 gap-1 rounded-xl border bg-muted/40 p-1" role="group" aria-label="Integration view">
				<Button
					variant={connectedOnly ? 'ghost' : 'outline'}
					size="lg"
					wrap
					aria-pressed={!connectedOnly}
					className="min-w-0 rounded-lg"
					onClick={() => setConnectedOnly(false)}
				>
					Add Integrations
				</Button>
				<Button
					variant={connectedOnly ? 'outline' : 'ghost'}
					size="lg"
					wrap
					aria-pressed={connectedOnly}
					aria-label={`My Integrations (${connectedCount})`}
					className="min-w-0 rounded-lg"
					onClick={() => setConnectedOnly(true)}
				>
					My Integrations <span className="rounded-md bg-muted px-1.5 text-xs text-muted-foreground">{connectedCount}</span>
				</Button>
			</div>
			<div className="relative mt-4">
				<RiSearchLine aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 z-1 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					type="search"
					size="lg"
					aria-label="Search integrations"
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
			{matches.length > 0 ? (
				<ul className="mt-2 divide-y rounded-xl border">
					{matches.map((provider) => {
						const isConnected = connected.has(provider.id);
						return (
							<li key={provider.id} className="flex min-w-0 items-center gap-3 px-3 py-3 sm:px-4">
								<IntegrationIconBadge provider={provider} />
								<div className="min-w-0 flex-1">
									<p className="truncate text-sm font-semibold">{provider.name}</p>
									<p className="truncate text-xs text-muted-foreground" title={provider.description}>{provider.description}</p>
								</div>
								<Button
									size={isConnected ? 'default' : 'icon-lg'}
									variant={isConnected ? 'secondary' : 'outline'}
									aria-label={`${isConnected ? 'Manage' : 'Add'} ${provider.name}`}
									disabled={!card && !onConfigure}
									onClick={() => configure(provider)}
								>
									{isConnected ? <><RiCheckLine aria-hidden="true" /> Connected</> : <RiAddLine aria-hidden="true" />}
								</Button>
							</li>
						);
					})}
				</ul>
			) : (
				<div role="status" className="mt-2 grid justify-items-center gap-2 rounded-xl border border-dashed p-8 text-center">
					<RiPlugLine aria-hidden="true" className="size-6 text-muted-foreground" />
					<p className="text-sm font-semibold">{query ? 'No matching integrations' : connectedOnly ? 'No connected integrations yet' : 'No integrations available'}</p>
					<p className="text-sm text-muted-foreground">{query ? 'Try a different search.' : connectedOnly ? 'Choose a service under Add Integrations to get started.' : 'Services will appear here when available.'}</p>
				</div>
			)}
		</div>
	);
}
