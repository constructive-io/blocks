import type { AtomicCapabilityId } from '../../../feature-packs';
import type {
  AppNotification,
  NotificationsFeaturePackProps
} from '../../feature-packs/notifications/notifications-feature-pack';
import type {
  ConsoleKitAdapterContext,
  ConsoleKitFeatureAdapter
} from '../console-kit-contracts';
import type { ConsoleKitStoreApi } from '../store';
import type { ConstructiveCapabilityDiscovery } from './constructive-capabilities';
import {
  asRecord,
  asString,
  notifyConsoleAdapters,
  packAvailability
} from './constructive-adapter-utils';
import { createNotificationsClient, type ReadStateRow } from './notifications-client';

export type ConstructiveNotificationsAdapterOptions = Readonly<{
  store: ConsoleKitStoreApi;
  discovery: ConstructiveCapabilityDiscovery;
}>;

function notificationAction(value: unknown): Readonly<{
  label?: string;
  href?: string;
}> {
  if (!Array.isArray(value)) return {};
  for (const candidate of value) {
    const action = asRecord(candidate);
    const href = asString(action?.url) ?? asString(action?.href);
    if (!href) continue;
    return {
      href,
      label: asString(action?.label) ?? 'Open'
    };
  }
  return {};
}

/** Reads the RLS-filtered inbox and writes only the current user's read state. */
export function createConstructiveNotificationsAdapter(
  options: ConstructiveNotificationsAdapterOptions
): ConsoleKitFeatureAdapter<NotificationsFeaturePackProps> {
  const capabilities: readonly AtomicCapabilityId[] = ['notifications.inbox'];
  return {
    capabilities,
    getAvailability: () => packAvailability(options.store, 'notifications'),
    subscribe(runtime, listener) {
      const unsubscribe = options.discovery.subscribe(listener);
      void options.discovery.ensure(runtime);
      return unsubscribe;
    },
    async load(runtime, signal) {
      const client = createNotificationsClient(runtime, options.discovery.getSchemas().notifications);
      const result = await client.list(signal);
      const ownerId = runtime.session.status === 'authenticated'
        ? runtime.session.identity.subjectId
        : null;
      const readStates = new Map<string, ReadStateRow>();
      if (ownerId) {
        for (const state of result.notificationReadStates?.nodes ?? []) {
          const notificationId = asString(state?.notificationId);
          if (state && notificationId && asString(state.ownerId) === ownerId) {
            readStates.set(notificationId, state);
          }
        }
      }
      const visibleIds = new Set<string>();
      const notifications: AppNotification[] = (result.notifications?.nodes ?? []).flatMap((row) => {
        const id = asString(row?.id);
        const createdAt = asString(row?.createdAt);
        if (!row || !id || !createdAt) return [];
        const state = readStates.get(id);
        if (asString(state?.dismissedAt)) return [];
        visibleIds.add(id);
        const declaredAction = notificationAction(row.actions);
        const actionHref = declaredAction.href ?? asString(row.actionUrl) ?? undefined;
        return [{
          id,
          title: asString(row.title) ?? asString(row.kind) ?? 'Notification',
          body: asString(row.body) ?? undefined,
          category: asString(row.category) ?? undefined,
          createdAt,
          readAt: asString(state?.readAt) ?? undefined,
          actionHref,
          actionLabel: actionHref ? declaredAction.label ?? 'Open' : undefined
        }];
      });
      const { markRead, dismiss } = client;
      const reload = () => notifyConsoleAdapters(options.store);
      return {
        resource: notifications.length > 0
          ? {
              status: 'ready',
              quality: 'authoritative',
              data: {
                notifications,
                unreadCount: notifications.filter((notification) => !notification.readAt).length
              }
            }
          : { status: 'empty' },
        policy: {
          markRead: Boolean(ownerId && markRead),
          markAllRead: false,
          deleteNotification: Boolean(ownerId && dismiss),
          openNotification: false
        },
        actions: {
          markRead: ownerId && markRead
            ? async ({ notificationId }) => {
                if (!visibleIds.has(notificationId)) {
                  throw new Error('The notification is outside the current authorized inbox.');
                }
                await markRead(notificationId, ownerId, readStates.has(notificationId));
                reload();
              }
            : undefined,
          deleteNotification: ownerId && dismiss
            ? async ({ notificationId }) => {
                if (!visibleIds.has(notificationId)) {
                  throw new Error('The notification is outside the current authorized inbox.');
                }
                await dismiss(notificationId, ownerId, readStates.has(notificationId));
                reload();
              }
            : undefined
        }
      };
    }
  };
}
