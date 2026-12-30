import type { StorageResolvedImage, StorageTransport } from '@constructive-io/data';
import { describe, expect, it, vi } from 'vitest';
import { createConstructiveMarkdownImageAdapter } from '../markdown-image-adapter';

function createMockTransport(overrides: Partial<StorageTransport> = {}): StorageTransport {
	return {
		listBuckets: vi.fn(async () => []),
		listObjects: vi.fn(async () => []),
		getDownloadUrl: vi.fn(async (fileId: string) => `https://storage.example/dl/${fileId}`),
		getImageUrls: vi.fn(async (fileIds: readonly string[]) => new Map(fileIds.map((id) => [id, `https://storage.example/img/${id}`]))),
		getImageVariants: vi.fn(
			async (fileIds: readonly string[]) =>
				new Map<string, StorageResolvedImage>(
					fileIds.map((id) => [
						id,
						{
							src: `https://storage.example/${id}-orig.webp`,
							variants: [
								{ url: `https://storage.example/${id}-400.webp`, width: 400 },
								{ url: `https://storage.example/${id}-800.webp`, width: 800 },
							],
						},
					]),
				),
		),
		uploadObject: vi.fn(async ({ file }) => ({
			uploadUrl: null,
			uploadHeaders: null,
			fileId: 'file-uploaded-1',
			key: `uploads/${file.name}`,
			deduplicated: false,
			expiresAt: null,
			file: {
				id: 'file-uploaded-1',
				key: `uploads/${file.name}`,
				bucket_id: 'bucket-public',
				mime: file.type,
				size: file.size,
				filename: file.name,
			},
		})),
		deleteObject: vi.fn(async () => {}),
		...overrides,
	};
}

describe('createConstructiveMarkdownImageAdapter', () => {
	it('uploads via the dedicated StorageTransport and returns a portable storage:// URI', async () => {
		const transport = createMockTransport();
		const adapter = createConstructiveMarkdownImageAdapter({
			transport,
			databaseId: 'db-1',
			bucketKey: 'docs-media',
		});

		const file = new File(['abc'], 'diagram.png', { type: 'image/png' });
		const stored = await adapter.upload(file);

		expect(transport.uploadObject).toHaveBeenCalledWith({
			databaseId: 'db-1',
			file,
			bucketKey: 'docs-media',
		});
		expect(stored.fileId).toBe('file-uploaded-1');
		expect(stored.storageUri).toBe('storage://file-uploaded-1');
		expect(stored.alt).toBe('diagram');
		adapter.dispose();
	});

	it('converts a FilePickerDrawer StorageObject into a portable storage:// URI', async () => {
		const transport = createMockTransport();
		const adapter = createConstructiveMarkdownImageAdapter({
			transport,
			databaseId: 'db-1',
		});

		const stored = await adapter.select({
			id: 'file-picked-7',
			bucketId: 'bucket-public',
			key: 'docs/hero.webp',
			filename: 'hero-banner.webp',
			mimeType: 'image/webp',
			size: 2048,
			isPublic: true,
			createdAt: '2026-12-30T10:00:00Z',
			downloadUrl: 'https://signed.example/hero.webp?sig=123',
		});

		expect(stored.fileId).toBe('file-picked-7');
		expect(stored.storageUri).toBe('storage://file-picked-7');
		expect(stored.alt).toBe('hero-banner');
		expect(stored.resolved?.src).toBe('https://signed.example/hero.webp?sig=123');
	});

	it('resolves from companion metadata first, then queries getImageVariants with caching, and falls back when absent', async () => {
		const transport = createMockTransport();
		const adapter = createConstructiveMarkdownImageAdapter({
			transport,
			databaseId: 'db-1',
			metadata: {
				'file-meta': { src: 'https://cdn.example/meta.webp', variants: [{ url: 'https://cdn.example/meta-400.webp', width: 400 }] },
			},
		});

		const fromMeta = await adapter.resolveImage('file-meta');
		expect(fromMeta?.src).toBe('https://cdn.example/meta.webp');
		expect(transport.getImageVariants).not.toHaveBeenCalled();

		const [first, second] = await Promise.all([
			adapter.resolveImage('file-remote'),
			adapter.resolveImage('file-remote'),
		]);
		expect(first?.variants).toHaveLength(2);
		expect(second?.src).toBe('https://storage.example/file-remote-orig.webp');
		expect(transport.getImageVariants).toHaveBeenCalledTimes(1);

		const fallbackTransport = createMockTransport({ getImageVariants: undefined, getImageUrls: undefined });
		const fallbackAdapter = createConstructiveMarkdownImageAdapter({
			transport: fallbackTransport,
			databaseId: 'db-1',
		});
		const fallback = await fallbackAdapter.resolveImage('file-dl');
		expect(fallback?.src).toBe('https://storage.example/dl/file-dl');
		expect(fallbackTransport.getDownloadUrl).toHaveBeenCalledWith('file-dl', undefined);
	});
});
