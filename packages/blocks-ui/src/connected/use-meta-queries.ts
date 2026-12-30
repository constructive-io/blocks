'use client';

import {
	findMetaRecord,
	listMetaPage,
	type DisplayRolePreset,
	type MetaFindByKeysOptions,
	type MetaFindRecordResult,
	type MetaListPageOptions,
	type MetaListPageResult,
	type MetaSession,
	type StorageTransport,
	type TableModel,
} from '@constructive-io/data';
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import * as React from 'react';

import { toError } from './avatar-ref';
import {
	createMetaOptionsAdapter,
	type MetaOptionFieldMapping,
	type MetaOptionsPageResult,
} from './meta-adapter';
import {
	META_STALE_TIME_MS,
	metaQueryKeys,
	useMetaSession,
	useOptionalMetaContext,
} from './meta-provider';

const instanceTokens = new WeakMap<object, number>();
let nextInstanceToken = 1;

function instanceToken(value: object | undefined): number {
	if (!value) return 0;
	let token = instanceTokens.get(value);
	if (token === undefined) {
		token = nextInstanceToken++;
		instanceTokens.set(value, token);
	}
	return token;
}

function resolveCacheScope(scopeKey: string, session: MetaSession, storage?: StorageTransport): string {
	const sessionPart = `s${instanceToken(session)}`;
	const storagePart = storage ? `:st${instanceToken(storage)}` : '';
	return `${scopeKey}:${sessionPart}${storagePart}`;
}

export interface UseMetaQueryBaseOptions {
	/** Explicit `MetaSession` override when calling outside `<MetaProvider>`. */
	session?: MetaSession;
	/** Cache scope key override (defaults to `<MetaProvider scopeKey>` or `'default'`). */
	scopeKey?: string;
	/** Enable or pause the query. Defaults to `true`. */
	enabled?: boolean;
	/** Custom stale time in ms. */
	staleTime?: number;
	/** Called when the query fails. Falls back to `<MetaProvider onError>`. */
	onError?: (error: Error) => void;
}

export interface UseMetaModelOptions extends UseMetaQueryBaseOptions {}

/** Resolve and cache a `TableModel` from `_meta` via React Query. */
export function useMetaModel(
	table: string | undefined,
	options: UseMetaModelOptions = {},
): UseQueryResult<TableModel, Error> {
	const context = useOptionalMetaContext();
	const session = useMetaSession(options.session);
	const scopeKey = resolveCacheScope(options.scopeKey ?? context?.scopeKey ?? 'default', session);
	const onError = options.onError ?? context?.onError;

	return useQuery<TableModel, Error>({
		queryKey: metaQueryKeys.model(scopeKey, table ?? ''),
		queryFn: async () => {
			try {
				return await session.model(table!);
			} catch (error) {
				const err = toError(error);
				onError?.(err);
				throw err;
			}
		},
		enabled: Boolean(table) && (options.enabled ?? true),
		staleTime: options.staleTime ?? META_STALE_TIME_MS,
	});
}

export interface UseMetaListOptions extends MetaListPageOptions, UseMetaQueryBaseOptions {
	/** Keep previous page data visible while fetching the next page or search query. Defaults to `true`. */
	keepPrevious?: boolean;
}

/** Paged list query over any `_meta` table with dotted to-one field paths, search, filter, scope, and sort. */
export function useMetaList(
	table: string | undefined,
	options: UseMetaListOptions = {},
): UseQueryResult<MetaListPageResult, Error> {
	const context = useOptionalMetaContext();
	const session = useMetaSession(options.session);
	const scopeKey = resolveCacheScope(options.scopeKey ?? context?.scopeKey ?? 'default', session);
	const onError = options.onError ?? context?.onError;
	const {
		fields,
		search,
		searchFields,
		filter,
		scopeEntityId,
		orderBy,
		defaultSortField,
		first,
		after,
		totalCount,
		pageInfo,
		enabled = true,
		staleTime,
		keepPrevious = true,
	} = options;

	const params = React.useMemo<MetaListPageOptions>(
		() => ({
			fields,
			search,
			searchFields,
			filter,
			scopeEntityId,
			orderBy,
			defaultSortField,
			first,
			after,
			totalCount,
			pageInfo,
		}),
		[fields, search, searchFields, filter, scopeEntityId, orderBy, defaultSortField, first, after, totalCount, pageInfo],
	);

	return useQuery<MetaListPageResult, Error>({
		queryKey: metaQueryKeys.list(scopeKey, table ?? '', params),
		queryFn: async () => {
			try {
				return await listMetaPage(session, table!, params);
			} catch (error) {
				const err = toError(error);
				onError?.(err);
				throw err;
			}
		},
		enabled: Boolean(table) && enabled,
		staleTime,
		placeholderData: keepPrevious ? keepPreviousData : undefined,
	});
}

