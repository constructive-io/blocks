import { relatedTable, withFields } from './policy-provisioning-authz-shared';
import * as NodeTypes from 'node-type-registry';
import type { NodeTypeDefinition } from 'node-type-registry';
import { sanitizeKeepingRequirementLists, sanitizePolicyData } from './policy-data-mappers';
import { AUTHZ_VALUE_PROVISIONING_CONFIG } from './policy-provisioning-authz-values';
import type { PolicyFieldOverride, PolicyProvisioningConfig } from './policy-provisioning';

const MEMBERSHIP_OPTIONS = [
	{ value: '2', label: 'Organization Member', description: 'Check membership to an organization' },
	{ value: '3', label: 'Group Member', description: 'Check membership to a group' },
];

const ownerField = (description: string): Record<string, PolicyFieldOverride> => ({
	owner_field: {
		type: 'string',
		required: true,
		label: 'Owner Field Name',
		placeholder: 'owner_id',
		description,
		defaultValue: 'owner_id',
		pgType: 'uuid',
	},
});

const entityField = (description: string): Record<string, PolicyFieldOverride> => ({
	entity_field: {
		type: 'string',
		required: true,
		label: 'Entity Field Name',
		placeholder: 'entity_id',
		description,
		defaultValue: 'entity_id',
		pgType: 'uuid',
	},
});

const membershipType: Record<string, PolicyFieldOverride> = {
	membership_type: {
		type: 'integer',
		required: true,
		component: 'membership-type-select',
		label: 'Membership Scope',
		description: 'Organization or group that the user belongs to.',
		defaultValue: 2,
		options: MEMBERSHIP_OPTIONS,
	},
};

const accessFlags = (): Record<string, PolicyFieldOverride> => ({
	capabilities: {
		type: 'string[]',
		component: 'capability-select',
		label: 'Required Capabilities',
		description: 'Capabilities that the member must hold.',
	},
	levels: {
		type: 'string[]',
		component: 'level-select',
		label: 'Required Levels',
		description: 'Trust-ladder levels that the member must hold.',
	},
	is_admin: {
		type: 'boolean',
		label: 'Admins',
		description: 'People with admin access can pass this rule.',
	},
	is_owner: {
		type: 'boolean',
		label: 'Owners',
		description: 'People who own the membership can pass this rule.',
	},
});

const foreignKeyField: Record<string, PolicyFieldOverride> = {
	entity_field: {
		type: 'string',
		required: true,
		label: 'Foreign Key Field',
		placeholder: 'related_id',
		description: 'Field on this table that references the related table.',
		pgType: 'uuid',
	},
};

const AUTHZ_PROVISIONING_BASE: Record<string, PolicyProvisioningConfig> = {
	AuthzMemberOwner: withFields('needs-fields', {
		...ownerField('Column that stores the owner user ID'),
		...entityField('Column that references the organization or group'),
		...membershipType,
		...accessFlags(),
	}, { toPolicyData: sanitizeKeepingRequirementLists }),

	AuthzAppMemberOwner: withFields('needs-fields', {
		...ownerField('Column that stores the owner user ID'),
		membership_type: { type: 'integer', hidden: true, defaultValue: 1 },
		...accessFlags(),
	}, { toPolicyData: sanitizeKeepingRequirementLists }),

	AuthzPeerOwnership: withFields('needs-fields', {
		...ownerField('Column that stores the owner user ID'),
		...membershipType,
		...accessFlags(),
	}, { toPolicyData: sanitizeKeepingRequirementLists }),

	AuthzNotReadOnly: withFields(
		'needs-fields',
		{
			...entityField('Column that references the organization or group'),
			...membershipType,
		},
		{ toPolicyData: sanitizePolicyData, restrictive: true, allowedOperations: ['create', 'update', 'delete'] },
	),

	AuthzRelatedMemberOwner: withFields('needs-table', {
		...ownerField('Column that stores the owner user ID'),
		...foreignKeyField,
		...relatedTable('obj_table_id', 'Related Table', 'Table that links rows to an organization or group.'),
		obj_field: {
			type: 'uuid',
			required: true,
			label: 'Entity Field on Related Table',
			description: 'Column on the related table that identifies the organization or group.',
			dependsOn: 'obj_table_id',
		},
		...membershipType,
		...accessFlags(),
	}, { toPolicyData: sanitizeKeepingRequirementLists }),

	AuthzRelatedPeerOwnership: withFields('needs-table', {
		...foreignKeyField,
		...relatedTable('obj_table_id', 'Related Table', 'Table that holds the owner of the row.'),
		obj_field: {
			type: 'uuid',
			required: true,
			label: 'Owner Field on Related Table',
			description: 'Column on the related table that stores the owner user ID.',
			dependsOn: 'obj_table_id',
		},
		obj_ref_field: {
			type: 'uuid',
			label: 'Reference Field on Related Table',
			description: 'Column on the related table that the foreign key points to.',
			defaultValue: 'id',
			dependsOn: 'obj_table_id',
		},
		...membershipType,
		...accessFlags(),
	}, { toPolicyData: sanitizeKeepingRequirementLists }),

	AuthzDatabaseClaim: withFields('needs-fields', {
		entity_field: {
			type: 'string',
			required: true,
			label: 'Database Field Name',
			placeholder: 'database_id',
			description: 'Column that stores the database ID of the row.',
			defaultValue: 'database_id',
			pgType: 'uuid',
		},
	}, { toPolicyData: sanitizePolicyData, hiddenFromPicker: true, excludeFromComposite: true }),

	...AUTHZ_VALUE_PROVISIONING_CONFIG,
};

/** Field help text comes from the registry parameter when the form field maps to one. */
function withRegistryHelp(configs: Record<string, PolicyProvisioningConfig>): Record<string, PolicyProvisioningConfig> {
	const registry = NodeTypes as unknown as Record<string, NodeTypeDefinition | undefined>;
	return Object.fromEntries(
		Object.entries(configs).map(([name, config]) => {
			const properties = registry[name]?.parameter_schema?.properties;
			if (!config.fieldOverrides || !properties) return [name, config];
			const fieldOverrides = Object.fromEntries(
				Object.entries(config.fieldOverrides).map(([key, override]) => {
					const help = properties[key]?.description;
					// A table id param reads "alternative to ...", which does not fit a form that only has the table picker.
					return [key, help && !/alternative/i.test(help) ? { ...override, description: help } : override];
				}),
			);
			return [name, { ...config, fieldOverrides }];
		}),
	);
}

export const AUTHZ_PROVISIONING_CONFIG = withRegistryHelp(AUTHZ_PROVISIONING_BASE);
