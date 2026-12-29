/* @vitest-environment jsdom */
//
// Uploads a host starts outside a cell, over the captured torture schema with the
// storage service's upload protocol played by the fake of the upload tests:
// `uploadToFilesTable` puts a file into a files table through the model.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';
import { createSheetsContainerHarness } from '../../containers/binding-harness';
import type { SheetsStorageTransport } from '../../context/sheets-context';
import type { SheetsExecuteFn } from '../../context/sheets-execute';
import { unfinishedUploadOf } from '../../context/sheets-upload-presigned';
import { uploadToFilesTable } from '../upload-to-files-table';
import { createUploadBackends, type UploadBackends, type UploadBackendsOptions } from './upload-backends';

function png(name: string, bytes = 'png-bytes'): File {
	return new File([bytes], name, { type: 'image/png' });
}

/** A progress listener sends the PUT through XMLHttpRequest, which the fake plays. */
const viaXhr = { onProgress: () => {} };
const adapter = createPostGraphileAdapter();

let backends: UploadBackends;

function mountBackends(options: UploadBackendsOptions = {}): UploadBackends {
	backends = createUploadBackends(options);
	vi.stubGlobal('XMLHttpRequest', (backends as UploadBackends & { FakeXhr: unknown }).FakeXhr);
	return backends;
}

/** A storage transport whose own object keys the catalog cache, so each case starts fresh. */
function storageOf(execute: SheetsExecuteFn = backends.storage.execute): SheetsStorageTransport {
	return { endpoint: 'https://storage.test/graphql', execute };
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('uploadToFilesTable', () => {
	it('lets a host upload using the harness-bound adapter and storage executor', async () => {
		mountBackends();
		const harness = createSheetsContainerHarness({
			adapter,
			endpoint: 'https://data.test/graphql',
			auth: { mode: 'embedded', getToken: () => null },
			storage: storageOf(),
		});
		const result = await harness.uploadToFilesTable({
			filesTable: 'AppFile',
			file: png('bound.png'),
			...viaXhr,
		});
		expect(result).toMatchObject({ fileId: expect.any(String), deduplicated: false });
	});

	it('uploads through the mutation the storage service names, PUTs with its headers, and returns the stored file', async () => {
		mountBackends();
		const progress = vi.fn();

		const uploaded = await uploadToFilesTable({
			adapter,
			storage: storageOf(),
			filesTable: 'AppFile',
			file: png('logo.png'),
			bucketKey: 'public',
			ownerId: 'not-taken-by-this-mutation',
			onProgress: progress,
		});

		const [input] = backends.uploadInputs;
		expect(input).toMatchObject({ bucketKey: 'public', contentType: 'image/png', size: 9, filename: 'logo.png' });
		expect(input).not.toHaveProperty('isPublic');
		expect(input).not.toHaveProperty('ownerId');
		const [payload] = backends.uploadPayloads as Array<{ fileId: string; uploadHeaders: Record<string, string>; file: unknown }>;
		expect(backends.puts).toHaveLength(1);
		expect(backends.puts[0]!.headers).toStrictEqual(payload!.uploadHeaders);
		expect(uploaded).toStrictEqual({ fileId: payload!.fileId, file: payload!.file, deduplicated: false });
		expect(progress).toHaveBeenLastCalledWith(expect.objectContaining({ percentage: 100 }));
	});

	it('sends no bytes the storage service already holds and returns the existing file', async () => {
		mountBackends();
		const storage = storageOf();
		const first = await uploadToFilesTable({ adapter, storage, filesTable: 'AppFile', file: png('a.png', 'same'), ...viaXhr });
		backends.confirm(first.fileId);

		const second = await uploadToFilesTable({ adapter, storage, filesTable: 'AppFile', file: png('b.png', 'same'), ...viaXhr });

		expect(backends.puts).toHaveLength(1);
		expect(second).toMatchObject({ fileId: first.fileId, deduplicated: true });
	});

	it('sends the owner a files table requires, and refuses before any request without one', async () => {
		const owners: unknown[] = [];
		mountBackends({ owners });
		const storage = storageOf();

		await expect(uploadToFilesTable({ adapter, storage, filesTable: 'AppFile', file: png('a.png') })).rejects.toThrow('need an owner');
		expect(backends.uploadInputs).toHaveLength(0);

		const uploaded = await uploadToFilesTable({ adapter, storage, filesTable: 'AppFile', file: png('a.png'), ownerId: 'owner-1', ...viaXhr });
		expect(owners).toEqual(['owner-1']);
		expect(uploaded.deduplicated).toBe(false);
	});

	it('names a table that is not a files table of the storage service', async () => {
		mountBackends();

		await expect(uploadToFilesTable({ adapter, storage: storageOf(), filesTable: 'DomainKind', file: png('a.png') })).rejects.toThrow(
			'"DomainKind" is not a files table of this storage service.',
		);
		expect(backends.uploadInputs).toHaveLength(0);
	});

	it('rejects a refused PUT with the file row it left, and deletes nothing', async () => {
		mountBackends({ put: () => ({ status: 403, body: 'denied' }) });

		const error = await uploadToFilesTable({ adapter, storage: storageOf(), filesTable: 'AppFile', file: png('a.png'), ...viaXhr }).catch((reason: unknown) => reason);

		expect(error).toMatchObject({ message: expect.stringContaining('Upload failed: 403') });
		expect(unfinishedUploadOf(error)).toEqual({
			fileId: (backends.uploadPayloads[0] as { fileId: string }).fileId,
			filesType: 'AppFile',
			filesTableKey: expect.stringContaining('AppFile'),
		});
		expect(backends.storage.mutations).toEqual([]);
	});

	it('rejects an answer without an upload URL, naming the file row the server created, and deletes nothing', async () => {
		mountBackends();
		const withoutUrl: SheetsExecuteFn = (async (document: unknown, variables?: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
			const data = await backends.storage.execute<Record<string, Record<string, unknown>>>(document, variables, options);
			return /\buploadAppFile\s*\(/.test(String(document)) ? { uploadAppFile: { ...data.uploadAppFile, uploadUrl: null } } : data;
		}) as SheetsExecuteFn;

		const error = await uploadToFilesTable({ adapter, storage: storageOf(withoutUrl), filesTable: 'AppFile', file: png('a.png'), ...viaXhr }).catch((reason: unknown) => reason);

		expect(error).toMatchObject({ message: expect.stringContaining('no uploadUrl') });
		expect(unfinishedUploadOf(error)).toMatchObject({ fileId: (backends.uploadPayloads[0] as { fileId: string }).fileId, filesType: 'AppFile' });
		expect(backends.puts).toHaveLength(0);
		expect(backends.storage.mutations).toEqual([]);
	});
});
