'use client';

import * as React from 'react';

import { Alert, AlertDescription } from '@constructive-io/ui/alert';
import { createPostGraphileAdapter, type SheetsConfig, type SheetsExecuteFn } from '@constructive-io/sheets';
import { createMockExecute, type MockTable } from '@constructive-io/sheets/testing';

import { billingAccountScenario, DEMO_NOW, demoRedeemCode } from '@/components/ui/billing-account/fixtures';
import type { BillingAccountView } from '@/components/ui/billing-account/types';
import type { FeaturePackDocId } from '@/lib/feature-packs';
import { cn } from '@/lib/utils';

import {
  FEATURE_PACK_SHOWCASE_AUTH_ACCOUNT,
  FEATURE_PACK_SHOWCASE_NOTIFICATIONS,
  FEATURE_PACK_SHOWCASE_ORGANIZATIONS,
  FEATURE_PACK_SHOWCASE_STORAGE,
  FEATURE_PACK_SHOWCASE_STORAGE_DETAILS,
  FEATURE_PACK_SHOWCASE_USERS,
  getFeaturePackShowcaseResource,
  type FeaturePackShowcaseState,
} from './feature-pack-showcase-resources';
import { FeaturePackPreviewLoading } from './feature-pack-preview-loading';

const DataFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/data/data-feature-pack');
  return { default: featurePack.DataFeaturePack };
});

const AuthFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/auth/auth-feature-pack');
  return { default: featurePack.AuthFeaturePack };
});

const UsersFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/users/users-feature-pack');
  return { default: featurePack.UsersFeaturePack };
});

const OrganizationsFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/organizations/organizations-feature-pack');
  return { default: featurePack.OrganizationsFeaturePack };
});

const StorageFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/storage/storage-feature-pack');
  return { default: featurePack.StorageFeaturePack };
});

const BillingFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/billing/billing-feature-pack');
  return { default: featurePack.BillingFeaturePack };
});

const NotificationsFeaturePack = React.lazy(async () => {
  const featurePack = await import('@/blocks/feature-packs/notifications/notifications-feature-pack');
  return { default: featurePack.NotificationsFeaturePack };
});

export const FEATURE_PACK_SHOWCASE_ROOTS = {
  data: DataFeaturePack,
  auth: AuthFeaturePack,
  users: UsersFeaturePack,
  organizations: OrganizationsFeaturePack,
  storage: StorageFeaturePack,
  billing: BillingFeaturePack,
  notifications: NotificationsFeaturePack,
} satisfies Record<FeaturePackDocId, React.ElementType>;

function createDataTables(): MockTable[] {
  return [
    {
      name: 'projects',
      fields: [
        { name: 'id', gqlType: 'UUID', pgType: 'uuid' },
        { name: 'name', gqlType: 'String', pgType: 'text' },
        { name: 'status', gqlType: 'String', pgType: 'text' },
        { name: 'owner', gqlType: 'String', pgType: 'text' },
        { name: 'updatedAt', gqlType: 'Datetime', pgType: 'timestamptz' },
      ],
      rows: [
        {
          id: 'project_atlas',
          name: 'Atlas migration',
          status: 'In progress',
          owner: 'Ada Lovelace',
          updatedAt: '2026-07-22T08:00:00.000Z',
        },
        {
          id: 'project_beacon',
          name: 'Beacon launch',
          status: 'Review',
          owner: 'Grace Hopper',
          updatedAt: '2026-07-21T15:20:00.000Z',
        },
        {
          id: 'project_compass',
          name: 'Compass research',
          status: 'Planned',
          owner: 'Alan Turing',
          updatedAt: '2026-07-18T11:45:00.000Z',
        },
      ],
    },
    {
      name: 'releases',
      fields: [
        { name: 'id', gqlType: 'UUID', pgType: 'uuid' },
        { name: 'version', gqlType: 'String', pgType: 'text' },
        { name: 'channel', gqlType: 'String', pgType: 'text' },
        { name: 'published', gqlType: 'Boolean', pgType: 'boolean' },
      ],
      rows: [
        {
          id: 'release_24',
          version: '2.4.0',
          channel: 'Stable',
          published: true,
        },
        {
          id: 'release_25',
          version: '2.5.0-beta.2',
          channel: 'Beta',
          published: false,
        },
      ],
    },
  ];
}

