import {
	buildListDocument,
	buildSearchWhere,
	combineWhere,
	createBaseRelationStep,
	createFieldPath,
	createMetaSession,
	dedupeFieldPaths,
	findColumnByName,
	getMetaSession,
	readFieldPath,
	readNonEmptyText,
	resolveDisplayRoles,
	resolveFieldPath,
	selectionForFieldPaths,
	sortSpecsFrom,
	buildKeyFilter,
	buildScopeWhere,
	type DisplayRolePreset,
	type GraphQLExecutor,
	type MetaFieldPath,
	type MetaRelationStep,
	type MetaSession,
	type RowRecord,
	type StorageTransport,
	type TableModel,
	type TableModelResolver,
} from '@constructive-io/data';
import type { PickerFetchParams, PickerOption, PickerPageInfo, RelationQueryParams } from '@constructive-io/ui';

import { readAvatarRef, resolveImageUrls, toError } from './avatar-ref';

const DEFAULT_AVATAR_WIDTH = 96;

export interface MetaSessionSource {
	/** Shared `MetaSession` to reuse across containers. Takes precedence over `execute`. */
	session?: MetaSession;
	/** GraphQL executor used to obtain or create a `MetaSession`. Required when `session` is omitted. */
	execute?: GraphQLExecutor;
	/** Optional pre-built resolver; when passed with `execute`, creates a session bound to it. */
	resolver?: TableModelResolver;
}

/** Resolve a `MetaSession` from `{ session }` or `{ execute, resolver? }`. */
export function resolveMetaSession({ session, execute, resolver }: MetaSessionSource): MetaSession {
	if (session) return session;
	if (!execute) {
		throw new Error('Either `session` or `execute` must be provided to access `_meta`.');
	}
	return resolver ? createMetaSession(execute, { resolver }) : getMetaSession(execute);
}

export interface MetaOptionFieldMapping {
	idField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	badgeField?: string;
	initialsField?: string;
}

export interface MetaOptionsAdapterOptions extends MetaSessionSource {
	/** Default table ref: SQL name, list field name, type name, or `schema.Type` key. */
	table?: string;
	/** Explicit column or dotted to-one relation path mapping. Omitted roles are inferred from `_meta`. */
	fieldMapping?: MetaOptionFieldMapping;
	/** Display-role preset used when roles are inferred. Defaults to `'default'`. */
	preset?: DisplayRolePreset;
	/** Columns matched by free-text search. Defaults to the resolved label + subtitle columns. */
	searchFields?: readonly string[];
	/** Default query parameters (`selectFields`, `first`, `orderBy`, `filter`). */
	queryParams?: RelationQueryParams;
	/** Optional entity scope ID applied when the table exposes `_meta` scope metadata. */
	scopeEntityId?: string | number;
	/** Transport for the dedicated `storage` API for thumbnail URLs. */
	storage?: StorageTransport;
	/** Width of image/avatar thumbnails in device pixels. Default 96. */
	avatarWidth?: number;
	/** Called when a request or image URL lookup fails. */
	onError?: (error: Error) => void;
}

export interface MetaOptionsFetchParams extends Omit<PickerFetchParams, 'query' | 'first'> {
	query?: string;
	first?: number;
	table?: string;
	fieldMapping?: MetaOptionFieldMapping;
	scopeEntityId?: string | number;
}

export interface MetaOptionsResolveContext {
	table?: string;
	fieldMapping?: MetaOptionFieldMapping;
	selectFields?: readonly string[];
	scopeEntityId?: string | number;
}

export interface MetaOptionsPageResult {
	items: PickerOption[];
	pageInfo: PickerPageInfo;
	model: TableModel;
}

export interface MetaOptionsAdapter {
	readonly session: MetaSession;
	readonly table?: string;
	readonly fieldMapping?: MetaOptionFieldMapping;
	readonly queryParams?: RelationQueryParams;
	fetchPage(params?: MetaOptionsFetchParams): Promise<MetaOptionsPageResult>;
	resolveByIds(ids: readonly string[], context?: MetaOptionsResolveContext): Promise<PickerOption[]>;
}

export interface ResolvedMetaOptionFields {
	idPath: MetaFieldPath;
	labelPaths: readonly MetaFieldPath[];
	subtitlePaths: readonly MetaFieldPath[];
	avatarPaths: readonly MetaFieldPath[];
	badgePath?: MetaFieldPath;
	initialsPath?: MetaFieldPath;
	baseSortField?: string;
}

