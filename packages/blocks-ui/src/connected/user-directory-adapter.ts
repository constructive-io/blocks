import {
	TableModelError,
	buildKeyFilter,
	buildListDocument,
	buildSearchWhere,
	combineWhere,
	createBaseRelationStep,
	createChildRelationStep,
	createFieldPath,
	dedupeFieldPaths,
	findColumnByName,
	findToOneRelation,
	pgFieldToCamelCase,
	resolveDisplayRoles,
	selectionForFieldPaths,
	singleObjectRelations,
	sortSpecsFrom,
	type GraphQLExecutor,
	type ListDocumentOptions,
	type MetaFieldPath,
	type MetaRelationStep,
	type MetaSession,
	type RelationModel,
	type StorageTransport,
	type TableModel,
	type TableModelResolver,
} from '@constructive-io/data';
import type { RelationQueryParams } from '@constructive-io/ui';

import {
	type ResolvedUserFieldMapping,
	type UserDirectoryFetchHandler,
	type UserDirectoryResolveByIdsHandler,
	type UserFieldMapping,
} from '../user-directory';
import { toError } from './avatar-ref';
import { mapRowsToPickerOptions, resolveMetaSession, type ResolvedMetaOptionFields } from './meta-adapter';

/** Ordered email/handle/title subtitle candidates when auto-detecting across user/profile tables. */
const EMAIL_FIELDS = ['email', 'workEmail'] as const;
const HANDLE_FIELDS = ['handle', 'username', 'title', 'jobTitle'] as const;
/** Columns people are looked up by, when the table or its profile relation has them. */
const PERSON_FIELDS = [
	'name', 'displayName', 'fullName', 'firstName', 'middleName', 'lastName', 'nickname',
	'username', 'handle', 'email', 'workEmail', 'phone', 'phoneNumber', 'title', 'jobTitle', 'bio',
] as const;
const DEFAULT_AVATAR_WIDTH = 96;

const USER_TABLE_RE = /^users?$/i;
const PROFILE_TABLE_RE = /^(user_?)?profiles?$/i;

export interface ConstructiveUserDirectoryOptions {
	/** Shared `MetaSession` to reuse across containers. Takes precedence over `execute`. */
	session?: MetaSession;
	/** Runs one GraphQL document against the API that serves the table. Rejects on GraphQL errors. Required when `session` is omitted. */
	execute?: GraphQLExecutor;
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
	chain: readonly MetaRelationStep[],
	name: string,
	preferOrder: readonly MetaRelationStep[] = chain,
): MetaFieldPath | undefined {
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
		const column = findColumnByName(step.model, colName);
		return column ? createFieldPath(step, column) : undefined;
	}
	for (const step of preferOrder) {
		const column = findColumnByName(step.model, name);
		if (column) return createFieldPath(step, column);
	}
	return undefined;
}

function requireFieldInChain(
	chain: readonly MetaRelationStep[],
	name: string,
	preferOrder: readonly MetaRelationStep[] = chain,
): MetaFieldPath {
	const fieldPath = findFieldInChain(chain, name, preferOrder);
	if (!fieldPath) {
		throw new TableModelError('UNKNOWN_FIELD', `"${name}" is not a column this table can show.`, {
			tableKey: chain[0]?.model.key,
		});
	}
	return fieldPath;
}

