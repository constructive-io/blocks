import { Database } from 'lucide-react';

import { AUTHZ_DIAGRAM_SUBJECTS, getAuthzPolicyVisual } from './authz-policy-visuals';
import { getDiagramTheme } from './diagram-themes';

export function AuthzPolicyDiagram({
	config,
	policyType,
	tableName,
	mode,
}: {
	config?: Record<string, unknown>;
	policyType: string;
	tableName: string;
	mode: 'light' | 'dark';
}) {
	const visual = getAuthzPolicyVisual(policyType, config);
	if (!visual) return null;

	const accessibleName = policyType === 'AuthzValueAllowed'
		? `${visual.description} ${visual.check}.`
		: visual.description;
	const theme = getDiagramTheme(visual.themeKey, mode);
	const nodes = [
		{ x: 38, label: visual.subject, Icon: AUTHZ_DIAGRAM_SUBJECTS[visual.subject] },
		{ x: 150, label: visual.check, Icon: visual.icon },
		{ x: 262, label: tableName, Icon: Database },
	];

	return (
		<svg aria-label={accessibleName} height='100' role='img' viewBox='0 0 300 100' width='300'>
			<path d='M62 38h64m48 0h64' fill='none' stroke={theme.connector} strokeWidth='2' />
			<path d='m117 33 7 5-7 5m112-10 7 5-7 5' fill='none' stroke={theme.connector} strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' />
			{nodes.map(({ x, label, Icon }) => (
				<g key={x}>
					<circle cx={x} cy='38' fill={theme.fill} r='24' stroke={theme.border} strokeWidth='2' />
					<Icon color={theme.primary} size={22} x={x - 11} y={27} />
					<text fill={theme.text} fontFamily='var(--font-geist-sans), system-ui, sans-serif' fontSize='11' textAnchor='middle' x={x} y='79'>
						<title>{label}</title>
						{label.length > 22 ? `${label.slice(0, 21)}…` : label}
					</text>
				</g>
			))}
		</svg>
	);
}
