import { buildSelect, cleanTable } from '@constructive-io/data';
import { createClient, type QueryResult } from '@constructive-io/sdk/storage';
import { Kind, parse, parseType, print, visit } from 'graphql';

import type { AtomicCapabilityId } from '../../../feature-packs';
import {
  createConsoleIdentityKey,
  getConsoleSessionIdentity,
  type ConsoleEndpointKind
} from '../../console-runtime';
import type {
  StorageBucket,
  StorageFeaturePackProps,
  StorageObject
} from '../../feature-packs/storage/storage-feature-pack';
import {
  resolveStorageMetaContract,
  type ConstructiveStorageMetaContract
} from '../../feature-packs/storage/storage-meta-contract';
import { getConsoleKitStorageSlice } from '../../feature-packs/storage/storage-console-slice';
import type {
  ConsoleKitAdapterContext,
  ConsoleKitFeatureAdapter
} from '../console-kit-contracts';
import type { ConsoleKitStoreApi } from '../store';
import type { ConstructiveCapabilityDiscovery } from './constructive-capabilities';
import {
  asString,
  notifyConsoleAdapters,
  packAvailability
} from './constructive-adapter-utils';
import {
  executeConstructiveGraphQL,
  fieldsForType,
  namedTypeName,
  selectExistingFields,
  type ConstructiveSchemaSnapshot,
  type ConstructiveTypeRef
} from './constructive-graphql';
import type { ConstructiveMetaTableContract } from './constructive-meta-utils';

export type ConstructiveStorageAdapterOptions = Readonly<{
  store: ConsoleKitStoreApi;
  discovery: ConstructiveCapabilityDiscovery;
}>;

type StorageRoots = Readonly<{
  buckets: string;
  files: string;
}>;

const STORAGE_ROOT_VARIANTS: readonly StorageRoots[] = [
  { buckets: 'appBuckets', files: 'appFiles' },
  { buckets: 'buckets', files: 'files' }
];

function storageRoots(schema: ConstructiveSchemaSnapshot): StorageRoots | null {
  return STORAGE_ROOT_VARIANTS.find(
    (candidate) => schema.queryFields[candidate.buckets] && schema.queryFields[candidate.files]
  ) ?? null;
}

function storageProjection(
  schema: ConstructiveSchemaSnapshot,
  root: string,
  desiredFields: readonly string[],
  requiredFields: readonly string[]
): readonly string[] {
  const rootField = schema.queryFields[root];
  const connectionType = namedTypeName(rootField?.type);
  const nodeType = connectionType
    ? namedTypeName(fieldsForType(schema, connectionType).nodes?.type)
    : null;
  if (!rootField || !nodeType) {
    throw new Error(`Query.${root} does not expose a readable nodes connection.`);
  }

  const fields = selectExistingFields(schema, nodeType, desiredFields);
  const missing = requiredFields.filter((field) => !fields.includes(field));
  if (missing.length > 0) {
    throw new Error(`${nodeType} is missing required fields: ${missing.join(', ')}.`);
  }
  return fields;
}

function fileName(key: string, filename: string | null): string {
  if (filename) return filename;
  const segments = key.split('/').filter(Boolean);
  return segments.at(-1) ?? key;
}

function sizeLabel(value: unknown): string | undefined {
  const bytes = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim() !== ''
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(bytes) || bytes < 0) return undefined;
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'] as const;
  let amount = bytes / 1024;
  let unit: (typeof units)[number] = units[0];
  for (const candidate of units.slice(1)) {
    if (amount < 1024) break;
    amount /= 1024;
    unit = candidate;
  }
  return `${amount >= 10 ? amount.toFixed(0) : amount.toFixed(1)} ${unit}`;
}

type StorageRow = Readonly<{
  family: string;
  id: unknown;
  key: unknown;
  description?: unknown;
  type?: unknown;
  isPublic?: unknown;
}>;

