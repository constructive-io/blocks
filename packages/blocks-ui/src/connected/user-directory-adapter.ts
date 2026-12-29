import {
	TableModelError,
	buildListDocument,
	createTableModelResolver,
	findMetaTable,
	loadMeta,
	metaTablesOf,
	pgFieldToCamelCase,
	tableKeyOf,
	type ColumnModel,
	type GraphQLExecutor,
	type ListDocumentOptions,
	type MetaschemaTable,
	type RowRecord,
	type SortSpec,
	type StorageTransport,
	type TableModel,
	type TableModelResolver,
} from '@constructive-io/data';
import type { PickerOption, RelationQueryParams } from '@constructive-io/ui';

import {
	normalizeUserDirectoryItem,
	type ResolvedUserFieldMapping,
	type UserDirectoryFetchHandler,
	type UserDirectoryResolveByIdsHandler,
	type UserFieldMapping,
} from '../user-directory';
import { readAvatarRef, resolveImageUrls, toError } from './avatar-ref';

const SEARCH_OPERATORS = ['includesInsensitive', 'includes'] as const;
/** Columns people are looked up by, when the table has them. */
const PERSON_FIELDS = [
	'name', 'displayName', 'fullName', 'firstName', 'middleName', 'lastName', 'nickname',
	'username', 'email', 'workEmail', 'phone', 'phoneNumber', 'title', 'jobTitle',
] as const;
const AVATAR_FIELDS = ['avatarUrl', 'avatar', 'profilePicture'] as const;
const DEFAULT_AVATAR_WIDTH = 96;

export interface ConstructiveUserDirectoryOptions {
	/** Runs one GraphQL document against the API that serves the table. Rejects on GraphQL errors. */
	execute: GraphQLExecutor;
	/** Default table: its SQL or list field name (`users`, `org_members`), type name (`User`), or `schema.Type` key. */
	table?: string;
	/** Default columns, as GraphQL field names or SQL column names. */
	fieldMapping?: UserFieldMapping;
	/** Default `selectFields`, `first`, `orderBy` and `filter`. */
	queryParams?: RelationQueryParams;
	/** Columns the search text is matched against. Default: the name and subtitle columns and every name, username, email, phone and title column. */
	searchFields?: readonly string[];
	/** Transport for the dedicated `storage` API. Without it, only avatars stored as URLs are shown. */
	storage?: StorageTransport;
	/** Width of avatar thumbnails, in device pixels. Default 96. */
	avatarWidth?: number;
	/** A table model resolver to share with other data components. Default: loaded from `_meta` on first use. */
	resolver?: TableModelResolver;
	/** Called when a request fails. The picker itself only shows an empty list. */
	onError?: (error: Error) => void;
}

export interface ConstructiveUserDirectoryAdapter {
	table?: string;
	fieldMapping?: UserFieldMapping;
	queryParams?: RelationQueryParams;
	fetchUsers: UserDirectoryFetchHandler;
	resolveUsersByIds: UserDirectoryResolveByIdsHandler;
}

function findTable(tables: readonly MetaschemaTable[], ref: string): MetaschemaTable {
	if (tables.some((table) => table.name === ref || tableKeyOf(table) === ref)) return findMetaTable(tables, ref);
	const field = pgFieldToCamelCase(ref);
	const matches = tables.filter((table) => table.tableName === ref || table.query?.all === field);
	if (matches.length > 1) {
		const candidates = matches.map(tableKeyOf);
		throw new TableModelError(
			'TABLE_AMBIGUOUS',
			`More than one table is called "${ref}". Choose one of: ${candidates.join(', ')}.`,
			{ candidates },
		);
	}
	return matches[0] ?? findMetaTable(tables, ref);
}

function findColumn(model: TableModel, name: string): ColumnModel | undefined {
	const readable = model.columns.filter((column) => column.readable);
	return (
		readable.find((column) => column.name === name) ??
		readable.find((column) => column.columnName === name) ??
		readable.find((column) => column.name === pgFieldToCamelCase(name))
	);
}

function requireColumn(model: TableModel, name: string): ColumnModel {
	const column = findColumn(model, name);
	if (!column) {
		throw new TableModelError('UNKNOWN_FIELD', `"${name}" is not a column this table can show.`, { tableKey: model.key });
	}
	return column;
}