function DataShowcase({ onAction, state }: { onAction: (message: string) => void; state: FeaturePackShowcaseState }) {
  const config = React.useMemo<SheetsConfig>(() => {
    const mock = createMockExecute({
      tables: state === 'empty' ? [] : createDataTables(),
      onMutation: (mutation) => onAction(`${mutation.op}(${mutation.tableName})`),
    });

    const execute: SheetsExecuteFn = async <T = unknown,>(
      document: Parameters<SheetsExecuteFn>[0],
      variables?: Record<string, unknown>,
    ): Promise<T> => {
      if (state === 'loading') return new Promise<T>(() => undefined);
      if (state === 'error') {
        throw new Error('Application metadata is temporarily unavailable.');
      }

      const result = await mock.execute<T>(document, variables);
      const response = result as Record<string, unknown>;
      const meta = response?._meta as { tables?: Array<Record<string, unknown>> } | undefined;
      if (!meta?.tables) return result;

      return {
        ...response,
        _meta: {
          ...meta,
          tables: meta.tables.map((table) => ({
            ...table,
            scope: {
              scope: 'app',
              tier: 'database',
              source: 'smartTag',
            },
          })),
        },
      } as T;
    };

    return {
      endpoint: 'mock://feature-pack-data',
      adapter: createPostGraphileAdapter(),
      databaseId: 'docs-preview',
      auth: { mode: 'standalone' },
      execute,
      executeUpload: mock.executeUpload,
    };
  }, [onAction, state]);

  const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.data;

  return (
    <FeatureRoot
      config={config}
      defaultActiveTable="projects"
      onActiveTableChange={(tableName) => onAction(`onActiveTableChange('${tableName}')`)}
      onCreateTable={() => onAction('onCreateTable()')}
      onEvent={(event) => {
        if (event.type !== 'cell:edit' && event.type !== 'row:create' && event.type !== 'row:delete') return;
        onAction(`onEvent('${event.type}')`);
      }}
      pageSize={25}
    />
  );
}

function previewWidth(pack: FeaturePackDocId) {
  if (pack === 'auth') return 'max-w-5xl';
  if (pack === 'notifications') return 'max-w-5xl';
  if (pack === 'billing') return 'max-w-6xl';
  return 'max-w-7xl';
}