export interface UseMetaRecordOptions extends MetaFindByKeysOptions, UseMetaQueryBaseOptions {}

/** Single-record lookup query over any `_meta` table by primary key, `id`, or dotted to-one key path. */
export function useMetaRecord(
	table: string | undefined,
	key: string | number | null | undefined,
	options: UseMetaRecordOptions = {},
): UseQueryResult<MetaFindRecordResult, Error> {
	const context = useOptionalMetaContext();
	const session = useMetaSession(options.session);
	const scopeKey = resolveCacheScope(options.scopeKey ?? context?.scopeKey ?? 'default', session);
	const onError = options.onError ?? context?.onError;
	const { keyField, fields, enabled = true, staleTime } = options;

	const hasKey = key !== null && key !== undefined && String(key).trim().length > 0;
	const params = React.useMemo<MetaFindByKeysOptions>(
		() => ({ keyField, fields }),
		[keyField, fields],
	);

	return useQuery<MetaFindRecordResult, Error>({
		queryKey: metaQueryKeys.record(scopeKey, table ?? '', key, params),
		queryFn: async () => {
			try {
				return await findMetaRecord(session, table!, key!, params);
			} catch (error) {
				const err = toError(error);
				onError?.(err);
				throw err;
			}
		},
		enabled: Boolean(table) && hasKey && enabled,
		staleTime,
	});
}

export interface UseMetaOptionsOptions extends UseMetaQueryBaseOptions {
	/** Search query text. */
	search?: string;
	/** Explicit column or dotted to-one path mapping. Omitted roles are inferred from `_meta`. */
	fieldMapping?: MetaOptionFieldMapping;
	/** Display-role preset when inferring label/subtitle/image columns. Defaults to `'default'`. */
	preset?: DisplayRolePreset;
	/** Columns matched by `search`. */
	searchFields?: readonly string[];
	/** Extra columns/paths to select on each row (`option.raw`). */
	selectFields?: readonly string[];
	/** Host `where` filter. */
	filter?: Record<string, unknown>;
	/** Optional entity scope ID when the table exposes `_meta` scope metadata. */
	scopeEntityId?: string | number;
	/** Sort order (PostGraphile enum value or column name). */
	orderBy?: string | readonly string[];
	/** Maximum number of options per page. */
	first?: number;
	/** Relay pagination cursor. */
	after?: string | null;
	/** Storage transport override (defaults to `<MetaProvider storage>`). */
	storage?: StorageTransport;
	/** Thumbnail width in device pixels. Default 96. */
	avatarWidth?: number;
	/** Keep previous options visible while fetching. Defaults to `true`. */
	keepPrevious?: boolean;
}

/**
 * Fetch picker-ready `PickerOption[]` from any `_meta` table with display-role
 * inference, text search, pagination, and Storage API thumbnail resolution.
 */
export function useMetaOptions(
	table: string | undefined,
	options: UseMetaOptionsOptions = {},
): UseQueryResult<MetaOptionsPageResult, Error> {
	const context = useOptionalMetaContext();
	const session = useMetaSession(options.session);
	const storage = options.storage ?? context?.storage;
	const scopeKey = resolveCacheScope(options.scopeKey ?? context?.scopeKey ?? 'default', session, storage);
	const onError = options.onError ?? context?.onError;
	const {
		search = '',
		fieldMapping,
		preset = 'default',
		searchFields,
		selectFields,
		filter,
		scopeEntityId,
		orderBy,
		first,
		after,
		avatarWidth,
		enabled = true,
		staleTime,
		keepPrevious = true,
	} = options;

	const adapter = React.useMemo(
		() =>
			createMetaOptionsAdapter({
				session,
				table,
				fieldMapping,
				preset,
				searchFields,
				scopeEntityId,
				storage,
				avatarWidth,
				onError,
			}),
		[session, table, fieldMapping, preset, searchFields, scopeEntityId, storage, avatarWidth, onError],
	);

	const queryParams = React.useMemo(
		() => ({
			query: search,
			selectFields: selectFields ? [...selectFields] : undefined,
			filter,
			scopeEntityId,
			orderBy: typeof orderBy === 'string' ? orderBy : orderBy ? [...orderBy] : undefined,
			first,
			after,
		}),
		[search, selectFields, filter, scopeEntityId, orderBy, first, after],
	);

	const keyParams = React.useMemo(
		() => ({
			...queryParams,
			fieldMapping,
			preset,
			searchFields,
			avatarWidth,
		}),
		[queryParams, fieldMapping, preset, searchFields, avatarWidth],
	);

	return useQuery<MetaOptionsPageResult, Error>({
		queryKey: metaQueryKeys.options(scopeKey, table ?? '', keyParams),
		queryFn: () => adapter.fetchPage(queryParams),
		enabled: Boolean(table) && enabled,
		staleTime,
		placeholderData: keepPrevious ? keepPreviousData : undefined,
	});
}
