import { pgFieldToCamelCase } from '../data.types';
import {
	buildListDocument,
	type ListPageInfo,
	type NestedRelationSelection,
	type RowRecord,
	type SortSpec,
} from './documents';
import type { MetaSession } from './meta-session';
import { TableModelError, findColumnByName, requireColumnByName } from './table-key';
import type { ColumnModel, RelationModel, TableModel } from './types';

export const DEFAULT_SEARCH_OPERATORS = ['includesInsensitive', 'includes'] as const;

/** One step along a to-one relation chain rooted at a base `TableModel`. */
export interface MetaRelationStep {
	readonly model: TableModel;
	/** Relation on the parent step that led here, or null for the base table. */
	readonly relation: RelationModel | null;
	/** Parent step in the relation chain, or null for the base table. */
	readonly parent: MetaRelationStep | null;
	/** GraphQL relation field path from the base row (e.g. `[]`, `['profile']`, `['user', 'profile']`). */
	readonly path: readonly string[];
	/** Filter input field path from the base table's filter, or null when a step along the path cannot filter. */
	readonly filterPath: readonly string[] | null;
}

/** A resolved readable column on the base table or across to-one relations. */
export interface MetaFieldPath {
	/** Canonical dotted path, e.g. `'fullName'` or `'user.profile.displayName'`. */
	readonly key: string;
	readonly step: MetaRelationStep;
	readonly column: ColumnModel;
	/** Full row traversal path including the column name. */
	readonly rowPath: readonly string[];
	/** Filter input field path to the step owning the column, or null if not filterable. */
	readonly filterPath: readonly string[] | null;
}

export interface MetaFieldSelection {
	columns: string[];
	relations: NestedRelationSelection[] | undefined;
}

export interface BuildSearchWhereOptions {
	/** Operator preference order. Defaults to `['includesInsensitive', 'includes']`. */
	operators?: readonly string[];
	/** Message for `TableModelError('FILTER_UNAVAILABLE')` when no column is searchable. */
	unavailableMessage?: string;
}

export interface MetaKeyFilterPlan {
	readonly batched: boolean;
	readonly batches: readonly (readonly (string | number)[])[];
	readonly filterField: string;
	readonly filterPath: readonly string[];
	buildWhere(batch: readonly (string | number)[]): Record<string, unknown>;
}

export interface MetaListPageOptions {
	/** Fields to select (GraphQL name, SQL column name, or dotted to-one relation path). Defaults to all readable base columns. */
	fields?: readonly string[];
	/** Free-text search query. */
	search?: string;
	/** Fields to match `search` against. Defaults to `fields` (or the table's display fields when `fields` is omitted). */
	searchFields?: readonly string[];
	/** Host `where` filter merged with `search`. */
	filter?: Record<string, unknown>;
	/** Entity ID for tables carrying `_meta` scope metadata (`model.scope.keyColumn`). Merged into `where`. */
	scopeEntityId?: string | number;
	/** Sort order: PostGraphile enum value(s) (`FULL_NAME_ASC`, `PRIMARY_KEY_ASC`, `NATURAL`) or column name(s). */
	orderBy?: string | readonly string[];
	/** Fallback ascending sort column on the base table when `orderBy` is empty. */
	defaultSortField?: string;
	/** Maximum number of rows to fetch. */
	first?: number;
	/** Relay cursor for pagination. */
	after?: string | null;
	/** Whether to request `totalCount`. Defaults to true when supported. */
	totalCount?: boolean;
	/** Whether to request `pageInfo`. Defaults to true when supported. */
	pageInfo?: boolean;
}

export interface MetaListPageResult {
	readonly model: TableModel;
	readonly rows: RowRecord[];
	readonly pageInfo: ListPageInfo | null;
	readonly totalCount: number | null;
	readonly fieldPaths: readonly MetaFieldPath[];
}

