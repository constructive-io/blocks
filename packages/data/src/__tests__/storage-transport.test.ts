import { describe, expect, it, vi } from 'vitest';

import { transferStorageFile, type StorageUploadPayload, type StorageTransferStatus } from '../storage-transport';

function makeFile(name = 'report.pdf'): File {
	return Object.assign(new File(['%PDF'], name, { type: 'application/pdf' }), {
		arrayBuffer: async () => new TextEncoder().encode('%PDF').buffer,
	});
}

function makePayload(): StorageUploadPayload {
	return {
		fileId: 'file-1',
		key: 'k-1',
		uploadUrl: 'https://s3.test/put',
		uploadHeaders: { 'x-amz-checksum-sha256': 'abc' },
		deduplicated: false,
		expiresAt: null,
		file: {
			id: 'file-1',
			key: 'k-1',
			mime: 'application/pdf',
			size: 4,
			filename: 'report.pdf',
		},
	};
}

function bucketNotReconciledError(): Error & { extensions: { code: string; retryable: boolean } } {
	return Object.assign(new Error('Bucket is still provisioning.'), {
		extensions: { code: 'STORAGE_BUCKET_NOT_RECONCILED', retryable: true },
	});
}

describe('transferStorageFile bucket reconciliation retry', () => {
	it('retries URL issuance on STORAGE_BUCKET_NOT_RECONCILED, transitions status, and sends one PUT', async () => {
		vi.useFakeTimers();
		try {
			let attempts = 0;
			const putUrls: string[] = [];
			const statuses: StorageTransferStatus[] = [];
			let onFirstAttempt!: () => void;
			const firstAttempt = new Promise<void>((resolve) => { onFirstAttempt = resolve; });

			const promise = transferStorageFile(
				makeFile(),
				{
					request: async () => {
						attempts += 1;
						if (attempts === 1) onFirstAttempt();
						if (attempts < 3) throw bucketNotReconciledError();
						return makePayload();
					},
					put: async (url) => {
						putUrls.push(url);
						return { status: 200, body: '' };
					},
				},
				{ onStatus: (status) => statuses.push(status) },
			);

			await firstAttempt;
			await vi.runAllTimersAsync();
			const payload = await promise;
			expect(payload.fileId).toBe('file-1');
			expect(attempts).toBe(3);
			expect(putUrls).toEqual(['https://s3.test/put']);
			expect(statuses).toEqual(['preparing', 'uploading']);
		} finally {
			vi.useRealTimers();
		}
	});

	it('fails promptly without retry on terminal errors', async () => {
		let attempts = 0;
		const statuses: StorageTransferStatus[] = [];
		const put = vi.fn();

		await expect(
			transferStorageFile(
				makeFile(),
				{
					request: async () => {
						attempts += 1;
						throw Object.assign(new Error('Bucket not found.'), {
							extensions: { code: 'BUCKET_NOT_FOUND' },
						});
					},
					put,
				},
				{ onStatus: (status) => statuses.push(status) },
			),
		).rejects.toThrow('Bucket not found.');

		expect(attempts).toBe(1);
		expect(put).not.toHaveBeenCalled();
		expect(statuses).toEqual([]);
	});

	it('cancels promptly when aborted while waiting for reconciliation', async () => {
		vi.useFakeTimers();
		try {
			const controller = new AbortController();
			const put = vi.fn();
			const promise = transferStorageFile(
				makeFile(),
				{
					request: async () => {
						throw bucketNotReconciledError();
					},
					put,
				},
				{ signal: controller.signal },
			);
			const rejection = expect(promise).rejects.toMatchObject({ name: 'AbortError' });

			await vi.advanceTimersByTimeAsync(50);
			controller.abort();
			await rejection;
			expect(put).not.toHaveBeenCalled();
		} finally {
			vi.useRealTimers();
		}
	});
});
