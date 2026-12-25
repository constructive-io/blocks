import { describe, expect, it, vi } from 'vitest';

import { runImport } from '../run-import';

const describeError = String;

describe('runImport', () => {
	it('reports zero progress and does not write an empty import', async () => {
		const create = vi.fn();
		const bulkCreate = vi.fn();
		const onProgress = vi.fn();
		expect(await runImport([], create, { bulkCreate, describeError, onProgress })).toEqual({
			created: 0, updated: 0, skipped: 0, failures: [], notSent: [], stopReason: null,
		});
		expect(onProgress).toHaveBeenCalledExactlyOnceWith({ done: 0, total: 0, created: 0, updated: 0, skipped: 0, failed: 0 });
		expect(create).not.toHaveBeenCalled();
		expect(bulkCreate).not.toHaveBeenCalled();
	});

	it('counts a bulk batch already sent when cancelled and reports the exact unsent file rows', async () => {
		const controller = new AbortController();
		const rows = [2, 4, 7, 8, 11].map((row) => ({ row, values: { name: `Record ${row}` } }));
		const create = vi.fn();
		const bulkCreate = vi.fn(async () => {
			controller.abort();
			return { affectedCount: 2 };
		});
		const result = await runImport(rows, create, { bulkCreate, batchRows: 2, signal: controller.signal, describeError });
		expect(bulkCreate).toHaveBeenCalledExactlyOnceWith([rows[0]!.values, rows[1]!.values], { duplicateMode: 'fail' });
		expect(create).not.toHaveBeenCalled();
		expect(result).toMatchObject({ created: 2, notSent: [7, 8, 11], failures: [], stopReason: null });
	});

	it('does not retry an unconfirmed bulk write and stops before sending the next batch', async () => {
		const rows = [2, 4, 7].map((row) => ({ row, values: { name: `Record ${row}` } }));
		const create = vi.fn();
		const bulkCreate = vi.fn().mockRejectedValue(Object.assign(new Error('Write timed out'), { code: 'ETIMEDOUT' }));
		const result = await runImport(rows, create, { bulkCreate, batchRows: 2, describeError });
		expect(bulkCreate).toHaveBeenCalledTimes(1);
		expect(create).not.toHaveBeenCalled();
		expect(result.failures.map((failure) => failure.row)).toEqual([2, 4]);
		expect(result.stopReason).toContain('did not confirm');
		expect(result.notSent).toEqual([7]);
	});

	it('skips only unique conflicts during one-row fallback', async () => {
		const rows = [3, 5, 8].map((row) => ({ row, values: { row } }));
		const create = vi.fn()
			.mockResolvedValueOnce(null)
			.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' }))
			.mockRejectedValueOnce(new Error('Invalid value'));
		const result = await runImport(rows, create, { duplicateMode: 'skip', describeError });
		expect(create).toHaveBeenCalledTimes(3);
		expect(result).toMatchObject({ created: 1, skipped: 1, updated: 0, notSent: [], stopReason: null });
		expect(result.failures).toEqual([{ row: 8, column: '', columnIndex: null, reason: 'Error: Invalid value' }]);
	});
});