export interface MetaFindByKeysOptions {
	/** Key field name or dotted path (defaults to `'id'` when present, otherwise the table's single primary key). */
	keyField?: string;
	/** Fields to select. Defaults to all readable base columns. */
	fields?: readonly string[];
}

export interface MetaFindByKeysResult {
	readonly model: TableModel;
	readonly rows: RowRecord[];
	readonly keyPath: MetaFieldPath;
	readonly fieldPaths: readonly MetaFieldPath[];
}

export interface MetaFindRecordResult {
	readonly model: TableModel;
	readonly row: RowRecord | null;
	readonly keyPath: MetaFieldPath;
	readonly fieldPaths: readonly MetaFieldPath[];
}

/** Create the root `MetaRelationStep` for a base table. */
export function createBaseRelationStep(model: TableModel): MetaRelationStep {
	return {
		model,
		relation: null,
		parent: null,
		path: [],
		filterPath: [],
	};
}

/** Create a child `MetaRelationStep` reached by traversing `relation` from `parent`. */
export function createChildRelationStep(
	parent: MetaRelationStep,
	relation: RelationModel,
	targetModel: TableModel,
): MetaRelationStep {
	return {
		model: targetModel,
		relation,
		parent,
		path: [...parent.path, relation.fieldName],
		filterPath: parent.filterPath && relation.filter ? [...parent.filterPath, relation.filter.field] : null,
	};
}

/** Construct a `MetaFieldPath` from a relation step and column. */
export function createFieldPath(step: MetaRelationStep, column: ColumnModel): MetaFieldPath {
	const rowPath = [...step.path, column.name];
	return {
		key: rowPath.join('.'),
		step,
		column,
		rowPath,
		filterPath: step.filterPath,
	};
}

/** Readable single-object (`hasOne` / `belongsTo`) relations on `model`, skipping already-visited targets. */
export function singleObjectRelations(
	model: TableModel,
	visited: ReadonlySet<string> = new Set([model.key]),
): RelationModel[] {
	return model.relations.filter(
		(relation) =>
			relation.readable &&
			relation.shape === 'object' &&
			(relation.kind === 'hasOne' || relation.kind === 'belongsTo') &&
			relation.targetKey != null &&
			!visited.has(relation.targetKey),
	);
}

/** Find a readable single-object relation by exact field name or camelCase equivalent. */
export function findToOneRelation(
	model: TableModel,
	name: string,
	visited: ReadonlySet<string> = new Set([model.key]),
): RelationModel | undefined {
	const camel = pgFieldToCamelCase(name);
	return singleObjectRelations(model, visited).find(
		(relation) => relation.fieldName === name || relation.fieldName === camel,
	);
}

/**
 * Resolve one field name or dotted to-one relation path (e.g. `'fullName'`,
 * `'full_name'`, `'user.profile.displayName'`) starting from `baseModel`.
 */
export async function resolveFieldPath(
	session: MetaSession,
	baseModel: TableModel,
	field: string,
	stepCache?: Map<string, MetaRelationStep>,
): Promise<MetaFieldPath> {
	const segments = field.split('.').map((segment) => segment.trim()).filter(Boolean);
	if (segments.length === 0) {
		throw new TableModelError('UNKNOWN_FIELD', `"${field}" is not a column this table can show.`, {
			tableKey: baseModel.key,
		});
	}

	const columnName = segments.pop()!;
	let currentStep = stepCache?.get('') ?? createBaseRelationStep(baseModel);
	stepCache?.set('', currentStep);

	const visited = new Set<string>([baseModel.key]);
	for (const segment of segments) {
		const relation = findToOneRelation(currentStep.model, segment, visited);
		if (!relation?.targetKey) {
			throw new TableModelError('UNKNOWN_FIELD', `"${segment}" is not a readable relation of this table.`, {
				tableKey: currentStep.model.key,
			});
		}
		const cacheKey = [...currentStep.path, relation.fieldName].join('.');
		let nextStep = stepCache?.get(cacheKey);
		if (!nextStep) {
			const targetModel = await session.model(relation.targetKey);
			nextStep = createChildRelationStep(currentStep, relation, targetModel);
			stepCache?.set(cacheKey, nextStep);
		}
		visited.add(nextStep.model.key);
		currentStep = nextStep;
	}

	const column = requireColumnByName(currentStep.model, columnName);
	return createFieldPath(currentStep, column);
}

