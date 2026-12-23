import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { blueprintTemplateKeys } from '@/generated/modules';
import {
	apiKeys,
	domainKeys,
	fieldKeys,
	foreignKeyConstraintKeys,
	indexKeys,
	policyKeys,
	primaryKeyConstraintKeys,
	schemaKeys,
	siteKeys,
	tableGrantKeys,
	tableKeys,
	uniqueConstraintKeys,
} from '@/generated/schema-builder';

export const SCHEMA_BUILDER_AUTH_QUERY_KEYS: readonly QueryKey[] = [
	['schema-builder'],
	['user-databases'],
	['accessible-databases'],
	['database-constraints'],
	['database-tables'],
	['database-table'],
	['database-policies'],
	['sheets'],
	apiKeys.all,
	schemaKeys.all,
	tableKeys.all,
	fieldKeys.all,
	indexKeys.all,
	policyKeys.all,
	tableGrantKeys.all,
	primaryKeyConstraintKeys.all,
	uniqueConstraintKeys.all,
	foreignKeyConstraintKeys.all,
	siteKeys.all,
	domainKeys.all,
	blueprintTemplateKeys.all,
];

/**
 * Removes only schema-builder and database queries from the shared QueryClient
 * on auth failure — never wiping unrelated host queries.
 */
export function clearSchemaBuilderAuthQueries(queryClient: QueryClient): void {
	for (const queryKey of SCHEMA_BUILDER_AUTH_QUERY_KEYS) {
		void queryClient.cancelQueries({ queryKey });
		queryClient.removeQueries({ queryKey });
	}
}