/** The mapping as real column names. `id` and `name` are the picker's defaults, so they fall back to the model. */
function resolveMapping(model: TableModel, mapping: ResolvedUserFieldMapping): ResolvedUserFieldMapping {
	const pick = (name: string, fallback: string | undefined, isDefault: boolean) =>
		(findColumn(model, name) ?? requireColumn(model, isDefault && fallback ? fallback : name)).name;
	const optional = (name: string | undefined) => (name ? requireColumn(model, name).name : undefined);
	const primaryKey = model.primaryKey.length === 1 ? model.primaryKey[0] : undefined;
	const avatar =
		AVATAR_FIELDS.map((name) => findColumn(model, name)).find(Boolean) ??
		model.columns.find((column) => column.readable && column.value.file?.kind === 'image');
	return {
		idField: pick(mapping.idField, primaryKey, mapping.idField === 'id'),
		nameField: pick(mapping.nameField, model.display.fields[0], mapping.nameField === 'name'),
		subtitleField: optional(mapping.subtitleField) ?? findColumn(model, 'email')?.name,
		avatarField: optional(mapping.avatarField) ?? avatar?.name,
		badgeField: optional(mapping.badgeField),
		initialsField: optional(mapping.initialsField),
	};
}

function listColumns(mapping: ResolvedUserFieldMapping, model: TableModel, selectFields: readonly string[] = []): string[] {
	return [
		...new Set([
			...Object.values(mapping).filter((name): name is string => Boolean(name)),
			...selectFields.map((name) => requireColumn(model, name).name),
		]),
	];
}

/** Sort by the server's enum values (`FULL_NAME_ASC`, `PRIMARY_KEY_ASC`, `NATURAL`) or by column name, ascending. */
function sortSpecs(
	model: TableModel,
	orderBy: string | readonly string[] | undefined,
	nameField: string,
): SortSpec[] | undefined {
	const values = typeof orderBy === 'string' ? [orderBy] : (orderBy ?? []);
	if (values.length === 0) {
		return model.operations.list?.orderBy && findColumn(model, nameField)?.sort
			? [{ field: nameField, direction: 'asc' }]
			: undefined;
	}
	return values.flatMap((value): SortSpec[] => {
		if (value === 'NATURAL') return [];
		const primaryKey = /^PRIMARY_KEY_(ASC|DESC)$/.exec(value);
		if (primaryKey) {
			const direction = primaryKey[1] === 'DESC' ? 'desc' : 'asc';
			return model.primaryKey.map((field) => ({ field, direction }));
		}
		for (const column of model.columns) {
			if (column.sort?.asc === value) return [{ field: column.name, direction: 'asc' }];
			if (column.sort?.desc === value) return [{ field: column.name, direction: 'desc' }];
		}
		return [{ field: findColumn(model, value)?.name ?? value, direction: 'asc' }];
	});
}

/** Picker values are strings; `Int` and `Float` filters only take numbers. Null when the value cannot be one. */
function idForFilter(id: string, typeName: string | undefined): string | number | null {
	if (typeName !== 'Int' && typeName !== 'Float') return id;
	const number = id.trim() ? Number(id) : NaN;
	return (typeName === 'Int' ? Number.isInteger(number) : Number.isFinite(number)) ? number : null;
}

function unavailableFilter(model: TableModel, message: string): TableModelError {
	return new TableModelError('FILTER_UNAVAILABLE', message, { tableKey: model.key });
}

function searchWhere(model: TableModel, fields: readonly string[], query: string): Record<string, unknown> | null {
	const text = query.trim();
	if (!text) return null;
	const parts = [...new Set(fields)].flatMap((name) => {
		const { filter, value } = requireColumn(model, name);
		const operator = SEARCH_OPERATORS.find((candidate) => filter?.operators.some((entry) => entry.name === candidate));
		return filter && operator && !value.isArray ? [{ [filter.field]: { [operator]: text } }] : [];
	});
	if (parts.length === 0) throw unavailableFilter(model, 'This table cannot be searched by the chosen columns.');
	return parts.length > 1 && model.operations.list?.logicalOperators.includes('or') ? { or: parts } : parts[0]!;
}

function combineWhere(
	model: TableModel,
	filter: Record<string, unknown> | undefined,
	search: Record<string, unknown> | null,
): Record<string, unknown> | undefined {
	if (!filter || Object.keys(filter).length === 0) return search ?? undefined;
	if (!search) return filter;
	if (model.operations.list?.logicalOperators.includes('and')) return { and: [filter, search] };
	if (Object.keys(search).some((key) => key in filter)) {
		throw unavailableFilter(model, 'This table cannot combine the search with its filter.');
	}
	return { ...filter, ...search };
}

/**
 * A user directory over any table `_meta` describes. Spread it into
 * `UserDirectoryProvider` (or one entry of its `sources`), or pass it to
 * `ConstructiveUserDirectoryProvider`. Create it once, outside render or memoized.
 */
