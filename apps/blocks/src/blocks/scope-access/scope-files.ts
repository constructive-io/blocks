import { Kind, parse, parseType, print, visit, type SelectionNode } from 'graphql';
import type {
  StorageBucket,
  StorageFeatureData,
  StorageFeaturePackProps,
  StorageObject,
  StorageObjectDetails,
  StorageObjectEvent,
  StorageObjectVersion
} from '../feature-packs/storage/storage-feature-pack';
import {
  executeConstructiveGraphQL,
  namedTypeName,
  selectExistingFields,
  type ConstructiveSchemaSnapshot
} from '../console-kit/constructive/constructive-graphql';
import { asBoolean, asRecord, asString } from '../console-kit/constructive/constructive-values';
import {
  readScopeRows,
  scopeField,
  scopeMutation,
  scopeMutationDocument,
  scopeScalarFields,
  scopeType,
  supportsScopeObject,
  type ScopeNames
} from './scope-names';
import { scopeEntityId, scopeRows, scopeStorage, type ScopePage, type ScopeRuntime, type ScopeSchemas, type ScopeTarget } from './scope-runtime';

/**
 * One scope's files on the app API: the buckets an entity (an organization,
 * a data room) owns and the current version of each file in one of them.
 * Uploads go through the storage plugin's `upload<Scope>File`, which signs a
 * PUT the browser sends straight to the object store, with its progress.
 * A file's details are its versions (`versionHistory`, when the storage module
 * keeps versions) and its audit log (`<scope>FileEvents`, when it keeps one).
 */
export type ScopeFilesView = Pick<StorageFeaturePackProps, 'resource' | 'policy' | 'actions'>;

type FileRow = Readonly<{ id: string; key: string; object: StorageObject }>;

/** The scope's storage on the app API, as the signed-in user reads it. */
type Storage = Readonly<{
  runtime: ScopeRuntime;
  data: ConstructiveSchemaSnapshot;
  names: ScopeNames;
  entityId?: string;
}>;

const HIDDEN_STATUSES = new Set(['rejected', 'expired']);

const fixedStorage = (names: ScopeNames) => names.scope === 'app' || names.scope === 'org';

function storageClient(
  { runtime, names, data }: Storage,
  source: string,
  target: string,
  signal?: AbortSignal,
  payload?: Readonly<{ from: string; to: string }>
) {
  const root = data.queryFields[target] ?? data.mutationFields[target];
  return scopeStorage(runtime, signal, (document, variables) => ({
    variables: payload ? { ...variables, input: { [payload.to]: asRecord(variables?.input)?.[payload.from] } } : variables,
    document: print(visit(parse(document), {
    OperationDefinition(node) {
      const field = node.selectionSet.selections[0];
      if (field?.kind !== Kind.FIELD || field.name.value !== source) return;
      return {
        ...node,
        variableDefinitions: node.variableDefinitions?.map((definition) => {
          const arg = root?.args.find(({ name }) => name === definition.variable.name.value)?.type;
          const name = namedTypeName(arg);
          if (name) return { ...definition, type: parseType(arg?.kind === 'NON_NULL' ? `${name}!` : name) };
          if (definition.variable.name.value === 'input' && source !== target) {
            return { ...definition, type: parseType(`${target[0]!.toUpperCase()}${target.slice(1)}Input!`) };
          }
          return definition;
        }),
        selectionSet: {
          ...node.selectionSet,
          selections: [{
            ...field,
            name: { kind: Kind.NAME, value: target },
            alias: target === source ? undefined : field.name,
            selectionSet: field.selectionSet && {
              ...field.selectionSet,
              selections: field.selectionSet.selections.flatMap<SelectionNode>((selection) => {
                if (selection.kind !== Kind.FIELD) return [selection];
                if (selection.name.value === 'totalCount') return [];
                if (source === 'deleteFile') return [{ kind: Kind.FIELD, name: { kind: Kind.NAME, value: 'clientMutationId' } }];
                if (payload && selection.name.value === payload.from) {
                  return [{ ...selection, name: { kind: Kind.NAME, value: payload.to } }];
                }
                return [selection];
              })
            }
          }]
        }
      };
    },
    NamedType(node) {
      if (node.name.value === 'BucketFilter' || node.name.value === 'FileFilter') {
        return { ...node, name: { ...node.name, value: `${names.pascal}${node.name.value}` } };
      }
    }
    }))
  }));
}

