'use client';

import { useCallback, useMemo, useState } from 'react';
import { DocumentRenderer, type BlockRegistry } from 'blocks-renderer';
import { walkNodes, type UIAction, type UIDocument } from 'blocks-schema';

import type { GoogleFontsIntegrationCardProps } from './google-fonts-integration-card';
import {
	createIntegrationBlockRegistry,
	IntegrationCardContext,
	type IntegrationCardContextValue,
	type IntegrationCustomBlockRegistry,
} from './integration-document-renderer';
import {
	isOAuthDocument,
	prepareDocumentForConnectionState,
	resolveIntegrationDocument,
} from './integration-schemas';
import { useSettingsAction } from './settings-card-parts';
import type {
	IntegrationConfigValue,
	IntegrationConfigValues,
	IntegrationProvider,
	IntegrationWebhookEvent,
	SettingsActionResult,
} from './types';

export interface IntegrationConfigCardProps {
	provider: IntegrationProvider;
	connected?: boolean;
	/** Optional account identifier (email, handle, org) shown on connected OAuth cards. */
	connectedAccount?: string;
	/** Initial field values hydrated into the card's `blocks-schema` document. */
	initialValues?: Record<string, unknown>;
	/** Optional extra blocks or widget overrides layered over the integration document registry. */
	blockRegistry?: BlockRegistry;
	/** Named interactive components resolved by `type: 'Custom'` nodes (`props.block`). */
	customBlocks?: IntegrationCustomBlockRegistry;
	/** Optional Google Fonts state/handlers forwarded when rendering the built-in `google-fonts` custom block. */
	googleFonts?: Omit<GoogleFontsIntegrationCardProps, 'compactHeader' | 'provider'>;
	onConnect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	onOAuthConnect?: (providerId: string, options: { scopes: readonly string[] }) => SettingsActionResult;
	onDisconnect?: (providerId: string) => SettingsActionResult;
	onCancel?: () => void;
	onComplete?: () => void;
	/** Omit the duplicate brand tile and service title when the enclosing StackHeader already displays them. */
	compactHeader?: boolean;
}

function collectWebhookEventDefaults(document: UIDocument): Record<string, readonly string[]> {
	const defaults: Record<string, readonly string[]> = {};
	for (const node of walkNodes(document.page)) {
		if (node.type !== 'WebhookEvents') continue;
		const name = typeof node.props.name === 'string' ? node.props.name : 'events';
		const events = Array.isArray(node.props.events)
			? (node.props.events as IntegrationWebhookEvent[])
			: [];
		defaults[name] = events
			.filter((event) => event.defaultEnabled !== false)
			.map((event) => event.id);
	}
	return defaults;
}

function normalizeSubmittedValues(raw: Record<string, unknown>): IntegrationConfigValues {
	const cleaned: IntegrationConfigValues = {};
	for (const [key, value] of Object.entries(raw)) {
		if (value === undefined || value === null || value === '') continue;
		if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
			cleaned[key] = value;
		} else if (Array.isArray(value)) {
			cleaned[key] = value.filter((item): item is string => typeof item === 'string');
		} else {
			cleaned[key] = String(value) as IntegrationConfigValue;
		}
	}
	return cleaned;
}

export function IntegrationConfigCard({
	provider,
	connected = false,
	connectedAccount,
	initialValues,
	blockRegistry,
	customBlocks,
	googleFonts,
	onConnect,
	onOAuthConnect,
	onDisconnect,
	onCancel,
	onComplete,
	compactHeader = false,
}: IntegrationConfigCardProps) {
	const { pending, error, saved, run } = useSettingsAction();
	const [resetGeneration, setResetGeneration] = useState(0);
	const cancelAction = onCancel ?? onComplete;

	const resolvedDocument = useMemo(() => resolveIntegrationDocument(provider), [provider]);
	const preparedDocument = useMemo(
		() => prepareDocumentForConnectionState(resolvedDocument, connected),
		[resolvedDocument, connected],
	);
	const registry = useMemo(() => createIntegrationBlockRegistry(blockRegistry), [blockRegistry]);

	const isOAuth = useMemo(() => isOAuthDocument(preparedDocument), [preparedDocument]);
	const mergedInitialValues = useMemo(() => {
		if (connected) return initialValues;
		const webhookDefaults = collectWebhookEventDefaults(preparedDocument);
		if (Object.keys(webhookDefaults).length === 0) return initialValues;
		return { ...webhookDefaults, ...initialValues };
	}, [preparedDocument, initialValues, connected]);

	const handleSubmit = useCallback(
		async (values: Record<string, unknown>) => {
			if (!onConnect || pending) return;
			const cleaned = normalizeSubmittedValues(values);
			if (await run(() => onConnect(provider.id, cleaned), 'Could not save the integration.')) {
				setResetGeneration((current) => current + 1);
				onComplete?.();
			}
		},
		[onConnect, pending, provider.id, run, onComplete],
	);

	const handleAction = useCallback(
		async (action: UIAction, event: string) => {
			if (event !== 'oauth-connect') return;
			if (pending) return;
			const rawScopes = action.params?.scopes;
			const scopes = Array.isArray(rawScopes)
				? rawScopes.filter((item): item is string => typeof item === 'string')
				: [];

			const handler = onOAuthConnect
				? () => onOAuthConnect(provider.id, { scopes })
				: onConnect
					? () => onConnect(provider.id, { authType: 'oauth', scopes })
					: undefined;

			if (!handler) return;
			if (await run(handler, `Could not connect ${provider.name}.`)) {
				onComplete?.();
			}
		},
		[pending, onOAuthConnect, onConnect, provider.id, provider.name, run, onComplete],
	);

	const handleDisconnect = useMemo(() => {
		if (!onDisconnect) return undefined;
		return async () => {
			if (await run(() => onDisconnect(provider.id), 'Could not disconnect the integration.')) {
				setResetGeneration((current) => current + 1);
				onComplete?.();
			}
		};
	}, [onDisconnect, provider.id, run, onComplete]);

	const contextValue = useMemo<IntegrationCardContextValue>(
		() => ({
			provider,
			connected,
			connectedAccount,
			compactHeader,
			pending,
			error,
			saved,
			canConnect: isOAuth ? Boolean(onOAuthConnect || onConnect) : Boolean(onConnect),
			onConnect,
			onDisconnect: handleDisconnect,
			onCancel: cancelAction,
			onComplete,
			customBlocks,
			googleFonts,
		}),
		[
			provider,
			connected,
			connectedAccount,
			compactHeader,
			pending,
			error,
			saved,
			isOAuth,
			onConnect,
			onOAuthConnect,
			handleDisconnect,
			cancelAction,
			onComplete,
			customBlocks,
			googleFonts,
		],
	);

	return (
		<IntegrationCardContext.Provider value={contextValue}>
			<DocumentRenderer
				key={`${provider.id}:${connected ? 'connected' : 'disconnected'}:${resetGeneration}`}
				document={preparedDocument}
				registry={registry}
				initialValues={mergedInitialValues}
				onSubmit={handleSubmit}
				onAction={handleAction}
				className="flex min-h-full flex-col"
			/>
		</IntegrationCardContext.Provider>
	);
}
