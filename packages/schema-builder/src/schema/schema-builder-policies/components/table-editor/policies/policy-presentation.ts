import { Shield } from 'lucide-react';

import { POLICY_TYPE_UI_CONFIG } from '@/blocks/schema/schema-builder-core/components/policies/policy-config';
import { getAuthzPolicyVisual } from '@/blocks/schema/schema-builder-core/components/policies/policy-diagram/authz-policy-visuals';
import { getDiagramTheme } from '@/blocks/schema/schema-builder-core/components/policies/policy-diagram/diagram-themes';
import { getPolicyThemeKey } from '@/blocks/schema/schema-builder-core/components/policies/policy-diagram/policy-theme';
import type { DatabasePolicy } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/policies/use-database-policies';

/** How one policy reads in the Policies view: its title, icon, description, colours, and diagram. */
export function policyPresentation(policy: DatabasePolicy, mode: 'light' | 'dark') {
	const type = policy.policyType;
	const config = type && Object.hasOwn(POLICY_TYPE_UI_CONFIG, type) ? POLICY_TYPE_UI_CONFIG[type] : undefined;
	const visual = getAuthzPolicyVisual(type);
	return {
		title: config?.fallbackTitle ?? visual?.title ?? type ?? policy.name ?? 'Policy',
		description: config?.description ?? visual?.description,
		Icon: config?.icon ?? visual?.icon ?? Shield,
		theme: getDiagramTheme(getPolicyThemeKey(type), mode),
		diagramKey: config || visual ? type : null,
		disabled: policy.disabled === true,
	};
}
