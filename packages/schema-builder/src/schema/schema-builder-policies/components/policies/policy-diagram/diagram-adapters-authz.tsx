'use client';

/**
 * Adapters for the Authz* policy types added after the original 13.
 * Same contract as diagram-adapters.tsx: { tableName, config } to generated SVG components.
 */

import {
	AuthzAppMemberOwnerDark,
	AuthzAppMemberOwnerLight,
	AuthzColumnSecurityDark,
	AuthzColumnSecurityLight,
	AuthzDatabaseClaimDark,
	AuthzDatabaseClaimLight,
	AuthzFilePathDark,
	AuthzFilePathLight,
	AuthzHumanOnlyDark,
	AuthzHumanOnlyLight,
	AuthzMemberOwnerDark,
	AuthzMemberOwnerLight,
	AuthzNotReadOnlyDark,
	AuthzNotReadOnlyLight,
	AuthzPeerOwnershipDark,
	AuthzPeerOwnershipLight,
	AuthzRelatedMemberOwnerDark,
	AuthzRelatedMemberOwnerLight,
	AuthzRelatedPeerOwnershipDark,
	AuthzRelatedPeerOwnershipLight,
	AuthzSystemOnlyDark,
	AuthzSystemOnlyLight,
	AuthzValueAllowedDark,
	AuthzValueAllowedLight,
	AuthzValueExistsDark,
	AuthzValueExistsLight,
	AuthzValueMatchDark,
	AuthzValueMatchLight,
} from './generated';
import { getMembershipLabel, joinValues, readString, useMode, useTableName, type DiagramProps } from './diagram-adapter-utils';

const asRecord = (value: unknown): Record<string, unknown> =>
	value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/** The local column of a Value Exists or Value Match policy: a form value, or the first stored join clause. */
const readLocalColumn = (config: Record<string, unknown>) =>
	readString(config.local_column, readString(asRecord(Array.isArray(config.join) ? config.join[0] : undefined).local_column, 'local_column'));

export function AppMemberOwnerDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzAppMemberOwnerDark : AuthzAppMemberOwnerLight;
	return <C table={tableName} field={readString(config.owner_field, 'owner_id')} />;
}

export function ColumnSecurityDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzColumnSecurityDark : AuthzColumnSecurityLight;
	return <C table={tableName} column={joinValues(config.columns) ?? 'column'} />;
}

export function DatabaseClaimDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzDatabaseClaimDark : AuthzDatabaseClaimLight;
	return <C table={tableName} field={readString(config.entity_field, 'database_id')} />;
}

export function FilePathDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzFilePathDark : AuthzFilePathLight;
	const sharesTable = useTableName(config.shares_table_id ?? config.shares_table, 'path_shares');
	return (
		<C
			table={tableName}
			capability={readString(config.capability_field, 'can_read')}
			sharesTable={sharesTable}
			pathField={readString(config.path_field, 'path')}
		/>
	);
}

export function HumanOnlyDiagram({ tableName }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzHumanOnlyDark : AuthzHumanOnlyLight;
	return <C table={tableName} />;
}

export function MemberOwnerDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzMemberOwnerDark : AuthzMemberOwnerLight;
	return (
		<C
			table={tableName}
			scope={getMembershipLabel(config)}
			field={readString(config.owner_field, 'owner_id')}
			entityField={readString(config.entity_field, 'entity_id')}
		/>
	);
}

export function NotReadOnlyDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzNotReadOnlyDark : AuthzNotReadOnlyLight;
	return <C table={tableName} scope={getMembershipLabel(config)} />;
}

export function PeerOwnershipDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzPeerOwnershipDark : AuthzPeerOwnershipLight;
	return <C table={tableName} scope={getMembershipLabel(config)} field={readString(config.owner_field, 'owner_id')} />;
}

export function RelatedMemberOwnerDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzRelatedMemberOwnerDark : AuthzRelatedMemberOwnerLight;
	const joinTable = useTableName(config.obj_table_id ?? config.obj_table, 'table');
	return (
		<C
			table={tableName}
			scope={getMembershipLabel(config)}
			objField={readString(config.obj_field, 'entity_id')}
			joinTable={joinTable}
			fk={readString(config.entity_field, 'field')}
		/>
	);
}

export function RelatedPeerOwnershipDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzRelatedPeerOwnershipDark : AuthzRelatedPeerOwnershipLight;
	const joinTable = useTableName(config.obj_table_id ?? config.obj_table, 'table');
	return (
		<C
			table={tableName}
			scope={getMembershipLabel(config)}
			owner={readString(config.obj_field, 'owner_id')}
			joinTable={joinTable}
			fk={readString(config.entity_field, 'field')}
		/>
	);
}

export function SystemOnlyDiagram({ tableName }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzSystemOnlyDark : AuthzSystemOnlyLight;
	return <C table={tableName} />;
}

export function ValueAllowedDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzValueAllowedDark : AuthzValueAllowedLight;
	return (
		<C table={tableName} column={readString(config.column, 'column')} allowed={joinValues(config.allowed) ?? 'allowed'} />
	);
}

export function ValueExistsDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzValueExistsDark : AuthzValueExistsLight;
	const refTable = useTableName(config.ref_table_id ?? config.ref_table, 'ref_table');
	return <C table={tableName} refTable={refTable} localColumn={readLocalColumn(config)} />;
}

export function ValueMatchDiagram({ tableName, config }: DiagramProps) {
	const C = useMode() === 'dark' ? AuthzValueMatchDark : AuthzValueMatchLight;
	const refTable = useTableName(config.ref_table_id ?? config.ref_table, 'ref_table');
	return (
		<C
			table={tableName}
			refTable={refTable}
			localColumn={readLocalColumn(config)}
			matchColumn={readString(config.match_column, readString(asRecord(config.match).ref_column, 'match_column'))}
		/>
	);
}
