import {
  executeConstructiveGraphQL,
  fieldsForType,
  namedTypeName,
  selectExistingFields
} from '../console-kit/constructive/constructive-graphql';
import { asString } from '../console-kit/constructive/constructive-values';
import { loadMembershipTypes } from './membership-types';
import { scopeAdmin, scopeAuth, scopeRows, type ScopeRuntime, type ScopeSchemas } from './scope-runtime';
import { readScopeRows, scopeMutationDocument, scopeScalarFields, type ScopeNames } from './scope-names';

/** An invitation the signed-in user can accept, in any membership scope. */
export type PendingInvite = Readonly<{
  id: string;
  scope: ScopeNames;
  /** The entity it admits to; none for an app invitation. */
  entityId?: string;
  senderId?: string;
  senderName?: string;
  expiresAt?: string;
}>;

/** Every pending invitation to the signed-in user, in each scope that lists them. */
export async function loadPendingInvites(
  runtime: ScopeRuntime,
  schemas: ScopeSchemas,
  signal: AbortSignal
): Promise<PendingInvite[]> {
  if (runtime.session.status !== 'authenticated') return [];
  const admin = schemas.admin;
  const client = scopeAdmin(runtime, signal);
  const scopes = (await loadMembershipTypes(runtime, admin, signal))
    .map((type) => type.scope)
    .filter((names) => Boolean(admin?.queryFields[`myPending${names.pascal}Invites`]));
  const lists = await Promise.all(scopes.map(async (names) => {
    const fieldName = `myPending${names.pascal}Invites`;
    // Each scope's record has its own fields: an app invitation names no entity.
    const nodeFields = admin ? selectExistingFields(admin, pendingRecordType(admin, fieldName), [
      'id', 'entityId', 'senderId', 'expiresAt'
    ]) : [];
    if (!nodeFields.includes('id')) return [];
    const select = { id: true, senderId: nodeFields.includes('senderId'), expiresAt: nodeFields.includes('expiresAt') };
    const rows = names.scope === 'app'
      ? await scopeRows(fieldName, (page) => client.myPendingAppInvitesRecord.findMany({ ...page, select }).unwrap())
      : names.scope === 'org'
        ? await scopeRows(fieldName, (page) => client.myPendingOrgInvitesRecord.findMany({
            ...page, select: { ...select, entityId: nodeFields.includes('entityId') }
          }).unwrap())
        : await readScopeRows(runtime, 'admin', fieldName, pendingRecordType(admin!, fieldName),
            scopeScalarFields(nodeFields), undefined, signal, admin);
    return rows.flatMap((row): PendingInvite[] => {
      const id = asString(row.id);
      if (!id) return [];
      return [{
        id,
        scope: names,
        ...(names.entity && asString(row.entityId) ? { entityId: asString(row.entityId)! } : {}),
        ...(asString(row.senderId) ? { senderId: asString(row.senderId)! } : {}),
        ...(asString(row.expiresAt) ? { expiresAt: asString(row.expiresAt)! } : {})
      }];
    });
  }));
  const invites = lists.flat();
  const senderIds = [...new Set(invites.flatMap((invite) => (invite.senderId ? [invite.senderId] : [])))];
  const names = await senderNames(runtime, schemas, senderIds, signal);
  return invites.map((invite) => {
    const senderName = invite.senderId ? names.get(invite.senderId) : undefined;
    return senderName ? { ...invite, senderName } : invite;
  });
}

// The node type of a `myPending<Scope>Invites` connection, as the schema names it.
function pendingRecordType(schema: NonNullable<ScopeSchemas['admin']>, fieldName: string): string {
  const connection = namedTypeName(schema.queryFields[fieldName]?.type);
  return (connection && namedTypeName(fieldsForType(schema, connection).nodes?.type)) ?? '';
}

// The senders' display names, when the auth API shows them to this user.
async function senderNames(
  runtime: ScopeRuntime,
  schemas: ScopeSchemas,
  ids: readonly string[],
  signal: AbortSignal
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ids.length === 0 || !schemas.auth?.queryFields.users) return names;
  const auth = scopeAuth(runtime, signal);
  const rows = await scopeRows('users', (page) => auth.user.findMany({
    ...page,
    where: { id: { in: [...ids] } },
    select: { id: true, displayName: true, username: true }
  }).unwrap()).catch((): Record<string, unknown>[] => []);
  for (const row of rows) {
    const id = asString(row.id);
    const name = asString(row.displayName) ?? asString(row.username);
    if (id && name) names.set(id, name);
  }
  return names;
}

/** Accepts one pending invitation as the signed-in user. */
export async function acceptPendingInvite(runtime: ScopeRuntime, invite: PendingInvite): Promise<void> {
  const admin = scopeAdmin(runtime);
  const args = { input: { inviteId: invite.id } };
  const options = { select: { clientMutationId: true } } as const;
  if (invite.scope.scope === 'app') {
    await admin.mutation.acceptAppInvite(args, options).unwrap();
    return;
  }
  if (invite.scope.scope === 'org') {
    await admin.mutation.acceptOrgInvite(args, options).unwrap();
    return;
  }
  await executeConstructiveGraphQL(
    runtime,
    'admin',
    scopeMutationDocument(invite.scope, 'accept', 'Invite', scopeScalarFields(['clientMutationId'])),
    args
  );
}
