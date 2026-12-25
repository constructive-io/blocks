import { createClient as createAdminClient, type GraphQLAdapter, type QueryResult } from '@constructive-io/sdk/admin';
import { createClient as createAuthClient } from '@constructive-io/sdk/auth';
import { createClient as createStorageClient } from '@constructive-io/sdk/storage';
import {
  createFetchConsoleTransport,
  createIdentityScopedTransport,
  type ConsoleEndpoint,
  type ConsoleEndpointKind,
  type ConsoleIdentity,
  type ConsoleSessionSnapshot
} from '../console-runtime';
import {
  executeConstructiveGraphQL,
  inspectConstructiveSchema,
  type ConstructiveGraphQLRuntime,
  type ConstructiveSchemaSnapshot
} from '../console-kit/constructive/constructive-graphql';
import { asRecord, asString, connectionNodes } from '../console-kit/constructive/constructive-values';
import type { ScopeNames } from './scope-names';

/** A host's endpoints, transports and session: Console Kit's adapter context, or createScopeRuntime's. */
export type ScopeRuntime = ConstructiveGraphQLRuntime & Readonly<{
  session: ConsoleSessionSnapshot;
}>;

function scopeTransport(runtime: ScopeRuntime, endpoint: SchemaKind, signal?: AbortSignal): GraphQLAdapter {
  return {
    async execute<T>(document: string, variables?: Record<string, unknown>): Promise<QueryResult<T>> {
      const data = await executeConstructiveGraphQL<T>(runtime, endpoint, document, variables, signal);
      return { ok: true, data, errors: undefined };
    }
  };
}

export const scopeAdmin = (runtime: ScopeRuntime, signal?: AbortSignal) =>
  createAdminClient({ adapter: scopeTransport(runtime, 'admin', signal) });

export const scopeAuth = (runtime: ScopeRuntime, signal?: AbortSignal) =>
  createAuthClient({ adapter: scopeTransport(runtime, 'auth', signal) });

export function scopeStorage(
  runtime: ScopeRuntime,
  signal: AbortSignal | undefined,
  adapt: (document: string, variables?: Record<string, unknown>) => {
    document: string;
    variables?: Record<string, unknown>;
  }
) {
  const transport = scopeTransport(runtime, 'data', signal);
  return createStorageClient({
    adapter: {
      execute<T>(document: string, variables?: Record<string, unknown>) {
        const request = adapt(document, variables);
        return transport.execute<T>(request.document, request.variables);
      }
    }
  });
}

export type ScopePage = { first: number; after?: string };

export async function scopeRows(
  root: string,
  loadPage: (page: ScopePage) => Promise<unknown>
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  for (;;) {
    const connection = asRecord(asRecord(await loadPage({ first: 100, after }))?.[root]);
    rows.push(...connectionNodes(connection));
    const info = asRecord(connection?.pageInfo);
    if (info?.hasNextPage !== true) return rows;
    const cursor = asString(info.endCursor);
    if (!cursor || seen.has(cursor)) {
      throw new Error(`The ${root} connection reported another page without a new cursor.`);
    }
    seen.add(cursor);
    after = cursor;
  }
}

export type ScopeSchemas = Readonly<{
  admin?: ConstructiveSchemaSnapshot;
  auth?: ConstructiveSchemaSnapshot;
  /** The app API, where each scope's files and uploads are. */
  data?: ConstructiveSchemaSnapshot;
}>;

/** One scope's members or files: the app's, or one entity's (an organization, a data room). */
export type ScopeTarget = Readonly<{ names: ScopeNames; entityId?: string }>;

/** The entity an entity scope's reads and writes are limited to; none for `app`. */
export function scopeEntityId(target: ScopeTarget): string | undefined {
  if (!target.names.entity) return undefined;
  if (!target.entityId) {
    throw new Error(`The ${target.names.noun.long} scope needs the id of one ${target.names.noun.long}.`);
  }
  return target.entityId;
}

/**
 * What an app without Console Kit hands the scope blocks: its GraphQL
 * endpoints, who is signed in, and how to read the session token. The token
 * is read right before each request and never kept.
 */
export type ScopeHost = Readonly<{
  /** Endpoint URLs by kind: `admin` and `auth` for members and users, `data` (the app API) for files. */
  endpoints: Readonly<Partial<Record<ConsoleEndpointKind, string>>>;
  /** The signed-in user's id; null when no one is signed in. */
  userId: string | null;
  getAccessToken: () => string | null | undefined;
  fetch?: typeof fetch;
}>;

export function createScopeRuntime(host: ScopeHost): ScopeRuntime {
  const identity: ConsoleIdentity = host.userId
    ? { kind: 'authenticated', cachePartition: host.userId, subjectId: host.userId }
    : { kind: 'anonymous', cachePartition: 'anonymous' };
  const endpoints: Partial<Record<ConsoleEndpointKind, ConsoleEndpoint>> = {};
  for (const [kind, url] of Object.entries(host.endpoints) as Array<[ConsoleEndpointKind, string | undefined]>) {
    if (url) endpoints[kind] = { id: kind, kind, url };
  }
  const transport = createFetchConsoleTransport(host.fetch ?? ((input, init) => fetch(input, init)));
  return {
    endpoints,
    session: identity.kind === 'authenticated'
      ? { status: 'authenticated', identity }
      : { status: 'anonymous', identity },
    transportFor: (kind) => {
      const endpoint = endpoints[kind];
      if (!endpoint) return null;
      return createIdentityScopedTransport(transport, {
        endpoint,
        identity,
        getAccessToken: () => host.getAccessToken()
      });
    }
  };
}

type SchemaKind = 'admin' | 'auth' | 'data';

// One introspection per endpoint and signed-in user for the life of the page:
// panels mount and unmount as the user moves around, and a schema is large.
const schemaCache = new Map<string, Promise<ScopeSchemas[SchemaKind]>>();

function inspectOnce(runtime: ScopeRuntime, kind: SchemaKind): Promise<ScopeSchemas[SchemaKind]> {
  const endpoint = runtime.endpoints[kind];
  if (!endpoint) return Promise.resolve(undefined);
  const subject = runtime.session.status === 'authenticated' ? runtime.session.identity.subjectId : '';
  const key = `${kind}\n${endpoint.url}\n${subject}`;
  const cached = schemaCache.get(key);
  if (cached) return cached;
  const loading = inspectConstructiveSchema(runtime, kind);
  // A failed introspection is tried again on the next load, not kept.
  loading.catch(() => schemaCache.delete(key));
  schemaCache.set(key, loading);
  return loading;
}

/**
 * The schemas a scope block checks its reads and writes against: only the
 * endpoints it names. The admin schema is required when asked for; without
 * the auth schema members show without names or emails, and without the
 * app's (`data`) there are no files.
 */
export async function loadScopeSchemas(
  runtime: ScopeRuntime,
  kinds: readonly SchemaKind[]
): Promise<ScopeSchemas> {
  const loaded = await Promise.all(kinds.map(async (kind) => {
    const schema = kind === 'admin'
      ? await inspectOnce(runtime, kind)
      : await inspectOnce(runtime, kind).catch((): undefined => undefined);
    return [kind, schema] as const;
  }));
  return Object.fromEntries(loaded.filter(([, schema]) => schema)) as ScopeSchemas;
}
