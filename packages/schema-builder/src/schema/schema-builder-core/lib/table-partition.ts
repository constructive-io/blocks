export type CategorizedTable = {
	id: string;
	name: string;
	category?: string;
};

/**
 * Classifies whether a table is a system table using the host's explicit
 * `systemTableIds` when supplied, falling back to the catalog's `category`
 * (`category !== 'APP'`) otherwise. Shared by `SchemasRoute` and
 * `SchemaBuilderSidebar` so auto-selection and visibility toggles always agree.
 */
export function partitionSchemaTables<T extends CategorizedTable>(
	tables: readonly T[],
	systemTableIds?: readonly string[],
): {
	appTables: T[];
	systemTables: T[];
	hasCategoryData: boolean;
} {
	const hasCategoryData = Boolean(systemTableIds) || tables.some((table) => table.category !== undefined);
	const systemIds = systemTableIds ? new Set(systemTableIds) : null;
	const appTables: T[] = [];
	const systemTables: T[] = [];

	for (const table of tables) {
		const isSystem = systemIds ? systemIds.has(table.id) : table.category !== 'APP';
		(isSystem ? systemTables : appTables).push(table);
	}

	return { appTables, systemTables, hasCategoryData };
}
