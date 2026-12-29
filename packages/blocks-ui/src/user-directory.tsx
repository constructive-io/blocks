'use client';

/**
 * Opt-in `UserDirectoryProvider`, connected `UserPicker` container, and
 * `AvatarUploadBlock` for `@constructive-io/blocks-ui`.
 *
 * Keeps `@constructive-io/ui`'s `AvatarPickerField` and `AvatarUploadField`
 * pure and free of data/SDK coupling. When no `UserDirectoryProvider` is
 * mounted and no `fetchUsers` / `searchUsers` adapter is passed, `UserPicker`
 * gracefully falls back to static `options` / `records`.
 */

import * as React from 'react';
import {
	AvatarPickerField,
	AvatarUploadField,
	UserAvatar,
	type AvatarChooseFileHandler,
	type AvatarPickerFieldProps,
	type AvatarUploadHandler,
	type AvatarUploadSize,
	type AvatarUrlResolver,
	type PickerFetchPageHandler,
	type PickerFetchParams,
	type PickerOption,
	type PickerPageInfo,
	type PickerSearchHandler,
	type RelationQueryParams,
	type UserAvatarProps,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, readOptions, textValue, useNodeField } from './field';

export interface UserFieldMapping {
	idField?: string;
	nameField?: string;
	subtitleField?: string;
	avatarField?: string;
	badgeField?: string;
	initialsField?: string;
}

export type ResolvedUserFieldMapping = Required<Pick<UserFieldMapping, 'idField' | 'nameField'>> &
	UserFieldMapping;

export type UserDirectoryItem = PickerOption | Record<string, unknown>;

export interface UserDirectoryFetchParams extends PickerFetchParams {
	/** Source table or directory identifier (e.g. `'users'`, `'org_members'`). */
	table: string;
	fieldMapping: ResolvedUserFieldMapping;
}

export interface UserDirectoryPageResult {
	items: readonly UserDirectoryItem[];
	pageInfo?: PickerPageInfo;
}

export interface UserDirectorySearchContext {
	table: string;
	fieldMapping: ResolvedUserFieldMapping;
	queryParams?: RelationQueryParams;
}

export type UserDirectoryFetchHandler = (
	params: UserDirectoryFetchParams,
) => Promise<UserDirectoryPageResult> | UserDirectoryPageResult;

export type UserDirectorySearchHandler = (
	query: string,
	context: UserDirectorySearchContext,
) => Promise<readonly UserDirectoryItem[]> | readonly UserDirectoryItem[];

export type UserDirectoryResolveByIdsHandler = (
	ids: readonly string[],
	context: UserDirectorySearchContext,
) => Promise<readonly UserDirectoryItem[]> | readonly UserDirectoryItem[];

export type UserAvatarUrlResolver = (
	avatar: string,
	record?: Record<string, unknown>,
) => string | undefined;

export interface UserDirectorySourceConfig {
	/** Default source table name (e.g. `'users'`, `'org_members'`). */
	table?: string;
	/** Column-to-picker field mapping (`idField`, `nameField`, `subtitleField`, `avatarField`). */
	fieldMapping?: UserFieldMapping;
	/** Default Relay cursor-pagination query parameters (`selectFields`, `first`, `filter`, `orderBy`). */
	queryParams?: RelationQueryParams;
	/** Cursor-paginated user fetcher (Relay `first`/`after` + `pageInfo`). */
	fetchUsers?: UserDirectoryFetchHandler;
	/** Simple search-only user fetcher (alternative to cursor-paginated `fetchUsers`). */
	searchUsers?: UserDirectorySearchHandler;
	/** Optional resolver to hydrate pre-selected user IDs before the picker opens. */
	resolveUsersByIds?: UserDirectoryResolveByIdsHandler;
	/** Optional Storage API hook to resolve stored avatar keys/paths into display URLs. */
	resolveAvatarUrl?: UserAvatarUrlResolver;
}

export interface UserDirectoryContextValue extends UserDirectorySourceConfig {
	/** Optional per-source/table overrides keyed by `source` or `table` name (e.g. `{ org_members: ... }`). */
	sources?: Record<string, UserDirectorySourceConfig>;
	/** Optional Storage API upload hook used by `AvatarUploadBlock` when no field-level `onUpload` is passed. */
	uploadAvatar?: AvatarUploadHandler;
	/** Optional file picker for `AvatarUploadBlock`; shows its `Choose from Files` action. */
	chooseAvatar?: AvatarChooseFileHandler;
	/** Optional resolver for the value an `AvatarUploadBlock` stores. Falls back to `resolveAvatarUrl`. */
	resolveUploadedAvatar?: AvatarUrlResolver;
}

const UserDirectoryContext = React.createContext<UserDirectoryContextValue | null>(null);

interface PendingBatchEntry {
	id: string;
	resolve: (item: PickerOption | null) => void;
}

interface BatchBucket {
	cache: Map<string, PickerOption | null>;
	inFlight: Map<string, Promise<PickerOption | null>>;
	pending: Map<string, PendingBatchEntry[]>;
	scheduled: boolean;
	resolver: UserDirectoryResolveByIdsHandler;
	context: UserDirectorySearchContext;
	resolveAvatarUrl?: UserAvatarUrlResolver;
}

interface UserDirectoryBatcher {
	getCached: (bucketKey: string, id: string) => PickerOption | null | undefined;
	load: (
		bucketKey: string,
		id: string,
		resolver: UserDirectoryResolveByIdsHandler,
		context: UserDirectorySearchContext,
		resolveAvatarUrl?: UserAvatarUrlResolver,
	) => Promise<PickerOption | null>;
}