export function createConstructiveUserDirectoryAdapter({
	execute,
	table,
	fieldMapping,
	queryParams,
	searchFields,
	storage,
	avatarWidth = DEFAULT_AVATAR_WIDTH,
	resolver: sharedResolver,
	onError,
}: ConstructiveUserDirectoryOptions): ConstructiveUserDirectoryAdapter {
	let loading: Promise<TableModelResolver> | null = sharedResolver ? Promise.resolve(sharedResolver) : null;
	const loadResolver = () => {
		loading ??= loadMeta(execute)
			.then(({ meta }) => createTableModelResolver(metaTablesOf(meta)))
			.catch((error: unknown) => {
				loading = null;
				throw error;
			});
		return loading;
	};

	async function resolveModel(ref: string): Promise<TableModel> {
		const resolver = await loadResolver();
		return resolver.resolve(execute, tableKeyOf(findTable(resolver.tables, ref)));
	}

	async function list(model: TableModel, options: ListDocumentOptions) {
		const document = buildListDocument(model, options);
		return document.read(await execute(document.source, document.variables));
	}

	/** Avatars are decoration: a storage failure is reported and the rows still show. */
	async function avatarUrls(refs: readonly ReturnType<typeof readAvatarRef>[]): Promise<Map<string, string>> {
		const ids = refs.flatMap((ref) => (ref && 'fileId' in ref ? [ref.fileId] : []));
		if (!storage || ids.length === 0) return new Map();
		try {
			return await resolveImageUrls(storage, ids, avatarWidth);
		} catch (error) {
			onError?.(toError(error));
			return new Map();
		}
	}

	async function toOptions(
		rows: readonly RowRecord[],
		mapping: ResolvedUserFieldMapping,
		sourceTable: string,
	): Promise<PickerOption[]> {
		const { avatarField, nameField } = mapping;
		const refs = rows.map((row) => (avatarField ? readAvatarRef(row[avatarField]) : null));
		const urls = await avatarUrls(refs);
		return rows.flatMap((row, index) => {
			const ref = refs[index];
			const avatarUrl = ref ? ('url' in ref ? ref.url : urls.get(ref.fileId)) : undefined;
			const option = normalizeUserDirectoryItem(
				avatarField ? { ...row, [avatarField]: avatarUrl } : row,
				mapping,
				undefined,
				sourceTable,
			);
			if (!option) return [];
			// A user without a name is shown by the subtitle (an email), not by an id.
			const unnamed = !String(row[nameField] ?? '').trim() && option.subtitle;
			return [{ ...option, ...(unnamed ? { label: unnamed, subtitle: undefined } : {}), raw: row }];
		});
	}

	async function reported<T>(work: () => Promise<T>): Promise<T> {
		try {
			return await work();
		} catch (error) {
			onError?.(toError(error));
			throw error;
		}
	}

	return {
		table,
		fieldMapping,
		queryParams,

		fetchUsers: (params) =>
			reported(async () => {
				const model = await resolveModel(params.table);
				const mapping = resolveMapping(model, params.fieldMapping);
				const searched = searchFields ?? [
					mapping.nameField,
					...(mapping.subtitleField ? [mapping.subtitleField] : []),
					...PERSON_FIELDS.flatMap((name) => findColumn(model, name)?.name ?? []),
				];
				const page = await list(model, {
					first: params.first,
					after: params.after,
					columns: listColumns(mapping, model, params.selectFields),
					orderBy: sortSpecs(model, params.orderBy, mapping.nameField),
					where: combineWhere(model, params.filter, searchWhere(model, searched, params.query)),
				});
				return {
					items: await toOptions(page.rows, mapping, params.table),
					pageInfo: {
						hasNextPage: page.pageInfo?.hasNextPage ?? false,
						endCursor: page.pageInfo?.endCursor ?? null,
						...(page.totalCount === null ? {} : { totalCount: page.totalCount }),
					},
				};
			}),

		// The filter is left out on purpose: a selected user who no longer matches it still needs a name.
		resolveUsersByIds: (ids, context) =>
			reported(async () => {
				if (ids.length === 0) return [];
				const model = await resolveModel(context.table);
				const mapping = resolveMapping(model, context.fieldMapping);
				const filter = requireColumn(model, mapping.idField).filter;
				const operator = ['in', 'equalTo'].flatMap((name) => filter?.operators.find((entry) => entry.name === name) ?? [])[0];
				if (!filter || !operator) {
					throw unavailableFilter(model, 'Users cannot be looked up by id on this table.');
				}
				const batched = operator.name === 'in';
				const keys = ids.flatMap((id) => idForFilter(id, operator.input.typeName) ?? []);
				if (keys.length === 0) return [];
				const pages = await Promise.all(
					(batched ? [keys] : keys.map((key) => [key])).map((batch) =>
						list(model, {
							first: batch.length,
							columns: listColumns(mapping, model, context.queryParams?.selectFields),
							where: { [filter.field]: batched ? { in: batch } : { equalTo: batch[0] } },
							totalCount: false,
							pageInfo: false,
						}),
					),
				);
				return toOptions(pages.flatMap((page) => page.rows), mapping, context.table);
			}),
	};
}