/** Resolve multiple field paths from `baseModel`, sharing relation step lookups. */
export async function resolveFieldPaths(
	session: MetaSession,
	baseModel: TableModel,
	fields: readonly string[],
): Promise<MetaFieldPath[]> {
	const stepCache = new Map<string, MetaRelationStep>([['', createBaseRelationStep(baseModel)]]);
	const resolved = await Promise.all(
		fields.map((field) => resolveFieldPath(session, baseModel, field, stepCache)),
	);
	return dedupeFieldPaths(resolved);
}

/** Deduplicate field paths by canonical dotted path (`key`), preserving order. */
export function dedupeFieldPaths(paths: readonly MetaFieldPath[]): MetaFieldPath[] {
	const seen = new Set<string>();
	const out: MetaFieldPath[] = [];
	for (const fieldPath of paths) {
		if (seen.has(fieldPath.key)) continue;
		seen.add(fieldPath.key);
		out.push(fieldPath);
	}
	return out;
}

interface SelectionNode {
	fieldName: string;
	model: TableModel;
	columns: Set<string>;
	children: Map<string, SelectionNode>;
}

function stepChainOf(step: MetaRelationStep): MetaRelationStep[] {
	const chain: MetaRelationStep[] = [];
	let current: MetaRelationStep | null = step;
	while (current) {
		chain.push(current);
		current = current.parent;
	}
	return chain.reverse();
}

function toNestedSelections(children: Map<string, SelectionNode>): NestedRelationSelection[] | undefined {
	if (children.size === 0) return undefined;
	return [...children.values()].map((node) => {
		const nested = toNestedSelections(node.children);
		return {
			fieldName: node.fieldName,
			model: node.model,
			columns: [...node.columns],
			...(nested ? { relations: nested } : {}),
		};
	});
}

/**
 * Turn a list of `MetaFieldPath`s into `{ columns, relations }` suitable for
 * `buildListDocument`. Supports both linear relation chains and branching trees.
 */
export function selectionForFieldPaths(paths: readonly MetaFieldPath[]): MetaFieldSelection {
	const baseColumns = new Set<string>();
	const rootChildren = new Map<string, SelectionNode>();

	for (const fieldPath of paths) {
		const chain = stepChainOf(fieldPath.step);
		if (chain.length <= 1) {
			baseColumns.add(fieldPath.column.name);
			continue;
		}
		let currentChildren = rootChildren;
		let targetNode: SelectionNode | undefined;
		for (let index = 1; index < chain.length; index += 1) {
			const step = chain[index]!;
			const fieldName = step.relation!.fieldName;
			let node = currentChildren.get(fieldName);
			if (!node) {
				node = {
					fieldName,
					model: step.model,
					columns: new Set(),
					children: new Map(),
				};
				currentChildren.set(fieldName, node);
			}
			targetNode = node;
			currentChildren = node.children;
		}
		targetNode?.columns.add(fieldPath.column.name);
	}

	return {
		columns: [...baseColumns],
		relations: toNestedSelections(rootChildren),
	};
}

/** Read a value from a nested `RowRecord` along a `MetaFieldPath` or segment array. */
export function readFieldPath(row: RowRecord, path: MetaFieldPath | readonly string[]): unknown {
	const segments = Array.isArray(path) ? path : (path as MetaFieldPath).rowPath;
	let current: unknown = row;
	for (const segment of segments) {
		if (!current || typeof current !== 'object') return undefined;
		current = (current as Record<string, unknown>)[segment];
	}
	return current;
}