function createUserDirectoryBatcher(): UserDirectoryBatcher {
	const buckets = new Map<string, BatchBucket>();

	function getOrCreateBucket(
		bucketKey: string,
		resolver: UserDirectoryResolveByIdsHandler,
		context: UserDirectorySearchContext,
		resolveAvatarUrl?: UserAvatarUrlResolver,
	): BatchBucket {
		let bucket = buckets.get(bucketKey);
		if (!bucket) {
			bucket = {
				cache: new Map(),
				inFlight: new Map(),
				pending: new Map(),
				scheduled: false,
				resolver,
				context,
				resolveAvatarUrl,
			};
			buckets.set(bucketKey, bucket);
		} else {
			bucket.resolver = resolver;
			bucket.context = context;
			bucket.resolveAvatarUrl = resolveAvatarUrl;
		}
		return bucket;
	}

	function flushBucket(bucket: BatchBucket) {
		bucket.scheduled = false;
		if (bucket.pending.size === 0) return;

		const batch = new Map(bucket.pending);
		bucket.pending.clear();
		const ids = [...batch.keys()];

		Promise.resolve()
			.then(() => bucket.resolver(ids, bucket.context))
			.then((items) => {
				const normalized = normalizeUserDirectoryItems(
					items,
					bucket.context.fieldMapping,
					bucket.resolveAvatarUrl,
					bucket.context.table,
				);
				const byId = new Map(normalized.map((item) => [item.value, item]));
				for (const [id, waiters] of batch) {
					const resolved = byId.get(id) ?? null;
					bucket.cache.set(id, resolved);
					bucket.inFlight.delete(id);
					for (const waiter of waiters) waiter.resolve(resolved);
				}
			})
			.catch(() => {
				for (const [id, waiters] of batch) {
					bucket.inFlight.delete(id);
					for (const waiter of waiters) waiter.resolve(null);
				}
			});
	}

	return {
		getCached(bucketKey, id) {
			return buckets.get(bucketKey)?.cache.get(id);
		},
		load(bucketKey, id, resolver, context, resolveAvatarUrl) {
			const bucket = getOrCreateBucket(bucketKey, resolver, context, resolveAvatarUrl);
			if (bucket.cache.has(id)) return Promise.resolve(bucket.cache.get(id) ?? null);
			const existing = bucket.inFlight.get(id);
			if (existing) return existing;

			const promise = new Promise<PickerOption | null>((resolve) => {
				const waiters = bucket.pending.get(id) ?? [];
				waiters.push({ id, resolve });
				bucket.pending.set(id, waiters);
				if (!bucket.scheduled) {
					bucket.scheduled = true;
					queueMicrotask(() => flushBucket(bucket));
				}
			});
			bucket.inFlight.set(id, promise);
			return promise;
		},
	};
}

const UserDirectoryBatcherContext = React.createContext<UserDirectoryBatcher | null>(null);
const fallbackBatchers = new WeakMap<UserDirectoryResolveByIdsHandler, UserDirectoryBatcher>();
const avatarResolverIds = new WeakMap<UserAvatarUrlResolver, number>();
let nextAvatarResolverId = 1;

function avatarResolverKey(resolver?: UserAvatarUrlResolver): string {
	if (!resolver) return '';
	let id = avatarResolverIds.get(resolver);
	if (id === undefined) {
		id = nextAvatarResolverId++;
		avatarResolverIds.set(resolver, id);
	}
	return String(id);
}

function getFallbackBatcher(resolver: UserDirectoryResolveByIdsHandler): UserDirectoryBatcher {
	let batcher = fallbackBatchers.get(resolver);
	if (!batcher) {
		batcher = createUserDirectoryBatcher();
		fallbackBatchers.set(resolver, batcher);
	}
	return batcher;
}

export interface UserDirectoryProviderProps extends UserDirectoryContextValue {
	children: React.ReactNode;
}

export function UserDirectoryProvider({
	table,
	fieldMapping,
	queryParams,
	fetchUsers,
	searchUsers,
	resolveUsersByIds,
	resolveAvatarUrl,
	sources,
	uploadAvatar,
	chooseAvatar,
	resolveUploadedAvatar,
	children,
}: UserDirectoryProviderProps) {
	const value = React.useMemo<UserDirectoryContextValue>(
		() => ({
			table,
			fieldMapping,
			queryParams,
			fetchUsers,
			searchUsers,
			resolveUsersByIds,
			resolveAvatarUrl,
			sources,
			uploadAvatar,
			chooseAvatar,
			resolveUploadedAvatar,
		}),
		[
			table,
			fieldMapping,
			queryParams,
			fetchUsers,
			searchUsers,
			resolveUsersByIds,
			resolveAvatarUrl,
			sources,
			uploadAvatar,
			chooseAvatar,
			resolveUploadedAvatar,
		],
	);

	const batcher = React.useMemo(
		() => createUserDirectoryBatcher(),
		[resolveUsersByIds, sources],
	);

	return (
		<UserDirectoryContext.Provider value={value}>
			<UserDirectoryBatcherContext.Provider value={batcher}>
				{children}
			</UserDirectoryBatcherContext.Provider>
		</UserDirectoryContext.Provider>
	);
}

/** Returns the nearest `UserDirectoryProvider` config, or `null` when none is mounted. */
export function useUserDirectory(): UserDirectoryContextValue | null {
	return React.useContext(UserDirectoryContext);
}

function readValueByPath(record: Record<string, unknown>, key?: string): unknown {
	if (!key) return undefined;
	if (key in record) return record[key];
	if (!key.includes('.')) return undefined;
	let current: unknown = record;
	for (const segment of key.split('.')) {
		if (!current || typeof current !== 'object') return undefined;
		current = (current as Record<string, unknown>)[segment];
	}
	return current;
}