export function FeaturePackShowcaseCanvas({
  pack,
  state,
  variant,
}: {
  pack: FeaturePackDocId;
  state: FeaturePackShowcaseState;
  variant: string;
}) {
  const [delegatedAction, setDelegatedAction] = React.useState<string | null>(null);
  const [billingView, setBillingView] = React.useState<BillingAccountView>('overview');
  const billingData = billingAccountScenario(variant === 'personal' || state === 'empty' ? 'free' : 'active');
  // One redeemer per account, so a code redeemed here reads as already redeemed next time.
  const billingRedeemer = React.useMemo(() => demoRedeemCode(billingData), [billingData]);

  const recordAction = React.useCallback((message: string) => {
    setDelegatedAction(message);
  }, []);

  function renderPack() {
    if (pack === 'data') {
      return <DataShowcase onAction={recordAction} state={state} />;
    }

    if (pack === 'auth') {
      const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.auth;
      if (variant !== 'account') {
        const mode =
          variant === 'sign-up' || variant === 'recover-password' || variant === 'reset-password' ? variant : 'sign-in';

        return (
          <FeatureRoot
            actions={{
              signIn: ({ email }) => recordAction(`signIn('${email}')`),
              signUp: ({ email }) => recordAction(`signUp('${email}')`),
              recoverPassword: ({ email }) => recordAction(`recoverPassword('${email}')`),
              resetPassword: () => recordAction('resetPassword()'),
            }}
            mode={mode}
            onAuthenticated={() => recordAction('onAuthenticated()')}
            onError={(error) => recordAction(`onError('${error.message}')`)}
            onModeChange={(mode) => recordAction(`onModeChange('${mode}')`)}
            policy={{
              signIn: true,
              signUp: true,
              recoverPassword: true,
              resetPassword: true,
            }}
            view="entry"
          />
        );
      }

      return (
        <FeatureRoot
          account={getFeaturePackShowcaseResource(state, FEATURE_PACK_SHOWCASE_AUTH_ACCOUNT)}
          actions={{
            signOut: () => recordAction('signOut()'),
            updateProfile: ({ displayName }) => recordAction(`updateProfile('${displayName}')`),
            changePassword: () => recordAction('changePassword()'),
            revokeSession: ({ sessionId }) => recordAction(`revokeSession('${sessionId}')`),
          }}
          onError={(error) => recordAction(`onError('${error.message}')`)}
          policy={{
            signOut: true,
            updateProfile: true,
            changePassword: true,
            revokeSession: true,
          }}
          view="account"
        />
      );
    }

    if (pack === 'users') {
      const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.users;
      return (
        <FeatureRoot
          actions={{
            invite: ({ recipient, profileId }) =>
              recordAction(`invite('${recipient}', '${profileId ?? ''}')`),
            setApproved: ({ membershipId, approved }) =>
              recordAction(`setApproved('${membershipId}', ${approved})`),
            setVerified: ({ membershipId, verified }) =>
              recordAction(`setVerified('${membershipId}', ${verified})`),
            setBanned: ({ membershipId, banned }) =>
              recordAction(`setBanned('${membershipId}', ${banned})`),
            setDisabled: ({ membershipId, disabled }) =>
              recordAction(`setDisabled('${membershipId}', ${disabled})`),
            setOwner: ({ userId, owner }) =>
              recordAction(`setOwner('${userId}', ${owner})`),
            setAdmin: ({ userId, admin }) =>
              recordAction(`setAdmin('${userId}', ${admin})`),
            setProfile: ({ membershipId, profileId }) =>
              recordAction(`setProfile('${membershipId}', '${profileId ?? ''}')`),
            setDirectCapability: ({ userId, capabilityId, granted }) =>
              recordAction(`setDirectCapability('${userId}', '${capabilityId}', ${granted})`),
            createProfile: ({ name, slug }) =>
              recordAction(`createProfile('${name}', '${slug}')`),
            updateProfile: ({ profileId, name, slug }) =>
              recordAction(`updateProfile('${profileId}', '${name}', '${slug}')`),
            deleteProfile: ({ profileId }) => recordAction(`deleteProfile('${profileId}')`),
            setDefaultProfile: ({ profileId }) =>
              recordAction(`setDefaultProfile('${profileId}')`),
            setProfileCapability: ({ profileId, capabilityId, granted }) =>
              recordAction(`setProfileCapability('${profileId}', '${capabilityId}', ${granted})`),
            setDefaultCapability: ({ capabilityId, granted }) =>
              recordAction(`setDefaultCapability('${capabilityId}', ${granted})`),
            cancelInvite: ({ inviteId }) => recordAction(`cancelInvite('${inviteId}')`),
            extendInvite: ({ inviteId }) => recordAction(`extendInvite('${inviteId}')`),
          }}
          onError={(error) => recordAction(`onError('${error.message}')`)}
          policy={{
            invite: true,
            assignInviteProfile: true,
            setApproved: true,
            setVerified: true,
            setBanned: true,
            setDisabled: true,
            setOwner: true,
            setAdmin: true,
            setProfile: true,
            setDirectCapability: true,
            createProfile: true,
            updateProfile: true,
            deleteProfile: true,
            setDefaultProfile: true,
            setProfileCapability: true,
            setDefaultCapability: true,
            cancelInvite: true,
            extendInvite: true,
          }}
          resource={getFeaturePackShowcaseResource(state, FEATURE_PACK_SHOWCASE_USERS)}
        />
      );
    }

    if (pack === 'organizations') {
      const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.organizations;
      return (
        <FeatureRoot
          actions={{
            createOrganization: ({ name }) => recordAction(`createOrganization('${name}')`),
            selectOrganization: ({ organizationId }) => recordAction(`selectOrganization('${organizationId}')`),
            inviteMember: ({ organizationId, channel, recipient, profileId }) =>
              recordAction(`inviteMember('${organizationId}', '${channel}', '${recipient ?? ''}', '${profileId ?? ''}')`),
            updateMemberLifecycle: ({ organizationId, membershipId, patch }) =>
              recordAction(`updateMemberLifecycle('${organizationId}', '${membershipId}', '${JSON.stringify(patch)}')`),
            setMemberAdmin: ({ organizationId, actorId, isGrant }) =>
              recordAction(`setMemberAdmin('${organizationId}', '${actorId}', ${isGrant})`),
            setMemberOwner: ({ organizationId, actorId, isGrant }) =>
              recordAction(`setMemberOwner('${organizationId}', '${actorId}', ${isGrant})`),
            setMemberProfile: ({ organizationId, membershipId, profileId, isGrant }) =>
              recordAction(`setMemberProfile('${organizationId}', '${membershipId}', '${profileId}', ${isGrant})`),
            setMemberCapability: ({ organizationId, actorId, capabilities, isGrant }) =>
              recordAction(`setMemberCapability('${organizationId}', '${actorId}', '${capabilities}', ${isGrant})`),
            removeMember: ({ organizationId, membershipId }) =>
              recordAction(`removeMember('${organizationId}', '${membershipId}')`),
            cancelInvite: ({ organizationId, inviteId }) =>
              recordAction(`cancelInvite('${organizationId}', '${inviteId}')`),
            updateOrganization: ({ organizationId, name }) =>
              recordAction(`updateOrganization('${organizationId}', '${name}')`),
            updateMembershipSettings: ({ organizationId, patch }) =>
              recordAction(`updateMembershipSettings('${organizationId}', '${JSON.stringify(patch)}')`),
            updateMembershipDefault: ({ organizationId, isApproved }) =>
              recordAction(`updateMembershipDefault('${organizationId}', ${isApproved})`),
            createAccessProfile: ({ organizationId, name }) =>
              recordAction(`createAccessProfile('${organizationId}', '${name}')`),
            updateAccessProfile: ({ organizationId, profileId, name }) =>
              recordAction(`updateAccessProfile('${organizationId}', '${profileId}', '${name}')`),
            deleteAccessProfile: ({ organizationId, profileId }) =>
              recordAction(`deleteAccessProfile('${organizationId}', '${profileId}')`),
            setProfileCapability: ({ organizationId, profileId, capabilityId, isGrant }) =>
              recordAction(`setProfileCapability('${organizationId}', '${profileId}', '${capabilityId}', ${isGrant})`),
            setHierarchyEdge: ({ organizationId, childId, parentId }) =>
              recordAction(`setHierarchyEdge('${organizationId}', '${childId}', '${parentId}')`),
            removeHierarchyEdge: ({ organizationId, edge }) =>
              recordAction(`removeHierarchyEdge('${organizationId}', '${edge.id}')`),
            createOrganizationPrincipal: async ({ organizationId, name }) => {
              recordAction(`createOrganizationPrincipal('${organizationId}', '${name}')`);
              return { id: 'org_principal_demo' };
            },
            createOrganizationApiKey: async ({ organizationId, name }) => {
              recordAction(`createOrganizationApiKey('${organizationId}', '${name}')`);
              return { token: 'ck_demo_4f1c9a2e7b8d', expiresAt: '2026-09-01T00:00:00.000Z' };
            },
            revokeOrganizationApiKey: ({ organizationId, apiKeyId }) =>
              recordAction(`revokeOrganizationApiKey('${organizationId}', '${apiKeyId}')`),
            revokeOrganizationPrincipal: ({ organizationId, principalId }) =>
              recordAction(`revokeOrganizationPrincipal('${organizationId}', '${principalId}')`),
          }}
          onError={(error) => recordAction(`onError('${error.message}')`)}
          policy={{
            createOrganization: true,
            selectOrganization: true,
            inviteMember: true,
            assignInviteProfile: true,
            approveMember: true,
            banMember: true,
            disableMember: true,
            markMemberExternal: true,
            markMemberReadOnly: true,
            grantAdmin: true,
            grantOwner: true,
            assignProfile: true,
            grantCapability: true,
            removeMember: true,
            cancelInvite: true,
            updateOrganization: true,
            updateMembershipSettings: true,
            updateMembershipDefault: true,
            createAccessProfile: true,
            updateAccessProfile: true,
            deleteAccessProfile: true,
            setProfileCapability: true,
            setHierarchyEdge: true,
            removeHierarchyEdge: true,
            createOrganizationPrincipal: true,
            createOrganizationApiKey: true,
            revokeOrganizationApiKey: true,
            revokeOrganizationPrincipal: true,
          }}
          resource={getFeaturePackShowcaseResource(state, FEATURE_PACK_SHOWCASE_ORGANIZATIONS)}
        />
      );
    }

    if (pack === 'storage') {
      const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.storage;
      return (
        <FeatureRoot
          actions={{
            selectBucket: ({ bucketKey }) => recordAction(`selectBucket('${bucketKey}')`),
            navigate: ({ bucketKey, path }) => recordAction(`navigate('${bucketKey}', '${path}')`),
            createBucket: ({ name, access }) => recordAction(`createBucket('${name}', '${access}')`),
            upload: ({ bucketKey, path, files }) =>
              recordAction(`upload('${bucketKey}', '${path}', ${files.length} files)`),
            download: ({ bucketKey, objectKey, versionId }) =>
              recordAction(`download('${bucketKey}', '${objectKey}'${versionId ? `, '${versionId}'` : ''})`),
            deleteObject: ({ bucketKey, objectKey }) => recordAction(`deleteObject('${bucketKey}', '${objectKey}')`),
            details: async ({ bucketKey, objectKey }) => {
              recordAction(`details('${bucketKey}', '${objectKey}')`);
              return FEATURE_PACK_SHOWCASE_STORAGE_DETAILS;
            },
          }}
          onError={(error) => recordAction(`onError('${error.message}')`)}
          policy={{
            selectBucket: true,
            navigate: true,
            createBucket: true,
            upload: true,
            download: true,
            deleteObject: true,
            details: true,
          }}
          resource={getFeaturePackShowcaseResource(state, FEATURE_PACK_SHOWCASE_STORAGE)}
        />
      );
    }

    if (pack === 'billing') {
      const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.billing;
      if (state === 'loading') return <FeaturePackPreviewLoading />;
      if (state === 'error') {
        return (
          <Alert variant="destructive">
            <AlertDescription>The billing endpoint did not answer. Billing stays unavailable until it does.</AlertDescription>
          </Alert>
        );
      }
      return (
        <div className="h-[760px] overflow-hidden rounded-xl border border-border shadow-sm">
          <FeatureRoot
            data={billingData}
            now={DEMO_NOW}
            view={billingView}
            onViewChange={setBillingView}
            onChangePlan={(request) => recordAction(`onChangePlan('${request.plan.name}', '${request.timing}')`)}
            onBuyCredits={(creditPack) => recordAction(`onBuyCredits('${creditPack.slug}')`)}
            onRedeemCode={async (code) => {
              recordAction(`onRedeemCode('${code}')`);
              return billingRedeemer(code);
            }}
            onAction={(action) => recordAction(`onAction('${action.type}')`)}
            onError={(error) => recordAction(`onError('${error instanceof Error ? error.message : String(error)}')`)}
          />
        </div>
      );
    }

    const FeatureRoot = FEATURE_PACK_SHOWCASE_ROOTS.notifications;
    return (
      <FeatureRoot
        actions={{
          markRead: ({ notificationId }) => recordAction(`markRead('${notificationId}')`),
          markAllRead: () => recordAction('markAllRead()'),
          openNotification: ({ notification }) => recordAction(`openNotification('${notification.id}')`),
          deleteNotification: ({ notificationId }) => recordAction(`deleteNotification('${notificationId}')`),
        }}
        onError={(error) => recordAction(`onError('${error.message}')`)}
        policy={{
          markRead: true,
          markAllRead: true,
          openNotification: true,
          deleteNotification: true,
        }}
        resource={getFeaturePackShowcaseResource(state, FEATURE_PACK_SHOWCASE_NOTIFICATIONS)}
      />
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 p-3 sm:p-5" data-slot="feature-pack-showcase-canvas">
      <React.Suspense fallback={<FeaturePackPreviewLoading />}>
        <div className={cn('mx-auto w-full min-w-0', previewWidth(pack))}>{renderPack()}</div>
      </React.Suspense>

      {delegatedAction ? (
        <Alert className="mx-auto w-full min-w-0 max-w-3xl" role="status" variant="info">
          <AlertDescription>
            <span className="font-medium text-current">Action received.</span>{' '}
            <code className="break-all whitespace-normal">{delegatedAction}</code> The preview received this host
            action. Its deterministic resource remains unchanged.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
