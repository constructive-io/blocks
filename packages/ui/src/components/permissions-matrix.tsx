'use client';

import * as React from 'react';
import { Crown, Eye, Shield, Users } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Checkbox } from './checkbox';

export type PermissionRoleIcon = 'crown' | 'users' | 'eye' | 'shield';

export interface PermissionRole {
	id: string;
	label: string;
	icon?: PermissionRoleIcon;
}

export interface PermissionAction {
	id: string;
	label: string;
}

export type PermissionsMatrixValue = Record<string, Record<string, boolean>>;

export interface PermissionsMatrixProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	roles?: PermissionRole[];
	permissions?: PermissionAction[];
	value?: PermissionsMatrixValue;
	defaultValue?: PermissionsMatrixValue;
	onChange?: (value: PermissionsMatrixValue) => void;
	disabled?: boolean;
}

const DEFAULT_ROLES: PermissionRole[] = [];

const DEFAULT_PERMISSIONS: PermissionAction[] = [
	{ id: 'read', label: 'Read' },
	{ id: 'write', label: 'Write' },
	{ id: 'delete', label: 'Delete' },
];

const DEFAULT_VALUE: PermissionsMatrixValue = {};

function RoleIcon({ icon = 'shield', className }: { icon?: PermissionRoleIcon; className?: string }) {
	switch (icon) {
		case 'crown':
			return <Crown aria-hidden="true" className={className} />;
		case 'users':
			return <Users aria-hidden="true" className={className} />;
		case 'eye':
			return <Eye aria-hidden="true" className={className} />;
		default:
			return <Shield aria-hidden="true" className={className} />;
	}
}

export function PermissionsMatrix({
	roles = DEFAULT_ROLES,
	permissions = DEFAULT_PERMISSIONS,
	value,
	defaultValue = DEFAULT_VALUE,
	onChange,
	disabled = false,
	className,
	...props
}: PermissionsMatrixProps) {
	const [matrix, setMatrix] = useControllableState<PermissionsMatrixValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const togglePermission = (roleId: string, permissionId: string, checked: boolean) => {
		if (disabled) return;
		setMatrix({
			...matrix,
			[roleId]: {
				...(matrix[roleId] ?? {}),
				[permissionId]: checked,
			},
		});
	};

	return (
		<div
			data-slot="permissions-matrix"
			data-disabled={disabled ? '' : undefined}
			className={cn('w-full overflow-x-auto', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="min-w-[16rem] rounded-lg border border-border bg-background dark:bg-card/40">
				<div
					style={{
						gridTemplateColumns: `minmax(6.5rem, 1.4fr) repeat(${permissions.length}, minmax(3.5rem, 1fr))`,
					}}
					className="grid items-center border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground"
				>
					<div>
						<span className="sr-only">Role</span>
					</div>
					{permissions.map((perm) => (
						<span key={perm.id} className="text-center">
							{perm.label}
						</span>
					))}
				</div>

				<div className="divide-y divide-border">
					{roles.map((role) => (
						<div
							key={role.id}
							style={{
								gridTemplateColumns: `minmax(6.5rem, 1.4fr) repeat(${permissions.length}, minmax(3.5rem, 1fr))`,
							}}
							className="grid h-11 items-center px-3"
						>
							<div className="flex items-center gap-2 text-sm font-medium text-foreground">
								<RoleIcon icon={role.icon} className="size-4 shrink-0 text-muted-foreground" />
								<span className="truncate">{role.label}</span>
							</div>
							{permissions.map((perm) => {
								const checked = Boolean(matrix[role.id]?.[perm.id]);
								return (
									<div key={perm.id} className="flex items-center justify-center">
										<Checkbox
											aria-label={`${role.label} ${perm.label}`}
											checked={checked}
											disabled={disabled}
											onCheckedChange={(next) => togglePermission(role.id, perm.id, Boolean(next))}
										/>
									</div>
								);
							})}
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