function readStringProp(record: Record<string, unknown>, key?: string): string | undefined {
	const value = readValueByPath(record, key);
	if (value === undefined || value === null || typeof value === 'object') return undefined;
	const text = String(value).trim();
	return text.length > 0 ? text : undefined;
}

function readAvatarProp(record: Record<string, unknown>, key?: string): string | undefined {
	const value = readValueByPath(record, key);
	if (value === undefined || value === null) return undefined;
	if (typeof value === 'string') {
		const text = value.trim();
		return text.length > 0 ? text : undefined;
	}
	if (typeof value === 'object' && !Array.isArray(value)) {
		const obj = value as Record<string, unknown>;
		for (const candidate of ['url', 'signedUrl', 'downloadUrl', 'href', 'src']) {
			const nested = obj[candidate];
			if (typeof nested === 'string' && nested.trim().length > 0) {
				return nested.trim();
			}
		}
	}
	return undefined;
}

function readFirstAvatar(sources: readonly Record<string, unknown>[], keys: readonly string[]): string | undefined {
	for (const source of sources) {
		for (const key of keys) {
			const value = readAvatarProp(source, key);
			if (value) return value;
		}
	}
	return undefined;
}

function nestedProfileSources(record: Record<string, unknown>): Record<string, unknown>[] {
	const sources: Record<string, unknown>[] = [];
	const user = record.user && typeof record.user === 'object' ? (record.user as Record<string, unknown>) : undefined;
	const directProfile =
		(record.profile && typeof record.profile === 'object' ? (record.profile as Record<string, unknown>) : undefined) ??
		(record.userProfile && typeof record.userProfile === 'object' ? (record.userProfile as Record<string, unknown>) : undefined);
	const userProfile =
		(user?.profile && typeof user.profile === 'object' ? (user.profile as Record<string, unknown>) : undefined) ??
		(user?.userProfile && typeof user.userProfile === 'object' ? (user.userProfile as Record<string, unknown>) : undefined);
	if (userProfile) sources.push(userProfile);
	if (directProfile) sources.push(directProfile);
	if (user) sources.push(user);
	sources.push(record);
	return sources;
}

function readFirstString(sources: readonly Record<string, unknown>[], keys: readonly string[]): string | undefined {
	for (const source of sources) {
		for (const key of keys) {
			const value = readStringProp(source, key);
			if (value) return value;
		}
	}
	return undefined;
}

function isPreNormalizedOption(item: UserDirectoryItem, mapping: ResolvedUserFieldMapping): item is PickerOption {
	if (!item || typeof item !== 'object') return false;
	const rec = item as Record<string, unknown>;
	if (typeof rec.value !== 'string' || typeof rec.label !== 'string') return false;
	// If the caller mapped custom fields that exist on this raw record, normalize via mapping instead.
	if (mapping.idField !== 'value' && rec[mapping.idField] !== undefined && rec[mapping.nameField] !== undefined) {
		return false;
	}
	return true;
}

export function normalizeUserDirectoryItem(
	item: UserDirectoryItem,
	mapping: ResolvedUserFieldMapping,
	resolveAvatarUrl?: UserAvatarUrlResolver,
	table?: string,
): PickerOption | null {
	if (!item || typeof item !== 'object') return null;

	if (isPreNormalizedOption(item, mapping)) {
		const resolvedAvatar =
			item.avatarUrl && resolveAvatarUrl
				? (resolveAvatarUrl(item.avatarUrl, item.raw) ?? item.avatarUrl)
				: item.avatarUrl;
		return {
			...item,
			...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
			...(table && !item.table ? { table } : {}),
		};
	}

	const record = item as Record<string, unknown>;
	const id = readStringProp(record, mapping.idField);
	if (!id) return null;

	const sources = nestedProfileSources(record);
	const explicitName = readStringProp(record, mapping.nameField);
	const label =
		explicitName ??
		(mapping.nameField === 'name'
			? readFirstString(sources, ['displayName', 'fullName', 'name', 'nickname', 'username', 'email'])
			: readFirstString(sources, [mapping.nameField])) ??
		id;

	const subtitle = mapping.subtitleField
		? readStringProp(record, mapping.subtitleField) ?? readFirstString(sources, [mapping.subtitleField])
		: readFirstString([record, ...sources.slice(0, -1)], ['email', 'workEmail', 'handle', 'username']);

	const rawAvatar = mapping.avatarField
		? readAvatarProp(record, mapping.avatarField) ?? readFirstAvatar(sources, [mapping.avatarField])
		: readFirstAvatar(sources, ['avatarUrl', 'avatar_url', 'avatar', 'profilePicture', 'photo']);

	const avatarUrl = rawAvatar
		? resolveAvatarUrl
			? (resolveAvatarUrl(rawAvatar, record) ?? rawAvatar)
			: rawAvatar
		: undefined;

	const badge = readStringProp(record, mapping.badgeField);
	const initials = readStringProp(record, mapping.initialsField);

	return {
		value: id,
		label,
		...(subtitle && subtitle !== label ? { subtitle } : {}),
		...(avatarUrl ? { avatarUrl } : {}),
		...(badge ? { badge } : {}),
		...(initials ? { initials } : {}),
		...(table ? { table } : {}),
		raw: record,
	};
}

