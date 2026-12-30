'use client';

import {
	createMetaSession,
	getMetaSession,
	type GraphQLExecutor,
	type MetaSession,
	type StorageTransport,
	type TableModelResolver,
} from '@constructive-io/data';
import { QueryClient, QueryClientContext, QueryClientProvider } from '@tanstack/react-query';
import * as React from 'react';

/** Default stale time for `_meta` and resolved `TableModel` queries (5 minutes). */
export const META_STALE_TIME_MS = 5 * 60_000;

/** Shared React Query key factory for `_meta` container hooks. */
export const metaQueryKeys = {
	all: ['constructive-meta'] as const,
	scope: (scopeKey: string) => ['constructive-meta', scopeKey] as const,
	meta: (scopeKey: string) => ['constructive-meta', scopeKey, 'meta'] as const,
	model: (scopeKey: string, table: string) => ['constructive-meta', scopeKey, 'model', table] as const,
	table: (scopeKey: string, table: string) => ['constructive-meta', scopeKey, 'table', table] as const,
	list: (scopeKey: string, table: string, params?: unknown) =>
		['constructive-meta', scopeKey, 'table', table, 'list', params ?? null] as const,
	record: (scopeKey: string, table: string, key: string | number | null | undefined, params?: unknown) =>
		['constructive-meta', scopeKey, 'table', table, 'record', key ?? null, params ?? null] as const,
	options: (scopeKey: string, table: string, params?: unknown) =>
		['constructive-meta', scopeKey, 'table', table, 'options', params ?? null] as const,
};

export interface MetaContextValue {
	readonly session: MetaSession;
	readonly execute: GraphQLExecutor;
	readonly storage?: StorageTransport;
	readonly scopeKey: string;
	readonly onError?: (error: Error) => void;
}

const MetaContext = React.createContext<MetaContextValue | null>(null);

export interface MetaProviderProps {
	/** Shared `MetaSession` to reuse across containers (takes precedence over `execute`). */
	session?: MetaSession;
	/** GraphQL executor for the tenant API. Required when `session` is omitted. */
	execute?: GraphQLExecutor;
	/** Optional pre-built resolver when initializing from `execute`. */
	resolver?: TableModelResolver;
	/** Optional Storage API transport for resolving image/avatar URLs. */
	storage?: StorageTransport;
	/** Optional cache scope key (e.g. database/tenant id) to isolate React Query entries. */
	scopeKey?: string;
	/** Reuses the host's QueryClient. Without one, reuses an enclosing QueryClientProvider or creates its own. */
	queryClient?: QueryClient;
	/** Default error callback shared by `_meta` container hooks and adapters below. */
	onError?: (error: Error) => void;
	children: React.ReactNode;
}

function createDefaultQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				retry: 1,
				refetchOnWindowFocus: false,
			},
		},
	});
}

/**
 * Provides one shared `MetaSession`, Storage transport, error handler, and
 * React Query cache to all `_meta` container components and hooks underneath.
 */
export function MetaProvider({
	session: providedSession,
	execute,
	resolver,
	storage,
	scopeKey = 'default',
	queryClient,
	onError,
	children,
}: MetaProviderProps) {
	const outerClient = React.useContext(QueryClientContext);
	const [ownClient] = React.useState(() => (queryClient || outerClient ? null : createDefaultQueryClient()));

	const session = React.useMemo<MetaSession>(() => {
		if (providedSession) return providedSession;
		if (!execute) {
			throw new Error('<MetaProvider> requires either a `session` or an `execute` prop.');
		}
		return resolver ? createMetaSession(execute, { resolver }) : getMetaSession(execute);
	}, [providedSession, execute, resolver]);

	const value = React.useMemo<MetaContextValue>(
		() => ({
			session,
			execute: session.execute,
			storage,
			scopeKey,
			onError,
		}),
		[session, storage, scopeKey, onError],
	);

	const content = <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
	const client = queryClient ?? ownClient;
	return client ? <QueryClientProvider client={client}>{content}</QueryClientProvider> : content;
}

/** Read the enclosing `<MetaProvider>` context; throws when none is mounted. */
export function useMetaContext(): MetaContextValue {
	const context = React.useContext(MetaContext);
	if (!context) {
		throw new Error('Meta container hooks must render inside <MetaProvider> (or receive an explicit `session`).');
	}
	return context;
}

/** Read the enclosing `<MetaProvider>` context, or `null` when rendered standalone. */
export function useOptionalMetaContext(): MetaContextValue | null {
	return React.useContext(MetaContext);
}

/** Resolve the active `MetaSession` from an explicit override or `<MetaProvider>`. */
export function useMetaSession(override?: MetaSession): MetaSession {
	const context = useOptionalMetaContext();
	if (override) return override;
	if (context) return context.session;
	throw new Error('Meta container hooks require a `session` prop or an enclosing <MetaProvider>.');
}
