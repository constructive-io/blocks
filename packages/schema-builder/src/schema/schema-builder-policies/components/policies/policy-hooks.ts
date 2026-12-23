import { useMemo } from 'react';
import {
	useCreateSecureTableProvisionMutation,
} from '@/generated/modules';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useSchemaBuilderSdkClient } from '@/blocks/schema/schema-builder-core/context/block-config';
import { toFieldType } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/transformers/field-type-mapper';
import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/use-schema-builder-selectors';
import { invalidateDatabaseEntities } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/modules/invalidate-database-entities';
import {
	buildGrants,
	buildPolicyEntry,
	crudOpsToPrivileges,
	groupOperationsByConfig,
} from '@/blocks/schema/schema-builder-core/lib/policies/provision-helpers';

import {
	buildNodeData,
	getFieldsRequiringColumns,
	getGeneratedFields,
	getPolicyCategory,
	POLICY_TYPE_UI_CONFIG,
} from '@/blocks/schema/schema-builder-core/components/policies/policy-config';
import type {
	CreateTableWithPoliciesInput,
	CreateTableWithPolicyResult,
	FieldOverride,
	FormFieldSchema,
	FormFieldType,
	MergedPolicyType,
} from '@/blocks/schema/schema-builder-core/components/policies/policy-types';
import { CRUD_OPERATIONS } from '@/blocks/schema/schema-builder-core/components/policies/policy-types';

async function fetchColumnNames(
	client: Pick<ReturnType<typeof useSchemaBuilderSdkClient>, 'fetchFieldsQuery'>,
	tableId: string,
): Promise<Set<string>> {
	const result = await client.fetchFieldsQuery({
		selection: { fields: { name: true }, where: { tableId: { equalTo: tableId } } },
	});
	return new Set((result.fields?.nodes ?? []).map((field) => field?.name).filter((name): name is string => Boolean(name)));
}

// ============================================================================
// POLICY TYPES HOOKS
// ============================================================================

/**
 * Build policy types from UI config only (fallback when backend unavailable)
 */
function buildPolicyTypesFromUIConfig(): MergedPolicyType[] {
	return Object.entries(POLICY_TYPE_UI_CONFIG).filter(([, c]) => !c.disabled).map(([name, uiConfig]) => ({
		name,
		title: uiConfig.fallbackTitle,
		description: uiConfig.description,
		icon: uiConfig.icon,
		category: uiConfig.category,
		hasDataNode: uiConfig.hasDataNode,
		dataNodeType: uiConfig.dataNodeType,
		generatedFields: uiConfig.dataNodeType ? getGeneratedFields(uiConfig.dataNodeType) : [],
		fieldOverrides: uiConfig.fieldOverrides,
		advancedFields: uiConfig.advancedFields,
		diagramKey: name,
		toPolicyData: uiConfig.toPolicyData,
		fromPolicyData: uiConfig.fromPolicyData,
		hiddenFromPicker: uiConfig.hiddenFromPicker,
		excludeFromComposite: uiConfig.excludeFromComposite,
		restrictive: uiConfig.restrictive,
		allowedOperations: uiConfig.allowedOperations,
	}));
}

/**
 * Hook to fetch policy types from the backend registry and merge with UI config.
 *
 * Falls back to UI config only if backend returns no data.
 * Display order follows POLICY_TYPE_UI_CONFIG insertion order.
 */
export function usePolicyTypes(): { policyTypes: MergedPolicyType[]; isLoading: boolean; error: Error | null } {
	const policyTypes = useMemo<MergedPolicyType[]>(() => {
		return buildPolicyTypesFromUIConfig();
	}, []);

	return {
		policyTypes,
		isLoading: false,
		error: null,
	};
}

/**
 * Hook to get a single policy type by name
 */
export function usePolicyType(policyTypeName: string | null) {
	const { policyTypes, isLoading, error } = usePolicyTypes();

	const policyType = useMemo(() => {
		if (!policyTypeName) return null;
		return policyTypes.find((pt) => pt.name === policyTypeName) ?? null;
	}, [policyTypes, policyTypeName]);

	return {
		policyType,
		isLoading,
		error,
	};
}

// ============================================================================
// FORM SCHEMA HOOKS
// ============================================================================

/**
 * Resolve a FieldOverride to a FormFieldType.
 * component takes priority over type.
 */
function resolveFormFieldType(override: FieldOverride): FormFieldType {
	if (override.component) {
		return override.component;
	}
	switch (override.type) {
		case 'boolean':
			return 'boolean';
		case 'integer':
			return 'number';
		case 'uuid':
			return 'field-select';
		case 'uuid[]':
			return 'field-multi-select';
		case 'string':
		default:
			return 'text';
	}
}

/**
 * Build form fields from fieldOverrides config.
 */