/** Resolve field mappings across `base`, optional `user`, and optional `profile` steps. */
function resolveChainFields(
	chain: readonly MetaRelationStep[],
	mapping: ResolvedUserFieldMapping,
): ResolvedMetaOptionFields {
	const base = chain[0]!;
	const profileFirst = [...chain].reverse();
	const baseFirst = [...chain];

	const primaryKey = base.model.primaryKey.length === 1 ? base.model.primaryKey[0] : undefined;
	const idPath =
		mapping.idField === 'id'
			? (findFieldInChain(chain, 'id', [base]) ??
				(primaryKey ? requireFieldInChain(chain, primaryKey, [base]) : requireFieldInChain(chain, 'id', [base])))
			: requireFieldInChain(chain, mapping.idField, [base, ...chain.slice(1)]);

	const isDefaultName = mapping.nameField === 'name';
	let labelPaths: MetaFieldPath[];
	if (!isDefaultName) {
		labelPaths = [requireFieldInChain(chain, mapping.nameField, baseFirst)];
	} else {
		const detected: MetaFieldPath[] = [];
		for (const step of profileFirst) {
			const roles = resolveDisplayRoles(step.model, { preset: 'person' });
			for (const colName of roles.label) {
				const column = findColumnByName(step.model, colName);
				if (column) detected.push(createFieldPath(step, column));
			}
		}
		if (detected.length === 0) {
			const fallbackName = base.model.display.fields[0] ?? primaryKey;
			if (fallbackName) {
				const column = findColumnByName(base.model, fallbackName);
				if (column) detected.push(createFieldPath(base, column));
			}
		}
		if (detected.length === 0) {
			throw new TableModelError('UNKNOWN_FIELD', `"${mapping.nameField}" is not a column this table can show.`, {
				tableKey: base.model.key,
			});
		}
		labelPaths = dedupeFieldPaths(detected);
	}

	let subtitlePaths: MetaFieldPath[];
	if (mapping.subtitleField) {
		subtitlePaths = [requireFieldInChain(chain, mapping.subtitleField, baseFirst)];
	} else {
		const detected: MetaFieldPath[] = [];
		for (const fieldName of EMAIL_FIELDS) {
			for (const step of baseFirst) {
				const column = findColumnByName(step.model, fieldName);
				if (column) detected.push(createFieldPath(step, column));
			}
		}
		for (const fieldName of HANDLE_FIELDS) {
			for (const step of profileFirst) {
				const column = findColumnByName(step.model, fieldName);
				if (column) detected.push(createFieldPath(step, column));
			}
		}
		subtitlePaths = dedupeFieldPaths(detected);
	}

	let avatarPaths: MetaFieldPath[];
	if (mapping.avatarField) {
		avatarPaths = [requireFieldInChain(chain, mapping.avatarField, baseFirst)];
	} else {
		const detected: MetaFieldPath[] = [];
		for (const step of profileFirst) {
			const roles = resolveDisplayRoles(step.model, { preset: 'person' });
			for (const colName of roles.image) {
				const column = findColumnByName(step.model, colName);
				if (column) detected.push(createFieldPath(step, column));
			}
		}
		avatarPaths = dedupeFieldPaths(detected);
	}

	const badgePath = mapping.badgeField ? requireFieldInChain(chain, mapping.badgeField, baseFirst) : undefined;
	const initialsPath = mapping.initialsField ? requireFieldInChain(chain, mapping.initialsField, baseFirst) : undefined;
	const baseLabelPath = labelPaths.find((path) => path.step === base);

	return {
		idPath,
		labelPaths,
		subtitlePaths,
		avatarPaths,
		badgePath,
		initialsPath,
		baseSortField: baseLabelPath?.column.name,
	};
}

function collectSelectionPaths(
	chain: readonly MetaRelationStep[],
	fields: ResolvedMetaOptionFields,
	selectFields: readonly string[] = [],
): MetaFieldPath[] {
	return dedupeFieldPaths([
		fields.idPath,
		...fields.labelPaths,
		...fields.subtitlePaths,
		...fields.avatarPaths,
		...(fields.badgePath ? [fields.badgePath] : []),
		...(fields.initialsPath ? [fields.initialsPath] : []),
		...selectFields.map((name) => requireFieldInChain(chain, name, chain)),
	]);
}

/**
 * A user directory over any table `_meta` describes, automatically traversing
 * `user -> profile` and `membership -> user -> profile` relations when present.
 * Spread it into `UserDirectoryProvider` (or one entry of its `sources`), or pass
 * it to `ConstructiveUserDirectoryProvider`. Create it once, outside render or memoized.
 */
