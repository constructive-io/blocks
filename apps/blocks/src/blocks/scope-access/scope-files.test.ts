import { describe, expect, it, vi } from 'vitest';

import type { IdentityScopedConsoleTransport } from '../console-runtime';
import type {
  ConstructiveSchemaSnapshot,
  ConstructiveSchemaType
} from '../console-kit/constructive/constructive-graphql';
import type { ScopeRuntime } from './scope-runtime';
import { loadScopeFiles } from './scope-files';
import { scopeNames } from './scope-names';

type Call = Readonly<{ document: string; variables?: Record<string, unknown> }>;

const objectType = (name: string, fields: readonly string[]): ConstructiveSchemaType => ({
  kind: 'OBJECT',
  name,
  fields: fields.map((field) => ({ name: field, args: [], type: { kind: 'OBJECT', name: 'String' } })),
  inputFields: []
});

const inputType = (name: string, fields: readonly string[]): ConstructiveSchemaType => ({
  kind: 'INPUT_OBJECT',
  name,
  fields: [],
  inputFields: fields.map((field) => ({ name: field, type: { kind: 'INPUT_OBJECT', name: `${name}Field` } }))
});

// A custom entity type's storage: buckets and files, and a bucket create, but no bucket yet.
const DATA: ConstructiveSchemaSnapshot = {
  endpointKind: 'data',
  endpointId: 'data-endpoint',
  queryFields: {
    propertiesBuckets: { name: 'propertiesBuckets', args: [], type: { kind: 'OBJECT', name: 'PropertiesBucketConnection' } },
    propertiesFiles: { name: 'propertiesFiles', args: [], type: { kind: 'OBJECT', name: 'PropertiesFileConnection' } }
  },
  mutationFields: {
    createPropertiesBucket: {
      name: 'createPropertiesBucket',
      args: [{ name: 'input', type: { kind: 'NON_NULL', ofType: { kind: 'INPUT_OBJECT', name: 'CreatePropertiesBucketInput' } } }],
      type: { kind: 'OBJECT', name: 'Payload' }
    }
  },
  types: Object.fromEntries([
    objectType('PropertiesBucket', ['id', 'key', 'isPublic']),
    inputType('CreatePropertiesBucketInput', ['propertiesBucket']),
    inputType('CreatePropertiesBucketInputField', ['key', 'ownerId', 'actorId', 'type', 'isPublic'])
  ].map((type) => [type.name, type]))
};