export function normalizeUserDirectoryItems(
	items: readonly UserDirectoryItem[] | undefined,
	mapping: ResolvedUserFieldMapping,
	resolveAvatarUrl?: UserAvatarUrlResolver,
	table?: string,
): PickerOption[] {
	if (!items || items.length === 0) return [];
	const out: PickerOption[] = [];
	const seen = new Set<string>();
	for (const item of items) {
		const normalized = normalizeUserDirectoryItem(item, mapping, resolveAvatarUrl, table);
		if (!normalized || seen.has(normalized.value)) continue;
		seen.add(normalized.value);
		out.push(normalized);
	}
	return out;
}

export interface UserPickerProps
	extends Omit<AvatarPickerFieldProps, 'options' | 'onFetchPage' | 'onSearch'> {
	/** Static fallback options (used when no directory adapter is mounted, or merged with hydrated items). */
	options?: readonly PickerOption[];
	/** Raw database rows to normalize with `fieldMapping` when used statically. */
	records?: readonly Record<string, unknown>[];
	/** Source table name (e.g. `'users'`, `'org_members'`). Overrides `UserDirectoryProvider.table`. */
	table?: string;
	/** Named source key in `UserDirectoryProvider.sources`. Defaults to `table`. */
	source?: string;
	/** Field mapping overrides (`idField`, `nameField`, `subtitleField`, `avatarField`, `badgeField`, `initialsField`). */
	fieldMapping?: UserFieldMapping;
	/** Convenience flat override for `fieldMapping.idField`. */
	idField?: string;
	/** Convenience flat override for `fieldMapping.nameField`. */
	nameField?: string;
	/** Convenience flat override for `fieldMapping.subtitleField`. */
	subtitleField?: string;
	/** Convenience flat override for `fieldMapping.avatarField`. */
	avatarField?: string;
	/** Cursor-paginated user fetcher overriding `UserDirectoryProvider.fetchUsers`. */
	fetchUsers?: UserDirectoryFetchHandler;
	/** Simple search-only user fetcher overriding `UserDirectoryProvider.searchUsers`. */
	searchUsers?: UserDirectorySearchHandler;
	/** Optional ID hydration handler overriding `UserDirectoryProvider.resolveUsersByIds`. */
	resolveUsersByIds?: UserDirectoryResolveByIdsHandler;
	/** Optional Storage API avatar URL resolver overriding `UserDirectoryProvider.resolveAvatarUrl`. */
	resolveAvatarUrl?: UserAvatarUrlResolver;
	/** Direct low-level page fetcher (passed through to `AvatarPickerField`). */
	onFetchPage?: PickerFetchPageHandler;
	/** Direct low-level search handler (passed through to `AvatarPickerField`). */
	onSearch?: PickerSearchHandler;
	/** Show the configured source table badge in the search popover header. */
	showSourceBadge?: boolean;
}