function storageRows(
  storage: Storage,
  model: 'bucket' | 'file',
  fields: readonly string[],
  equalTo?: Record<string, string>,
  signal?: AbortSignal
) {
  const { runtime, data, names } = storage;
  const suffix = model === 'bucket' ? 'Bucket' : 'File';
  const root = scopeField(names, `${suffix}s`);
  if (!fixedStorage(names)) {
    return readScopeRows(runtime, 'data', root, scopeType(names, suffix), scopeScalarFields(fields), equalTo, signal, data);
  }
  const source = `${model}s`;
  const client = storageClient(storage, source, root, signal);
  const where = equalTo && Object.fromEntries(Object.entries(equalTo).map(([field, value]) => [field, { equalTo: value }]));
  const select: { id?: true } = Object.fromEntries(fields.map((field) => [field, true]));
  const find = (page: ScopePage) => model === 'bucket'
    ? client.bucket.findMany({ ...page, select, where }).unwrap()
    : client.file.findMany({ ...page, select, where }).unwrap();
  return scopeRows(source, find);
}

function sizeLabel(value: unknown): string | undefined {
  const bytes = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(bytes)) return undefined;
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? size : size.toFixed(1)} ${units[unit]}`;
}

async function sha256Hex(file: Blob): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readBuckets(storage: Storage, signal: AbortSignal): Promise<StorageBucket[]> {
  const { data, names, entityId } = storage;
  const rows = await storageRows(storage, 'bucket',
    selectExistingFields(data, scopeType(names, 'Bucket'), ['id', 'key', 'isPublic', 'description']),
    entityId ? { ownerId: entityId } : undefined, signal);
  return rows.flatMap((row) => {
    const id = asString(row.id);
    const key = asString(row.key);
    return id && key ? [{ id, key, name: key, access: asBoolean(row.isPublic) ? 'public' : 'private' }] : [];
  });
}

// Every page of the bucket's files, current versions only.
async function readFiles(storage: Storage, bucketId: string, signal: AbortSignal): Promise<FileRow[]> {
  const { data, names } = storage;
  const rows = await storageRows(storage, 'file',
    selectExistingFields(data, scopeType(names, 'File'), [
      'id', 'key', 'filename', 'mimeType', 'size', 'status', 'updatedAt', 'isLatest'
    ]), { bucketId }, signal);
  return rows.flatMap((row) => {
    const id = asString(row.id);
    const key = asString(row.key);
    if (!id || !key) return [];
    if (row.isLatest === false || HIDDEN_STATUSES.has(asString(row.status) ?? '')) return [];
    return [{
      id,
      key,
      object: {
        id,
        key,
        name: asString(row.filename) ?? key,
        kind: 'file',
        contentType: asString(row.mimeType) ?? undefined,
        sizeLabel: sizeLabel(row.size),
        updatedAt: asString(row.updatedAt) ?? undefined
      }
    }];
  });
}

type UploadOptions = Readonly<{
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  onStatus?: (status: 'preparing' | 'uploading') => void;
}>;

const abortError = () => new DOMException('The upload was cancelled.', 'AbortError');

const BUCKET_NOT_RECONCILED_CODE = 'STORAGE_BUCKET_NOT_RECONCILED';
const BUCKET_RECONCILE_TIMEOUT_MS = 20_000;
const BUCKET_RECONCILE_INITIAL_DELAY_MS = 250;
const BUCKET_RECONCILE_MAX_DELAY_MS = 2_000;

function isBucketNotReconciledError(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 4) return false;
  const candidate = error as {
    code?: unknown;
    extensions?: { code?: unknown } | null;
    errors?: ReadonlyArray<{ code?: unknown; extensions?: { code?: unknown } | null }>;
    cause?: unknown;
  };
  if (candidate.code === BUCKET_NOT_RECONCILED_CODE) return true;
  if (candidate.extensions?.code === BUCKET_NOT_RECONCILED_CODE) return true;
  if (
    Array.isArray(candidate.errors)
    && candidate.errors.some(
      (item) =>
        item?.code === BUCKET_NOT_RECONCILED_CODE
        || item?.extensions?.code === BUCKET_NOT_RECONCILED_CODE
    )
  ) {
    return true;
  }
  return candidate.cause ? isBucketNotReconciledError(candidate.cause, depth + 1) : false;
}

function waitForRetryDelay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// Retries presigned URL issuance only while the bucket reconciler is still provisioning
// the physical bucket. Never retries terminal errors or PUT requests.
async function requestUploadWithBucketReconciliation<T>(
  request: () => Promise<T>,
  options: Pick<UploadOptions, 'signal' | 'onStatus'>
): Promise<T> {
  const deadline = Date.now() + BUCKET_RECONCILE_TIMEOUT_MS;
  let delay = BUCKET_RECONCILE_INITIAL_DELAY_MS;
  let preparing = false;
  for (;;) {
    if (options.signal?.aborted) throw abortError();
    try {
      const payload = await request();
      if (preparing) options.onStatus?.('uploading');
      return payload;
    } catch (error) {
      if (options.signal?.aborted) throw abortError();
      if (!isBucketNotReconciledError(error)) throw error;
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw error;
      if (!preparing) {
        preparing = true;
        options.onStatus?.('preparing');
      }
      await waitForRetryDelay(Math.min(delay, remaining), options.signal);
      delay = Math.min(delay * 2, BUCKET_RECONCILE_MAX_DELAY_MS);
    }
  }
}

// The browser's fetch reports no upload progress, so the PUT goes through XMLHttpRequest.
function putBytes(url: string, headers: Record<string, string>, file: File, { signal, onProgress }: UploadOptions): Promise<number> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(Math.round((event.loaded / event.total) * 100));
    });
    const stop = () => xhr.abort();
    signal?.addEventListener('abort', stop, { once: true });
    const settle = () => signal?.removeEventListener('abort', stop);
    xhr.addEventListener('load', () => {
      settle();
      resolve(xhr.status);
    });
    xhr.addEventListener('error', () => {
      settle();
      reject(new Error(`${file.name} could not be sent. Check the connection and try again.`));
    });
    xhr.addEventListener('abort', () => {
      settle();
      reject(abortError());
    });
    xhr.send(file);
  });
}

// Signs one upload and sends the bytes; a file the bucket already holds isn't sent again.
async function uploadFile(storage: Storage, bucketKey: string, file: File, options: UploadOptions): Promise<void> {
  const { runtime, names, entityId } = storage;
  const mutation = scopeMutation(names, 'upload', 'File');
  const input = {
    bucketKey,
    ...(entityId ? { ownerId: entityId } : {}),
    contentHash: await sha256Hex(file),
    contentType: file.type || 'application/octet-stream',
    size: file.size,
    filename: file.name
  };
  const select = { uploadUrl: true, uploadHeaders: true, deduplicated: true } as const;
  const payload = await requestUploadWithBucketReconciliation(
    async () => (
      fixedStorage(names)
        ? asRecord((await storageClient(storage, 'uploadFile', mutation, options.signal)
            .mutation.uploadFile({ input }, { select }).unwrap()).uploadFile)
        : asRecord((await executeConstructiveGraphQL<Record<string, unknown>>(
            runtime, 'data', scopeMutationDocument(names, 'upload', 'File', scopeScalarFields(Object.keys(select))),
            { input }, options.signal
          ))[mutation])
    ),
    options
  );
  if (asBoolean(payload?.deduplicated)) return;
  const url = asString(payload?.uploadUrl);
  if (!url) throw new Error(`${file.name} got no upload address.`);
  const headers = Object.fromEntries(
    Object.entries(asRecord(payload?.uploadHeaders) ?? {}).flatMap(([name, value]) =>
      typeof value === 'string' ? [[name, value]] : []
    )
  );
  const status = await putBytes(url, headers, file, options);
  if (status < 200 || status >= 300) throw new Error(`${file.name} could not be uploaded (${status}).`);
}

/** What the storage module's audit log records, in words. */
const EVENT_ACTIONS: Readonly<Record<string, string>> = {
  upload: 'Uploaded',
  bulk_upload: 'Uploaded',
  version_created: 'New version',
  delete: 'Deleted',
  move: 'Moved',
  rename: 'Renamed',
  download: 'Downloaded',
  publish: 'Made public',
  unpublish: 'Made private',
  share_created: 'Shared',
  share_revoked: 'Share removed',
  capability_granted: 'Access given',
  capability_revoked: 'Access removed'
};

function eventAction(type: string): string {
  const words = type.replace(/_/g, ' ');
  return EVENT_ACTIONS[type] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

const newestFirst = (left: { at?: string }, right: { at?: string }) =>
  (Date.parse(right.at ?? '') || 0) - (Date.parse(left.at ?? '') || 0);

/** A file's versions and history, as far as this API keeps them. */
async function readDetails({ runtime, data, names }: Storage, fileId: string, signal?: AbortSignal): Promise<StorageObjectDetails> {
  const fileType = scopeType(names, 'File');
  const hasVersions = selectExistingFields(data, fileType, ['versionHistory']).length > 0;
  const eventsField = scopeField(names, 'FileEvents');
  const hasEvents = Boolean(data.queryFields[eventsField]);
  const versionFields = selectExistingFields(data, fileType, ['id', 'filename', 'size', 'createdAt', 'isLatest']);
  const [fileRows, eventRows] = await Promise.all([
    hasVersions
      ? readScopeRows(runtime, 'data', scopeField(names, 'Files'), fileType, [
          ...scopeScalarFields(['id']),
          { name: 'versionHistory', isObject: true, selection: scopeScalarFields(versionFields) }
        ], { id: fileId }, signal, data)
      : Promise.resolve([]),
    hasEvents
      ? readScopeRows(runtime, 'data', eventsField, scopeType(names, 'FileEvent'),
          scopeScalarFields(selectExistingFields(data, scopeType(names, 'FileEvent'), ['id', 'actorId', 'eventType', 'createdAt'])),
          { fileId }, signal, data)
      : Promise.resolve([])
  ]);
  const me = runtime.session.status === 'authenticated' ? runtime.session.identity.subjectId : undefined;
  const nodes = asRecord(fileRows[0]?.versionHistory)?.nodes;
  const versions = (Array.isArray(nodes) ? nodes : []).flatMap((node): StorageObjectVersion[] => {
    const row = asRecord(node);
    const id = asString(row?.id);
    if (!row || !id) return [];
    const version = { id, name: asString(row.filename) ?? 'File', sizeLabel: sizeLabel(row.size), createdAt: asString(row.createdAt) ?? undefined };
    return [{ ...version, current: row.isLatest === undefined ? id === fileId : row.isLatest === true }];
  });
  const events = eventRows.flatMap((row): StorageObjectEvent[] => {
    const id = asString(row.id);
    const type = asString(row.eventType);
    if (!id || !type) return [];
    return [{ id, action: eventAction(type), at: asString(row.createdAt) ?? undefined, ...(me && row.actorId === me ? { actor: 'You' } : {}) }];
  });
  return {
    ...(hasVersions ? { versions: versions.sort((left, right) => newestFirst({ at: left.createdAt }, { at: right.createdAt })) } : {}),
    ...(hasEvents ? { events: events.sort(newestFirst) } : {})
  };
}

// An entity type a blueprint declares comes with its buckets; one made
// without any gets them here, when the API offers the scope's create and the
// user may (its RLS decides). A new bucket is the session user's.
function bucketCreator(
  storage: Storage,
  onChange: (bucketKey?: string) => void
): NonNullable<ScopeFilesView['actions']>['createBucket'] {
  const { runtime, data, names, entityId } = storage;
  const accepts = (fields: readonly string[]) => supportsScopeObject(data, names, 'create', 'Bucket', fields);
  if (!accepts(['key', ...(entityId ? ['ownerId'] : [])])) return undefined;
  const actorId = runtime.session.status === 'authenticated' ? runtime.session.identity.subjectId : undefined;
  return async ({ name, access }) => {
    const bucket: { key: string; ownerId?: string; actorId?: string; type?: 'PUBLIC' | 'PRIVATE'; isPublic?: boolean } =
      { key: name, ...(entityId ? { ownerId: entityId } : {}) };
    if (actorId && accepts(['actorId'])) bucket.actorId = actorId;
    if (accepts(['type'])) bucket.type = access === 'public' ? 'PUBLIC' : 'PRIVATE';
    if (accepts(['isPublic'])) bucket.isPublic = access === 'public';
    const row = scopeField(names, 'Bucket');
    if (fixedStorage(names)) {
      const client = storageClient(storage, 'createBucket', scopeMutation(names, 'create', 'Bucket'), undefined,
        { from: 'bucket', to: row });
      await client.bucket.create({
        data: bucket as Parameters<typeof client.bucket.create>[0]['data'],
        select: { id: true }
      }).unwrap();
    } else {
      await executeConstructiveGraphQL(runtime, 'data', scopeMutationDocument(names, 'create', 'Bucket'), {
        input: { [row]: bucket }
      });
    }
    onChange(name);
  };
}

/** Reads the files view of one scope's entity, with the actions its API allows. */
export async function loadScopeFiles(
  runtime: ScopeRuntime,
  schemas: ScopeSchemas,
  target: ScopeTarget,
  selectedBucketKey: string | undefined,
  onChange: (bucketKey?: string) => void,
  signal: AbortSignal
): Promise<ScopeFilesView> {
  const { names } = target;
  const data = schemas.data;
  if (!data?.queryFields[scopeField(names, 'Buckets')] || !data.queryFields[scopeField(names, 'Files')]) {
    return { resource: { status: 'empty' } };
  }
  const storage: Storage = { runtime, data, names, entityId: scopeEntityId(target) };
  const buckets = await readBuckets(storage, signal);
  const createBucket = bucketCreator(storage, onChange);
  if (buckets.length === 0) {
    return createBucket
      ? {
          resource: { status: 'ready', quality: 'authoritative', data: { buckets: [], objects: [] } },
          policy: { createBucket: true },
          actions: { createBucket }
        }
      : { resource: { status: 'empty' } };
  }

  const active = buckets.find((bucket) => bucket.key === selectedBucketKey) ?? buckets[0]!;
  const files = await readFiles(storage, active.id, signal);
  const fileByKey = new Map(files.map((file) => [file.key, file] as const));
  const known = (objectKey: string) => {
    const file = fileByKey.get(objectKey);
    if (!file) throw new Error('The requested file is not in the current authorized resource.');
    return file;
  };
  const canUpload = Boolean(data.mutationFields[scopeMutation(names, 'upload', 'File')]);
  const canDownload = Boolean(data.types[scopeType(names, 'File')]?.fields.some((field) => field.name === 'downloadUrl'));
  const canDelete = Boolean(data.mutationFields[scopeMutation(names, 'delete', 'File')]);
  const hasDetails = selectExistingFields(data, scopeType(names, 'File'), ['versionHistory']).length > 0
    || Boolean(data.queryFields[scopeField(names, 'FileEvents')]);

  // Every page of the open bucket's files is loaded, so its count is exact;
  // the other buckets' counts stay unknown until they are opened.
  const view: StorageFeatureData = {
    buckets: buckets.map((bucket) => (bucket === active ? { ...bucket, objectCount: files.length } : bucket)),
    activeBucketKey: active.key,
    objects: files.map((file) => file.object)
  };

  return {
    resource: { status: 'ready', quality: 'authoritative', data: view },
    policy: {
      selectBucket: buckets.length > 1,
      navigate: false,
      createBucket: Boolean(createBucket),
      upload: canUpload,
      download: canDownload,
      deleteObject: canDelete,
      details: hasDetails
    },
    actions: {
      createBucket,
      selectBucket: buckets.length > 1
        ? ({ bucketKey }) => {
            if (!buckets.some((bucket) => bucket.key === bucketKey)) {
              throw new Error('The requested bucket is not visible to this session.');
            }
            onChange(bucketKey);
          }
        : undefined,
      upload: canUpload
        ? async ({ files: chosen, signal, onProgress, onStatus }) => {
            for (const file of chosen) await uploadFile(storage, active.key, file, { signal, onProgress, onStatus });
            onChange(active.key);
          }
        : undefined,
      details: hasDetails
        ? ({ objectKey, signal }) => readDetails(storage, known(objectKey).id, signal)
        : undefined,
      download: canDownload
        ? async ({ objectKey, versionId }) => {
            const file = known(objectKey);
            const rows = await storageRows(storage, 'file', ['id', 'downloadUrl'], { id: versionId ?? file.id });
            const url = asString(rows[0]?.downloadUrl);
            if (!url) throw new Error('This file has no download address for you yet.');
            globalThis.open?.(url, '_blank', 'noopener');
          }
        : undefined,
      deleteObject: canDelete
        ? async ({ objectKey }) => {
            const id = known(objectKey).id;
            if (fixedStorage(names)) {
              await storageClient(storage, 'deleteFile', scopeMutation(names, 'delete', 'File'))
                .file.delete({ where: { id }, select: { id: true } }).unwrap();
            } else {
              await executeConstructiveGraphQL(runtime, 'data',
                scopeMutationDocument(names, 'delete', 'File', scopeScalarFields(['clientMutationId'])),
                { input: { id } });
            }
            onChange(active.key);
          }
        : undefined
    }
  };
}
