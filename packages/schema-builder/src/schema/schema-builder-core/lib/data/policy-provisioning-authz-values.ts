import {
	columnSecurityFromPolicyData,
	columnSecurityToPolicyData,
	sanitizePolicyData,
	valueExistsFromPolicyData,
	valueExistsToPolicyData,
	valueMatchFromPolicyData,
	valueMatchToPolicyData,
} from './policy-data-mappers';
import { noFields, relatedTable, withFields } from './policy-provisioning-authz-shared';
import type { PolicyFieldOverride, PolicyProvisioningConfig } from './policy-provisioning';

const MATCH_OPERATOR_OPTIONS = [
	{ value: 'in', label: 'In', description: 'The value is one of the allowed values' },
	{ value: 'any', label: 'Any', description: 'The value matches any allowed value' },
	{ value: 'overlap', label: 'Overlaps', description: 'The value overlaps the allowed set' },
	{ value: 'contains', label: 'Contains', description: 'The value contains the allowed set' },
	{ value: 'contained', label: 'Contained', description: 'The value is within the allowed set' },
];

const ARRAY_OPERATORS = ['overlap', 'contains', 'contained'];

const refJoin: Record<string, PolicyFieldOverride> = {
	...relatedTable('ref_table_id', 'Referenced Table', 'Table that the rows are checked against.'),
	local_column: {
		type: 'string',
		required: true,
		pgType: 'uuid',
		label: 'Column on This Table',
		placeholder: 'account_id',
		description: 'Column on this table that is joined to the referenced table.',
	},
	ref_column: {
		type: 'uuid',
		required: true,
		label: 'Column on Referenced Table',
		description: 'Column on the referenced table that the join compares.',
		dependsOn: 'ref_table_id',
	},
};

export const AUTHZ_VALUE_PROVISIONING_CONFIG: Record<string, PolicyProvisioningConfig> = {
	AuthzValueAllowed: withFields('needs-fields', {
		column: {
			type: 'string',
			required: true,
			pgTypeFor: (values) => (ARRAY_OPERATORS.includes(String(values.operator)) ? 'text[]' : 'text'),
			label: 'Column',
			placeholder: 'status',
			description: 'Column on this table whose value is checked.',
		},
		operator: {
			type: 'string',
			required: true,
			label: 'Check',
			description: 'How the column value is compared with the allowed values.',
			defaultValue: 'in',
			options: MATCH_OPERATOR_OPTIONS,
		},
		allowed: {
			type: 'string',
			component: 'string-list',
			required: true,
			label: 'Allowed Values',
			placeholder: 'draft, live',
			description: 'Comma-separated list of allowed values.',
		},
	}, { toPolicyData: sanitizePolicyData }),

	AuthzValueExists: withFields('needs-table', refJoin, {
		toPolicyData: valueExistsToPolicyData,
		fromPolicyData: valueExistsFromPolicyData,
		excludeFromComposite: true,
	}),

	AuthzValueMatch: withFields(
		'needs-table',
		{
			...refJoin,
			match_column: {
				type: 'uuid',
				required: true,
				label: 'Column to Match',
				description: 'Column on the referenced table whose value is checked.',
				dependsOn: 'ref_table_id',
			},
			match_operator: {
				type: 'string',
				required: true,
				label: 'Match Check',
				description: 'How the referenced column is compared with the allowed values.',
				defaultValue: 'in',
				options: MATCH_OPERATOR_OPTIONS,
			},
			match_allowed: {
				type: 'string',
				component: 'string-list',
				required: true,
				label: 'Allowed Values',
				placeholder: 'active, trial',
				description: 'Comma-separated list of allowed values.',
			},
		},
		{ toPolicyData: valueMatchToPolicyData, fromPolicyData: valueMatchFromPolicyData, excludeFromComposite: true },
	),

	AuthzFilePath: withFields('needs-table', {
		...relatedTable('shares_table_id', 'Path Shares Table', 'Table that holds the shared paths.'),
		capability_field: {
			type: 'uuid',
			required: true,
			label: 'Permission Field',
			description: 'Boolean column on the path shares table that grants the permission.',
			dependsOn: 'shares_table_id',
		},
		...relatedTable('files_table_id', 'Files Table', 'Table that holds the files.'),
		bucket_field: {
			type: 'string',
			label: 'Bucket Field',
			placeholder: 'bucket_id',
			description: 'Column on the files table that references the bucket.',
			defaultValue: 'bucket_id',
		},
		path_field: {
			type: 'string',
			label: 'Path Field',
			placeholder: 'path',
			description: 'Column on the files table that stores the file path.',
			defaultValue: 'path',
		},
	}, { toPolicyData: sanitizePolicyData, hiddenFromPicker: true }),

	AuthzColumnSecurity: withFields(
		'no-fields',
		{
			columns: {
				type: 'string',
				component: 'string-list',
				required: true,
				label: 'Protected Columns',
				placeholder: 'is_shared, role',
				description: 'Comma-separated list of columns that the rule guards.',
			},
			rule: {
				type: 'string',
				required: true,
				label: 'Rule',
				description: 'The write pattern that needs the extra permission.',
				defaultValue: 'writable_when',
				options: [
					{ value: 'set_true', label: 'Set to true', description: 'Setting the column to true is guarded' },
					{ value: 'set_false', label: 'Set to false', description: 'Setting the column to false is guarded' },
					{ value: 'set_values', label: 'Set to listed values', description: 'Setting one of the listed values is guarded' },
					{ value: 'not_values', label: 'Set outside listed values', description: 'Values outside the list are guarded' },
					{ value: 'writable_when', label: 'Any write', description: 'Every write to the column is guarded' },
					{ value: 'transition', label: 'Value transitions', description: 'Listed from-to changes are guarded' },
					{ value: 'immutable', label: 'Immutable', description: 'The column cannot change after insert' },
				],
			},
			values: {
				type: 'string',
				component: 'string-list',
				optional: true,
				label: 'Values',
				placeholder: 'admin, owner',
				description: 'For "Set to listed values" and "Set outside listed values": comma-separated values.',
			},
			allowed: {
				type: 'string',
				component: 'string-list',
				optional: true,
				label: 'Transitions',
				placeholder: 'member->admin',
				description: 'For "Value transitions": comma-separated from->to pairs.',
			},
			who_can_write: {
				type: 'string',
				label: 'Who Can Write',
				description: 'Who may perform the guarded write.',
				defaultValue: 'app_admins',
				options: [
					{ value: 'app_admins', label: 'Admins of the app', description: 'App members with admin access' },
					{ value: 'system', label: 'System only', description: 'Only the system role' },
					{ value: 'nobody', label: 'Nobody', description: 'No one can perform the guarded write' },
				],
			},
			allow_system: {
				type: 'boolean',
				label: 'Allow System',
				description: 'The system role can write without the check.',
				defaultValue: false,
			},
		},
		{
			toPolicyData: columnSecurityToPolicyData,
			fromPolicyData: columnSecurityFromPolicyData,
			hiddenFromPicker: true,
			excludeFromComposite: true,
		},
	),

	AuthzHumanOnly: { ...noFields(), restrictive: true },

	AuthzSystemOnly: noFields(),
};
