'use client';

import { useMemo } from 'react';

import { IntegrationConfigCard, type IntegrationConfigCardProps } from '../components/settings-cards/integration-config-card';
import { IntegrationsCatalogCard, type IntegrationsCatalogCardProps } from '../components/settings-cards/integrations-catalog-card';
import type { IntegrationConfigValues, SettingsActionResult } from '../components/settings-cards/types';

type ConnectionProps = Pick<IntegrationsCatalogCardProps, 'connectedIds' | 'connectedAccounts' | 'initialValuesByProvider'>;
type ActionProps = Pick<IntegrationConfigCardProps, 'onConnect' | 'onOAuthConnect' | 'onDisconnect'>;
type ConfigConnectionProps = Pick<IntegrationConfigCardProps, 'connected' | 'connectedAccount' | 'initialValues'>;

export type IntegrationConnectionsResult =
	| { status: 'loading' }
	| { status: 'error'; error: Error }
	| ({ status: 'ready' } & ConnectionProps);

export interface IntegrationContainerAdapter {
	/** The host owns fetching, scope, and updating or invalidating these values after mutations. */
	useConnections: () => IntegrationConnectionsResult;
	connect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	oauthConnect?: (providerId: string, options: { scopes: readonly string[] }) => SettingsActionResult;
	disconnect?: (providerId: string) => SettingsActionResult;
	onNotice?: (message: string) => void;
	/** Notifies the host of mutation failures; the presentation card also displays the error. */
	onError?: (error: Error) => void;
}

export type IntegrationContainerBindings =
	| Exclude<IntegrationConnectionsResult, { status: 'ready' }>
	| {
		status: 'ready';
		catalogProps: ConnectionProps & ActionProps;
		configProps: (providerId: string) => ConfigConnectionProps & ActionProps;
	};

export function createIntegrationContainerBindings(
	adapter: IntegrationContainerAdapter,
	connections: IntegrationConnectionsResult,
): IntegrationContainerBindings {
	if (connections.status !== 'ready') return connections;

	async function mutate(action: () => SettingsActionResult, notice: string) {
		try {
			await action();
		} catch (cause) {
			const error = cause instanceof Error ? cause : new Error(String(cause));
			adapter.onError?.(error);
			throw error;
		}
		adapter.onNotice?.(notice);
	}

	const actions: ActionProps = {
		onConnect: adapter.connect && ((id, values) =>
			mutate(() => adapter.connect?.(id, values), 'Integration saved.')),
		onOAuthConnect: adapter.oauthConnect && ((id, options) =>
			mutate(() => adapter.oauthConnect?.(id, options), 'Integration authorization requested.')),
		onDisconnect: adapter.disconnect && ((id) =>
			mutate(() => adapter.disconnect?.(id), 'Integration disconnected.')),
	};
	const { connectedIds, connectedAccounts, initialValuesByProvider } = connections;

	return {
		status: 'ready',
		catalogProps: { connectedIds, connectedAccounts, initialValuesByProvider, ...actions },
		configProps: (id) => ({
			connected: connectedIds?.includes(id) ?? false,
			connectedAccount: connectedAccounts?.[id],
			initialValues: initialValuesByProvider?.[id],
			...actions,
		}),
	};
}

export function useIntegrationContainerBindings(adapter: IntegrationContainerAdapter): IntegrationContainerBindings {
	const connections = adapter.useConnections();
	return useMemo(() => createIntegrationContainerBindings(adapter, connections), [adapter, connections]);
}

export interface ConstructiveIntegrationsCatalogProps extends Omit<IntegrationsCatalogCardProps, keyof ConnectionProps | keyof ActionProps> {
	adapter: IntegrationContainerAdapter;
}

export interface ConstructiveIntegrationConfigProps extends Omit<IntegrationConfigCardProps, keyof ConfigConnectionProps | keyof ActionProps> {
	adapter: IntegrationContainerAdapter;
}

function IntegrationConnectionStatus({ result }: { result: Exclude<IntegrationContainerBindings, { status: 'ready' }> }) {
	return result.status === 'loading'
		? <p role="status" className="p-4 text-sm text-muted-foreground">Loading integrations…</p>
		: <p role="alert" className="p-4 text-sm text-destructive">{result.error.message || 'Could not load integrations.'}</p>;
}

export function ConstructiveIntegrationsCatalog({ adapter, ...props }: ConstructiveIntegrationsCatalogProps) {
	const bindings = useIntegrationContainerBindings(adapter);
	if (bindings.status !== 'ready') return <IntegrationConnectionStatus result={bindings} />;
	return <IntegrationsCatalogCard {...props} {...bindings.catalogProps} />;
}

export function ConstructiveIntegrationConfig({ adapter, ...props }: ConstructiveIntegrationConfigProps) {
	const bindings = useIntegrationContainerBindings(adapter);
	if (bindings.status !== 'ready') return <IntegrationConnectionStatus result={bindings} />;
	return <IntegrationConfigCard {...props} {...bindings.configProps(props.provider.id)} />;
}