type FileRow = Readonly<{
  family: string;
  namespace: string;
  id: unknown;
  key: unknown;
  bucketId: unknown;
  filename?: unknown;
  mimeType?: unknown;
  size?: unknown;
  path?: unknown;
  status?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}>;

function storageSelectionScope(runtime: ConsoleKitAdapterContext): string {
  const identity = getConsoleSessionIdentity(runtime.session);
  return JSON.stringify([
    runtime.databaseId,
    identity ? createConsoleIdentityKey(identity) : null
  ]);
}

function scopedStorageValue(namespace: string, value: string): string {
  return `${encodeURIComponent(namespace)}:${encodeURIComponent(value)}`;
}

function storageAccess(row: StorageRow): string {
  const type = asString(row.type);
  if (type) return type;
  if (row.isPublic === true) return 'public';
  if (row.isPublic === false) return 'private';
  return 'unknown';
}

function storageFeatureData(
  bucketRows: readonly StorageRow[],
  fileRows: readonly FileRow[],
  selectedBucketKey: string | undefined,
  partialFiles: boolean,
  forceFileNamespace = false
) {
  const bucketFamilies = new Set(bucketRows.map((bucket) => bucket.family));
  const fileNamespaces = new Set(fileRows.map((file) => file.namespace));
  const namespaceBuckets = bucketFamilies.size > 1;
  const namespaceFiles = forceFileNamespace || fileNamespaces.size > 1;
  const bucketIdentity = (family: string, value: string) => namespaceBuckets
    ? scopedStorageValue(family, value)
    : value;
  const fileIdentity = (namespace: string, value: string) => namespaceFiles
    ? scopedStorageValue(namespace, value)
    : value;
  const fileCounts = new Map<string, number>();
  for (const file of fileRows) {
    const bucketId = asString(file.bucketId);
    if (bucketId) {
      const id = bucketIdentity(file.family, bucketId);
      fileCounts.set(id, (fileCounts.get(id) ?? 0) + 1);
    }
  }
  const buckets: StorageBucket[] = bucketRows.flatMap((bucket) => {
    const rawId = asString(bucket.id);
    const rawKey = asString(bucket.key);
    if (!rawId || !rawKey) return [];
    const id = bucketIdentity(bucket.family, rawId);
    const key = bucketIdentity(bucket.family, rawKey);
    return [{
      id,
      key,
      name: asString(bucket.description) ?? rawKey,
      access: storageAccess(bucket),
      objectCount: partialFiles ? undefined : fileCounts.get(id)
    }];
  });
  const activeBucket = buckets.find((bucket) => bucket.key === selectedBucketKey) ?? buckets[0];
  const activeBucketRow = activeBucket
    ? bucketRows.find((bucket) => {
        const id = asString(bucket.id);
        return Boolean(id && bucketIdentity(bucket.family, id) === activeBucket.id);
      })
    : undefined;
  const objects: StorageObject[] = activeBucket
    ? fileRows.flatMap((file) => {
        if (
          !activeBucketRow ||
          file.family !== activeBucketRow.family ||
          asString(file.bucketId) !== asString(activeBucketRow.id)
        ) return [];
        const id = asString(file.id);
        const key = asString(file.key);
        if (!id || !key) return [];
        return [{
          id: fileIdentity(file.namespace, id),
          key: fileIdentity(file.namespace, key),
          name: fileName(key, asString(file.filename)),
          kind: 'file' as const,
          contentType: asString(file.mimeType) ?? undefined,
          sizeLabel: sizeLabel(file.size),
          updatedAt: asString(file.updatedAt) ?? asString(file.createdAt) ?? undefined
        }];
      })
    : [];
  return {
    buckets,
    activeBucketKey: activeBucket?.key,
    path: '',
    objects
  };
}

const STORAGE_PAGE_SIZE = 100;
const STORAGE_MAX_PAGES = 2;

type BoundedConnectionRows<Row> = Readonly<{
  rows: Row[];
  truncated: boolean;
}>;