/** Coerce a row value to trimmed non-empty text, or `undefined`. */
export function readNonEmptyText(value: unknown): string | undefined {
	if (value === undefined || value === null) return undefined;
	const text = String(value).trim();
	return text.length > 0 ? text : undefined;
}

/** Wrap a leaf filter object in nested relation filter fields. */
export function wrapFilterPath(path: readonly string[], leaf: Record<string, unknown>): Record<string, unknown> {
	let current = leaf;
	for (let index = path.length - 1; index >= 0; index -= 1) {
		current = { [path[index]!]: current };
	}
	return current;
}

/**
 * Build a multi-column text search `where` clause across base and to-one
 * relation field paths, using the first available text operator on each column
 * and joining clauses with `or` when supported.
 */
export function buildSearchWhere(
	baseModel: TableModel,
	paths: readonly MetaFieldPath[],
	query: string,
	options: BuildSearchWhereOptions = {},
): Record<string, unknown> | null {
	const text = query.trim();
	if (!text) return null;

	const operators = options.operators ?? DEFAULT_SEARCH_OPERATORS;
	const parts = dedupeFieldPaths(paths).flatMap(({ filterPath, column }) => {
		if (!filterPath) return [];
		const { filter, value } = column;
		const operator = operators.find((candidate) => filter?.operators.some((entry) => entry.name === candidate));
		if (!filter || !operator || value.isArray) return [];
		return [wrapFilterPath(filterPath, { [filter.field]: { [operator]: text } })];
	});

	if (parts.length === 0) {
		throw new TableModelError(
			'FILTER_UNAVAILABLE',
			options.unavailableMessage ?? 'This table cannot be searched by the chosen columns.',
			{ tableKey: baseModel.key },
		);
	}

	return parts.length > 1 && baseModel.operations.list?.logicalOperators.includes('or')
		? { or: parts }
		: parts[0]!;
}

/** Merge two `where` filter objects using `and` when supported, or non-overlapping shallow merge. */
export function combineWhere(
	model: TableModel,
	left: Record<string, unknown> | null | undefined,
	right: Record<string, unknown> | null | undefined,
): Record<string, unknown> | undefined {
	const hasLeft = left != null && Object.keys(left).length > 0;
	const hasRight = right != null && Object.keys(right).length > 0;
	if (!hasLeft) return hasRight ? right : undefined;
	if (!hasRight) return left;
	if (model.operations.list?.logicalOperators.includes('and')) return { and: [left, right] };
	if (Object.keys(right).some((key) => key in left)) {
		throw new TableModelError(
			'FILTER_UNAVAILABLE',
			'This table cannot combine the search with its filter.',
			{ tableKey: model.key },
		);
	}
	return { ...left, ...right };
}

/**
 * Convert PostGraphile `orderBy` enum values (`FULL_NAME_ASC`, `PRIMARY_KEY_ASC`, `NATURAL`)
 * or column names into `SortSpec[]`, falling back to `defaultSortField` ascending when empty.
 */
export function sortSpecsFrom(
	model: TableModel,
	orderBy: string | readonly string[] | undefined,
	defaultSortField?: string,
): SortSpec[] | undefined {
	const values = typeof orderBy === 'string' ? [orderBy] : (orderBy ?? []);
	if (values.length === 0) {
		return model.operations.list?.orderBy && defaultSortField && findColumnByName(model, defaultSortField)?.sort
			? [{ field: findColumnByName(model, defaultSortField)!.name, direction: 'asc' }]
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
		return [{ field: findColumnByName(model, value)?.name ?? value, direction: 'asc' }];
	});
}

/**
 * Coerce a string or numeric key to the scalar type expected by a GraphQL filter
 * (`Int` / `Float` require numbers). Returns `null` when a numeric value cannot be parsed.
 */
