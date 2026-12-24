'use client';

import { admin as adminSdk } from '@constructive-io/react';
import { useQueryClient } from '@tanstack/react-query';
import { MailPlusIcon, ShieldIcon, Trash2Icon, UsersIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../lib/utils';
import { Badge } from '../components/badge';
import { Button } from '../components/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '../components/dialog';
import { Input } from '../components/input';
import { Label } from '../components/label';
import { OrgChart } from '../components/org-chart/org-chart';
import type { OrgChartEdge } from '../components/org-chart/org-chart.types';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '../components/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/tabs';

export type ConstructiveOrgMembersTab = 'members' | 'invites' | 'org-chart';

export interface ConstructiveOrgMembersProps {
	/** Organization entity ID to scope memberships, invites, and org chart edges to. */
	orgId: string;
	/** Optional display name for the organization header. */
	orgName?: string;
	/** Optional current user ID (prevents self-removal / highlights current member). */
	currentUserId?: string;
	/** Allow sending invites, toggling admin roles, removing members, and editing org chart. Default: true. */
	canManage?: boolean;
	/** Initial tab. Default: `'members'`. */
	defaultTab?: ConstructiveOrgMembersTab;
	/** Optional typed admin ORM client; overrides `<admin.ConstructiveClientProvider>`. */
	client?: adminSdk.OrmClientInstance;
	/** Optional ORM client config; creates a scoped `<admin.ConstructiveClientProvider>`. */
	config?: adminSdk.OrmClientConfig;
	className?: string;
	onNotice?: (message: string) => void;
	onError?: (error: Error) => void;
}

function toError(err: unknown): Error {
	return err instanceof Error ? err : new Error(String(err));
}

function ConstructiveOrgMembersInner({
	orgId,
	orgName,
	currentUserId,
	canManage = true,
	defaultTab = 'members',
	className,
	onNotice,
	onError,
}: Omit<ConstructiveOrgMembersProps, 'client' | 'config'>) {
	const queryClient = useQueryClient();
	const [activeTab, setActiveTab] = React.useState<ConstructiveOrgMembersTab>(defaultTab);
	const [search, setSearch] = React.useState('');
	const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false);
	const [inviteEmail, setInviteEmail] = React.useState('');

	const membershipsQuery = adminSdk.useOrgMembershipsQuery({
		selection: {
			fields: {
				id: true,
				actorId: true,
				entityId: true,
				isActive: true,
				isAdmin: true,
				isOwner: true,
				isApproved: true,
				isBanned: true,
				isDisabled: true,
				isReadOnly: true,
				createdAt: true,
				orgMemberProfileByMembershipId: {
					select: {
						id: true,
						displayName: true,
						email: true,
						title: true,
					},
				},
			},
			where: { entityId: { equalTo: orgId } },
			first: 200,
		},
		enabled: Boolean(orgId),
	});

	const invitesQuery = adminSdk.useOrgInvitesQuery({
		selection: {
			fields: {
				id: true,
				email: true,
				channel: true,
				inviteValid: true,
				expiresAt: true,
				createdAt: true,
			},
			where: { entityId: { equalTo: orgId } },
			first: 100,
		},
		enabled: Boolean(orgId),
	});

	const edgesQuery = adminSdk.useOrgChartEdgesQuery({
		selection: {
			fields: {
				id: true,
				childId: true,
				parentId: true,
				positionTitle: true,
				positionLevel: true,
			},
			where: { entityId: { equalTo: orgId } },
			first: 200,
		},
		enabled: Boolean(orgId),
	});

	const createInviteMutation = adminSdk.useCreateOrgInviteMutation({
		selection: { fields: { id: true, email: true } },
	});

	const deleteInviteMutation = adminSdk.useDeleteOrgInviteMutation({
		selection: { fields: { id: true } },
	});

	const updateMembershipMutation = adminSdk.useUpdateOrgMembershipMutation({
		selection: { fields: { id: true, isAdmin: true } },
	});

	const deleteMembershipMutation = adminSdk.useDeleteOrgMembershipMutation({
		selection: { fields: { id: true } },
	});

	const updateEdgeMutation = adminSdk.useUpdateOrgChartEdgeMutation({
		selection: { fields: { id: true, parentId: true } },
	});

	const deleteEdgeMutation = adminSdk.useDeleteOrgChartEdgeMutation({
		selection: { fields: { id: true } },
	});

	const memberships = membershipsQuery.data?.orgMemberships?.nodes ?? [];
	const invites = invitesQuery.data?.orgInvites?.nodes ?? [];
	const rawEdges = edgesQuery.data?.orgChartEdges?.nodes ?? [];

	const profileByActorId = React.useMemo(() => {
		const map = new Map<
			string,
			{ displayName: string; email?: string | null; title?: string | null; isAdmin?: boolean }
		>();
		for (const member of memberships) {
			if (!member.actorId) continue;
			const profile = member.orgMemberProfileByMembershipId;
			const displayName =
				profile?.displayName?.trim() || profile?.email?.trim() || member.actorId;
			map.set(member.actorId, {
				displayName,
				email: profile?.email ?? null,
				title: profile?.title ?? null,
				isAdmin: Boolean(member.isAdmin || member.isOwner),
			});
		}
		return map;
	}, [memberships]);

	const filteredMembers = React.useMemo(() => {
		const q = search.trim().toLowerCase();
		if (!q) return memberships;
		return memberships.filter((member) => {
			const profile = member.orgMemberProfileByMembershipId;
			const text = `${profile?.displayName ?? ''} ${profile?.email ?? ''} ${profile?.title ?? ''} ${member.actorId}`.toLowerCase();
			return text.includes(q);
		});
	}, [memberships, search]);

	const edgeRowIdByChildId = React.useMemo(() => {
		const map = new Map<string, string>();
		for (const edge of rawEdges) {
			map.set(edge.childId ?? edge.id, edge.id);
		}
		return map;
	}, [rawEdges]);

	const orgChartEdges: OrgChartEdge[] = React.useMemo(
		() =>
			rawEdges.map((edge) => {
				const childId = edge.childId ?? edge.id;
				const profile = profileByActorId.get(childId);
				return {
					id: childId,
					childId,
					parentId: edge.parentId ?? null,
					positionTitle: edge.positionTitle ?? profile?.title ?? null,
					positionLevel: edge.positionLevel ?? null,
					displayName: profile?.displayName ?? childId,
					email: profile?.email ?? null,
					avatarUrl: null,
					isAdmin: profile?.isAdmin ?? false,
				};
			}),
		[rawEdges, profileByActorId],
	);

	const handleInviteSubmit = React.useCallback(
		async (event: React.FormEvent) => {
			event.preventDefault();
			const email = inviteEmail.trim();
			if (!email) return;
			try {
				await createInviteMutation.mutateAsync({
					entityId: orgId,
					email,
					...(currentUserId ? { senderId: currentUserId } : {}),
				});
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgInviteKeys.all });
				setInviteEmail('');
				setInviteDialogOpen(false);
				onNotice?.(`Invited ${email}`);
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[inviteEmail, createInviteMutation, orgId, currentUserId, queryClient, onNotice, onError],
	);

	const handleCancelInvite = React.useCallback(
		async (id: string) => {
			try {
				await deleteInviteMutation.mutateAsync({ id });
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgInviteKeys.all });
				onNotice?.('Cancelled invitation');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[deleteInviteMutation, queryClient, onNotice, onError],
	);

	const handleToggleAdmin = React.useCallback(
		async (id: string, nextIsAdmin: boolean) => {
			try {
				await updateMembershipMutation.mutateAsync({
					id,
					orgMembershipPatch: { isAdmin: nextIsAdmin },
				});
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgMembershipKeys.all });
				onNotice?.(nextIsAdmin ? 'Granted admin role' : 'Revoked admin role');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[updateMembershipMutation, queryClient, onNotice, onError],
	);

	const handleRemoveMember = React.useCallback(
		async (id: string) => {
			try {
				await deleteMembershipMutation.mutateAsync({ id });
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgMembershipKeys.all });
				onNotice?.('Removed member');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[deleteMembershipMutation, queryClient, onNotice, onError],
	);

	const handleReparentEdge = React.useCallback(
		async (childId: string, newParentId: string | null) => {
			const rowId = edgeRowIdByChildId.get(childId);
			if (!rowId) return;
			try {
				await updateEdgeMutation.mutateAsync({
					id: rowId,
					orgChartEdgePatch: { parentId: newParentId },
				});
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgChartEdgeKeys.all });
				onNotice?.('Updated reporting structure');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[edgeRowIdByChildId, updateEdgeMutation, queryClient, onNotice, onError],
	);

	const handleRemoveEdge = React.useCallback(
		async (edge: OrgChartEdge) => {
			const rowId = edgeRowIdByChildId.get(edge.id);
			if (!rowId) return;
			try {
				await deleteEdgeMutation.mutateAsync({ id: rowId });
				await queryClient.invalidateQueries({ queryKey: adminSdk.orgChartEdgeKeys.all });
				onNotice?.('Removed node from org chart');
			} catch (err) {
				onError?.(toError(err));
			}
		},
		[edgeRowIdByChildId, deleteEdgeMutation, queryClient, onNotice, onError],
	);

	return (
		<div className={cn('flex flex-col gap-4', className)}>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<UsersIcon className="h-5 w-5 text-muted-foreground" />
					<div>
						<h2 className="text-base font-semibold leading-tight">
							{orgName ? `${orgName} Members` : 'Organization Members'}
						</h2>
						<p className="text-xs text-muted-foreground">
							{memberships.length} {memberships.length === 1 ? 'member' : 'members'} ·{' '}
							{invites.length} pending {invites.length === 1 ? 'invite' : 'invites'}
						</p>
					</div>
				</div>
				{canManage && (
					<Button size="sm" onClick={() => setInviteDialogOpen(true)}>
						<MailPlusIcon className="mr-1.5 h-4 w-4" />
						Invite member
					</Button>
				)}
			</div>

			<Tabs
				value={activeTab}
				onValueChange={(value) => setActiveTab(value as ConstructiveOrgMembersTab)}
			>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<TabsList>
						<TabsTrigger value="members">Members ({memberships.length})</TabsTrigger>
						<TabsTrigger value="invites">Invites ({invites.length})</TabsTrigger>
						<TabsTrigger value="org-chart">Org Chart ({orgChartEdges.length})</TabsTrigger>
					</TabsList>
					{activeTab === 'members' && (
						<Input
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							placeholder="Filter members..."
							className="h-8 w-56"
							aria-label="Filter members"
						/>
					)}
				</div>

				<TabsContent value="members" className="mt-3">
					<div className="rounded-md border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Member</TableHead>
									<TableHead>Role</TableHead>
									<TableHead>Status</TableHead>
									{canManage && <TableHead className="text-right">Actions</TableHead>}
								</TableRow>
							</TableHeader>
							<TableBody>
								{membershipsQuery.isLoading ? (
									<TableRow>
										<TableCell colSpan={canManage ? 4 : 3} className="py-8 text-center text-muted-foreground">
											Loading members...
										</TableCell>
									</TableRow>
								) : filteredMembers.length === 0 ? (
									<TableRow>
										<TableCell colSpan={canManage ? 4 : 3} className="py-8 text-center text-muted-foreground">
											No members found.
										</TableCell>
									</TableRow>
								) : (
									filteredMembers.map((member) => {
										const profile = member.orgMemberProfileByMembershipId;
										const displayName =
											profile?.displayName?.trim() || profile?.email?.trim() || member.actorId;
										const isSelf = Boolean(currentUserId && member.actorId === currentUserId);
										const isOwner = Boolean(member.isOwner);
										const isAdmin = Boolean(member.isAdmin);
										return (
											<TableRow key={member.id}>
												<TableCell>
													<div className="flex flex-col">
														<span className="font-medium">
															{displayName}
															{isSelf && (
																<span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
															)}
														</span>
														{profile?.email && (
															<span className="text-xs text-muted-foreground">{profile.email}</span>
														)}
													</div>
												</TableCell>
												<TableCell>
													<Badge variant={isOwner || isAdmin ? 'default' : 'secondary'}>
														{isOwner ? 'Owner' : isAdmin ? 'Admin' : 'Member'}
													</Badge>
												</TableCell>
												<TableCell>
													<Badge variant={member.isDisabled || member.isBanned ? 'destructive' : 'outline'}>
														{member.isBanned
															? 'Banned'
															: member.isDisabled
																? 'Disabled'
																: member.isActive === false
																	? 'Inactive'
																	: 'Active'}
													</Badge>
												</TableCell>
												{canManage && (
													<TableCell className="text-right">
														<div className="flex items-center justify-end gap-1">
															{!isOwner && (
																<Button
																	size="sm"
																	variant="ghost"
																	onClick={() => void handleToggleAdmin(member.id, !isAdmin)}
																	disabled={updateMembershipMutation.isPending}
																>
																	<ShieldIcon className="mr-1 h-3.5 w-3.5" />
																	{isAdmin ? 'Revoke admin' : 'Make admin'}
																</Button>
															)}
															{!isOwner && !isSelf && (
																<Button
																	size="sm"
																	variant="ghost"
																	onClick={() => void handleRemoveMember(member.id)}
																	disabled={deleteMembershipMutation.isPending}
																	aria-label={`Remove ${displayName}`}
																>
																	<Trash2Icon className="h-3.5 w-3.5" />
																</Button>
															)}
														</div>
													</TableCell>
												)}
											</TableRow>
										);
									})
								)}
							</TableBody>
						</Table>
					</div>
				</TabsContent>

				<TabsContent value="invites" className="mt-3">
					<div className="rounded-md border">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Email</TableHead>
									<TableHead>Status</TableHead>
									{canManage && <TableHead className="text-right">Actions</TableHead>}
								</TableRow>
							</TableHeader>
							<TableBody>
								{invitesQuery.isLoading ? (
									<TableRow>
										<TableCell colSpan={canManage ? 3 : 2} className="py-8 text-center text-muted-foreground">
											Loading invitations...
										</TableCell>
									</TableRow>
								) : invites.length === 0 ? (
									<TableRow>
										<TableCell colSpan={canManage ? 3 : 2} className="py-8 text-center text-muted-foreground">
											No pending invitations.
										</TableCell>
									</TableRow>
								) : (
									invites.map((invite) => (
										<TableRow key={invite.id}>
											<TableCell className="font-medium">{invite.email || invite.id}</TableCell>
											<TableCell>
												<Badge variant={invite.inviteValid === false ? 'secondary' : 'outline'}>
													{invite.inviteValid === false ? 'Expired' : 'Pending'}
												</Badge>
											</TableCell>
											{canManage && (
												<TableCell className="text-right">
													<Button
														size="sm"
														variant="ghost"
														onClick={() => void handleCancelInvite(invite.id)}
														disabled={deleteInviteMutation.isPending}
													>
														Revoke
													</Button>
												</TableCell>
											)}
										</TableRow>
									))
								)}
							</TableBody>
						</Table>
					</div>
				</TabsContent>

				<TabsContent value="org-chart" className="mt-3">
					<div className="h-[480px] w-full overflow-hidden rounded-md border">
						<OrgChart
							edges={orgChartEdges}
							onReparent={canManage ? handleReparentEdge : undefined}
							onRemoveNode={canManage ? handleRemoveEdge : undefined}
						/>
					</div>
				</TabsContent>
			</Tabs>

			<Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
				<DialogContent>
					<form onSubmit={(event) => void handleInviteSubmit(event)}>
						<DialogHeader>
							<DialogTitle>Invite organization member</DialogTitle>
							<DialogDescription>
								Send an invitation to join {orgName || 'this organization'}.
							</DialogDescription>
						</DialogHeader>
						<div className="grid gap-2 py-4">
							<Label htmlFor="constructive-org-invite-email">Email address</Label>
							<Input
								id="constructive-org-invite-email"
								type="email"
								required
								value={inviteEmail}
								onChange={(event) => setInviteEmail(event.target.value)}
								placeholder="teammate@example.com"
							/>
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => setInviteDialogOpen(false)}
							>
								Cancel
							</Button>
							<Button type="submit" disabled={createInviteMutation.isPending}>
								Send invite
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}

/**
 * Plug-and-play Organization Members & Org Chart container wired to `@constructive-io/react`'s `admin` SDK.
 *
 * Uses `<admin.ConstructiveClientProvider>` from context by default, or creates a
 * scoped provider when `client` or `config` is supplied.
 */
export function ConstructiveOrgMembers({
	client,
	config,
	...props
}: ConstructiveOrgMembersProps) {
	if (client) {
		return (
			<adminSdk.ConstructiveClientProvider client={client}>
				<ConstructiveOrgMembersInner {...props} />
			</adminSdk.ConstructiveClientProvider>
		);
	}
	if (config) {
		return (
			<adminSdk.ConstructiveClientProvider config={config}>
				<ConstructiveOrgMembersInner {...props} />
			</adminSdk.ConstructiveClientProvider>
		);
	}
	return <ConstructiveOrgMembersInner {...props} />;
}
