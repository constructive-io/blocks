import { getAuthzPolicyVisual } from './authz-policy-visuals';
import { DIAGRAM_THEMES } from './diagram-themes';

/**
 * The color palette key of a policy type: the one its diagram is drawn in.
 * Cards, pills and picker cards all take their colors from this key.
 */
export function getPolicyThemeKey(policyType: string | null): string {
	if (!policyType) return 'AuthzAllowAll';
	const visual = getAuthzPolicyVisual(policyType);
	if (visual) return visual.themeKey;
	return Object.hasOwn(DIAGRAM_THEMES, policyType) ? policyType : 'AuthzAllowAll';
}
