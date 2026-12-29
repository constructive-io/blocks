'use client';

import {
	admin as adminSdk,
	api as apiSdk,
	auth as authSdk,
	modules as modulesSdk,
} from '@constructive-io/react';
import { useMemo, useState } from 'react';

import { SchemaBuilder } from '../components/schema-builder';
import {
	DEFAULT_SCHEMA_BUILDER_PREFERENCES,
	type SchemaBuilderColorMode,
	type SchemaBuilderPreferences,
	type SchemaBuilderProps,
} from '../types';
import {
	type ConstructiveSchemaBuilderClients,
	createConstructiveSchemaBuilderAdapter,
} from './create-constructive-schema-builder-adapter';

export interface ConstructiveSchemaBuilderProps
	extends Omit<
		SchemaBuilderProps,
		| 'adapter'
		| 'colorMode'
		| 'preferences'
		| 'onPreferencesChange'
		| 'activeTab'
		| 'onActiveTabChange'
	> {
	/**
	 * Explicit typed ORM clients. When omitted, each domain client is resolved from
	 * its matching `@constructive-io/react` `ConstructiveClientProvider` context.
	 */
	clients?: Partial<ConstructiveSchemaBuilderClients>;
	colorMode?: SchemaBuilderColorMode;
	preferences?: SchemaBuilderPreferences;
	defaultPreferences?: SchemaBuilderPreferences;
	onPreferencesChange?: (preferences: SchemaBuilderPreferences) => void;
	activeTab?: string;
	defaultActiveTab?: string;
	onActiveTabChange?: (tabId: string) => void;
}

const CONSTRUCTIVE_SCHEMA_NAMES = ['app_public', 'public'] as const;
export const CONSTRUCTIVE_PGPM_DOMAINS = ['email', 'url', 'image', 'upload'] as const;

function useOptionalClient<TClient>(useClientHook: () => TClient): TClient | undefined {
	try {
		return useClientHook();
	} catch {
		return undefined;
	}
}

/**
 * Plug-and-play Schema Builder container wired to `@constructive-io/react`.
 *
 * Reads `api`, `modules`, and optional `auth` / `admin` ORM clients from their
 * `ConstructiveClientProvider` contexts (or from `clients`), builds the typed
 * `SchemaBuilderAdapter`, and renders the pure `SchemaBuilder` component.
 */
export function ConstructiveSchemaBuilder({
	clients,
	scope,
	colorMode = 'light',
	preferences: controlledPreferences,
	defaultPreferences,
	onPreferencesChange,
	activeTab: controlledActiveTab,
	defaultActiveTab = 'editor',
	onActiveTabChange,
	...rest
}: ConstructiveSchemaBuilderProps) {
	const contextApi = useOptionalClient(apiSdk.useConstructiveClient);
	const contextModules = useOptionalClient(modulesSdk.useConstructiveClient);
	const contextAuth = useOptionalClient(authSdk.useConstructiveClient);
	const contextAdmin = useOptionalClient(adminSdk.useConstructiveClient);

	const apiClient = clients?.api ?? contextApi;
	const modulesClient = clients?.modules ?? contextModules;
	const authClient = clients?.auth ?? contextAuth;
	const adminClient = clients?.admin ?? contextAdmin;

	if (!apiClient) {
		throw new Error(
			'ConstructiveSchemaBuilder requires an `api` ORM client via <api.ConstructiveClientProvider> or the `clients.api` prop.',
		);
	}
	if (!modulesClient) {
		throw new Error(
			'ConstructiveSchemaBuilder requires a `modules` ORM client via <modules.ConstructiveClientProvider> or the `clients.modules` prop.',
		);
	}

	const adapter = useMemo(
		() =>
			createConstructiveSchemaBuilderAdapter({
				api: apiClient,
				modules: modulesClient,
				auth: authClient,
				admin: adminClient,
			}),
		[apiClient, modulesClient, authClient, adminClient],
	);

	const [internalPreferences, setInternalPreferences] = useState<SchemaBuilderPreferences>(
		() => defaultPreferences ?? DEFAULT_SCHEMA_BUILDER_PREFERENCES,
	);
	const [internalActiveTab, setInternalActiveTab] = useState<string>(defaultActiveTab);

	const preferences = controlledPreferences ?? internalPreferences;
	const activeTab = controlledActiveTab ?? internalActiveTab;
	const boundScope = useMemo(() => ({
		...scope,
		preferredSchemaNames: scope.preferredSchemaNames ?? CONSTRUCTIVE_SCHEMA_NAMES,
		domainTypes: scope.domainTypes ?? CONSTRUCTIVE_PGPM_DOMAINS,
	}), [scope]);

	const handlePreferencesChange = (next: SchemaBuilderPreferences) => {
		if (controlledPreferences === undefined) {
			setInternalPreferences(next);
		}
		onPreferencesChange?.(next);
	};

	const handleActiveTabChange = (nextTab: string) => {
		if (controlledActiveTab === undefined) {
			setInternalActiveTab(nextTab);
		}
		onActiveTabChange?.(nextTab);
	};

	return (
		<SchemaBuilder
			{...rest}
			scope={boundScope}
			adapter={adapter}
			colorMode={colorMode}
			preferences={preferences}
			onPreferencesChange={handlePreferencesChange}
			activeTab={activeTab}
			onActiveTabChange={handleActiveTabChange}
		/>
	);
}