export function UserPicker({
	options,
	records,
	table,
	source,
	fieldMapping,
	idField,
	nameField,
	subtitleField,
	avatarField,
	queryParams,
	fetchUsers,
	searchUsers,
	resolveUsersByIds,
	resolveAvatarUrl,
	onFetchPage,
	onSearch,
	showSourceBadge = false,
	sourceBadge,
	value,
	multiple = false,
	placeholder,
	searchPlaceholder = 'Search users…',
	emptyMessage = 'No matching users.',
	...rest
}: UserPickerProps) {
	const directory = useUserDirectory();
	const sourceKey = source ?? table;
	const sourceConfig = sourceKey && directory?.sources ? directory.sources[sourceKey] : undefined;

	const effectiveTable = table ?? sourceConfig?.table ?? source ?? directory?.table ?? 'users';

	const effectiveMapping = React.useMemo<ResolvedUserFieldMapping>(() => {
		const merged: UserFieldMapping = {
			...directory?.fieldMapping,
			...sourceConfig?.fieldMapping,
			...fieldMapping,
			...(idField ? { idField } : {}),
			...(nameField ? { nameField } : {}),
			...(subtitleField ? { subtitleField } : {}),
			...(avatarField ? { avatarField } : {}),
		};
		return {
			...merged,
			idField: merged.idField ?? 'id',
			nameField: merged.nameField ?? 'name',
		};
	}, [
		directory?.fieldMapping,
		sourceConfig?.fieldMapping,
		fieldMapping,
		idField,
		nameField,
		subtitleField,
		avatarField,
	]);

	const mergedQueryParams = React.useMemo<RelationQueryParams | undefined>(() => {
		const base = directory?.queryParams;
		const src = sourceConfig?.queryParams;
		if (!base && !src && !queryParams) return undefined;
		return {
			...base,
			...src,
			...queryParams,
			...(base?.filter || src?.filter || queryParams?.filter
				? { filter: { ...base?.filter, ...src?.filter, ...queryParams?.filter } }
				: {}),
		};
	}, [directory?.queryParams, sourceConfig?.queryParams, queryParams]);

	const queryParamsKey = mergedQueryParams ? JSON.stringify(mergedQueryParams) : '';
	const effectiveQueryParamsRef = React.useRef<{
		key: string;
		value: RelationQueryParams | undefined;
	}>({ key: queryParamsKey, value: mergedQueryParams });
	if (effectiveQueryParamsRef.current.key !== queryParamsKey) {
		effectiveQueryParamsRef.current = { key: queryParamsKey, value: mergedQueryParams };
	}
	const effectiveQueryParams = effectiveQueryParamsRef.current.value;

	const hasExplicitStaticChoices =
		(Array.isArray(options) && options.length > 0) ||
		(Array.isArray(records) && records.length > 0);
	const hasExplicitDirectoryBinding = Boolean(
		source || table || fetchUsers || searchUsers || onFetchPage || onSearch,
	);
	const useAmbientDirectory = !hasExplicitStaticChoices || hasExplicitDirectoryBinding;

	const effectiveResolveAvatarUrl =
		resolveAvatarUrl ?? sourceConfig?.resolveAvatarUrl ?? directory?.resolveAvatarUrl;
	const effectiveFetchUsers =
		fetchUsers ?? sourceConfig?.fetchUsers ?? (useAmbientDirectory ? directory?.fetchUsers : undefined);
	const effectiveSearchUsers =
		searchUsers ?? sourceConfig?.searchUsers ?? (useAmbientDirectory ? directory?.searchUsers : undefined);
	const effectiveResolveByIds =
		resolveUsersByIds ??
		sourceConfig?.resolveUsersByIds ??
		(useAmbientDirectory ? directory?.resolveUsersByIds : undefined);

	const baseStaticOptions = React.useMemo(() => {
		const normalizedOptions = normalizeUserDirectoryItems(
			options,
			effectiveMapping,
			effectiveResolveAvatarUrl,
			effectiveTable,
		);
		const normalizedRecords = normalizeUserDirectoryItems(
			records,
			effectiveMapping,
			effectiveResolveAvatarUrl,
			effectiveTable,
		);
		if (normalizedRecords.length === 0) return normalizedOptions;
		if (normalizedOptions.length === 0) return normalizedRecords;
		const seen = new Set(normalizedOptions.map((item) => item.value));
		const merged = [...normalizedOptions];
		for (const rec of normalizedRecords) {
			if (!seen.has(rec.value)) {
				seen.add(rec.value);
				merged.push(rec);
			}
		}
		return merged;
	}, [options, records, effectiveMapping, effectiveResolveAvatarUrl, effectiveTable]);

	const [hydratedOptions, setHydratedOptions] = React.useState<PickerOption[]>([]);

	const selectedIds = React.useMemo<string[]>(() => {
		if (multiple) return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
		return typeof value === 'string' && value.length > 0 ? [value] : [];
	}, [value, multiple]);

	const missingIdsKey = React.useMemo(() => {
		if (!effectiveResolveByIds || selectedIds.length === 0) return '';
		const known = new Set<string>();
		for (const item of baseStaticOptions) known.add(item.value);
		for (const item of hydratedOptions) known.add(item.value);
		const missing = selectedIds.filter((id) => !known.has(id));
		return missing.join(',');
	}, [effectiveResolveByIds, selectedIds, baseStaticOptions, hydratedOptions]);

	React.useEffect(() => {
		if (!effectiveResolveByIds || !missingIdsKey) return;
		const missingIds = missingIdsKey.split(',').filter(Boolean);
		if (missingIds.length === 0) return;

		let cancelled = false;
		Promise.resolve(
			effectiveResolveByIds(missingIds, {
				table: effectiveTable,
				fieldMapping: effectiveMapping,
				queryParams: effectiveQueryParams,
			}),
		)
			.then((items) => {
				if (cancelled) return;
				const normalized = normalizeUserDirectoryItems(
					items,
					effectiveMapping,
					effectiveResolveAvatarUrl,
					effectiveTable,
				);
				if (normalized.length === 0) return;
				setHydratedOptions((prev) => {
					const seen = new Set(prev.map((item) => item.value));
					const next = [...prev];
					for (const item of normalized) {
						if (!seen.has(item.value)) {
							seen.add(item.value);
							next.push(item);
						}
					}
					return next;
				});
			})
			.catch(() => {
				// Best-effort hydration; leave raw IDs gracefully if lookup fails.
			});

		return () => {
			cancelled = true;
		};
	}, [
		effectiveResolveByIds,
		missingIdsKey,
		effectiveTable,
		effectiveMapping,
		effectiveQueryParams,
		effectiveResolveAvatarUrl,
	]);

	const mergedStaticOptions = React.useMemo(() => {
		if (hydratedOptions.length === 0) return baseStaticOptions;
		const seen = new Set(baseStaticOptions.map((item) => item.value));
		const merged = [...baseStaticOptions];
		for (const item of hydratedOptions) {
			if (!seen.has(item.value)) {
				seen.add(item.value);
				merged.push(item);
			}
		}
		return merged;
	}, [baseStaticOptions, hydratedOptions]);

	const adaptedFetchPage = React.useMemo<PickerFetchPageHandler | undefined>(() => {
		if (onFetchPage) return onFetchPage;
		if (!effectiveFetchUsers) return undefined;
		return async (params) => {
			const res = await effectiveFetchUsers({
				...params,
				table: effectiveTable,
				fieldMapping: effectiveMapping,
			});
			return {
				items: normalizeUserDirectoryItems(
					res.items,
					effectiveMapping,
					effectiveResolveAvatarUrl,
					effectiveTable,
				),
				pageInfo: res.pageInfo,
			};
		};
	}, [onFetchPage, effectiveFetchUsers, effectiveTable, effectiveMapping, effectiveResolveAvatarUrl]);

	const adaptedSearch = React.useMemo<PickerSearchHandler | undefined>(() => {
		if (adaptedFetchPage) return undefined;
		if (onSearch) return onSearch;
		if (!effectiveSearchUsers) return undefined;
		return async (query) => {
			const items = await effectiveSearchUsers(query, {
				table: effectiveTable,
				fieldMapping: effectiveMapping,
				queryParams: effectiveQueryParams,
			});
			return normalizeUserDirectoryItems(
				items,
				effectiveMapping,
				effectiveResolveAvatarUrl,
				effectiveTable,
			);
		};
	}, [
		adaptedFetchPage,
		onSearch,
		effectiveSearchUsers,
		effectiveTable,
		effectiveMapping,
		effectiveQueryParams,
		effectiveResolveAvatarUrl,
	]);

	const resolvedPlaceholder = placeholder ?? (multiple ? 'Add users…' : 'Select user…');
	const resolvedBadge = sourceBadge ?? (showSourceBadge ? effectiveTable : undefined);

	return (
		<AvatarPickerField
			{...rest}
			multiple={multiple}
			value={value}
			options={mergedStaticOptions}
			queryParams={effectiveQueryParams}
			onFetchPage={adaptedFetchPage}
			onSearch={adaptedSearch}
			sourceBadge={resolvedBadge}
			placeholder={resolvedPlaceholder}
			searchPlaceholder={searchPlaceholder}
			emptyMessage={emptyMessage}
		/>
	);
}

