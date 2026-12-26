/* @vitest-environment node */
import { buildSchema, graphql } from 'graphql';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SheetsExecuteFn } from './sheets-execute';
import {
	__resetUploadCapabilityCache,
	discoverSoleUploadCapability,
	discoverUploadCapability,
	fetchDownloadUrl,
	presignedPut,
	sha256HexFromBuffer,
	STORAGE_UPLOAD_BLOCKED_MESSAGE,
} from './sheets-upload-presigned';

const PAYLOAD = 'type UploadPayload { uploadUrl: String fileId: UUID key: String deduplicated: Boolean file: JSON uploadHeaders: JSON expiresAt: String }';
/** The database plane: no `bucketKey`, a `databaseId`. */
const DATABASE_PLANE = `
	input UploadFileInput { isPublic: Boolean databaseId: UUID contentHash: String! contentType: String! size: Int! filename: String }
`;
const APP_PLANE = `
	input UploadAppFileInput { bucketKey: String isPublic: Boolean contentHash: String! contentType: String! size: Int! filename: String }
`;

function introspection(mutations: string, inputs: string) {
	const schema = buildSchema(`
		scalar JSON
		scalar UUID
		type AppFile { id: UUID! downloadUrl: String }
		type Query { appFile(id: UUID!): AppFile }
		${PAYLOAD}
		${inputs}
		type Mutation { ${mutations} }
	`);
	return schema;
}

const BOTH_PLANES = introspection(
	'uploadFile(input: UploadFileInput!): UploadPayload uploadAppFile(input: UploadAppFileInput!): UploadPayload',
	DATABASE_PLANE + APP_PLANE,
);
const DATABASE_ONLY = introspection('uploadFile(input: UploadFileInput!): UploadPayload', DATABASE_PLANE);

/** An executor that answers introspection with `schema` and everything else with `answer`. */
function executor(schema: ReturnType<typeof introspection>, answer: (document: string, variables?: Record<string, unknown>) => unknown = () => ({})) {
	return vi.fn(async (document: unknown, variables?: Record<string, unknown>) => {
		const source = String(document);
		if (!source.includes('__schema') && !source.includes('__type')) return answer(source, variables);
		const { data, errors } = await graphql({ schema, source, variableValues: variables });
		if (errors?.length) throw errors[0];
		return data;
	});
}

const asExecute = (fn: ReturnType<typeof executor>) => fn as unknown as SheetsExecuteFn;


