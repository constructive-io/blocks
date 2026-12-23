import { useSchemaBuilderRuntime } from '@/blocks/schema/schema-builder-core/context/block-config';
import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder';
import { useDatabasePolicies } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/policies/use-database-policies';

export interface DiagramProps {
	tableName: string;
	config: Record<string, unknown>;
}

export function useMode(): 'light' | 'dark' {
	const { colorMode } = useSchemaBuilderRuntime();
	return colorMode === 'dark' ? 'dark' : 'light';
}

export const getMembershipLabel = (config: Record<string, unknown>) => {
	const entityType = config.entity_type;
	if (typeof entityType === 'string' && entityType) return entityType.charAt(0).toUpperCase() + entityType.slice(1);
	if (config.membership_type === 1) return 'App';
	if (config.membership_type === 2) return 'Org';
	if (config.membership_type === 3) return 'Group';
	return 'scope';
};

export const joinValues = (value: unknown): string | undefined => {
	if (typeof value === 'string') return value || undefined;
	if (Array.isArray(value) && value.length > 0) {
		return value.slice(0, 2).join(' | ') + (value.length > 2 ? ' | ...' : '');
	}
	return undefined;
};

export const readString = (value: unknown, fallback: string) => (typeof value === 'string' && value ? value : fallback);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Name of a table that a policy stores by id (or, for older policies, by name). */
export function useTableName(idOrName: unknown, fallback: string): string {
	const { currentDatabase } = useSchemaBuilderSelectors();
	const databaseId = currentDatabase?.databaseId ?? '';
	const ref = typeof idOrName === 'string' && idOrName ? idOrName : '';
	const { data: tables } = useDatabasePolicies(databaseId, { enabled: Boolean(databaseId) && ref !== '' });
	if (!ref) return fallback;
	return tables?.find((t) => t.id === ref)?.name ?? (UUID_PATTERN.test(ref) ? fallback : ref);
}