export function createConstructiveUserDirectoryAdapter({
	session: sharedSession,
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
	const session = resolveMetaSession({
		session: sharedSession,
		execute,
		resolver: sharedResolver,
	});

	async function resolveChain(ref: string): Promise<MetaRelationStep[]> {
		const baseModel = await session.model(ref);
		const visited = new Set<string>([baseModel.key]);
		const baseStep = createBaseRelationStep(baseModel);
		const chain: MetaRelationStep[] = [baseStep];

		let userStep: MetaRelationStep | undefined;
		if (userRelation !== false) {
			const rel =
				typeof userRelation === 'string'
					? findToOneRelation(baseModel, userRelation, visited)
					: detectUserRelation(baseModel, visited);
			if (typeof userRelation === 'string' && !rel) {
				throw new TableModelError('UNKNOWN_FIELD', `"${userRelation}" is not a readable relation of this table.`, {
					tableKey: baseModel.key,
				});
			}
			if (rel?.targetKey) {
				const userModel = await session.model(rel.targetKey);
				visited.add(userModel.key);
				userStep = createChildRelationStep(baseStep, rel, userModel);
				chain.push(userStep);
			}
		}

		if (profileRelation !== false) {
			const tip = userStep ?? baseStep;
			let parentStep = tip;
			let rel =
				typeof profileRelation === 'string'
					? findToOneRelation(tip.model, profileRelation, visited)
					: detectProfileRelation(tip.model, visited);
			if (!rel && typeof profileRelation === 'string' && userStep && userRelation === undefined) {
				rel = findToOneRelation(baseModel, profileRelation, visited);
				if (rel) parentStep = baseStep;
			}
			if (typeof profileRelation === 'string' && !rel) {
				throw new TableModelError('UNKNOWN_FIELD', `"${profileRelation}" is not a readable relation of this table.`, {
					tableKey: tip.model.key,
				});
			}
			if (rel?.targetKey) {
				const profileModel = await session.model(rel.targetKey);
				visited.add(profileModel.key);
				if (parentStep === baseStep && userStep) {
					// Explicit profileRelation lives directly on baseModel; drop the auto-detected user step.
					chain.pop();
				}
				chain.push(createChildRelationStep(parentStep, rel, profileModel));
			}
		}

		return chain;
	}

	async function list(model: TableModel, options: ListDocumentOptions) {
		const document = buildListDocument(model, options);
		return document.read(await session.execute(document.source, document.variables));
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
				const selection = selectionForFieldPaths(collectSelectionPaths(chain, fields, params.selectFields));

				const searchTargetPaths = searchFields
					? searchFields.map((name) => requireFieldInChain(chain, name, chain))
					: dedupeFieldPaths([
						...fields.labelPaths,
						...fields.subtitlePaths,
						...chain.flatMap((step) =>
							PERSON_FIELDS.flatMap((name) => {
								const column = findColumnByName(step.model, name);
								return column ? [createFieldPath(step, column)] : [];
							}),
						),
					]);

				const page = await list(baseModel, {
					first: params.first,
					after: params.after,
					columns: selection.columns,
					relations: selection.relations,
					orderBy: sortSpecsFrom(baseModel, params.orderBy, fields.baseSortField),
					where: combineWhere(baseModel, params.filter, buildSearchWhere(baseModel, searchTargetPaths, params.query)),
				});
				return {
					items: await mapRowsToPickerOptions({
						rows: page.rows,
						fields,
						sourceTable: params.table,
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

		// The filter is left out on purpose: a selected user who no longer matches it still needs a name.
		resolveUsersByIds: (ids, context) =>
			reported(async () => {
				if (ids.length === 0) return [];
				const chain = await resolveChain(context.table);
				const baseModel = chain[0]!.model;
				const fields = resolveChainFields(chain, context.fieldMapping ?? defaultMapping);
				const selection = selectionForFieldPaths(
					collectSelectionPaths(chain, fields, context.queryParams?.selectFields),
				);
				const plan = buildKeyFilter(
					baseModel,
					fields.idPath,
					ids,
					'Users cannot be looked up by id on this table.',
				);
				if (plan.batches.length === 0) return [];
				const pages = await Promise.all(
					plan.batches.map((batch) =>
						list(baseModel, {
							// Base-table primary-key lookups return at most one row per key; nested relation IDs (e.g. `user.id` on memberships) can match multiple base rows per user.
							first: plan.filterPath.length === 0 ? batch.length : undefined,
							columns: selection.columns,
							relations: selection.relations,
							where: plan.buildWhere(batch),
							totalCount: false,
							pageInfo: false,
						}),
					),
				);
				const options = await mapRowsToPickerOptions({
					rows: pages.flatMap((page) => page.rows),
					fields,
					sourceTable: context.table,
					storage,
					avatarWidth,
					onError,
				});
				if (plan.filterPath.length === 0) return options;
				const seen = new Set<string>();
				return options.filter((option) => {
					if (seen.has(option.value)) return false;
					seen.add(option.value);
					return true;
				});
			}),
	};
}
