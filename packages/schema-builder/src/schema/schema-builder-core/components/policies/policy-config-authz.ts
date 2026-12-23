import { getAuthzPolicyVisual } from './policy-diagram/authz-policy-visuals';
import { AUTHZ_PROVISIONING_CONFIG } from '../../lib/data/policy-provisioning-authz';
import type { FieldOverride, PolicyTypeUIConfig } from './policy-types';

/**
 * Picker entries for the Authz types that came after the original 13.
 * Titles, descriptions and icons come from the same visuals as the policy list cards;
 * fields and data mappers come from the provisioning config.
 */
export const AUTHZ_POLICY_UI_CONFIG: Record<string, PolicyTypeUIConfig> = Object.fromEntries(
	Object.entries(AUTHZ_PROVISIONING_CONFIG).flatMap(([name, provisioning]) => {
		const visual = getAuthzPolicyVisual(name);
		if (!visual) return [];
		const entry: PolicyTypeUIConfig = {
			fallbackTitle: visual.title,
			description: visual.description,
			icon: visual.icon,
			category: provisioning.category,
			hasDataNode: provisioning.hasDataNode,
			fieldOverrides: provisioning.fieldOverrides as Record<string, FieldOverride> | undefined,
			toPolicyData: provisioning.toPolicyData,
			fromPolicyData: provisioning.fromPolicyData,
			disabled: provisioning.disabled,
			hiddenFromPicker: provisioning.hiddenFromPicker,
			excludeFromComposite: provisioning.excludeFromComposite,
			restrictive: provisioning.restrictive,
			allowedOperations: provisioning.allowedOperations,
		};
		return [[name, entry]];
	}),
);