function buildFormFields(overrides?: Record<string, FieldOverride>): FormFieldSchema[] {
	if (!overrides) return [];

	const fields: FormFieldSchema[] = [];

	for (const [key, override] of Object.entries(overrides)) {
		if (override.hidden) continue;
		if (!override.type && !override.component) continue;

		fields.push({
			key,
			type: resolveFormFieldType(override),
			label: override.label ?? formatKeyAsLabel(key),
			description: override.description,
			placeholder: override.placeholder,
			required: override.required ?? false,
			optional: override.optional,
			defaultValue: override.defaultValue,
			dependsOn: override.dependsOn,
			options: override.options,
			pgType: override.pgType,
		});
	}

	return fields;
}

/**
 * Format a snake_case key as a human-readable label
 */
function formatKeyAsLabel(key: string): string {
	return key
		.split('_')
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}

/**
 * Hook to convert a policy type's field overrides to form fields
 *
 * Returns:
 * - mainFields: Fields shown in the main form area
 * - advancedFields: Fields shown in the collapsible advanced section
 */
export function useFormSchema(policyType: MergedPolicyType | null) {
	return useMemo(() => {
		if (!policyType) {
			return {
				mainFields: [],
				advancedFields: [],
				allFields: [],
			};
		}

		const allFields = buildFormFields(policyType.fieldOverrides);

		// Split into main and advanced
		const advancedKeys = new Set(policyType.advancedFields ?? []);

		const mainFields = allFields.filter((f) => !advancedKeys.has(f.key));
		const advancedFields = allFields.filter((f) => advancedKeys.has(f.key));

		return {
			mainFields,
			advancedFields,
			allFields,
		};
	}, [policyType]);
}

/**
 * Get default values for all fields in a policy type
 */
export function getDefaultFormValues(policyType: MergedPolicyType | null): Record<string, unknown> {
	if (!policyType) return {};

	const fields = buildFormFields(policyType.fieldOverrides);
	const defaults: Record<string, unknown> = {};

	for (const field of fields) {
		if (field.defaultValue !== undefined) {
			defaults[field.key] = field.defaultValue;
		}
	}

	// Include default values from hidden fields (they are skipped by buildFormFields)
	if (policyType.fieldOverrides) {
		for (const [key, override] of Object.entries(policyType.fieldOverrides)) {
			if (override.hidden && override.defaultValue !== undefined && defaults[key] === undefined) {
				defaults[key] = override.defaultValue;
			}
		}
	}

	return defaults;
}

/**
 * Check if a policy type has fields that need user configuration.
 * Returns true if any required or non-defaulted field is empty.
 */
export function hasRequiredFieldsMissing(
	policyType: MergedPolicyType | null,
	data: Record<string, unknown>,
): boolean {
	if (!policyType) return false;

	const fields = buildFormFields(policyType.fieldOverrides);

	for (const field of fields) {
		// Booleans are always valid (false is a valid value)
		if (field.type === 'boolean') continue;
		// Capability and level selects are optional
		if (field.optional || field.type === 'capability-select' || field.type === 'level-select') continue;

		const value = data[field.key];
		const isEmpty =
			value === null ||
			value === undefined ||
			(typeof value === 'string' && value.trim() === '') ||
			(Array.isArray(value) && value.length === 0);

		if (!isEmpty) continue;

		// If explicitly required, it's missing
		if (field.required) return true;

		// If field has no default, it needs user input
		if (field.defaultValue === undefined || field.defaultValue === null || field.defaultValue === '') {
			return true;
		}
	}

	return false;
}

// ============================================================================
// TABLE WITH CRUD POLICIES CREATION HOOK
// ============================================================================

/**
 * Hook to create a table with CRUD policies via `secure_table_provision`.
 *
 * One provision call carries the table, its columns, its data nodes, its grants and all of its
 * policies. The backend creates the columns before the policies, so a rejection leaves nothing
 * behind. Operations grouped by (role, permissive) become separate `policies[]` entries.
 */
