import { describe, expect, it } from 'vitest';

import { resolveFilesTable, type FilesTableMeta } from '../file-storage';

const filesTable = (name: string, extra: { requiresOwnerId?: boolean; fields?: string[] } = {}): FilesTableMeta => ({
	name,
	fields: ['id', 'key', ...(extra.fields ?? [])].map((field) => ({ name: field })),
	storage: { upload: { requiresOwnerId: extra.requiresOwnerId ?? false } },
});
/** A platform table (a site's pages) says which key column marks the platform's own rows. */
const sitePages = { scope: { scope: 'database', keyColumn: 'databaseId' } };

/** Files tables with the bucket keys each one's buckets table holds. */
function stores(bucketKeys: Record<string, string[]>) {
	const filesTables = Object.keys(bucketKeys).map((name) => filesTable(name));
	return {
		filesTables,
		tables: [],
		holdsBucket: async (table: FilesTableMeta, key: string) => bucketKeys[table.name]!.includes(key),
	};
}

describe('resolveFilesTable', () => {
	it('finds the files table by the bucket when several exist and the binding names none', async () => {
		const resolution = await resolveFilesTable({ binding: { bucketKey: 'images' }, ...stores({ S1File: ['avatars'], S2File: ['images', 'attachments'], S3File: [], S4File: ['documents'] }) });

		expect(resolution).toMatchObject({ status: 'found', table: { name: 'S2File' } });
	});

	it('says what is missing when the bucket does not pick one files table', async () => {
		const input = stores({ S1File: ['images'], S2File: ['images'], S3File: [] });

		expect(await resolveFilesTable({ binding: { bucketKey: 'images' }, ...input })).toEqual({ status: 'unavailable', reason: '2 file stores have a bucket named “images”, and none is chosen.' });
		expect(await resolveFilesTable({ binding: { bucketKey: 'covers' }, ...input })).toEqual({ status: 'unavailable', reason: 'No file store has a bucket named “covers” that you can upload to.' });
	});

	it("doesn't pick a files table by its bucket when another table's bucket query failed", async () => {
		const { filesTables } = stores({ S1File: [], S2File: ['images'] });
		const holdsBucket = async (table: FilesTableMeta) => {
			if (table.name === 'S1File') throw new Error('connection reset');
			return true;
		};

		await expect(resolveFilesTable({ binding: { bucketKey: 'images' }, filesTables, tables: [], holdsBucket })).rejects.toThrow('connection reset');
	});

	it("doesn't put an unbound column into the platform's files table when it is the only one", async () => {
		const resolution = await resolveFilesTable({
			binding: {},
			filesTables: [filesTable('SiteFile', { fields: ['databaseId'] })],
			tables: [sitePages],
			holdsBucket: async () => true,
		});

		expect(resolution).toEqual({ status: 'unavailable', reason: 'No file store is available.' });
	});

	it("puts an unbound column into the app's own files table, not the platform's or an owner's", async () => {
		const resolution = await resolveFilesTable({
			binding: {},
			filesTables: [filesTable('S1File', { fields: ['databaseId'] }), filesTable('S2File'), filesTable('S3File', { requiresOwnerId: true, fields: ['ownerId'] })],
			tables: [sitePages],
			holdsBucket: async () => true,
		});

		expect(resolution).toMatchObject({ status: 'found', table: { name: 'S2File' } });
	});
});