// ---------------------------------------------------------------------------
// Batched user profile resolution & UserProfileAvatar
// ---------------------------------------------------------------------------

export interface UseResolvedUserOptions {
	/** Source table name (e.g. `'users'`, `'org_members'`). Overrides `UserDirectoryProvider.table`. */
	table?: string;
	/** Named source key in `UserDirectoryProvider.sources`. Defaults to `table`. */
	source?: string;
	/** Field mapping overrides for normalizing the resolved user record. */
	fieldMapping?: UserFieldMapping;
	/** Default query parameters override. */
	queryParams?: RelationQueryParams;
	/** Optional ID hydration handler overriding `UserDirectoryProvider.resolveUsersByIds`. */
	resolveUsersByIds?: UserDirectoryResolveByIdsHandler;
	/** Optional avatar URL resolver overriding `UserDirectoryProvider.resolveAvatarUrl`. */
	resolveAvatarUrl?: UserAvatarUrlResolver;
}

export interface UseResolvedUserResult {
	user: PickerOption | null;
	loading: boolean;
}

/**
 * Resolves a single user ID through the nearest `UserDirectoryProvider` (or an
 * explicit `resolveUsersByIds` handler), automatically deduping and batching all
 * lookups mounted in the same frame into one request.
 */
export function useResolvedUser(
	userId: string | null | undefined,
	{
		table,
		source,
		fieldMapping,
		queryParams,
		resolveUsersByIds,
		resolveAvatarUrl,
	}: UseResolvedUserOptions = {},
): UseResolvedUserResult {
	const directory = useUserDirectory();
	const providerBatcher = React.useContext(UserDirectoryBatcherContext);
	const sourceKey = source ?? table;
	const sourceConfig = sourceKey && directory?.sources ? directory.sources[sourceKey] : undefined;

	const effectiveTable = table ?? sourceConfig?.table ?? source ?? directory?.table ?? 'users';
	const effectiveMapping = React.useMemo<ResolvedUserFieldMapping>(() => {
		const merged: UserFieldMapping = {
			...directory?.fieldMapping,
			...sourceConfig?.fieldMapping,
			...fieldMapping,
		};
		return {
			...merged,
			idField: merged.idField ?? 'id',
			nameField: merged.nameField ?? 'name',
		};
	}, [directory?.fieldMapping, sourceConfig?.fieldMapping, fieldMapping]);

	const mergedQueryParams = React.useMemo<RelationQueryParams | undefined>(() => {
		const base = directory?.queryParams;
		const src = sourceConfig?.queryParams;
		if (!base && !src && !queryParams) return undefined;
		return {
			...base,
			...src,
			...queryParams,
			...(base?.filter || src?.filter || queryParams?.filter
				? { filter: { ...base?.filter, ...src?.filter, ...queryParams?.filter } }
				: {}),
		};
	}, [directory?.queryParams, sourceConfig?.queryParams, queryParams]);

	const effectiveResolveByIds =
		resolveUsersByIds ?? sourceConfig?.resolveUsersByIds ?? directory?.resolveUsersByIds;
	const effectiveResolveAvatarUrl =
		resolveAvatarUrl ?? sourceConfig?.resolveAvatarUrl ?? directory?.resolveAvatarUrl;

	const mappingKey = JSON.stringify(effectiveMapping);
	const queryParamsKey = mergedQueryParams ? JSON.stringify(mergedQueryParams) : '';
	const avatarKey = avatarResolverKey(effectiveResolveAvatarUrl);
	const bucketKey = `${sourceKey ?? ''}|${effectiveTable}|${mappingKey}|${queryParamsKey}|${avatarKey}`;

	const batcher = React.useMemo(() => {
		if (!effectiveResolveByIds) return null;
		if (resolveUsersByIds || !providerBatcher) return getFallbackBatcher(effectiveResolveByIds);
		return providerBatcher;
	}, [effectiveResolveByIds, resolveUsersByIds, providerBatcher]);

	const normalizedId = typeof userId === 'string' && userId.trim().length > 0 ? userId.trim() : null;
	const cached = normalizedId && batcher ? batcher.getCached(bucketKey, normalizedId) : undefined;

	const [state, setState] = React.useState<{
		key: string;
		user: PickerOption | null;
		loading: boolean;
	}>(() => ({
		key: `${bucketKey}:${normalizedId ?? ''}`,
		user: cached ?? null,
		loading: Boolean(normalizedId && effectiveResolveByIds && cached === undefined),
	}));

	const currentKey = `${bucketKey}:${normalizedId ?? ''}`;

	React.useEffect(() => {
		if (!normalizedId || !effectiveResolveByIds || !batcher) {
			setState({ key: currentKey, user: null, loading: false });
			return;
		}
		const hit = batcher.getCached(bucketKey, normalizedId);
		if (hit !== undefined) {
			setState({ key: currentKey, user: hit, loading: false });
			return;
		}

		let cancelled = false;
		setState({ key: currentKey, user: null, loading: true });

		batcher
			.load(
				bucketKey,
				normalizedId,
				effectiveResolveByIds,
				{
					table: effectiveTable,
					fieldMapping: effectiveMapping,
					queryParams: mergedQueryParams,
				},
				effectiveResolveAvatarUrl,
			)
			.then((resolved) => {
				if (!cancelled) setState({ key: currentKey, user: resolved, loading: false });
			});

		return () => {
			cancelled = true;
		};
	}, [
		currentKey,
		bucketKey,
		normalizedId,
		batcher,
		effectiveResolveByIds,
		effectiveTable,
		effectiveMapping,
		mergedQueryParams,
		effectiveResolveAvatarUrl,
	]);

	if (cached !== undefined) return { user: cached, loading: false };
	if (state.key !== currentKey) {
		return {
			user: null,
			loading: Boolean(normalizedId && effectiveResolveByIds),
		};
	}
	return { user: state.user, loading: state.loading };
}