export async function resolveMetaOptionFields(
	session: MetaSession,
	model: TableModel,
	mapping: MetaOptionFieldMapping = {},
	preset: DisplayRolePreset = 'default',
): Promise<ResolvedMetaOptionFields> {
	const baseStep = createBaseRelationStep(model);
	const stepCache = new Map<string, MetaRelationStep>([['', baseStep]]);
	const resolve = (field: string) => resolveFieldPath(session, model, field, stepCache);
	const roles = resolveDisplayRoles(model, { preset });

	const primaryKey = model.primaryKey.length === 1 ? model.primaryKey[0] : undefined;
	const idField = mapping.idField ?? (findColumnByName(model, 'id') ? 'id' : (primaryKey ?? 'id'));
	const idPath = await resolve(idField);

	const labelPaths = mapping.labelField
		? [await resolve(mapping.labelField)]
		: (roles.label.length > 0 ? roles.label : [idPath.column.name]).flatMap((name) => {
			const column = findColumnByName(model, name);
			return column ? [createFieldPath(baseStep, column)] : [];
		});

	const subtitlePaths = mapping.subtitleField
		? [await resolve(mapping.subtitleField)]
		: roles.subtitle.flatMap((name) => {
			const column = findColumnByName(model, name);
			return column ? [createFieldPath(baseStep, column)] : [];
		});

	const avatarPaths = mapping.avatarField
		? [await resolve(mapping.avatarField)]
		: roles.image.flatMap((name) => {
			const column = findColumnByName(model, name);
			return column ? [createFieldPath(baseStep, column)] : [];
		});

	const badgePath = mapping.badgeField ? await resolve(mapping.badgeField) : undefined;
	const initialsPath = mapping.initialsField ? await resolve(mapping.initialsField) : undefined;
	const baseLabelPath = labelPaths.find((path) => path.step.path.length === 0);

	return {
		idPath,
		labelPaths: dedupeFieldPaths(labelPaths),
		subtitlePaths: dedupeFieldPaths(subtitlePaths),
		avatarPaths: dedupeFieldPaths(avatarPaths),
		badgePath,
		initialsPath,
		baseSortField: baseLabelPath?.column.name,
	};
}

export interface MapRowsToPickerOptionsInput {
	rows: readonly RowRecord[];
	fields: ResolvedMetaOptionFields;
	sourceTable: string;
	storage?: StorageTransport;
	avatarWidth?: number;
	onError?: (error: Error) => void;
}

/** Convert raw `_meta` rows into `PickerOption[]`, resolving Storage API image URLs when available. */
export async function mapRowsToPickerOptions({
	rows,
	fields,
	sourceTable,
	storage,
	avatarWidth = DEFAULT_AVATAR_WIDTH,
	onError,
}: MapRowsToPickerOptionsInput): Promise<PickerOption[]> {
	const rowRefs = rows.map((row) =>
		fields.avatarPaths.flatMap((path) => {
			const parsed = readAvatarRef(readFieldPath(row, path));
			return parsed ? [parsed] : [];
		}),
	);

	let urls = new Map<string, string>();
	const fileIds = rowRefs.flat().flatMap((ref) => ('fileId' in ref ? [ref.fileId] : []));
	if (storage && fileIds.length > 0) {
		try {
			urls = await resolveImageUrls(storage, fileIds, avatarWidth);
		} catch (error) {
			onError?.(toError(error));
		}
	}

	return rows.flatMap((row, index) => {
		const id = readNonEmptyText(readFieldPath(row, fields.idPath));
		if (!id) return [];
		const labelValue = fields.labelPaths.map((path) => readNonEmptyText(readFieldPath(row, path))).find(Boolean);
		const subtitles = fields.subtitlePaths
			.map((path) => readNonEmptyText(readFieldPath(row, path)))
			.filter((value): value is string => Boolean(value));
		const label = labelValue ?? subtitles[0] ?? id;
		const subtitle = subtitles.find((candidate) => candidate !== label);
		const avatarUrl = rowRefs[index]!
			.map((ref) => ('url' in ref ? ref.url : urls.get(ref.fileId)))
			.find((url): url is string => Boolean(url));
		const badge = fields.badgePath ? readNonEmptyText(readFieldPath(row, fields.badgePath)) : undefined;
		const initials = fields.initialsPath ? readNonEmptyText(readFieldPath(row, fields.initialsPath)) : undefined;

		return [
			{
				value: id,
				label,
				...(subtitle ? { subtitle } : {}),
				...(avatarUrl ? { avatarUrl } : {}),
				...(badge ? { badge } : {}),
				...(initials ? { initials } : {}),
				table: sourceTable,
				raw: row,
			},
		];
	});
}

function collectOptionSelectionPaths(
	fields: ResolvedMetaOptionFields,
	extraPaths: readonly MetaFieldPath[],
): MetaFieldPath[] {
	return dedupeFieldPaths([
		fields.idPath,
		...fields.labelPaths,
		...fields.subtitlePaths,
		...fields.avatarPaths,
		...(fields.badgePath ? [fields.badgePath] : []),
		...(fields.initialsPath ? [fields.initialsPath] : []),
		...extraPaths,
	]);
}

/**
 * Headless, framework-agnostic options adapter over any `_meta` table.
 * Powers pickers, autocompletes, relation inputs, and `useMetaOptions`.
 */
