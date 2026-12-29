'use client';

import { useState } from 'react';
import { RiUserAddLine } from '@remixicon/react';

import { Avatar, AvatarFallback, AvatarImage } from '../avatar';
import { Button } from '../button';
import { Input } from '../input';
import { initials } from '../../lib/initials';

import { SettingsError, SettingsField, SettingsSelect, useSettingsAction } from './settings-card-parts';
import type { SettingsActionResult, SiteMember, SiteMemberRole } from './types';

const roles = [
	{ value: 'owner', label: 'Owner' },
	{ value: 'admin', label: 'Admin' },
	{ value: 'editor', label: 'Editor' },
	{ value: 'viewer', label: 'Viewer' },
] as const;

export interface UsersSettingsCardProps {
	workspaceName?: string;
	description?: string;
	members?: readonly SiteMember[];
	onInvite?: (email: string) => SettingsActionResult;
	onRoleChange?: (memberId: string, role: SiteMemberRole) => SettingsActionResult;
}

function MemberRow({ member, onRoleChange }: { member: SiteMember; onRoleChange?: UsersSettingsCardProps['onRoleChange'] }) {
	const name = member.name || member.email;
	const status = member.online ? 'Currently online' : 'Offline';
	const { pending, error, run } = useSettingsAction();

	return (
		<li className="space-y-2 p-3">
			<div className="flex flex-wrap items-center gap-3">
				<div className="relative">
					<Avatar className="size-10">
						{member.avatarUrl && <AvatarImage src={member.avatarUrl} alt="" />}
						<AvatarFallback aria-hidden="true">{initials(name)}</AvatarFallback>
					</Avatar>
					<span
						role="img"
						aria-label={status}
						title={status}
						className={`absolute end-0 bottom-0 size-3 rounded-full border-2 border-background ${member.online ? 'bg-emerald-500' : 'bg-muted-foreground'}`}
					/>
				</div>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-semibold" title={name}>{name}</p>
					{member.name && <p className="truncate text-xs text-muted-foreground" title={member.email}>{member.email}</p>}
				</div>
				<div className="w-28">
					<SettingsSelect
						label={`Role for ${name}`}
						value={member.role}
						options={roles}
						disabled={pending || !onRoleChange}
						onChange={(next) => {
							const role = roles.find((option) => option.value === next);
							if (role && onRoleChange && role.value !== member.role) {
								void run(() => onRoleChange(member.id, role.value), 'Could not update this role.');
							}
						}}
					/>
				</div>
			</div>
			<SettingsError message={error} />
		</li>
	);
}

export function UsersSettingsCard({
	workspaceName = 'Site members',
	description = 'Invite people and manage their access to this site.',
	members = [],
	onInvite,
	onRoleChange,
}: UsersSettingsCardProps) {
	const [email, setEmail] = useState('');
	const { pending, error, saved, run } = useSettingsAction();

	return (
		<div className="grid gap-6 p-5 sm:p-6">
			<div className="space-y-1">
				<h3 className="text-lg font-semibold">{workspaceName}</h3>
				<p className="text-sm text-muted-foreground">{description}</p>
			</div>
			<form
				className="grid gap-2 rounded-xl border bg-muted/30 p-4"
				onSubmit={async (event) => {
					event.preventDefault();
					if (onInvite && !pending && await run(() => onInvite(email.trim()), 'Could not send the invitation.')) {
						setEmail('');
					}
				}}
			>
				<SettingsField label="Invite by email">
					{(id) => (
						<div className="flex flex-wrap items-center gap-2">
							<Input id={id} size="lg" type="email" required value={email} autoComplete="email" placeholder="name@example.com" disabled={pending || !onInvite} className="min-w-32 flex-1" onChange={(event) => setEmail(event.currentTarget.value)} />
							<Button size="lg" type="submit" disabled={pending || !onInvite}>
								<RiUserAddLine aria-hidden="true" /> Invite
							</Button>
						</div>
					)}
				</SettingsField>
				<SettingsError message={error} />
				{saved && <p role="status" className="text-sm text-muted-foreground">Invitation sent.</p>}
			</form>
			<section className="grid gap-2">
				<h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Members · {members.length}</h3>
				{members.length > 0 ? (
					<ul className="divide-y rounded-xl border">
						{members.map((member) => <MemberRow key={member.id} member={member} onRoleChange={onRoleChange} />)}
					</ul>
				) : <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No members yet.</p>}
			</section>
		</div>
	);
}
