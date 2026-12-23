import {
	Bot,
	Columns3,
	Database,
	FolderKey,
	GitFork,
	Hash,
	KeyRound,
	Link,
	ListChecks,
	Pencil,
	SearchCheck,
	ShieldCheck,
	User,
	UserCheck,
	UserRoundCheck,
	Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import * as NodeTypes from 'node-type-registry';
import type { NodeTypeDefinition } from 'node-type-registry';

export const AUTHZ_DIAGRAM_SUBJECTS = {
	Member: User,
	Owner: User,
	Request: KeyRound,
	'Row value': Hash,
	Session: KeyRound,
	User,
	Write: Pencil,
};

interface AuthzPolicyPresentation {
	icon: LucideIcon;
	subject: keyof typeof AUTHZ_DIAGRAM_SUBJECTS;
	check: string;
	themeKey: string;
}

interface AuthzPolicyVisual extends AuthzPolicyPresentation {
	/** The registry's display name */
	title: string;
	/** The registry's description */
	description: string;
}

const AUTHZ_POLICY_PRESENTATION: Record<string, AuthzPolicyPresentation> = {
	AuthzAppMemberOwner: {
		icon: UserRoundCheck,
		subject: 'User',
		check: 'App member + owner',
		themeKey: 'AuthzAppMembership',
	},
	AuthzColumnSecurity: {
		icon: Columns3,
		subject: 'Write',
		check: 'Protected column',
		themeKey: 'AuthzPublishable',
	},
	AuthzDatabaseClaim: {
		icon: Database,
		subject: 'Session',
		check: 'Same database',
		themeKey: 'AuthzDirectOwner',
	},
	AuthzFilePath: {
		icon: FolderKey,
		subject: 'User',
		check: 'Shared folder',
		themeKey: 'AuthzRelatedMemberList',
	},
	AuthzHumanOnly: {
		icon: UserCheck,
		subject: 'Session',
		check: 'Human user',
		themeKey: 'AuthzDirectOwner',
	},
	AuthzMemberOwner: {
		icon: UserRoundCheck,
		subject: 'User',
		check: 'Member + owner',
		themeKey: 'AuthzEntityMembership',
	},
	AuthzNotReadOnly: {
		icon: Pencil,
		subject: 'Member',
		check: 'Can write',
		themeKey: 'AuthzEntityMembership',
	},
	AuthzPeerOwnership: {
		icon: Users,
		subject: 'User',
		check: 'Shared membership',
		themeKey: 'AuthzPeerOwnership',
	},
	AuthzRelatedMemberOwner: {
		icon: Link,
		subject: 'Owner',
		check: 'Related membership',
		themeKey: 'AuthzRelatedEntityMembership',
	},
	AuthzRelatedPeerOwnership: {
		icon: GitFork,
		subject: 'User',
		check: 'Related owner is a peer',
		themeKey: 'AuthzPeerOwnership',
	},
	AuthzSystemOnly: {
		icon: Bot,
		subject: 'Request',
		check: 'System operation',
		themeKey: 'AuthzTemporal',
	},
	AuthzValueAllowed: {
		icon: ListChecks,
		subject: 'Row value',
		check: 'Allowed value check',
		themeKey: 'AuthzDirectOwnerAny',
	},
	AuthzValueExists: {
		icon: SearchCheck,
		subject: 'Row value',
		check: 'Related row exists',
		themeKey: 'AuthzRelatedMemberList',
	},
	AuthzValueMatch: {
		icon: ShieldCheck,
		subject: 'Row value',
		check: 'Related value matches',
		themeKey: 'AuthzRelatedMemberList',
	},
};

export const AUTHZ_POLICY_VISUAL_NAMES = Object.keys(AUTHZ_POLICY_PRESENTATION);

const registryEntry = (name: string): NodeTypeDefinition | undefined =>
	(NodeTypes as unknown as Record<string, NodeTypeDefinition | undefined>)[name];

const ALLOWED_VALUE_CHECKS: Record<string, string> = {
	in: 'In allowed set',
	any: 'In allowed set',
	overlap: 'Overlaps allowed set',
	contains: 'Contains allowed set',
	contained: 'Within allowed set',
};

export function getAuthzPolicyVisual(
	policyType: string | null,
	config?: Record<string, unknown>,
): AuthzPolicyVisual | undefined {
	if (!policyType || !Object.hasOwn(AUTHZ_POLICY_PRESENTATION, policyType)) return undefined;

	const entry = registryEntry(policyType);
	const visual: AuthzPolicyVisual = {
		...AUTHZ_POLICY_PRESENTATION[policyType],
		title: entry?.display_name ?? policyType,
		description: entry?.description ?? '',
	};
	const operator = config?.operator;
	if (policyType === 'AuthzValueAllowed' && typeof operator === 'string' && Object.hasOwn(ALLOWED_VALUE_CHECKS, operator)) {
		return { ...visual, check: ALLOWED_VALUE_CHECKS[operator] };
	}
	return visual;
}