export interface UserProfileAvatarProps
	extends Omit<UserAvatarProps, 'name' | 'subtitle' | 'avatarUrl' | 'initials' | 'loading'>,
		UseResolvedUserOptions {
	/** User (or member) ID to look up via `UserDirectoryProvider` (batched & deduped). */
	userId?: string | null;
	/** Pre-loaded user/profile record or `PickerOption` (skips network lookup when provided). */
	user?: UserDirectoryItem | null;
	/** Fallback display name shown while loading or if lookup returns no match. Defaults to `userId`. */
	fallbackName?: string;
	/** Optional explicit display name override. */
	name?: string | null;
	/** Optional explicit subtitle override. */
	subtitle?: string | null;
	/** Optional explicit avatar URL override. */
	avatarUrl?: string | null;
	/** Optional explicit initials override. */
	initials?: string | null;
}

/**
 * Connected read-only user avatar and badge component. Given a `userId` (or a
 * pre-loaded `user` record), resolves the user's profile through
 * `UserDirectoryProvider` with automatic microtask batching and deduplication,
 * and renders their circular profile avatar (with initials fallback), display
 * name, and optional subtitle.
 */
export function UserProfileAvatar({
	userId,
	user,
	table,
	source,
	fieldMapping,
	queryParams,
	resolveUsersByIds,
	resolveAvatarUrl,
	fallbackName,
	name,
	subtitle,
	avatarUrl,
	initials,
	...avatarProps
}: UserProfileAvatarProps) {
	const directory = useUserDirectory();
	const sourceKey = source ?? table;
	const sourceConfig = sourceKey && directory?.sources ? directory.sources[sourceKey] : undefined;
	const effectiveTable = table ?? sourceConfig?.table ?? source ?? directory?.table ?? 'users';
	const effectiveResolveAvatarUrl =
		resolveAvatarUrl ?? sourceConfig?.resolveAvatarUrl ?? directory?.resolveAvatarUrl;
	const effectiveMapping = React.useMemo<ResolvedUserFieldMapping>(() => {
		const merged: UserFieldMapping = {
			...directory?.fieldMapping,
			...sourceConfig?.fieldMapping,
			...fieldMapping,
		};
		return {
			...merged,
			idField: merged.idField ?? 'id',
			nameField: merged.nameField ?? 'name',
		};
	}, [directory?.fieldMapping, sourceConfig?.fieldMapping, fieldMapping]);

	const preloaded = React.useMemo(
		() => (user ? normalizeUserDirectoryItem(user, effectiveMapping, effectiveResolveAvatarUrl, effectiveTable) : null),
		[user, effectiveMapping, effectiveResolveAvatarUrl, effectiveTable],
	);

	const { user: fetched, loading } = useResolvedUser(preloaded ? null : userId, {
		table,
		source,
		fieldMapping,
		queryParams,
		resolveUsersByIds,
		resolveAvatarUrl,
	});

	const resolved = preloaded ?? fetched;
	const displayName = name ?? resolved?.label ?? fallbackName ?? (typeof userId === 'string' ? userId : undefined);
	const displaySubtitle = subtitle ?? resolved?.subtitle;
	const displayAvatarUrl = avatarUrl ?? resolved?.avatarUrl;
	const displayInitials = initials ?? resolved?.initials;

	return (
		<UserAvatar
			{...avatarProps}
			name={displayName}
			subtitle={displaySubtitle}
			avatarUrl={displayAvatarUrl}
			initials={displayInitials}
			loading={!preloaded && loading}
		/>
	);
}

// ---------------------------------------------------------------------------
// blocks-schema widgets: UserPickerBlock & AvatarUploadBlock
// ---------------------------------------------------------------------------

function stringArrayValue(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item ?? '')).filter((item) => item.length > 0);
}

function readRecords(value: unknown): Record<string, unknown>[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object');
}

function readQueryParamsFromProps(
	props: Record<string, unknown>,
	relation?: Record<string, unknown>,
): RelationQueryParams | undefined {
	const raw =
		(props.queryParams && typeof props.queryParams === 'object' ? props.queryParams : undefined) ??
		(relation?.queryParams && typeof relation.queryParams === 'object' ? relation.queryParams : undefined);
	if (!raw) return undefined;
	const obj = raw as Record<string, unknown>;
	return {
		...(Array.isArray(obj.selectFields) ? { selectFields: obj.selectFields.map(String) } : {}),
		...(typeof obj.first === 'number' ? { first: obj.first } : {}),
		...(typeof obj.subselectionCount === 'number' ? { subselectionCount: obj.subselectionCount } : {}),
		...(typeof obj.orderBy === 'string' || Array.isArray(obj.orderBy)
			? { orderBy: Array.isArray(obj.orderBy) ? obj.orderBy.map(String) : obj.orderBy }
			: {}),
		...(obj.filter && typeof obj.filter === 'object' ? { filter: obj.filter as Record<string, unknown> } : {}),
	};
}