export function coerceKeyForFilter(value: string | number, typeName: string | undefined): string | number | null {
	if (typeName !== 'Int' && typeName !== 'Float') return String(value);
	const numeric = typeof value === 'number' ? value : value.trim() ? Number(value) : Number.NaN;
	return (typeName === 'Int' ? Number.isInteger(numeric) : Number.isFinite(numeric)) ? numeric : null;
}

/**
 * Plan a typed key lookup filter (`in` when available, else per-key `equalTo`)
 * for a base or nested to-one key field path.
 */
export function buildKeyFilter(
	baseModel: TableModel,
	keyPath: MetaFieldPath,
	keys: readonly (string | number)[],
	unavailableMessage = 'Records cannot be looked up by key on this table.',
): MetaKeyFilterPlan {
	const filter = keyPath.column.filter;
	const filterPath = keyPath.filterPath;
	const operator = ['in', 'equalTo'].flatMap(
		(name) => filter?.operators.find((entry) => entry.name === name) ?? [],
	)[0];

	if (!filter || !operator || filterPath === null) {
		throw new TableModelError('FILTER_UNAVAILABLE', unavailableMessage, { tableKey: baseModel.key });
	}

	const batched = operator.name === 'in';
	const coerced = keys.flatMap((key) => {
		const next = coerceKeyForFilter(key, operator.input.typeName);
		return next === null ? [] : [next];
	});
	const batches = coerced.length === 0 ? [] : batched ? [coerced] : coerced.map((key) => [key]);

	return {
		batched,
		batches,
		filterField: filter.field,
		filterPath,
		buildWhere: (batch) =>
			wrapFilterPath(filterPath, { [filter.field]: batched ? { in: batch } : { equalTo: batch[0] } }),
	};
}

/**
 * Build an entity-scope `where` filter from `_meta`'s `model.scope.keyColumn`.
 * Returns `null` when the table has no scope key column. Throws `FILTER_UNAVAILABLE`
 * if the scope column exists but cannot be filtered with `equalTo`.
 */
export function buildScopeWhere(
	model: TableModel,
	entityId: string | number,
): Record<string, unknown> | null {
	const keyColumnName = model.scope?.keyColumn;
	if (!keyColumnName) return null;

	const column = findColumnByName(model, keyColumnName);
	const filter = column?.filter;
	const operator = filter?.operators.find((entry) => entry.name === 'equalTo');
	if (!filter || !operator) {
		throw new TableModelError(
			'FILTER_UNAVAILABLE',
			`Scope column "${keyColumnName}" cannot be filtered on this table.`,
			{ tableKey: model.key },
		);
	}
	const coerced = coerceKeyForFilter(entityId, operator.input.typeName);
	if (coerced === null) {
		throw new TableModelError(
			'INVALID_VALUE',
			`Scope entity id "${String(entityId)}" is not a valid ${operator.input.typeName ?? 'value'}.`,
			{ tableKey: model.key },
		);
	}
	return { [filter.field]: { equalTo: coerced } };
}

function defaultKeyFieldName(model: TableModel): string {
	if (findColumnByName(model, 'id')) return 'id';
	if (model.primaryKey.length === 1) return model.primaryKey[0]!;
	return 'id';
}

/**
 * High-level paged list recipe over a `MetaSession`: resolves the table model,
 * dotted to-one field paths, multi-column text search, scope/host filters, and sort.
 */