type ConnectionPage<Row> = Readonly<{
  nodes?: readonly (Row | null)[] | null;
  pageInfo?: { hasNextPage?: boolean; endCursor?: string | null } | null;
}>;

function bucketCondition(
  schema: ConstructiveSchemaSnapshot | undefined,
  root: string,
  bucketId: string,
  value: unknown
): Readonly<{ type: ConstructiveTypeRef; value: Record<string, unknown> }> | null {
  const condition = schema?.queryFields[root]?.args.find(
    (argument) => argument.name === 'condition'
  );
  const conditionTypeName = namedTypeName(condition?.type);
  const conditionType = conditionTypeName ? schema?.types[conditionTypeName] : undefined;
  if (!condition || !conditionType?.inputFields.some((field) => field.name === bucketId)) return null;
  return { type: condition.type, value: { [bucketId]: value } };
}

function graphQLTypeSource(type: ConstructiveTypeRef): string {
  if (type.kind === 'NON_NULL' && type.ofType) return `${graphQLTypeSource(type.ofType)}!`;
  if (type.kind === 'LIST' && type.ofType) return `[${graphQLTypeSource(type.ofType)}]`;
  if (!type.name) throw new Error('The storage condition has no GraphQL type name.');
  return type.name;
}

function adaptStorageConnection(
  document: string,
  root: string,
  responseKey: string,
  condition: ReturnType<typeof bucketCondition>
): string {
  const name = (value: string) => ({ kind: Kind.NAME, value } as const);
  const variable = { kind: Kind.VARIABLE, name: name('condition') } as const;
  return print(visit(parse(document), {
    OperationDefinition(operation) {
      return {
        ...operation,
        variableDefinitions: condition
          ? [...(operation.variableDefinitions ?? []), {
              kind: Kind.VARIABLE_DEFINITION,
              variable,
              type: parseType(graphQLTypeSource(condition.type))
            }]
          : operation.variableDefinitions,
        selectionSet: {
          ...operation.selectionSet,
          selections: operation.selectionSet.selections.map((selection) =>
            selection.kind !== Kind.FIELD ? selection : {
              ...selection,
              name: name(root),
              alias: root === responseKey ? undefined : name(responseKey),
              arguments: condition
                ? [...(selection.arguments ?? []), { kind: Kind.ARGUMENT, name: variable.name, value: variable }]
                : selection.arguments
            }
          )
        }
      };
    }
  }));
}

async function loadBoundedStorageConnection<Row extends Record<string, unknown>>(
  root: string,
  loadPage: (after: string | undefined) => Promise<ConnectionPage<Row> | null | undefined>
): Promise<BoundedConnectionRows<Row>> {
  const rows: Row[] = [];
  const seenCursors = new Set<string>();
  let after: string | undefined;

  for (let page = 0; page < STORAGE_MAX_PAGES; page += 1) {
    const connection = await loadPage(after);
    const nodes = Array.isArray(connection?.nodes) ? connection.nodes : [];
    for (const candidate of nodes) {
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        rows.push(candidate);
      }
    }
    const pageInfo = connection?.pageInfo;
    if (pageInfo?.hasNextPage !== true) return { rows, truncated: false };
    if (page === STORAGE_MAX_PAGES - 1) return { rows, truncated: true };
    const endCursor = asString(pageInfo.endCursor);
    if (!endCursor || seenCursors.has(endCursor)) {
      throw new Error(
        `The ${root} connection reported another page without a new cursor.`
      );
    }
    seenCursors.add(endCursor);
    after = endCursor;
  }
  return { rows, truncated: true };
}

