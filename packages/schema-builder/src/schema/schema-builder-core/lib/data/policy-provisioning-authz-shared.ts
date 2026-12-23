import type { PolicyFieldOverride, PolicyProvisioningConfig } from './policy-provisioning';
import { sanitizePolicyData } from './policy-data-mappers';

export const relatedTable = (key: string, label: string, description: string): Record<string, PolicyFieldOverride> => ({
	[key]: {
		type: 'string',
		required: true,
		component: 'table-select',
		label,
		description,
	},
});


export const noFields = (): PolicyProvisioningConfig => ({
	category: 'no-fields',
	hasDataNode: false,
	toPolicyData: sanitizePolicyData,
});

export const withFields = (
	category: PolicyProvisioningConfig['category'],
	fieldOverrides: Record<string, PolicyFieldOverride>,
	options: Partial<PolicyProvisioningConfig> = { toPolicyData: sanitizePolicyData },
): PolicyProvisioningConfig => ({ category, hasDataNode: false, fieldOverrides, ...options });

