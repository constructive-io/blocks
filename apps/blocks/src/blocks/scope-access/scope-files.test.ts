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

type UploadResponse =
  | { ok: true; data: { uploadDataRoomFile: { uploadUrl: string; uploadHeaders: Record<string, string>; deduplicated: boolean } } }
  | { ok: false; errors: Array<{ message: string; extensions?: { code?: string; retryable?: boolean } }> };

function roomRuntime(calls: Call[], uploadResponse?: (attempt: number) => UploadResponse): ScopeRuntime {
  const identity = { kind: 'authenticated', cachePartition: 'session-1', subjectId: 'manager-1' } as const;
  const endpoint = { id: 'data-endpoint', kind: 'data', url: '/data/graphql' } as const;
  let uploadAttempts = 0;
  return {
    endpoints: { data: endpoint },
    session: { status: 'authenticated', identity },
    transportFor: () => ({
      scope: { endpoint, identity, getAccessToken: () => null },
      execute: async ({ document, variables }: Call) => {
        calls.push({ document, variables });
        if (document.includes('uploadDataRoomFile(')) {
          uploadAttempts += 1;
          if (uploadResponse) return uploadResponse(uploadAttempts);
          return { ok: true, data: { uploadDataRoomFile: { uploadUrl: 'https://s3.test/put', uploadHeaders: { 'x-amz-checksum-sha256': 'c' }, deduplicated: false } } };
        }
        const field = /\b(dataRoomBuckets|dataRoomFiles|dataRoomFileEvents)\(/u.exec(document)?.[1];
        return { ok: true, data: field ? { [field]: { nodes: ROOM_ROWS[field], pageInfo: { hasNextPage: false, endCursor: null } } } : {} };
      }
    }) as unknown as IdentityScopedConsoleTransport
  };
}

async function loadRoom(calls: Call[], uploadResponse?: (attempt: number) => UploadResponse, onChange: (bucketKey?: string) => void = () => {}) {
  return loadScopeFiles(roomRuntime(calls, uploadResponse), { data: ROOM }, { names: scopeNames('data_room'), entityId: 'room-1' }, undefined, onChange, new AbortController().signal);
}

function pdfFile(name = 'deck.pdf') {
  return Object.assign(new File(['%PDF'], name, { type: 'application/pdf' }), {
    arrayBuffer: async () => new TextEncoder().encode('%PDF').buffer
  });
}

function unreconciledResponse(): UploadResponse {
  return {
    ok: false,
    errors: [{
      message: 'Storage bucket "documents" is still provisioning.',
      extensions: { code: 'STORAGE_BUCKET_NOT_RECONCILED', retryable: true }
    }]
  };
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

  it('retries URL issuance on STORAGE_BUCKET_NOT_RECONCILED, reports preparing state, and sends one PUT', async () => {
    vi.useFakeTimers();
    const sent: string[] = [];
    class FakeSuccessXhr {
      upload = new EventTarget();
      status = 200;
      private events = new EventTarget();
      private url = '';
      open(_method: string, url: string) { this.url = url; }
      setRequestHeader() {}
      addEventListener(type: string, listener: EventListener) { this.events.addEventListener(type, listener); }
      send() {
        sent.push(this.url);
        this.events.dispatchEvent(new Event('load'));
      }
      abort() {}
    }
    vi.stubGlobal('XMLHttpRequest', FakeSuccessXhr);
    try {
      const calls: Call[] = [];
      const changed: Array<string | undefined> = [];
      const statuses: Array<'preparing' | 'uploading'> = [];
      let onFirstAttempt!: () => void;
      const firstAttempt = new Promise<void>((resolve) => { onFirstAttempt = resolve; });
      const view = await loadRoom(
        calls,
        (attempt) => {
          if (attempt === 1) onFirstAttempt();
          return attempt < 3
            ? unreconciledResponse()
            : { ok: true, data: { uploadDataRoomFile: { uploadUrl: 'https://s3.test/put-ready', uploadHeaders: {}, deduplicated: false } } };
        },
        (bucketKey) => changed.push(bucketKey)
      );

      const uploadPromise = view.actions!.upload!({
        bucketKey: 'documents',
        path: '',
        files: [pdfFile()],
        onStatus: (status) => statuses.push(status)
      });

      await firstAttempt;
      await vi.runAllTimersAsync();
      await uploadPromise;

      const uploadCalls = calls.filter((call) => call.document.includes('uploadDataRoomFile('));
      expect(uploadCalls).toHaveLength(3);
      expect(sent).toEqual(['https://s3.test/put-ready']);
      expect(statuses).toEqual(['preparing', 'uploading']);
      expect(changed).toEqual(['documents']);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('surfaces terminal GraphQL errors on HTTP 200 promptly without retrying', async () => {
    const sent: string[] = [];
    class FakeXhr {
      upload = new EventTarget();
      status = 200;
      open(_method: string, url: string) { sent.push(url); }
      setRequestHeader() {}
      addEventListener() {}
      send() {}
      abort() {}
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    try {
      for (const [code, message] of [
        ['BUCKET_NOT_FOUND', 'Bucket "documents" does not exist.'],
        ['FORBIDDEN', 'Not authorized to upload to this data room.']
      ] as const) {
        const calls: Call[] = [];
        const statuses: Array<'preparing' | 'uploading'> = [];
        const view = await loadRoom(calls, () => ({
          ok: false,
          errors: [{ message, extensions: { code } }]
        }));

        await expect(
          view.actions!.upload!({
            bucketKey: 'documents',
            path: '',
            files: [pdfFile()],
            onStatus: (status) => statuses.push(status)
          })
        ).rejects.toThrow(message);

        expect(calls.filter((call) => call.document.includes('uploadDataRoomFile('))).toHaveLength(1);
        expect(statuses).toEqual([]);
        expect(sent).toEqual([]);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('stops retrying after the bounded window when provisioning never completes', async () => {
    vi.useFakeTimers();
    const sent: string[] = [];
    class FakeXhr {
      upload = new EventTarget();
      status = 200;
      open(_method: string, url: string) { sent.push(url); }
      setRequestHeader() {}
      addEventListener() {}
      send() {}
      abort() {}
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    try {
      const calls: Call[] = [];
      let onFirstAttempt!: () => void;
      const firstAttempt = new Promise<void>((resolve) => { onFirstAttempt = resolve; });
      const view = await loadRoom(calls, (attempt) => {
        if (attempt === 1) onFirstAttempt();
        return unreconciledResponse();
      });

      const uploadPromise = view.actions!.upload!({
        bucketKey: 'documents',
        path: '',
        files: [pdfFile()]
      });
      const rejection = expect(uploadPromise).rejects.toThrow('still provisioning');

      await firstAttempt;
      await vi.runAllTimersAsync();
      await rejection;

      const uploadCalls = calls.filter((call) => call.document.includes('uploadDataRoomFile('));
      expect(uploadCalls.length).toBeGreaterThan(1);
      expect(uploadCalls.length).toBeLessThanOrEqual(15);
      expect(sent).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('cancels promptly when aborted while waiting for bucket reconciliation', async () => {
    vi.useFakeTimers();
    try {
      const calls: Call[] = [];
      const controller = new AbortController();
      let onFirstAttempt!: () => void;
      const firstAttempt = new Promise<void>((resolve) => { onFirstAttempt = resolve; });
      const view = await loadRoom(calls, (attempt) => {
        if (attempt === 1) onFirstAttempt();
        return unreconciledResponse();
      });

      const uploadPromise = view.actions!.upload!({
        bucketKey: 'documents',
        path: '',
        files: [pdfFile()],
        signal: controller.signal
      });
      const rejection = expect(uploadPromise).rejects.toMatchObject({ name: 'AbortError' });

      await firstAttempt;
      controller.abort();
      await rejection;

      expect(calls.filter((call) => call.document.includes('uploadDataRoomFile('))).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