function executeBoundedMetaConnection(
  runtime: ConsoleKitAdapterContext,
  endpointKind: ConsoleEndpointKind,
  contract: ConstructiveMetaTableContract,
  fields: readonly (string | undefined)[],
  condition: ReturnType<typeof bucketCondition>,
  signal: AbortSignal
) {
  const table = cleanTable(contract.table);
  // The storage contract holds GraphQL field names, not SQL column names.
  const rawFields = (contract.table.fields ?? []).filter((field) => field != null);
  table.fields.forEach((field, index) => { field.name = rawFields[index]!.name; });
  const select = [...new Set(fields.filter((field): field is string => Boolean(field)))];
  return loadBoundedStorageConnection(contract.root, async (after) => {
    const document = buildSelect(table, [table], {
      first: STORAGE_PAGE_SIZE,
      after,
      includePageInfo: true,
      fieldSelection: { select }
    }).toString();
    const result = await executeConstructiveGraphQL<Record<string, ConnectionPage<Record<string, unknown>>>>(
      runtime, endpointKind, adaptStorageConnection(document, contract.root, contract.root, condition),
      {
        first: STORAGE_PAGE_SIZE,
        ...(after && { after }),
        ...(condition && { condition: condition.value })
      },
      signal
    );
    return result[contract.root];
  });
}

async function loadStorageMetaRows(
  runtime: ConsoleKitAdapterContext,
  endpointKind: ConsoleEndpointKind,
  contract: ConstructiveStorageMetaContract,
  schema: ConstructiveSchemaSnapshot | undefined,
  selectedBucketKey: string | undefined,
  signal: AbortSignal
): Promise<Readonly<{
  buckets: StorageRow[];
  files: FileRow[];
  truncated: boolean;
}>> {
  const bucketGroups = await Promise.all(contract.families.map(async (family) => {
      const bucket = family.bucket;
      const result = await executeBoundedMetaConnection(runtime, endpointKind, bucket, [
          bucket.id,
          bucket.key,
          bucket.description,
          bucket.type,
          bucket.isPublic
      ], null, signal);
      return {
        truncated: result.truncated,
        rows: result.rows.map((row): StorageRow => ({
        family: family.namespace,
        id: row[bucket.id],
        key: row[bucket.key],
        description: bucket.description ? row[bucket.description] : undefined,
        type: bucket.type ? row[bucket.type] : undefined,
        isPublic: bucket.isPublic ? row[bucket.isPublic] : undefined
        }))
      };
    }));
  const buckets = bucketGroups.flatMap((group) => group.rows);
  const multipleFamilies = contract.families.length > 1;
  const activeBucket = buckets.find((bucket) => {
    const key = asString(bucket.key);
    return Boolean(key && (
      multipleFamilies ? scopedStorageValue(bucket.family, key) : key
    ) === selectedBucketKey);
  }) ?? buckets[0];
  const activeFamily = activeBucket
    ? contract.families.find((family) => family.namespace === activeBucket.family)
    : undefined;
  const rawBucketId = asString(activeBucket?.id);
  const fileGroups = activeFamily && rawBucketId
    ? await Promise.all(activeFamily.files.map(async (file) => {
      const condition = bucketCondition(schema, file.root, file.bucketId, rawBucketId);
      const result = await executeBoundedMetaConnection(runtime, endpointKind, file, [
          file.id,
          file.key,
          file.bucketId,
          file.filename,
          file.mimeType,
          file.size,
          file.path,
          file.status,
          file.createdAt,
          file.updatedAt
      ], condition, signal);
      return {
        truncated: result.truncated,
        rows: result.rows.map((row): FileRow => ({
        family: activeFamily.namespace,
        namespace: file.namespace,
        id: row[file.id],
        key: row[file.key],
        bucketId: row[file.bucketId],
        filename: file.filename ? row[file.filename] : undefined,
        mimeType: file.mimeType ? row[file.mimeType] : undefined,
        size: file.size ? row[file.size] : undefined,
        path: file.path ? row[file.path] : undefined,
        status: file.status ? row[file.status] : undefined,
        createdAt: file.createdAt ? row[file.createdAt] : undefined,
        updatedAt: file.updatedAt ? row[file.updatedAt] : undefined
        }))
      };
    }))
    : [];
  return {
    buckets,
    files: fileGroups.flatMap((group) => group.rows),
    truncated: [...bucketGroups, ...fileGroups].some((group) => group.truncated)
  };
}

