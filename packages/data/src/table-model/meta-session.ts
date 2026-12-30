import { META_CONTRACT_VERSION } from '../meta-query';
import type { MetaQuery, MetaschemaTable } from '../meta-query.types';
import { emptyMetaCapabilities, loadMeta, type LoadedMeta } from './meta-capabilities';
import { createTableModelResolver, type ResolveTableModelOptions, type TableModelResolver } from './resolver';
import type { GraphQLExecutor } from './schema-introspection';
import { findTableByRef, metaTablesOf, tableKeyOf } from './table-key';
import type { DisplayFieldOverrides, TableKey, TableModel } from './types';

export interface CreateMetaSessionOptions {
	/** Reuse an existing resolver instead of loading `_meta` on first use. */
	resolver?: TableModelResolver;
	/** Pre-loaded `_meta` response (or `LoadedMeta` from `loadMeta`) to seed the session. */
	meta?: LoadedMeta | MetaQuery;
	/** Default host overrides for display field resolution. */
	displayOverrides?: DisplayFieldOverrides;
}

/**
 * Shared `_meta` and `TableModel` session for one GraphQL executor.
 *
 * Loads `_meta` at most once (coalescing concurrent callers and clearing
 * transient failures so subsequent calls can retry), caches the
 * `TableModelResolver`, and memoizes resolved `TableModel`s by table key.
 */
export interface MetaSession {
	readonly execute: GraphQLExecutor;
	/** Load `_meta` (cached after the first successful call). */
	loadMeta(): Promise<LoadedMeta>;
	/** Return the shared `TableModelResolver`. */
	resolver(): Promise<TableModelResolver>;
	/** Return all `_meta` tables known to this session. */
	tables(): Promise<readonly MetaschemaTable[]>;
	/** Find one `_meta` table by SQL name, list field name, type name, or `schema.Type` key. */
	table(ref: string): Promise<MetaschemaTable>;
	/** Resolve and cache a `TableModel` by any table reference. */
	model(ref: string, options?: ResolveTableModelOptions): Promise<TableModel>;
	/** Drop cached `_meta`, resolver, and resolved models (e.g. after a schema change). */
	invalidate(): void;
}

function isLoadedMeta(value: LoadedMeta | MetaQuery): value is LoadedMeta {
	return 'meta' in value && 'capabilities' in value;
}

function normalizeLoadedMeta(value: LoadedMeta | MetaQuery): LoadedMeta {
	if (isLoadedMeta(value)) return value;
	return {
		meta: value,
		capabilities: emptyMetaCapabilities(),
		compatibility: {
			contractVersion: META_CONTRACT_VERSION,
			status: 'compatible',
			missing: [],
		},
	};
}

/** Create a dedicated `MetaSession` for an executor. */
export function createMetaSession(
	execute: GraphQLExecutor,
	options: CreateMetaSessionOptions = {},
): MetaSession {
	let metaPromise: Promise<LoadedMeta> | null = options.meta
		? Promise.resolve(normalizeLoadedMeta(options.meta))
		: null;
	let resolverPromise: Promise<TableModelResolver> | null = options.resolver
		? Promise.resolve(options.resolver)
		: options.meta
			? Promise.resolve(createTableModelResolver(normalizeLoadedMeta(options.meta).meta))
			: null;
	const modelPromises = new Map<TableKey, Promise<TableModel>>();

	function loadSessionMeta(): Promise<LoadedMeta> {
		if (!metaPromise) {
			const pending = loadMeta(execute).catch((error: unknown) => {
				if (metaPromise === pending) metaPromise = null;
				throw error;
			});
			metaPromise = pending;
		}
		return metaPromise;
	}

	function loadResolver(): Promise<TableModelResolver> {
		if (!resolverPromise) {
			const pending = loadSessionMeta()
				.then(({ meta }) => createTableModelResolver(metaTablesOf(meta)))
				.catch((error: unknown) => {
					if (resolverPromise === pending) resolverPromise = null;
					throw error;
				});
			resolverPromise = pending;
		}
		return resolverPromise;
	}

	async function loadTables(): Promise<readonly MetaschemaTable[]> {
		const resolver = await loadResolver();
		return resolver.tables;
	}

	async function findTable(ref: string): Promise<MetaschemaTable> {
		const tables = await loadTables();
		return findTableByRef(tables, ref);
	}

	async function loadModel(ref: string, resolveOptions?: ResolveTableModelOptions): Promise<TableModel> {
		const resolver = await loadResolver();
		const table = findTableByRef(resolver.tables, ref);
		const key = tableKeyOf(table);
		const hasCustomOverrides =
			resolveOptions?.displayOverrides !== undefined &&
			resolveOptions.displayOverrides !== options.displayOverrides;

		if (hasCustomOverrides) {
			return resolver.resolve(execute, key, resolveOptions);
		}

		let cached = modelPromises.get(key);
		if (!cached) {
			const mergedOptions: ResolveTableModelOptions | undefined =
				options.displayOverrides !== undefined
					? { displayOverrides: options.displayOverrides }
					: undefined;
			const pending = resolver.resolve(execute, key, mergedOptions).catch((error: unknown) => {
				if (modelPromises.get(key) === pending) modelPromises.delete(key);
				throw error;
			});
			modelPromises.set(key, pending);
			cached = pending;
		}
		return cached;
	}

	return {
		execute,
		loadMeta: loadSessionMeta,
		resolver: loadResolver,
		tables: loadTables,
		table: findTable,
		model: loadModel,
		invalidate() {
			metaPromise = null;
			resolverPromise = null;
			modelPromises.clear();
		},
	};
}

const sharedSessions = new WeakMap<GraphQLExecutor, MetaSession>();

/**
 * Return the shared `MetaSession` for an executor, creating one on first access.
 * Multiple containers or adapters that share the same `execute` function reuse
 * one `_meta` load and one `TableModelResolver`.
 */
export function getMetaSession(execute: GraphQLExecutor): MetaSession {
	let session = sharedSessions.get(execute);
	if (!session) {
		session = createMetaSession(execute);
		sharedSessions.set(execute, session);
	}
	return session;
}
