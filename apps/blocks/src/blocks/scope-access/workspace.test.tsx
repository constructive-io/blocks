import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ScopeAccessProvider } from './scope-access-provider';
import { useWorkspace, WorkspaceProvider } from './workspace';
import { activeWorkspaceId } from './workspace-store';

type Workspaces = ReturnType<typeof useWorkspace>;

const respond = (data: unknown) => new Response(JSON.stringify({ data }), {
  headers: { 'Content-Type': 'application/json' }
});

// The owner's backend: one organization appears once `createUser` made it,
// and the workspace list reloads only when the test lets it.
function backend() {
  let created = false;
  let createdType: unknown;
  let failing = false;
  let releaseReload: () => void = () => {};
  const reloadReleased = new Promise<void>((resolve) => {
    releaseReload = resolve;
  });
  const fetch: typeof globalThis.fetch = async (_input, init) => {
    const { query, operationName, variables } = JSON.parse(String(init?.body)) as {
      query: string;
      operationName?: string;
      variables?: { input?: { user?: { type?: unknown } } };
    };
    switch (operationName ?? /^\s*(?:query|mutation)\s+(\w+)/u.exec(query)?.[1]) {
      case 'ConsoleKitCreateWorkspaceOrganization':
        created = true;
        createdType = variables?.input?.user?.type;
        return respond({ createUser: { user: { id: 'org-1' } } });
      case 'ConsoleKitOrgUsersRowType':
        // The scope tree's id, whatever it is, becomes the new users row's type.
        return respond({ membershipTypes: { nodes: [{ id: 7, hasUsersTableEntry: true }] } });
      case 'ConsoleKitOrgNewOwner':
        return respond({ orgMemberships: { nodes: [{ actorId: 'owner-1', isOwner: true, isActive: true }] } });
      case 'ConsoleKitOrgWorkspaces':
        if (failing) return new Response('{}', { status: 503 });
        if (!created) return respond({ orgMemberships: { nodes: [] } });
        await reloadReleased;
        return respond({ orgMemberships: { nodes: [{ entityId: 'org-1', isActive: true }] } });
      case 'ConsoleKitWorkspaceNames':
        return respond({ users: { nodes: created ? [{ id: 'org-1', displayName: 'Acme Ventures' }] : [] } });
      case 'ConsoleKitWorkspaceAppMembership':
        return respond({ appMemberships: { nodes: [{ actorId: 'owner-1', isActive: true, isAdmin: true }] } });
      default:
        return respond({ appCapabilities: { nodes: [] } });
    }
  };
  return {
    fetch,
    createdType: () => createdType,
    releaseReload: () => releaseReload(),
    fail: () => {
      failing = true;
    }
  };
}

type HostChoice = { activeId: string | null; onSelect: (id: string) => void };

function renderWorkspaces(fetch: typeof globalThis.fetch, host?: HostChoice) {
  const state: { current?: Workspaces; rerender?: (next: HostChoice) => void } = {};
  function Active() {
    state.current = useWorkspace();
    return <span data-testid='active'>{state.current.active?.name ?? 'none'}</span>;
  }
  const tree = (choice?: HostChoice) => (
    <ScopeAccessProvider
      host={{ endpoints: { admin: '/admin/graphql', auth: '/auth/graphql' }, userId: 'owner-1', getAccessToken: () => 'token', fetch }}
    >
      <WorkspaceProvider activeId={choice?.activeId} onSelect={choice?.onSelect}>
        <Active />
      </WorkspaceProvider>
    </ScopeAccessProvider>
  );
  const { rerender } = render(tree(host));
  state.rerender = (next) => rerender(tree(next));
  return state;
}

describe('WorkspaceProvider', () => {
  afterEach(() => localStorage.clear());

  it('keeps a new organization active while the workspace list reloads', async () => {
    const owner = backend();
    const workspaces = renderWorkspaces(owner.fetch);
    await waitFor(() => expect(screen.getByTestId('active')).toHaveTextContent('Personal'));

    await act(async () => {
      await workspaces.current!.create('Acme Ventures');
    });

    expect(screen.getByTestId('active')).toHaveTextContent('Acme Ventures');
    expect(activeWorkspaceId('org')).toBe('org-1');
    expect(owner.createdType()).toBe(7);

    await act(async () => owner.releaseReload());
    await waitFor(() => expect(workspaces.current!.loading).toBe(false));
    expect(screen.getByTestId('active')).toHaveTextContent('Acme Ventures');
    expect(activeWorkspaceId('org')).toBe('org-1');
  });

  it('keeps the chosen organization when the list fails to load', async () => {
    const owner = backend();
    const workspaces = renderWorkspaces(owner.fetch);
    await waitFor(() => expect(screen.getByTestId('active')).toHaveTextContent('Personal'));
    await act(async () => {
      await workspaces.current!.create('Acme Ventures');
    });
    await act(async () => owner.releaseReload());
    await waitFor(() => expect(workspaces.current!.workspaces).toHaveLength(2));

    // An expired session or a slow backend says nothing about the user's organizations.
    owner.fail();
    await act(async () => {
      workspaces.current!.reload();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(activeWorkspaceId('org')).toBe('org-1');
    expect(screen.getByTestId('active')).toHaveTextContent('Acme Ventures');
  });

  it('leaves the choice to a host that owns it, such as an organization in the URL', async () => {
    const owner = backend();
    const picked: string[] = [];
    const onSelect = (id: string) => picked.push(id);
    const remembered = activeWorkspaceId('org');
    const workspaces = renderWorkspaces(owner.fetch, { activeId: 'not-a-member', onSelect });

    // An organization the user isn't in falls back to their personal workspace, through the host.
    await waitFor(() => expect(picked).toEqual(['owner-1']));
    expect(activeWorkspaceId('org')).toBe(remembered);

    act(() => workspaces.current!.select('owner-1'));
    expect(picked).toEqual(['owner-1', 'owner-1']);

    // The host's choice is the active one, and the store remembers it for the next visit.
    act(() => workspaces.rerender!({ activeId: 'owner-1', onSelect }));
    expect(screen.getByTestId('active')).toHaveTextContent('Personal');
    await waitFor(() => expect(activeWorkspaceId('org')).toBe('owner-1'));
    expect(picked).toEqual(['owner-1', 'owner-1']);
  });
});