const bucketProjection = ['id', 'key', 'type', 'isPublic', 'description'] as const;
const fileProjection = ['id', 'key', 'bucketId', 'filename', 'mimeType', 'size', 'createdAt', 'updatedAt'] as const;

function storageSelect<Field extends string>(projection: readonly Field[], fields: readonly string[]) {
  return Object.fromEntries(projection.filter((field) => fields.includes(field))
    .map((field) => [field, true])) as Partial<Record<Field, true>>;
}

async function loadFixedStorageRows(
  runtime: ConsoleKitAdapterContext,
  endpointKind: ConsoleEndpointKind,
  schema: ConstructiveSchemaSnapshot,
  roots: StorageRoots,
  selectedBucketKey: string | undefined,
  signal: AbortSignal
) {
  const bucketFields = storageProjection(schema, roots.buckets, bucketProjection, ['id', 'key']);
  const fileFields = storageProjection(schema, roots.files, fileProjection, ['id', 'key', 'bucketId']);
  const clientFor = (
    model: 'buckets' | 'files',
    condition: ReturnType<typeof bucketCondition> = null
  ) => createClient({
    adapter: {
      async execute<T>(document: string, variables?: Record<string, unknown>): Promise<QueryResult<T>> {
        const root = roots[model];
        const data = await executeConstructiveGraphQL<T>(
          runtime,
          endpointKind,
          root === model && !condition ? document : adaptStorageConnection(document, root, model, condition),
          condition ? { ...variables, condition: condition.value } : variables,
          signal
        );
        return { ok: true, data, errors: undefined };
      }
    }
  });
  const bucketClient = clientFor('buckets');
  const bucketResult = await loadBoundedStorageConnection(roots.buckets, async (after) =>
    (await bucketClient.bucket.findMany({
      first: STORAGE_PAGE_SIZE, after, select: storageSelect(bucketProjection, bucketFields)
    }).unwrap()).buckets
  );
  const buckets: StorageRow[] = bucketResult.rows.map((row) => ({
    ...row, id: row.id, key: row.key, family: 'storage-endpoint'
  }));
  const activeBucket = buckets.find((row) => asString(row.key) === selectedBucketKey) ?? buckets[0];
  const bucketId = asString(activeBucket?.id);
  if (!bucketId) return { buckets, files: [], truncated: bucketResult.truncated, partialFiles: false };

  const whereArgument = schema.queryFields[roots.files]?.args.find((arg) => arg.name === 'where');
  const filter = namedTypeName(whereArgument?.type);
  const bucketFilter = filter === 'FileFilter'
    ? namedTypeName(schema.types[filter]?.inputFields.find((field) => field.name === 'bucketId')?.type)
    : null;
  const where = bucketFilter && schema.types[bucketFilter]?.inputFields.some((field) => field.name === 'equalTo')
    ? { bucketId: { equalTo: bucketId } }
    : undefined;
  const fileClient = clientFor('files', where ? null : bucketCondition(schema, roots.files, 'bucketId', bucketId));
  const fileResult = await loadBoundedStorageConnection(roots.files, async (after) =>
    (await fileClient.file.findMany({
      first: STORAGE_PAGE_SIZE, after, where, select: storageSelect(fileProjection, fileFields)
    }).unwrap()).files
  );
  return {
    buckets,
    files: fileResult.rows.map((row): FileRow => ({
      ...row,
      id: row.id,
      key: row.key,
      bucketId: row.bucketId,
      family: 'storage-endpoint',
      namespace: roots.files
    })),
    truncated: bucketResult.truncated || fileResult.truncated,
    partialFiles: fileResult.truncated
  };
}