export function useCreateTableWithPolicies() {
	const queryClient = useQueryClient();
	const { selectTable } = useSchemaBuilderSelectors();
	const sdkClient = useSchemaBuilderSdkClient();

	const createProvision = useCreateSecureTableProvisionMutation({
		selection: { fields: { id: true, tableId: true, tableName: true } },
	});

	const mutation = useMutation({
		mutationFn: async (input: CreateTableWithPoliciesInput): Promise<CreateTableWithPolicyResult> => {
			const {
				databaseId,
				schemaId,
				tableId: existingTableId,
				tableName,
				policyType,
				dataNodeType,
				nodeData = {},
				sharedPolicyData,
				operations,
				enabledOperations = CRUD_OPERATIONS,
				fieldNameOverrides = {},
				compositeTree,
			} = input;

			const existingColumns = existingTableId ? await fetchColumnNames(sdkClient, existingTableId) : new Set<string>();
			const nodeOf = (type: string, data: Record<string, unknown>) => ({
				$type: type,
				...(Object.keys(data).length > 0 ? { data } : {}),
			});

			const provisionInput: Record<string, unknown> = {
				databaseId,
				schemaId,
				grants: buildGrants(),
				...(existingTableId ? { tableId: existingTableId } : { tableName }),
			};
			let nodes: Record<string, unknown>[] = [];
			const columns: { name: string; type: unknown }[] = [];
			const addColumn = (name: string, pgType: string) => {
				if (existingColumns.has(name) || columns.some((column) => column.name === name)) return;
				columns.push({ name, type: toFieldType(pgType) });
			};

			if (policyType === 'AuthzComposite' && compositeTree) {
				const leaves = compositeTree.children.filter((c) => c.type === 'condition');
				const seenModules = new Set<string>();
				for (const leaf of leaves) {
					const subType = leaf.data.policyType;
					const subData = leaf.data.data;
					const subConfig = POLICY_TYPE_UI_CONFIG[subType];
					const subCategory = getPolicyCategory(subType);

					if (subCategory === 'has-module' && subConfig?.dataNodeType && !seenModules.has(subConfig.dataNodeType)) {
						seenModules.add(subConfig.dataNodeType);
						const modData = buildNodeData(subData, { dataNodeType: subConfig.dataNodeType } as MergedPolicyType);
						nodes.push(nodeOf(subConfig.dataNodeType, modData));
					}

					if (subCategory === 'needs-fields' || subCategory === 'needs-table') {
						for (const fieldConfig of getFieldsRequiringColumns(subType, subData)) {
							const resolved = (subData[fieldConfig.key] as string | string[]) || fieldConfig.defaultName;
							for (const name of Array.isArray(resolved) ? resolved : [resolved as string]) {
								addColumn(name, fieldConfig.pgType);
							}
						}
					}
				}

				const config = operations[enabledOperations[0]];
				provisionInput.policies = [
					buildPolicyEntry('AuthzComposite', {
						privileges: crudOpsToPrivileges(enabledOperations),
						policy_role: config.roleName,
						permissive: config.isPermissive,
						data: sharedPolicyData,
					}),
				];
			} else {
				const createdFieldNames: Record<string, string | string[]> = {};
				for (const fieldConfig of getFieldsRequiringColumns(policyType, sharedPolicyData)) {
					const resolved = fieldNameOverrides?.[fieldConfig.key] || fieldConfig.defaultName;
					const fieldNames = Array.isArray(resolved) ? resolved : [resolved];
					for (const name of fieldNames) addColumn(name, fieldConfig.pgType);
					createdFieldNames[fieldConfig.key] = Array.isArray(fieldConfig.defaultName) ? fieldNames : fieldNames[0];
				}

				const hasDataMapper = Boolean(POLICY_TYPE_UI_CONFIG[policyType]?.toPolicyData);
				const policyData: Record<string, unknown> = { ...sharedPolicyData };
				for (const [key, name] of Object.entries(createdFieldNames)) {
					if (!hasDataMapper || key in sharedPolicyData) policyData[key] = name;
				}

				if (dataNodeType) nodes = [nodeOf(dataNodeType, nodeData)];

				provisionInput.policies = groupOperationsByConfig(enabledOperations, operations, {
					restrictive: POLICY_TYPE_UI_CONFIG[policyType]?.restrictive,
				}).map((group) => {
					const ops = group.privileges.join('_');
					return buildPolicyEntry(policyType, {
						privileges: group.privileges,
						policy_role: group.roleName,
						permissive: group.isPermissive,
						data: policyData,
						// A table can get several policies of one type, so the names must not collide.
						policy_name: existingTableId ? `${ops}_${Math.random().toString(36).slice(2, 8)}` : ops,
					});
				});
			}

			// A new table gets its primary key from the DataId node, whatever the policy type.
			if (!existingTableId) nodes = [{ $type: 'DataId' }, ...nodes];
			if (nodes.length > 0) provisionInput.nodes = nodes;
			if (columns.length > 0) provisionInput.fields = columns;

			const r = await createProvision.mutateAsync(
				provisionInput as Parameters<typeof createProvision.mutateAsync>[0],
			);
			if (existingTableId) return { tableId: existingTableId, tableName, policyIds: [] };

			const newTableId = r.createSecureTableProvision?.secureTableProvision?.tableId ?? undefined;
			if (!newTableId) throw new Error('Provision failed: no tableId returned');
			return { tableId: newTableId, tableName, policyIds: [] };
		},
		onSuccess: async (result, variables) => {
			await invalidateDatabaseEntities(queryClient, variables.databaseId);
			if (!variables.tableId) {
				selectTable(result.tableId, result.tableName);
			}
		},
		onError: (error) => {
			console.error('Failed to create table with policies:', error);
		},
	});

	return {
		createTableWithPolicies: mutation.mutateAsync,
		isCreating: mutation.isPending,
		error: mutation.error,
	};
}