export async function listMetaPage(
	session: MetaSession,
	tableRef: string,
	options: MetaListPageOptions = {},
): Promise<MetaListPageResult> {
	const model = await session.model(tableRef);
	const fieldPaths = options.fields
		? await resolveFieldPaths(session, model, options.fields)
		: model.columns
			.filter((column) => column.readable)
			.map((column) => createFieldPath(createBaseRelationStep(model), column));

	const selection = selectionForFieldPaths(fieldPaths);

	let searchClause: Record<string, unknown> | null = null;
	if (options.search && options.search.trim().length > 0) {
		const searchPaths = options.searchFields
			? await resolveFieldPaths(session, model, options.searchFields)
			: options.fields
				? fieldPaths
				: (model.display.fields.length > 0
					? model.display.fields.flatMap((name) => {
						const column = findColumnByName(model, name);
						return column ? [createFieldPath(createBaseRelationStep(model), column)] : [];
					})
					: fieldPaths);
		searchClause = buildSearchWhere(model, searchPaths, options.search);
	}

	const scopeClause = options.scopeEntityId !== undefined ? buildScopeWhere(model, options.scopeEntityId) : null;
	const where = combineWhere(model, combineWhere(model, options.filter, scopeClause), searchClause);
	const orderBy = sortSpecsFrom(model, options.orderBy, options.defaultSortField);

	const document = buildListDocument(model, {
		first: options.first,
		after: options.after,
		columns: selection.columns,
		relations: selection.relations,
		where,
		orderBy,
		totalCount: options.totalCount,
		pageInfo: options.pageInfo,
	});
	const page = document.read(await session.execute(document.source, document.variables));

	return {
		model,
		rows: page.rows,
		pageInfo: page.pageInfo,
		totalCount: page.totalCount,
		fieldPaths,
	};
}

/**
 * High-level lookup-by-keys recipe over a `MetaSession`: batches with `in` when
 * supported, falls back to parallel `equalTo` queries, coerces numeric keys, and
 * deduplicates rows when filtering on a nested relation key.
 */
export async function findMetaByKeys(
	session: MetaSession,
	tableRef: string,
	keys: readonly (string | number)[],
	options: MetaFindByKeysOptions = {},
): Promise<MetaFindByKeysResult> {
	const model = await session.model(tableRef);
	const keyFieldName = options.keyField ?? defaultKeyFieldName(model);
	const stepCache = new Map<string, MetaRelationStep>([['', createBaseRelationStep(model)]]);
	const keyPath = await resolveFieldPath(session, model, keyFieldName, stepCache);

	const requestedPaths = options.fields
		? await Promise.all(options.fields.map((field) => resolveFieldPath(session, model, field, stepCache)))
		: model.columns
			.filter((column) => column.readable)
			.map((column) => createFieldPath(stepCache.get('')!, column));
	const fieldPaths = dedupeFieldPaths([keyPath, ...requestedPaths]);

	if (keys.length === 0) {
		return { model, rows: [], keyPath, fieldPaths };
	}

	const plan = buildKeyFilter(model, keyPath, keys);
	if (plan.batches.length === 0) {
		return { model, rows: [], keyPath, fieldPaths };
	}

	const selection = selectionForFieldPaths(fieldPaths);
	const pages = await Promise.all(
		plan.batches.map(async (batch) => {
			const document = buildListDocument(model, {
				first: plan.filterPath.length === 0 ? batch.length : undefined,
				columns: selection.columns,
				relations: selection.relations,
				where: plan.buildWhere(batch),
				totalCount: false,
				pageInfo: false,
			});
			return document.read(await session.execute(document.source, document.variables));
		}),
	);

	let rows = pages.flatMap((page) => page.rows);
	if (plan.filterPath.length > 0) {
		const seen = new Set<string>();
		rows = rows.filter((row) => {
			const keyText = readNonEmptyText(readFieldPath(row, keyPath));
			if (!keyText || seen.has(keyText)) return false;
			seen.add(keyText);
			return true;
		});
	}

	return { model, rows, keyPath, fieldPaths };
}

/** High-level single-record lookup recipe over a `MetaSession`. */
export async function findMetaRecord(
	session: MetaSession,
	tableRef: string,
	key: string | number,
	options: MetaFindByKeysOptions = {},
): Promise<MetaFindRecordResult> {
	const { model, rows, keyPath, fieldPaths } = await findMetaByKeys(session, tableRef, [key], options);
	return {
		model,
		row: rows[0] ?? null,
		keyPath,
		fieldPaths,
	};
}