afterEach(() => {
	__resetUploadCapabilityCache();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('discoverUploadCapability', () => {
	it('picks uploadAppFile and caches the discovery per endpoint', async () => {
		const execute = executor(BOTH_PLANES);
		const first = await discoverUploadCapability('https://storage.test/graphql', asExecute(execute));
		const second = await discoverUploadCapability('https://storage.test/graphql', asExecute(execute));

		expect(first.uploadFieldName).toBe('uploadAppFile');
		expect(first.inputTypeName).toBe('UploadAppFileInput');
		expect(first.hasFileProjection).toBe(true);
		expect(first.download).toMatchObject({ fileByIdField: 'appFile', fileByIdArgName: 'id' });
		expect(second).toBe(first);
		expect(execute.mock.calls.filter(([document]) => String(document).includes('__schema'))).toHaveLength(1);
	});

	it('skips an earlier mutation that cannot accept the bucket key', async () => {
		const execute = executor(introspection(
			'uploadFile(input: UploadFileInput!): UploadPayload uploadBucketFile(input: UploadAppFileInput!): UploadPayload',
			DATABASE_PLANE + APP_PLANE,
		));

		await expect(discoverUploadCapability('https://storage.test/graphql', asExecute(execute))).resolves.toMatchObject({
			uploadFieldName: 'uploadBucketFile',
		});
	});

	it('requires a bucket key input for unnamed discovery without storage metadata', async () => {
		const execute = executor(DATABASE_ONLY);

		await expect(discoverUploadCapability('https://storage.test/graphql', asExecute(execute))).rejects.toThrow(
			'Uploads are not enabled for this endpoint.',
		);
	});

	it('finds a named op of any shape, and the grid takes a sole op without bucketKey', async () => {
		const execute = executor(DATABASE_ONLY);

		await expect(discoverUploadCapability('https://storage.test/graphql', asExecute(execute), 'uploadFile')).resolves.toMatchObject({
			uploadFieldName: 'uploadFile',
		});
		await expect(discoverSoleUploadCapability({ endpoint: 'https://storage.test/graphql', execute: asExecute(execute) })).resolves.toMatchObject({
			uploadFieldName: 'uploadFile',
		});
	});
});

describe('fetchDownloadUrl', () => {
	it('reads the URL through the by-id accessor, or the filtered connection', async () => {
		const byId = vi.fn(async () => ({ appFile: { id: 'file-1', downloadUrl: 'https://cdn.test/a.png' } }));
		await expect(
			fetchDownloadUrl(byId as unknown as SheetsExecuteFn, { fileByIdField: 'appFile', fileByIdArgName: 'id', fileTypeName: 'AppFile', idScalarName: 'UUID' }, 'file-1'),
		).resolves.toBe('https://cdn.test/a.png');
		expect(String((byId.mock.calls[0] as unknown[])[0])).toContain('appFile(id: $id)');
		expect((byId.mock.calls[0] as unknown[])[1]).toStrictEqual({ id: 'file-1' });

		const connection = vi.fn(async () => ({ appFiles: { nodes: [{ downloadUrl: 'https://cdn.test/b.png' }] } }));
		await expect(
			fetchDownloadUrl(
				connection as unknown as SheetsExecuteFn,
				{
					fileByIdField: 'appFiles',
					fileByIdArgName: 'connection',
					fileTypeName: 'AppFile',
					idScalarName: 'UUID',
					connectionFilterArgName: 'where',
					connectionIdField: 'id',
					connectionIdOperator: 'equalTo',
					connectionNodesField: 'nodes',
					connectionHasFirst: true,
				},
				'file-1',
			),
		).resolves.toBe('https://cdn.test/b.png');
		expect(String((connection.mock.calls[0] as unknown[])[0])).toContain('appFiles(where: { id: { equalTo: $id } }, first: 1)');
	});

	it('throws the earlier message when the file has no URL', async () => {
		const execute = vi.fn(async () => ({ appFile: { id: 'file-1', downloadUrl: null } }));

		await expect(
			fetchDownloadUrl(execute as unknown as SheetsExecuteFn, { fileByIdField: 'appFile', fileByIdArgName: 'id', fileTypeName: 'AppFile' }, 'file-1'),
		).rejects.toThrow('Upload succeeded but no downloadUrl was returned for the file.');
	});
});

describe('presignedPut', () => {
	it('PUTs the buffer with only the Content-Type header, and nothing else in the request', async () => {
		const put = vi.fn(async () => new Response(null, { status: 200 }));
		vi.stubGlobal('fetch', put);
		const buffer = new TextEncoder().encode('png').buffer as ArrayBuffer;
		const onProgress = vi.fn();

		await presignedPut('https://s3.test/put?sig=1', buffer, 'image/png', onProgress);

		expect(put.mock.calls).toStrictEqual([['https://s3.test/put?sig=1', { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: buffer }]]);
		expect(onProgress).toHaveBeenLastCalledWith({ loaded: 3, total: 3, percentage: 100 });
	});

	it('rejects a refused PUT with its status and body, and an unreachable store with the CORS message', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => new Response('denied', { status: 403, statusText: 'Forbidden' })));
		await expect(presignedPut('https://s3.test/put', new ArrayBuffer(1), 'image/png')).rejects.toThrow('Upload failed: 403 Forbidden — denied');

		vi.stubGlobal('fetch', vi.fn(async () => {
			throw new TypeError('Failed to fetch');
		}));
		await expect(presignedPut('https://s3.test/put', new ArrayBuffer(1), 'image/png')).rejects.toMatchObject({
			code: 'STORAGE_UPLOAD_BLOCKED',
			message: STORAGE_UPLOAD_BLOCKED_MESSAGE,
		});
	});
});

describe('sha256HexFromBuffer', () => {
	it('returns the lowercase 64-character hex digest', async () => {
		const buffer = new TextEncoder().encode('abc').buffer as ArrayBuffer;

		await expect(sha256HexFromBuffer(buffer)).resolves.toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
	});

	it('refuses to hash without Web Crypto', async () => {
		vi.stubGlobal('crypto', {});

		await expect(sha256HexFromBuffer(new ArrayBuffer(1))).rejects.toThrow('Web Crypto');
	});
});
