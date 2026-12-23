import type { CSSProperties } from 'react';

import { DIAGRAM_THEMES } from './policy-diagram/diagram-themes';

const POLICY_PRIMARY_FALLBACK = '#10B981';

/**
 * Per-policy accent color derived from `DIAGRAM_THEMES[type].light.primary`.
 * One hue per policy type so pills read as distinct at a glance.
 */
export function policyColor(type: string): string {
	return DIAGRAM_THEMES[type]?.light.primary ?? POLICY_PRIMARY_FALLBACK;
}

/**
 * Inline CSS variables and color-mix surface tokens for rendering a policy pill
 * that stays legible across both light and dark themes.
 */
export function policyPillStyle(type: string): CSSProperties {
	return {
		'--policy-color': policyColor(type),
		color: 'color-mix(in srgb, var(--policy-color), var(--foreground) 48%)',
		borderColor: 'color-mix(in srgb, var(--policy-color) 28%, transparent)',
		backgroundColor: 'color-mix(in srgb, var(--policy-color) 16%, transparent)',
	} as CSSProperties;
}
