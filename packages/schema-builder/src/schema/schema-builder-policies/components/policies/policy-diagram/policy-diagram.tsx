'use client';

import { useSchemaBuilderRuntime } from '@/blocks/schema/schema-builder-core/context/block-config';
import { AuthzPolicyDiagram } from '@/blocks/schema/schema-builder-core/components/policies/policy-diagram/authz-policy-diagram';
import { getAuthzPolicyVisual } from '@/blocks/schema/schema-builder-core/components/policies/policy-diagram/authz-policy-visuals';
import type { MergedPolicyType } from '@/blocks/schema/schema-builder-core/components/policies/policy-types';
import { cn } from '@/lib/utils';
import {
	AllowAllDiagram,
	CompositeDiagram,
	DenyAllDiagram,
	DirectOwnerAnyDiagram,
	DirectOwnerDiagram,
	EntityMembershipDiagram,
	MemberListDiagram,
	MembershipDiagram,
	OrgHierarchyDiagram,
	PublishableDiagram,
	RelatedEntityMembershipDiagram,
	RelatedMemberListDiagram,
	TemporalDiagram,
} from './diagram-adapters';
import {
	AppMemberOwnerDiagram,
	ColumnSecurityDiagram,
	DatabaseClaimDiagram,
	FilePathDiagram,
	HumanOnlyDiagram,
	MemberOwnerDiagram,
	NotReadOnlyDiagram,
	PeerOwnershipDiagram,
	RelatedMemberOwnerDiagram,
	RelatedPeerOwnershipDiagram,
	SystemOnlyDiagram,
	ValueAllowedDiagram,
	ValueExistsDiagram,
	ValueMatchDiagram,
} from './diagram-adapters-authz';

const ARTWORK_CENTER_SHIFT = 'translate-y-[3px]';

/**
 * Registry of diagram components keyed by policy type ID (Authz* keys from POLICY_TYPE_UI_CONFIG)
 */
export const DIAGRAM_COMPONENTS: Record<
	string,
	React.ComponentType<{ tableName: string; config: Record<string, unknown> }>
> = {
	// Ownership patterns
	AuthzDirectOwner: DirectOwnerDiagram,
	AuthzDirectOwnerAny: DirectOwnerAnyDiagram,
	AuthzMemberList: MemberListDiagram,
	AuthzRelatedMemberList: RelatedMemberListDiagram,

	// Membership patterns
	AuthzAppMembership: MembershipDiagram,
	AuthzEntityMembership: EntityMembershipDiagram,
	AuthzRelatedEntityMembership: RelatedEntityMembershipDiagram,
	AuthzOrgHierarchy: OrgHierarchyDiagram,

	// Temporal/Publishing
	AuthzPublishable: PublishableDiagram,
	AuthzTemporal: TemporalDiagram,

	// Simple
	AuthzAllowAll: AllowAllDiagram,
	AuthzDenyAll: DenyAllDiagram,

	// Composite
	AuthzComposite: CompositeDiagram,

	// Newer patterns
	AuthzAppMemberOwner: AppMemberOwnerDiagram,
	AuthzColumnSecurity: ColumnSecurityDiagram,
	AuthzDatabaseClaim: DatabaseClaimDiagram,
	AuthzFilePath: FilePathDiagram,
	AuthzHumanOnly: HumanOnlyDiagram,
	AuthzMemberOwner: MemberOwnerDiagram,
	AuthzNotReadOnly: NotReadOnlyDiagram,
	AuthzPeerOwnership: PeerOwnershipDiagram,
	AuthzRelatedMemberOwner: RelatedMemberOwnerDiagram,
	AuthzRelatedPeerOwnership: RelatedPeerOwnershipDiagram,
	AuthzSystemOnly: SystemOnlyDiagram,
	AuthzValueAllowed: ValueAllowedDiagram,
	AuthzValueExists: ValueExistsDiagram,
	AuthzValueMatch: ValueMatchDiagram,
};

interface PolicyDiagramProps {
	policyType: MergedPolicyType | null;
	tableName: string;
	config: Record<string, unknown>;
}

/**
 * Main diagram container - selects the appropriate diagram based on policy type
 */
export function PolicyDiagram({ policyType, tableName, config }: PolicyDiagramProps) {
	if (!policyType?.diagramKey) {
		return null;
	}

	return <PolicyDiagramByKey config={config} diagramKey={policyType.diagramKey} tableName={tableName} />;
}

/**
 * Render a diagram by diagramKey directly (without needing full policyType)
 */
export function PolicyDiagramByKey({
	diagramKey,
	tableName,
	config = {},
}: {
	diagramKey: string;
	tableName: string;
	config?: Record<string, unknown>;
}) {
	const DiagramComponent = Object.hasOwn(DIAGRAM_COMPONENTS, diagramKey) ? DIAGRAM_COMPONENTS[diagramKey] : undefined;
	if (!DiagramComponent && !getAuthzPolicyVisual(diagramKey)) {
		return null;
	}

	return (
		<div className={cn('policy-diagram flex items-center justify-center', DiagramComponent && ARTWORK_CENTER_SHIFT)}>
			{DiagramComponent ? (
				<DiagramComponent tableName={tableName || 'table'} config={config} />
			) : (
				<DisplayOnlyDiagram config={config} diagramKey={diagramKey} tableName={tableName || 'table'} />
			)}
		</div>
	);
}

function DisplayOnlyDiagram({
	config,
	diagramKey,
	tableName,
}: {
	config: Record<string, unknown>;
	diagramKey: string;
	tableName: string;
}) {
	const { colorMode } = useSchemaBuilderRuntime();
	return <AuthzPolicyDiagram config={config} mode={colorMode === 'dark' ? 'dark' : 'light'} policyType={diagramKey} tableName={tableName} />;
}
