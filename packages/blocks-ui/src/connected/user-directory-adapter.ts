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
	type NestedRelationSelection,
	type RelationModel,
	type RowRecord,
	type SortSpec,
	type StorageTransport,
	type TableModel,
	type TableModelResolver,
} from '@constructive-io/data';
import type { PickerOption, RelationQueryParams } from '@constructive-io/ui';

import {
	type ResolvedUserFieldMapping,
	type UserDirectoryFetchHandler,
	type UserDirectoryResolveByIdsHandler,
	type UserFieldMapping,
} from '../user-directory';
import { readAvatarRef, resolveImageUrls, toError } from './avatar-ref';

const SEARCH_OPERATORS = ['includesInsensitive', 'includes'] as const;
/** Ordered display-name column candidates when auto-detecting across user/profile tables. */
const NAME_FIELDS = ['displayName', 'fullName', 'name', 'nickname', 'username'] as const;
/** Ordered email/handle/title subtitle candidates when auto-detecting. */
const EMAIL_FIELDS = ['email', 'workEmail'] as const;
const HANDLE_FIELDS = ['handle', 'username', 'title', 'jobTitle'] as const;
/** Columns people are looked up by, when the table or its profile relation has them. */
const PERSON_FIELDS = [
	'name', 'displayName', 'fullName', 'firstName', 'middleName', 'lastName', 'nickname',
	'username', 'handle', 'email', 'workEmail', 'phone', 'phoneNumber', 'title', 'jobTitle', 'bio',
] as const;
const AVATAR_FIELDS = ['avatarUrl', 'avatar', 'profilePicture', 'photo', 'imageUrl'] as const;
const DEFAULT_AVATAR_WIDTH = 96;

const USER_TABLE_RE = /^users?$/i;
const PROFILE_TABLE_RE = /^(user_?)?profiles?$/i;