function runtime(calls: Call[]): ScopeRuntime {
  const identity = { kind: 'authenticated', cachePartition: 'session-1', subjectId: 'manager-1' } as const;
  const endpoint = { id: 'data-endpoint', kind: 'data', url: '/data/graphql' } as const;
  return {
    endpoints: { data: endpoint },
    session: { status: 'authenticated', identity },
    transportFor: () => ({
      scope: { endpoint, identity, getAccessToken: () => null },
      execute: async ({ document, variables }: Call) => {
        calls.push({ document, variables });
        const field = /\b(propertiesBuckets|propertiesFiles)\(/u.exec(document)?.[1];
        return { ok: true, data: field ? { [field]: { nodes: [] } } : {} };
      }
    }) as unknown as IdentityScopedConsoleTransport
  };
}

describe('scope files', () => {
  it("offers the scope's bucket create when an entity has no bucket, as its user", async () => {
    const calls: Call[] = [];
    const changes: Array<string | undefined> = [];
    const view = await loadScopeFiles(
      runtime(calls),
      { data: DATA },
      { names: scopeNames('properties'), entityId: 'property-1' },
      undefined,
      (key) => changes.push(key),
      new AbortController().signal
    );

    expect(view.resource).toMatchObject({ status: 'ready', data: { buckets: [], objects: [] } });
    expect(view.policy?.createBucket).toBe(true);

    calls.length = 0;
    await view.actions?.createBucket?.({ name: 'inspections', access: 'private' });
    expect(calls[0]?.document).toContain('createPropertiesBucket(input: $input)');
    expect(calls[0]?.variables).toEqual({
      input: { propertiesBucket: { key: 'inspections', ownerId: 'property-1', actorId: 'manager-1', type: 'PRIVATE', isPublic: false } }
    });
    // The panel reloads on the new bucket.
    expect(changes).toEqual(['inspections']);

    calls.length = 0;
    await view.actions?.createBucket?.({ name: 'brochures', access: 'public' });
    expect(calls[0]?.variables).toEqual({
      input: { propertiesBucket: { key: 'brochures', ownerId: 'property-1', actorId: 'manager-1', type: 'PUBLIC', isPublic: true } }
    });
    expect(changes).toEqual(['inspections', 'brochures']);
  });
});

// A data room's storage with versioning and the audit log, and one file in one bucket.
const ROOM: ConstructiveSchemaSnapshot = {
  endpointKind: 'data',
  endpointId: 'data-endpoint',
  queryFields: Object.fromEntries(['dataRoomBuckets', 'dataRoomFiles', 'dataRoomFileEvents'].map((name) => [
    name,
    { name, args: [], type: { kind: 'OBJECT', name: `${name}Connection` } }
  ])),
  mutationFields: {
    uploadDataRoomFile: { name: 'uploadDataRoomFile', args: [], type: { kind: 'OBJECT', name: 'UploadDataRoomFilePayload' } }
  },
  types: Object.fromEntries([
    objectType('DataRoomBucket', ['id', 'key', 'isPublic']),
    objectType('DataRoomFile', ['id', 'key', 'filename', 'mimeType', 'size', 'status', 'createdAt', 'updatedAt', 'isLatest', 'downloadUrl', 'versionHistory']),
    objectType('DataRoomFileEvent', ['id', 'fileId', 'actorId', 'eventType', 'createdAt'])
  ].map((type) => [type.name, type]))
};

const ROOM_ROWS: Readonly<Record<string, readonly Record<string, unknown>[]>> = {
  dataRoomBuckets: [{ id: 'bucket-1', key: 'documents', isPublic: false }],
  dataRoomFiles: [{
    id: 'file-2', key: 'k-2', filename: 'terms.pdf', mimeType: 'application/pdf', size: 2048, status: 'uploaded', isLatest: true,
    downloadUrl: 'https://files.test/file-2',
    versionHistory: { nodes: [
      { id: 'file-1', filename: 'terms.pdf', size: 1536, createdAt: '2026-11-27T10:00:00Z', isLatest: false },
      { id: 'file-2', filename: 'terms.pdf', size: 2048, createdAt: '2026-11-28T10:00:00Z', isLatest: true }
    ] }
  }],
  dataRoomFileEvents: [
    { id: 'event-1', fileId: 'file-2', actorId: 'investor-1', eventType: 'upload', createdAt: '2026-11-27T10:00:00Z' },
    { id: 'event-2', fileId: 'file-2', actorId: 'manager-1', eventType: 'version_created', createdAt: '2026-11-28T10:00:00Z' }
  ]
};

function roomRuntime(calls: Call[]): ScopeRuntime {
  const identity = { kind: 'authenticated', cachePartition: 'session-1', subjectId: 'manager-1' } as const;
  const endpoint = { id: 'data-endpoint', kind: 'data', url: '/data/graphql' } as const;
  return {
    endpoints: { data: endpoint },
    session: { status: 'authenticated', identity },
    transportFor: () => ({
      scope: { endpoint, identity, getAccessToken: () => null },
      execute: async ({ document, variables }: Call) => {
        calls.push({ document, variables });
        if (document.includes('uploadDataRoomFile(')) {
          return { ok: true, data: { uploadDataRoomFile: { uploadUrl: 'https://s3.test/put', uploadHeaders: { 'x-amz-checksum-sha256': 'c' }, deduplicated: false } } };
        }
        const field = /\b(dataRoomBuckets|dataRoomFiles|dataRoomFileEvents)\(/u.exec(document)?.[1];
        return { ok: true, data: field ? { [field]: { nodes: ROOM_ROWS[field], pageInfo: { hasNextPage: false, endCursor: null } } } : {} };
      }
    }) as unknown as IdentityScopedConsoleTransport
  };
}

async function loadRoom(calls: Call[]) {
  return loadScopeFiles(roomRuntime(calls), { data: ROOM }, { names: scopeNames('data_room'), entityId: 'room-1' }, undefined, () => {}, new AbortController().signal);
}

describe('data room files', () => {
  it("reads a file's versions newest first and its history in words, naming only the signed-in user", async () => {
    const calls: Call[] = [];
    const view = await loadRoom(calls);
    expect(view.policy?.details).toBe(true);

    const details = await view.actions!.details!({ bucketKey: 'documents', objectKey: 'k-2' });
    expect(details.versions).toEqual([
      { id: 'file-2', name: 'terms.pdf', sizeLabel: '2.0 KB', createdAt: '2026-11-28T10:00:00Z', current: true },
      { id: 'file-1', name: 'terms.pdf', sizeLabel: '1.5 KB', createdAt: '2026-11-27T10:00:00Z', current: false }
    ]);
    expect(details.events).toEqual([
      { id: 'event-2', action: 'New version', at: '2026-11-28T10:00:00Z', actor: 'You' },
      { id: 'event-1', action: 'Uploaded', at: '2026-11-27T10:00:00Z' }
    ]);
    const events = calls.find((call) => call.document.includes('dataRoomFileEvents('));
    expect(events?.document).toContain('where: $where');
    expect(events?.variables?.where).toEqual({ fileId: { equalTo: 'file-2' } });
  });

  it('sends the bytes with progress and stops the PUT on cancel', async () => {
    const sent: { url: string; headers: Record<string, string>; aborted: boolean }[] = [];
    let started!: () => void;
    const uploadStarted = new Promise<void>((resolve) => { started = resolve; });
    class FakeXhr {
      upload = new EventTarget();
      status = 0;
      private events = new EventTarget();
      private request = { url: '', headers: {} as Record<string, string>, aborted: false };
      open(_method: string, url: string) { this.request.url = url; }
      setRequestHeader(name: string, value: string) { this.request.headers[name] = value; }
      addEventListener(type: string, listener: EventListener) { this.events.addEventListener(type, listener); }
      send() {
        sent.push(this.request);
        this.upload.dispatchEvent(Object.assign(new Event('progress'), { lengthComputable: true, loaded: 1, total: 4 }));
        started();
      }
      abort() {
        this.request.aborted = true;
        this.events.dispatchEvent(new Event('abort'));
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    try {
      const calls: Call[] = [];
      const view = await loadRoom(calls);
      const controller = new AbortController();
      const progress: number[] = [];
      // jsdom's File cannot read its bytes, which the upload hashes.
      const file = Object.assign(new File(['%PDF'], 'deck.pdf', { type: 'application/pdf' }), {
        arrayBuffer: async () => new TextEncoder().encode('%PDF').buffer
      });
      const done = view.actions!.upload!({
        bucketKey: 'documents', path: '', files: [file],
        signal: controller.signal, onProgress: (percent) => progress.push(percent)
      });
      await Promise.race([uploadStarted, done]);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ url: 'https://s3.test/put', headers: { 'x-amz-checksum-sha256': 'c' } });
      expect(progress).toEqual([25]);

      controller.abort();
      await expect(done).rejects.toMatchObject({ name: 'AbortError' });
      expect(sent[0]!.aborted).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