/**
 * Reads Constructive storage metadata without claiming object-service writes.
 * Upload, bucket creation, download signing, and deletion require storage
 * plugin operations that ordinary table mutations cannot safely replace.
 */
export function createConstructiveStorageAdapter(
  options: ConstructiveStorageAdapterOptions
): ConsoleKitFeatureAdapter<StorageFeaturePackProps> {
  const capabilities: readonly AtomicCapabilityId[] = [
    'storage.buckets',
    'storage.files'
  ];
  return {
    capabilities,
    getAvailability: () => packAvailability(options.store, 'storage'),
    subscribe(runtime, listener) {
      const unsubscribe = options.discovery.subscribe(listener);
      void options.discovery.ensure(runtime);
      return unsubscribe;
    },
    async load(runtime, signal) {
      const selectionScope = storageSelectionScope(runtime);
      const storageState = getConsoleKitStorageSlice(options.store);
      const storedSelection = storageState.storageSelection;
      const selectedBucketKey = storedSelection?.scope === selectionScope
        ? storedSelection.bucketKey
        : undefined;
      const schemas = options.discovery.getSchemas();
      const endpointPriority: readonly ConsoleEndpointKind[] = [
        'storage',
        'admin',
        'data'
      ];
      const schemaSource = endpointPriority.flatMap((kind) => {
        const schema = schemas[kind];
        const roots = schema ? storageRoots(schema) : null;
        return schema && roots ? [{ kind, schema, roots }] : [];
      })[0];
      let data;
      let truncated = false;
      if (schemaSource) {
        const { kind: endpointKind, roots, schema } = schemaSource;
        const rows = await loadFixedStorageRows(runtime, endpointKind, schema, roots, selectedBucketKey, signal);
        truncated = rows.truncated;
        data = storageFeatureData(
          rows.buckets,
          rows.files,
          selectedBucketKey,
          rows.partialFiles
        );
      } else {
        const metaSource = endpointPriority.flatMap((kind) => {
          const metadata = runtime.metadataByEndpoint?.[kind] ??
            (kind === 'data' ? runtime.metadata : undefined);
          const contract = metadata
            ? resolveStorageMetaContract(metadata)
            : null;
          return contract ? [{ kind, contract }] : [];
        })[0];
        if (!metaSource) {
          throw new Error(
            'No public endpoint _meta exposes readable bucket and file tables.'
          );
        }
        const rows = await loadStorageMetaRows(
          runtime,
          metaSource.kind,
          metaSource.contract,
          schemas[metaSource.kind],
          selectedBucketKey,
          signal
        );
        truncated = rows.truncated;
        data = storageFeatureData(
          rows.buckets,
          rows.files,
          selectedBucketKey,
          rows.truncated,
          new Set(metaSource.contract.families.flatMap((family) =>
            family.files.map((file) => file.namespace)
          )).size > 1
        );
      }

      const canSelectBucket = data.buckets.length > 1;

      return {
        resource: data.buckets.length > 0
          ? {
              status: 'ready',
              quality: 'authoritative',
              data,
              limitations: truncated
                ? [{
                    code: 'constructive.storage-result-window',
                    message:
                      `Storage is showing a bounded result window of up to ${STORAGE_PAGE_SIZE * STORAGE_MAX_PAGES} rows per table. Use Data for exhaustive inspection.`
                  }]
                : undefined
            }
          : { status: 'empty' },
        policy: {
          selectBucket: canSelectBucket,
          navigate: false,
          createBucket: false,
          upload: false,
          download: false,
          deleteObject: false
        },
        actions: {
          selectBucket: canSelectBucket
            ? async ({ bucketKey }) => {
                if (!data.buckets.some((bucket) => bucket.key === bucketKey)) {
                  throw new Error('The requested bucket is not visible to this session.');
                }
                getConsoleKitStorageSlice(options.store).selectStorageBucket(
                  selectionScope,
                  bucketKey
                );
                notifyConsoleAdapters(options.store);
              }
            : undefined
        }
      };
    }
  };
}