export interface ConstructiveUserDirectoryOptions {
	/** Runs one GraphQL document against the API that serves the table. Rejects on GraphQL errors. */
	execute: GraphQLExecutor;
	/** Default table: its SQL or list field name (`users`, `org_members`), type name (`User`), or `schema.Type` key. */
	table?: string;
	/** Default columns, as GraphQL field names, SQL column names, or dotted relation paths (e.g. `profile.displayName`). */
	fieldMapping?: UserFieldMapping;
	/**
	 * Relation field on the base table pointing to the user record (e.g. `'user'` on `org_members`).
	 * Auto-detected from `_meta` when omitted; pass `false` to disable.
	 */
	userRelation?: string | false;
	/**
	 * Relation field pointing to the profile record (e.g. `'profile'` or `'userProfile'`),
	 * traversed on the resolved user table or directly on the base table.
	 * Auto-detected from `_meta` when omitted; pass `false` to disable.
	 */
	profileRelation?: string | false;
	/** Default `selectFields`, `first`, `orderBy` and `filter`. */
	queryParams?: RelationQueryParams;
	/** Columns the search text is matched against. Default: the name and subtitle columns and every name, username, handle, email, phone, title and bio column across the base table and traversed relations. */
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

interface RelationStep {
	model: TableModel;
	/** Relation on the previous step that led here, or null for the base table. */
	relation: RelationModel | null;
	/** GraphQL relation field path from the base row (e.g. `[]`, `['profile']`, `['user', 'profile']`). */
	path: readonly string[];
	/** Filter input field path from the base table's filter, or null when a step along the path cannot filter. */
	filterPath: readonly string[] | null;
	role: 'base' | 'user' | 'profile';
}

interface FieldRef {
	step: RelationStep;
	column: ColumnModel;
}

interface ResolvedChainFields {
	idRef: FieldRef;
	nameRefs: readonly FieldRef[];
	subtitleRefs: readonly FieldRef[];
	avatarRefs: readonly FieldRef[];
	badgeRef?: FieldRef;
	initialsRef?: FieldRef;
	explicitSubtitle: boolean;
	/** Primary base column for default sorting, if the base table itself owns a name column. */
	baseSortField?: string;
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

function singleObjectRelations(model: TableModel, visited: ReadonlySet<string>): RelationModel[] {
	return model.relations.filter(
		(relation) =>
			relation.readable &&
			relation.shape === 'object' &&
			(relation.kind === 'hasOne' || relation.kind === 'belongsTo') &&
			relation.targetKey != null &&
			!visited.has(relation.targetKey),
	);
}

function findNamedRelation(model: TableModel, name: string, visited: ReadonlySet<string>): RelationModel | undefined {
	const camel = pgFieldToCamelCase(name);
	return singleObjectRelations(model, visited).find(
		(relation) => relation.fieldName === name || relation.fieldName === camel,
	);
}

function detectUserRelation(model: TableModel, visited: ReadonlySet<string>): RelationModel | undefined {
	if (USER_TABLE_RE.test(model.name) || PROFILE_TABLE_RE.test(model.name)) return undefined;
	const candidates = singleObjectRelations(model, visited);
	return (
		candidates.find((relation) => relation.fieldName === 'user') ??
		candidates.find((relation) => relation.fieldName === 'member' && USER_TABLE_RE.test(relation.targetName)) ??
		candidates.find(
			(relation) =>
				relation.kind === 'belongsTo' &&
				USER_TABLE_RE.test(relation.targetName) &&
				(relation.fieldName === 'userByUserId' ||
					(relation.keys.length === 1 && relation.keys[0]?.local === 'userId')),
		)
	);
}

function detectProfileRelation(model: TableModel, visited: ReadonlySet<string>): RelationModel | undefined {
	if (PROFILE_TABLE_RE.test(model.name)) return undefined;
	const candidates = singleObjectRelations(model, visited);
	const byKind = [
		...candidates.filter((relation) => relation.kind === 'hasOne'),
		...candidates.filter((relation) => relation.kind === 'belongsTo'),
	];
	return (
		byKind.find((relation) => relation.fieldName === 'profile' || relation.fieldName === 'userProfile') ??
		byKind.find((relation) => /^(user)?[Pp]rofileBy/.test(relation.fieldName)) ??
		byKind.find((relation) => PROFILE_TABLE_RE.test(relation.targetName))
	);
}

function findFieldInChain(
	chain: readonly RelationStep[],
	name: string,
	preferOrder: readonly RelationStep[] = chain,
): FieldRef | undefined {
	if (name.includes('.')) {
		const segments = name.split('.').filter(Boolean);
		const colName = segments.pop();
		if (!colName) return undefined;
		const relPath = segments.map((segment) => pgFieldToCamelCase(segment));
		const step =
			chain.find(
				(candidate) =>
					candidate.path.length === relPath.length &&
					candidate.path.every((part, index) => part === relPath[index] || part === segments[index]),
			) ??
			chain.find(
				(candidate) =>
					candidate.path.length > 0 &&
					relPath.length === 1 &&
					(candidate.path[candidate.path.length - 1] === relPath[0] ||
						candidate.path[candidate.path.length - 1] === segments[0]),
			);
		if (!step) return undefined;
		const column = findColumn(step.model, colName);
		return column ? { step, column } : undefined;
	}
	for (const step of preferOrder) {
		const column = findColumn(step.model, name);
		if (column) return { step, column };
	}
	return undefined;
}

function requireFieldInChain(
	chain: readonly RelationStep[],
	name: string,
	preferOrder: readonly RelationStep[] = chain,
): FieldRef {
	const ref = findFieldInChain(chain, name, preferOrder);
	if (!ref) {
		throw new TableModelError('UNKNOWN_FIELD', `"${name}" is not a column this table can show.`, {
			tableKey: chain[0]?.model.key,
		});
	}
	return ref;
}

function dedupeRefs(refs: readonly FieldRef[]): FieldRef[] {
	const seen = new Set<string>();
	const out: FieldRef[] = [];
	for (const ref of refs) {
		const key = `${ref.step.path.join('.')}:${ref.column.name}`;
		if (seen.has(key)) continue;
		seen.add(key);
		out.push(ref);
	}
	return out;
}

/** Resolve field mappings across `base`, optional `user`, and optional `profile` steps. */
function resolveChainFields(
	chain: readonly RelationStep[],
	mapping: ResolvedUserFieldMapping,
): ResolvedChainFields {
	const base = chain[0]!;
	const profileFirst = [...chain].reverse();
	const baseFirst = [...chain];

	const primaryKey = base.model.primaryKey.length === 1 ? base.model.primaryKey[0] : undefined;
	const idRef =
		mapping.idField === 'id'
			? (findFieldInChain(chain, 'id', [base]) ??
				(primaryKey ? requireFieldInChain(chain, primaryKey, [base]) : requireFieldInChain(chain, 'id', [base])))
			: requireFieldInChain(chain, mapping.idField, [base, ...chain.slice(1)]);

	const isDefaultName = mapping.nameField === 'name';
	let nameRefs: FieldRef[];
	if (!isDefaultName) {
		nameRefs = [requireFieldInChain(chain, mapping.nameField, baseFirst)];
	} else {
		const detected: FieldRef[] = [];
		for (const step of profileFirst) {
			for (const candidate of NAME_FIELDS) {
				const column = findColumn(step.model, candidate);
				if (column) detected.push({ step, column });
			}
			const displayField = step.model.display.fields[0];
			if (displayField) {
				const column = findColumn(step.model, displayField);
				if (column && !column.isPrimaryKey && !column.isForeignKey) detected.push({ step, column });
			}
		}
		if (detected.length === 0) {
			const fallbackName = base.model.display.fields[0] ?? primaryKey;
			if (fallbackName) {
				const column = findColumn(base.model, fallbackName);
				if (column) detected.push({ step: base, column });
			}
		}
		if (detected.length === 0) {
			throw new TableModelError('UNKNOWN_FIELD', `"${mapping.nameField}" is not a column this table can show.`, {
				tableKey: base.model.key,
			});
		}
		nameRefs = dedupeRefs(detected);
	}

	const explicitSubtitle = Boolean(mapping.subtitleField);
	let subtitleRefs: FieldRef[];
	if (mapping.subtitleField) {
		subtitleRefs = [requireFieldInChain(chain, mapping.subtitleField, baseFirst)];
	} else {
		const detected: FieldRef[] = [];
		for (const fieldName of EMAIL_FIELDS) {
			for (const step of baseFirst) {
				const column = findColumn(step.model, fieldName);
				if (column) detected.push({ step, column });
			}
		}
		for (const fieldName of HANDLE_FIELDS) {
			for (const step of profileFirst) {
				const column = findColumn(step.model, fieldName);
				if (column) detected.push({ step, column });
			}
		}
		subtitleRefs = dedupeRefs(detected);
	}

	let avatarRefs: FieldRef[];
	if (mapping.avatarField) {
		avatarRefs = [requireFieldInChain(chain, mapping.avatarField, baseFirst)];
	} else {
		const detected: FieldRef[] = [];
		for (const step of profileFirst) {
			for (const fieldName of AVATAR_FIELDS) {
				const column = findColumn(step.model, fieldName);
				if (column) detected.push({ step, column });
			}
			for (const column of step.model.columns) {
				if (column.readable && column.value.file?.kind === 'image') detected.push({ step, column });
			}
		}
		avatarRefs = dedupeRefs(detected);
	}

	const badgeRef = mapping.badgeField ? requireFieldInChain(chain, mapping.badgeField, baseFirst) : undefined;
	const initialsRef = mapping.initialsField ? requireFieldInChain(chain, mapping.initialsField, baseFirst) : undefined;
	const baseNameRef = nameRefs.find((ref) => ref.step === base);

	return {
		idRef,
		nameRefs,
		subtitleRefs,
		avatarRefs,
		badgeRef,
		initialsRef,
		explicitSubtitle,
		baseSortField: baseNameRef?.column.name,
	};
}

function buildSelectionForChain(
	chain: readonly RelationStep[],
	fields: ResolvedChainFields,
	selectFields: readonly string[] = [],
): { columns: string[]; relations: NestedRelationSelection[] | undefined } {
	const byStep = new Map<RelationStep, Set<string>>();
	for (const step of chain) byStep.set(step, new Set());
	const addRef = (ref: FieldRef | undefined) => {
		if (ref) byStep.get(ref.step)?.add(ref.column.name);
	};

	addRef(fields.idRef);
	for (const ref of fields.nameRefs) addRef(ref);
	for (const ref of fields.subtitleRefs) addRef(ref);
	for (const ref of fields.avatarRefs) addRef(ref);
	addRef(fields.badgeRef);
	addRef(fields.initialsRef);

	for (const name of selectFields) {
		addRef(requireFieldInChain(chain, name, chain));
	}

	const base = chain[0]!;
	const columns = [...(byStep.get(base) ?? [])];
	if (chain.length === 1) return { columns, relations: undefined };

	let nested: NestedRelationSelection | undefined;
	for (let index = chain.length - 1; index >= 1; index -= 1) {
		const step = chain[index]!;
		nested = {
			fieldName: step.relation!.fieldName,
			model: step.model,
			columns: [...(byStep.get(step) ?? [])],
			...(nested ? { relations: [nested] } : {}),
		};
	}
	return { columns, relations: nested ? [nested] : undefined };
}

function readFieldValue(row: RowRecord, ref: FieldRef): unknown {
	let current: unknown = row;
	for (const segment of ref.step.path) {
		if (!current || typeof current !== 'object') return undefined;
		current = (current as Record<string, unknown>)[segment];
	}
	if (!current || typeof current !== 'object') return undefined;
	return (current as Record<string, unknown>)[ref.column.name];
}

function readNonEmptyText(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	const text = String(value).trim();
	return text.length > 0 ? text : undefined;
}

/** Sort by the server's enum values (`FULL_NAME_ASC`, `PRIMARY_KEY_ASC`, `NATURAL`) or by column name, ascending. */
function sortSpecs(
	model: TableModel,
	orderBy: string | readonly string[] | undefined,
	defaultSortField: string | undefined,
): SortSpec[] | undefined {
	const values = typeof orderBy === 'string' ? [orderBy] : (orderBy ?? []);
	if (values.length === 0) {
		return model.operations.list?.orderBy && defaultSortField && findColumn(model, defaultSortField)?.sort
			? [{ field: defaultSortField, direction: 'asc' }]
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

function wrapFilterPath(path: readonly string[], leaf: Record<string, unknown>): Record<string, unknown> {
	let current = leaf;
	for (let index = path.length - 1; index >= 0; index -= 1) {
		current = { [path[index]!]: current };
	}
	return current;
}

function searchWhere(
	chain: readonly RelationStep[],
	fields: ResolvedChainFields,
	explicitSearchFields: readonly string[] | undefined,
	query: string,
): Record<string, unknown> | null {
	const text = query.trim();
	if (!text) return null;
	const base = chain[0]!;

	const targetRefs: FieldRef[] = explicitSearchFields
		? explicitSearchFields.map((name) => requireFieldInChain(chain, name, chain))
		: dedupeRefs([
			...fields.nameRefs,
			...fields.subtitleRefs,
			...chain.flatMap((step) =>
				PERSON_FIELDS.flatMap((name) => {
					const column = findColumn(step.model, name);
					return column ? [{ step, column }] : [];
				}),
			),
		]);

	const parts = targetRefs.flatMap(({ step, column }) => {
		if (!step.filterPath) return [];
		const { filter, value } = column;
		const operator = SEARCH_OPERATORS.find((candidate) => filter?.operators.some((entry) => entry.name === candidate));
		if (!filter || !operator || value.isArray) return [];
		return [wrapFilterPath(step.filterPath, { [filter.field]: { [operator]: text } })];
	});

	if (parts.length === 0) throw unavailableFilter(base.model, 'This table cannot be searched by the chosen columns.');
	return parts.length > 1 && base.model.operations.list?.logicalOperators.includes('or') ? { or: parts } : parts[0]!;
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
 * A user directory over any table `_meta` describes, automatically traversing
 * `user -> profile` and `membership -> user -> profile` relations when present.
 * Spread it into `UserDirectoryProvider` (or one entry of its `sources`), or pass
 * it to `ConstructiveUserDirectoryProvider`. Create it once, outside render or memoized.
 */
export function createConstructiveUserDirectoryAdapter({
	execute,
	table,
	fieldMapping,
	userRelation,
	profileRelation,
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

	async function resolveChain(ref: string): Promise<RelationStep[]> {
		const resolver = await loadResolver();
		const baseModel = await resolver.resolve(execute, tableKeyOf(findTable(resolver.tables, ref)));
		const visited = new Set<string>([baseModel.key]);
		const baseStep: RelationStep = {
			model: baseModel,
			relation: null,
			path: [],
			filterPath: [],
			role: 'base',
		};
		const chain: RelationStep[] = [baseStep];

		let userStep: RelationStep | undefined;
		if (userRelation !== false) {
			const rel =
				typeof userRelation === 'string'
					? findNamedRelation(baseModel, userRelation, visited)
					: detectUserRelation(baseModel, visited);
			if (typeof userRelation === 'string' && !rel) {
				throw new TableModelError('UNKNOWN_FIELD', `"${userRelation}" is not a readable relation of this table.`, {
					tableKey: baseModel.key,
				});
			}
			if (rel?.targetKey) {
				const userModel = await resolver.resolve(execute, rel.targetKey);
				visited.add(userModel.key);
				userStep = {
					model: userModel,
					relation: rel,
					path: [rel.fieldName],
					filterPath: rel.filter ? [rel.filter.field] : null,
					role: 'user',
				};
				chain.push(userStep);
			}
		}

		if (profileRelation !== false) {
			const tip = userStep ?? baseStep;
			let parentStep = tip;
			let rel =
				typeof profileRelation === 'string'
					? findNamedRelation(tip.model, profileRelation, visited)
					: detectProfileRelation(tip.model, visited);
			if (!rel && typeof profileRelation === 'string' && userStep && userRelation === undefined) {
				rel = findNamedRelation(baseModel, profileRelation, visited);
				if (rel) parentStep = baseStep;
			}
			if (typeof profileRelation === 'string' && !rel) {
				throw new TableModelError('UNKNOWN_FIELD', `"${profileRelation}" is not a readable relation of this table.`, {
					tableKey: tip.model.key,
				});
			}
			if (rel?.targetKey) {
				const profileModel = await resolver.resolve(execute, rel.targetKey);
				visited.add(profileModel.key);
				if (parentStep === baseStep && userStep) {
					// Explicit profileRelation lives directly on baseModel; drop the auto-detected user step.
					chain.pop();
				}
				chain.push({
					model: profileModel,
					relation: rel,
					path: [...parentStep.path, rel.fieldName],
					filterPath:
						parentStep.filterPath && rel.filter ? [...parentStep.filterPath, rel.filter.field] : null,
					role: 'profile',
				});
			}
		}

		return chain;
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
		fields: ResolvedChainFields,
		sourceTable: string,
	): Promise<PickerOption[]> {
		const rowRefs = rows.map((row) =>
			fields.avatarRefs.flatMap((ref) => {
				const parsed = readAvatarRef(readFieldValue(row, ref));
				return parsed ? [parsed] : [];
			}),
		);
		const urls = await avatarUrls(rowRefs.flat());
		return rows.flatMap((row, index) => {
			const id = readNonEmptyText(readFieldValue(row, fields.idRef));
			if (!id) return [];
			const name = fields.nameRefs.map((ref) => readNonEmptyText(readFieldValue(row, ref))).find(Boolean);
			const subtitles = fields.subtitleRefs.map((ref) => readNonEmptyText(readFieldValue(row, ref))).filter(Boolean) as string[];
			const label = name ?? subtitles[0] ?? id;
			const subtitle = subtitles.find((candidate) => candidate !== label);
			const avatarUrl = rowRefs[index]!
				.map((ref) => ('url' in ref ? ref.url : urls.get(ref.fileId)))
				.find((url): url is string => Boolean(url));
			const badge = fields.badgeRef ? readNonEmptyText(readFieldValue(row, fields.badgeRef)) : undefined;
			const initials = fields.initialsRef ? readNonEmptyText(readFieldValue(row, fields.initialsRef)) : undefined;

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

	async function reported<T>(work: () => Promise<T>): Promise<T> {
		try {
			return await work();
		} catch (error) {
			onError?.(toError(error));
			throw error;
		}
	}

	const defaultMapping: ResolvedUserFieldMapping = {
		...fieldMapping,
		idField: fieldMapping?.idField ?? 'id',
		nameField: fieldMapping?.nameField ?? 'name',
	};

	return {
		table,
		fieldMapping,
		queryParams,

		fetchUsers: (params) =>
			reported(async () => {
				const chain = await resolveChain(params.table);
				const baseModel = chain[0]!.model;
				const fields = resolveChainFields(chain, params.fieldMapping ?? defaultMapping);
				const selection = buildSelectionForChain(chain, fields, params.selectFields);
				const page = await list(baseModel, {
					first: params.first,
					after: params.after,
					columns: selection.columns,
					relations: selection.relations,
					orderBy: sortSpecs(baseModel, params.orderBy, fields.baseSortField),
					where: combineWhere(baseModel, params.filter, searchWhere(chain, fields, searchFields, params.query)),
				});
				return {
					items: await toOptions(page.rows, fields, params.table),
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
				const chain = await resolveChain(context.table);
				const baseModel = chain[0]!.model;
				const fields = resolveChainFields(chain, context.fieldMapping ?? defaultMapping);
				const selection = buildSelectionForChain(chain, fields, context.queryParams?.selectFields);
				const idColumn = fields.idRef.column;
				const filter = idColumn.filter;
				const idFilterPath = fields.idRef.step.filterPath;
				const operator = ['in', 'equalTo'].flatMap((name) => filter?.operators.find((entry) => entry.name === name) ?? [])[0];
				if (!filter || !operator || idFilterPath === null) {
					throw unavailableFilter(baseModel, 'Users cannot be looked up by id on this table.');
				}
				const batched = operator.name === 'in';
				const keys = ids.flatMap((id) => idForFilter(id, operator.input.typeName) ?? []);
				if (keys.length === 0) return [];
				const pages = await Promise.all(
					(batched ? [keys] : keys.map((key) => [key])).map((batch) =>
						list(baseModel, {
							// Base-table primary-key lookups return at most one row per key; nested relation IDs (e.g. `user.id` on memberships) can match multiple base rows per user.
							first: idFilterPath.length === 0 ? batch.length : undefined,
							columns: selection.columns,
							relations: selection.relations,
							where: wrapFilterPath(idFilterPath, { [filter.field]: batched ? { in: batch } : { equalTo: batch[0] } }),
							totalCount: false,
							pageInfo: false,
						}),
					),
				);
				const options = await toOptions(pages.flatMap((page) => page.rows), fields, context.table);
				if (idFilterPath.length === 0) return options;
				const seen = new Set<string>();
				return options.filter((option) => {
					if (seen.has(option.value)) return false;
					seen.add(option.value);
					return true;
				});
			}),
	};
}