export function createMetaOptionsAdapter(options: MetaOptionsAdapterOptions): MetaOptionsAdapter {
	const session = resolveMetaSession(options);
	const {
		table: defaultTable,
		fieldMapping: defaultMapping,
		preset = 'default',
		searchFields,
		queryParams,
		scopeEntityId: defaultScopeEntityId,
		storage,
		avatarWidth = DEFAULT_AVATAR_WIDTH,
		onError,
	} = options;

	async function reported<T>(work: () => Promise<T>): Promise<T> {
		try {
			return await work();
		} catch (error) {
			onError?.(toError(error));
			throw error;
		}
	}

	return {
		session,
		table: defaultTable,
		fieldMapping: defaultMapping,
		queryParams,

		fetchPage: (params = { query: '' }) =>
			reported(async () => {
				const tableRef = params.table ?? defaultTable;
				if (!tableRef) {
					throw new Error('A `table` name is required to fetch `_meta` options.');
				}
				const model = await session.model(tableRef);
				const mapping = params.fieldMapping ?? defaultMapping;
				const fields = await resolveMetaOptionFields(session, model, mapping, preset);
				const stepCache = new Map<string, MetaRelationStep>([['', createBaseRelationStep(model)]]);

				const selectFieldNames = params.selectFields ?? queryParams?.selectFields ?? [];
				const extraPaths = await Promise.all(
					selectFieldNames.map((name) => resolveFieldPath(session, model, name, stepCache)),
				);
				const selection = selectionForFieldPaths(collectOptionSelectionPaths(fields, extraPaths));

				const queryText = params.query ?? '';
				let searchClause: Record<string, unknown> | null = null;
				if (queryText.trim().length > 0) {
					const targetPaths = searchFields
						? await Promise.all(searchFields.map((name) => resolveFieldPath(session, model, name, stepCache)))
						: dedupeFieldPaths([...fields.labelPaths, ...fields.subtitlePaths]);
					searchClause = buildSearchWhere(model, targetPaths, queryText);
				}

				const scopeId = params.scopeEntityId ?? defaultScopeEntityId;
				const scopeClause = scopeId !== undefined ? buildScopeWhere(model, scopeId) : null;
				const hostFilter = params.filter ?? queryParams?.filter;
				const where = combineWhere(model, combineWhere(model, hostFilter, scopeClause), searchClause);

				const document = buildListDocument(model, {
					first: params.first ?? queryParams?.first,
					after: params.after,
					columns: selection.columns,
					relations: selection.relations,
					orderBy: sortSpecsFrom(model, params.orderBy ?? queryParams?.orderBy, fields.baseSortField),
					where,
				});
				const page = document.read(await session.execute(document.source, document.variables));

				return {
					model,
					items: await mapRowsToPickerOptions({
						rows: page.rows,
						fields,
						sourceTable: tableRef,
						storage,
						avatarWidth,
						onError,
					}),
					pageInfo: {
						hasNextPage: page.pageInfo?.hasNextPage ?? false,
						endCursor: page.pageInfo?.endCursor ?? null,
						...(page.totalCount === null ? {} : { totalCount: page.totalCount }),
					},
				};
			}),

		resolveByIds: (ids, context = {}) =>
			reported(async () => {
				if (ids.length === 0) return [];
				const tableRef = context.table ?? defaultTable;
				if (!tableRef) {
					throw new Error('A `table` name is required to resolve `_meta` options by id.');
				}
				const model = await session.model(tableRef);
				const mapping = context.fieldMapping ?? defaultMapping;
				const fields = await resolveMetaOptionFields(session, model, mapping, preset);
				const stepCache = new Map<string, MetaRelationStep>([['', createBaseRelationStep(model)]]);

				const selectFieldNames = context.selectFields ?? queryParams?.selectFields ?? [];
				const extraPaths = await Promise.all(
					selectFieldNames.map((name) => resolveFieldPath(session, model, name, stepCache)),
				);
				const selection = selectionForFieldPaths(collectOptionSelectionPaths(fields, extraPaths));

				const plan = buildKeyFilter(model, fields.idPath, ids);
				if (plan.batches.length === 0) return [];
				const scopeId = context.scopeEntityId ?? defaultScopeEntityId;
				const scopeWhere = scopeId !== undefined ? buildScopeWhere(model, scopeId) : null;

				const pages = await Promise.all(
					plan.batches.map(async (batch) => {
						const where = combineWhere(model, scopeWhere, plan.buildWhere(batch));
						const document = buildListDocument(model, {
							first: plan.filterPath.length === 0 ? batch.length : undefined,
							columns: selection.columns,
							relations: selection.relations,
							where,
							totalCount: false,
							pageInfo: false,
						});
						return document.read(await session.execute(document.source, document.variables));
					}),
				);

				const optionsList = await mapRowsToPickerOptions({
					rows: pages.flatMap((page) => page.rows),
					fields,
					sourceTable: tableRef,
					storage,
					avatarWidth,
					onError,
				});
				if (plan.filterPath.length === 0) return optionsList;
				const seen = new Set<string>();
				return optionsList.filter((option) => {
					if (seen.has(option.value)) return false;
					seen.add(option.value);
					return true;
				});
			}),
	};
}
