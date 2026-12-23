export type DerivedFromMetadata = {
	kind?: string;
	table?: string;
	name?: string;
	schema?: string;
	tableId?: string;
	sourceTableId?: string;
};

export type CategorizedTable = {
	id: string;
	name: string;
	schema?: string;
	schemaName?: string;
	category?: string;
	smartTags?: Record<string, unknown> | null;
	derivedFrom?: DerivedFromMetadata | string | null;
	parentTableId?: string | null;
	sourceTableId?: string | null;
};

export interface TableGroup<T extends CategorizedTable = CategorizedTable> {
	table: T;
	derivatives: T[];
}

export const DERIVATIVE_TABLE_SUFFIXES = [
	'_artifacts',
	'_chunks',
	'_translations',
	'_history',
	'_i18n',
] as const;

function asNonEmptyString(value: unknown): string | undefined {
	return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function parseDerivedFrom(raw: unknown): DerivedFromMetadata | null {
	const directString = asNonEmptyString(raw);
	if (directString) {
		return { table: directString };
	}
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
		return null;
	}
	const record = raw as Record<string, unknown>;
	const meta: DerivedFromMetadata = {
		kind: asNonEmptyString(record.kind),
		table: asNonEmptyString(record.table),
		name: asNonEmptyString(record.name),
		schema: asNonEmptyString(record.schema),
		tableId: asNonEmptyString(record.tableId ?? record.table_id),
		sourceTableId: asNonEmptyString(record.sourceTableId ?? record.source_table_id),
	};
	if (!meta.table && !meta.name && !meta.tableId && !meta.sourceTableId) {
		return null;
	}
	return meta;
}

function extractDerivedFrom(table: CategorizedTable): DerivedFromMetadata | null {
	const directParentId = asNonEmptyString(table.parentTableId ?? table.sourceTableId);
	if (directParentId) {
		return { sourceTableId: directParentId };
	}

	const fromField = parseDerivedFrom(table.derivedFrom);
	if (fromField) return fromField;

	const smartTags = table.smartTags;
	if (smartTags && typeof smartTags === 'object') {
		const fromAtTag = parseDerivedFrom(smartTags['@derivedFrom']);
		if (fromAtTag) return fromAtTag;

		const fromTag = parseDerivedFrom(smartTags.derivedFrom);
		if (fromTag) return fromTag;
	}

	return null;
}

function getTableSchema(table: CategorizedTable, defaultSchemaName?: string): string | undefined {
	return asNonEmptyString(table.schema ?? table.schemaName) ?? asNonEmptyString(defaultSchemaName);
}

function matchesExpectedSchema(
	candidate: CategorizedTable,
	expectedSchema: string | undefined,
	defaultSchemaName?: string,
): boolean {
	if (!expectedSchema) return true;
	const candidateSchema = getTableSchema(candidate, defaultSchemaName);
	if (!candidateSchema) return true;
	return candidateSchema.toLowerCase() === expectedSchema.toLowerCase();
}

function resolveDirectParentId<T extends CategorizedTable>(
	table: T,
	tablesById: ReadonlyMap<string, T>,
	tablesByName: ReadonlyMap<string, T[]>,
	tablesByLowerName: ReadonlyMap<string, T[]>,
	isSystemTable: (candidate: T) => boolean,
	defaultSchemaName?: string,
): string | null {
	const meta = extractDerivedFrom(table);
	if (meta) {
		const idCandidate = meta.sourceTableId ?? meta.tableId;
		if (idCandidate && idCandidate !== table.id) {
			const byId = tablesById.get(idCandidate);
			if (byId && matchesExpectedSchema(byId, meta.schema, defaultSchemaName)) {
				return byId.id;
			}
		}
		const nameCandidate = meta.table ?? meta.name;
		if (nameCandidate) {
			const byId = tablesById.get(nameCandidate);
			if (byId && byId.id !== table.id && matchesExpectedSchema(byId, meta.schema, defaultSchemaName)) {
				return byId.id;
			}
			const exactCandidates = tablesByName.get(nameCandidate);
			if (exactCandidates) {
				const match = exactCandidates.find(
					(candidate) => candidate.id !== table.id && matchesExpectedSchema(candidate, meta.schema, defaultSchemaName),
				);
				if (match) return match.id;
			}
			const lowerCandidates = tablesByLowerName.get(nameCandidate.toLowerCase());
			if (lowerCandidates) {
				const match = lowerCandidates.find(
					(candidate) => candidate.id !== table.id && matchesExpectedSchema(candidate, meta.schema, defaultSchemaName),
				);
				if (match) return match.id;
			}
		}
	}

	const tableSchema = getTableSchema(table, defaultSchemaName);
	const tableIsSystem = isSystemTable(table);
	const lowerName = table.name.toLowerCase();
	for (const suffix of DERIVATIVE_TABLE_SUFFIXES) {
		if (lowerName.endsWith(suffix) && table.name.length > suffix.length) {
			const baseName = table.name.slice(0, -suffix.length);
			const candidates = tablesByName.get(baseName) ?? tablesByLowerName.get(baseName.toLowerCase());
			const parent = candidates?.find(
				(candidate) =>
					candidate.id !== table.id &&
					matchesExpectedSchema(candidate, tableSchema, defaultSchemaName) &&
					(tableIsSystem || !isSystemTable(candidate)),
			);
			if (parent) {
				return parent.id;
			}
		}
	}

	return null;
}