export function UserPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = React.useMemo(() => readOptions(props), [props]);
	const records = React.useMemo(() => readRecords(props.records), [props.records]);
	const multiple = Boolean(props.multiple);
	const maxVisible = typeof props.maxVisible === 'number' ? props.maxVisible : 4;
	const clearable = props.clearable !== false;
	const relation = React.useMemo(
		() =>
			props.relation && typeof props.relation === 'object'
				? (props.relation as Record<string, unknown>)
				: undefined,
		[props.relation],
	);

	// `userSource` may name an entry of `sources`, so it is passed as the source and never as a table.
	const source = typeof props.userSource === 'string' ? props.userSource : undefined;
	const table =
		source !== undefined
			? undefined
			: typeof props.targetTable === 'string'
				? props.targetTable
				: typeof relation?.table === 'string'
					? relation.table
					: undefined;

	const idField =
		typeof props.idField === 'string'
			? props.idField
			: typeof props.valueField === 'string'
				? props.valueField
				: typeof relation?.valueField === 'string'
					? relation.valueField
					: undefined;

	const nameField =
		typeof props.nameField === 'string'
			? props.nameField
			: typeof props.labelField === 'string'
				? props.labelField
				: typeof relation?.labelField === 'string'
					? relation.labelField
					: undefined;

	const subtitleField =
		typeof props.subtitleField === 'string'
			? props.subtitleField
			: typeof relation?.subtitleField === 'string'
				? relation.subtitleField
				: undefined;

	const avatarField =
		typeof props.avatarField === 'string'
			? props.avatarField
			: typeof relation?.avatarField === 'string'
				? relation.avatarField
				: undefined;

	const queryParams = React.useMemo(
		() => readQueryParamsFromProps(props, relation),
		[props, relation],
	);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<UserPicker
				id={field.id}
				multiple={multiple}
				value={multiple ? stringArrayValue(field.value) : textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				table={table}
				source={source}
				idField={idField}
				nameField={nameField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				queryParams={queryParams}
				fetchUsers={typeof props.fetchUsers === 'function' ? (props.fetchUsers as UserDirectoryFetchHandler) : undefined}
				searchUsers={typeof props.searchUsers === 'function' ? (props.searchUsers as UserDirectorySearchHandler) : undefined}
				resolveUsersByIds={
					typeof props.resolveUsersByIds === 'function'
						? (props.resolveUsersByIds as UserDirectoryResolveByIdsHandler)
						: undefined
				}
				resolveAvatarUrl={
					typeof props.resolveAvatarUrl === 'function'
						? (props.resolveAvatarUrl as UserAvatarUrlResolver)
						: undefined
				}
				onFetchPage={typeof props.onFetchPage === 'function' ? (props.onFetchPage as PickerFetchPageHandler) : undefined}
				onSearch={typeof props.onSearch === 'function' ? (props.onSearch as PickerSearchHandler) : undefined}
				showSourceBadge={Boolean(props.showSourceBadge)}
				maxVisible={maxVisible}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string' ? { searchPlaceholder: props.searchPlaceholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}

function readAvatarSize(value: unknown): AvatarUploadSize {
	return value === 'sm' || value === 'md' || value === 'lg' ? value : 'md';
}

export function AvatarUploadBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const directory = useUserDirectory();
	const currentVal = typeof field.value === 'string' && field.value.trim().length > 0 ? field.value : null;
	const onUpload =
		typeof props.onUpload === 'function'
			? (props.onUpload as AvatarUploadHandler)
			: directory?.uploadAvatar;
	const resolveProp = typeof props.resolveUrl === 'function' ? (props.resolveUrl as AvatarUrlResolver) : undefined;
	const resolveUploadedAvatar = directory?.resolveUploadedAvatar;
	const resolveAvatarUrl = directory?.resolveAvatarUrl;
	const resolveUrl = React.useMemo<AvatarUrlResolver | undefined>(
		() => resolveProp ?? resolveUploadedAvatar ?? (resolveAvatarUrl ? (val) => resolveAvatarUrl(val) : undefined),
		[resolveProp, resolveUploadedAvatar, resolveAvatarUrl],
	);
	const onChooseFile =
		typeof props.onChooseFile === 'function'
			? (props.onChooseFile as AvatarChooseFileHandler)
			: directory?.chooseAvatar;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AvatarUploadField
				id={field.id}
				name={field.name}
				value={currentVal}
				onChange={(next) => field.setValue(next)}
				onUpload={onUpload}
				resolveUrl={resolveUrl}
				onChooseFile={onChooseFile}
				size={readAvatarSize(props.avatarSize)}
				initials={typeof props.initials === 'string' ? props.initials : undefined}
				fallbackName={typeof props.fallbackName === 'string' ? props.fallbackName : undefined}
				accept={typeof props.accept === 'string' ? props.accept : undefined}
				maxSizeBytes={typeof props.maxSizeBytes === 'number' ? props.maxSizeBytes : undefined}
				allowExternalUrl={props.allowExternalUrl !== false}
				uploadLabel={typeof props.uploadLabel === 'string' ? props.uploadLabel : undefined}
				replaceLabel={typeof props.replaceLabel === 'string' ? props.replaceLabel : undefined}
				removeLabel={typeof props.removeLabel === 'string' ? props.removeLabel : undefined}
				externalUrlLabel={typeof props.externalUrlLabel === 'string' ? props.externalUrlLabel : undefined}
				helperText={typeof props.helperText === 'string' ? props.helperText : undefined}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}
