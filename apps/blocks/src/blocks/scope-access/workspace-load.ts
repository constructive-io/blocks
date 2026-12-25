import { asBoolean, asRecord, asString, hasEffectiveCapability } from '../console-kit/constructive/constructive-values';
import { scopeAdmin, scopeAuth, scopeRows, type ScopeRuntime } from './scope-runtime';
import { readScopeRows, scopeField, scopeScalarFields, scopeType, type ScopeNames } from './scope-names';

/**
 * Where the user's records go: their personal workspace (their own user,
 * which is also their personal organization) or an organization they belong
 * to. A record's organization key takes the active workspace's id.
 */
export type Workspace = Readonly<{ id: string; name: string; personal: boolean }>;

export type LoadedWorkspaces = Readonly<{
  workspaces: readonly Workspace[];
  /** The app grants the user `create_entity`, so they can start an organization. */
  canCreate: boolean;
}>;

/**
 * The workspaces of the signed-in user in a users-table scope (`org`): the
 * personal one, then each organization where their membership is active, by
 * the names the auth API shows. It reads only rows, never a schema, since
 * every page of an app with a switcher loads it.
 */
export async function loadWorkspaces(
  runtime: ScopeRuntime,
  names: ScopeNames,
  signal: AbortSignal
): Promise<LoadedWorkspaces> {
  if (runtime.session.status !== 'authenticated') return { workspaces: [], canCreate: false };
  const userId = runtime.session.identity.subjectId;
  const admin = scopeAdmin(runtime, signal);
  const auth = scopeAuth(runtime, signal);
  const where = { actorId: { equalTo: userId } };
  const [memberships, users, appMemberships, appCapabilities] = await Promise.all([
    names.scope === 'app' ? Promise.resolve([]) : names.scope === 'org'
      ? scopeRows('orgMemberships', (page) => admin.orgMembership.findMany({
          ...page, where, select: { entityId: true, isActive: true }
        }).unwrap())
      : readScopeRows(runtime, 'admin', scopeField(names, 'Memberships'), scopeType(names, 'Membership'),
          scopeScalarFields(['entityId', 'isActive']), { actorId: userId }, signal),
    // Names are a nicety: without them, an organization shows by its id.
    scopeRows('users', (page) => auth.user.findMany({
      ...page, select: { id: true, displayName: true, username: true }
    }).unwrap()).catch((): Record<string, unknown>[] => []),
    scopeRows('appMemberships', (page) => admin.appMembership.findMany({
      ...page, where, select: { actorId: true, isActive: true, isAdmin: true, capabilities: true }
    }).unwrap()).catch((): Record<string, unknown>[] => []),
    scopeRows('appCapabilities', (page) => admin.appCapability.findMany({
      ...page, select: { name: true, bitstr: true }
    }).unwrap()).catch((): Record<string, unknown>[] => [])
  ]);
  const userById = new Map(users.flatMap((user) => {
    const id = asString(user.id);
    return id ? [[id, user] as const] : [];
  }));
  const organizations = memberships.flatMap((membership): Workspace[] => {
    const id = asString(membership.entityId);
    if (!id || id === userId || !asBoolean(membership.isActive)) return [];
    const user = userById.get(id);
    return [{
      id,
      name: asString(user?.displayName) ?? asString(user?.username) ?? `Organization ${id.slice(0, 8)}`,
      personal: false
    }];
  });
  const appMembership = appMemberships.find((row) => asString(row.actorId) === userId);
  const active = asBoolean(appMembership?.isActive);
  const canCreate = active && (asBoolean(appMembership?.isAdmin) ||
    hasEffectiveCapability(appMembership, appCapabilities, 'create_entity'));
  return {
    workspaces: orderedWorkspaces([{ id: userId, name: 'Personal', personal: true }, ...organizations]),
    canCreate
  };
}

/** The switcher's order: the personal workspace, then organizations by name. */
export function orderedWorkspaces(workspaces: readonly Workspace[]): Workspace[] {
  return [...workspaces].sort((a, b) => Number(b.personal) - Number(a.personal) || a.name.localeCompare(b.name));
}

// An entity of a users-table scope is a users row whose `type` is the
// scope's membership type id, as the database's scope tree records it.
async function usersRowType(runtime: ScopeRuntime, names: ScopeNames, signal?: AbortSignal): Promise<number> {
  const admin = scopeAdmin(runtime, signal);
  const [row] = await scopeRows('membershipTypes', (page) => admin.membershipType.findMany({
    ...page, where: { scope: { equalTo: names.scope } }, select: { id: true, hasUsersTableEntry: true }
  }).unwrap());
  if (typeof row?.id !== 'number' || !asBoolean(row.hasUsersTableEntry)) {
    throw new Error(`This app can't start ${names.noun.long}s: they aren't users rows.`);
  }
  return row.id;
}

/**
 * Starts an organization owned by the signed-in user: the backend makes the
 * organization a users row of its scope's type and the creator its owner.
 * Fails when the owner membership doesn't follow, so a half-made organization
 * is never selected.
 */
export async function createOrganization(
  runtime: ScopeRuntime,
  names: ScopeNames,
  name: string,
  signal?: AbortSignal
): Promise<Workspace> {
  if (runtime.session.status !== 'authenticated') throw new Error('Sign in to start an organization.');
  const userId = runtime.session.identity.subjectId;
  const type = await usersRowType(runtime, names, signal);
  const created = await scopeAuth(runtime, signal).user.create({
    data: { username: `org-${globalThis.crypto.randomUUID()}`, displayName: name, type },
    select: { id: true }
  }).unwrap();
  const id = asString(asRecord(asRecord(created.createUser)?.user)?.id);
  if (!id) throw new Error('The organization was not created.');
  const admin = scopeAdmin(runtime, signal);
  const owner = names.scope === 'org'
    ? await scopeRows('orgMemberships', (page) => admin.orgMembership.findMany({
        ...page,
        where: { entityId: { equalTo: id }, actorId: { equalTo: userId } },
        select: { actorId: true, isOwner: true, isActive: true }
      }).unwrap())
    : await readScopeRows(runtime, 'admin', scopeField(names, 'Memberships'), scopeType(names, 'Membership'),
        scopeScalarFields(['actorId', 'isOwner', 'isActive']), { entityId: id, actorId: userId }, signal);
  if (!owner.some((row) => asBoolean(row.isOwner) && asBoolean(row.isActive))) {
    throw new Error('The organization was created, but you are not its active owner yet.');
  }
  return { id, name, personal: false };
}