/**
 * Classifies whether a table is a system table using the host's explicit
 * `systemTableIds` when supplied, falling back to the catalog's `category`
 * (`category !== 'APP'`) otherwise, and groups derivative tables (via
 * `@derivedFrom` / `metaschema_public.derives` metadata or known derivative
 * suffixes like `_artifacts`, `_chunks`, `_translations`, `_history`, `_i18n`)
 * under their parent table in the parent's section.
 *
 * Shared by `SchemasRoute`, `SchemaBuilderSidebar`, and `TableMetadataSection`
 * so auto-selection, visibility toggles, and derivative nesting always agree.
 */
export function partitionSchemaTables<T extends CategorizedTable>(
	tables: readonly T[],
	systemTableIds?: readonly string[],
	schemaName?: string,
): {
	appTables: T[];
	systemTables: T[];
	appGroups: TableGroup<T>[];
	systemGroups: TableGroup<T>[];
	parentByTableId: Map<string, T>;
	derivativesByParentId: Map<string, T[]>;
	hasCategoryData: boolean;
} {
	const hasCategoryData = Boolean(systemTableIds) || tables.some((table) => table.category !== undefined);
	const systemIds = systemTableIds ? new Set(systemTableIds) : null;

	const tablesById = new Map<string, T>();
	const tablesByName = new Map<string, T[]>();
	const tablesByLowerName = new Map<string, T[]>();
	for (const table of tables) {
		tablesById.set(table.id, table);
		const byName = tablesByName.get(table.name);
		if (byName) {
			byName.push(table);
		} else {
			tablesByName.set(table.name, [table]);
		}
		const lower = table.name.toLowerCase();
		const byLower = tablesByLowerName.get(lower);
		if (byLower) {
			byLower.push(table);
		} else {
			tablesByLowerName.set(lower, [table]);
		}
	}

	const isSystemTable = (candidate: T): boolean =>
		systemIds ? systemIds.has(candidate.id) : candidate.category !== 'APP';

	const directParentById = new Map<string, string>();
	for (const table of tables) {
		const parentId = resolveDirectParentId(
			table,
			tablesById,
			tablesByName,
			tablesByLowerName,
			isSystemTable,
			schemaName,
		);
		if (parentId) {
			directParentById.set(table.id, parentId);
		}
	}

	// Flatten any multi-hop derivation chains to the root non-derived parent,
	// guarding against cycles.
	const parentByTableId = new Map<string, T>();
	const derivativesByParentId = new Map<string, T[]>();
	for (const table of tables) {
		let current = directParentById.get(table.id);
		if (!current) continue;
		const visited = new Set<string>([table.id]);
		while (current) {
			if (visited.has(current)) {
				current = undefined;
				break;
			}
			visited.add(current);
			const next = directParentById.get(current);
			if (!next) {
				break;
			}
			if (visited.has(next)) {
				current = undefined;
				break;
			}
			current = next;
		}
		if (!current) continue;
		const rootParent = tablesById.get(current);
		if (!rootParent) continue;
		parentByTableId.set(table.id, rootParent);
		const list = derivativesByParentId.get(rootParent.id);
		if (list) {
			list.push(table);
		} else {
			derivativesByParentId.set(rootParent.id, [table]);
		}
	}

	const appGroups: TableGroup<T>[] = [];
	const systemGroups: TableGroup<T>[] = [];

	for (const table of tables) {
		if (parentByTableId.has(table.id)) continue;
		const isSystem = isSystemTable(table);
		const group: TableGroup<T> = {
			table,
			derivatives: derivativesByParentId.get(table.id) ?? [],
		};
		(isSystem ? systemGroups : appGroups).push(group);
	}

	const appTables = appGroups.flatMap((group) => [group.table, ...group.derivatives]);
	const systemTables = systemGroups.flatMap((group) => [group.table, ...group.derivatives]);

	return {
		appTables,
		systemTables,
		appGroups,
		systemGroups,
		parentByTableId,
		derivativesByParentId,
		hasCategoryData,
	};
}
