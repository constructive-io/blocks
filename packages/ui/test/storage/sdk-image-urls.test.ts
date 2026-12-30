import { storage as storageSdk } from '@constructive-io/react';
import { expect, it, vi } from 'vitest';

import { createSdkStorageTransport } from '../../src/connected';

it('reads thumbnails for several files in one request, falling back to the source file while none is rendered', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({
			data: {
				files: {
					nodes: [
						{ id: 'a', downloadUrl: 'https://s.test/a', uploadUrl: 'https://s.test/a-96' },
						{ id: 'b', downloadUrl: 'https://s.test/b', uploadUrl: null },
						{ id: 'c', downloadUrl: null, uploadUrl: null },
					],
					totalCount: 3,
					pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null },
				},
			},
		}),
	);
	const client = storageSdk.createClient({ endpoint: 'https://storage.test/graphql', fetch });
	const transport = createSdkStorageTransport({ client });

	const urls = await transport.getImageUrls!(['a', 'b', 'c'], { width: 96 });

	expect([...urls]).toEqual([['a', 'https://s.test/a-96'], ['b', 'https://s.test/b']]);
	expect(fetch).toHaveBeenCalledTimes(1);
	const request = String(fetch.mock.calls[0]![1]!.body);
	expect(request).toContain('96');
	expect(request).toMatch(/uploadUrl\(width: ?\$?\w+/);
});

it('reads adaptive image variants via uploadVersions in one batched request with downloadUrl fallback', async () => {
	const fetch = vi.fn<typeof globalThis.fetch>(async () =>
		Response.json({
			data: {
				files: {
					nodes: [
						{
							id: 'img-1',
							filename: 'hero.webp',
							mimeType: 'image/webp',
							downloadUrl: 'https://s.test/hero-orig.webp',
							uploadVersions: [
								{ url: 'https://s.test/hero-960.webp', width: 960, height: 540, format: 'webp', name: 'lg', size: 84000 },
								{ url: 'https://s.test/hero-320.webp', width: 320, height: 180, format: 'webp', name: 'sm', size: 18000 },
							],
						},
						{
							id: 'img-2',
							filename: 'raw.png',
							mimeType: 'image/png',
							downloadUrl: 'https://s.test/raw.png',
							uploadVersions: [],
						},
					],
					totalCount: 2,
					pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null },
				},
			},
		}),
	);
	const client = storageSdk.createClient({ endpoint: 'https://storage.test/graphql', fetch });
	const transport = createSdkStorageTransport({ client });

	const resolved = await transport.getImageVariants!(['img-1', 'img-2', 'img-1']);

	expect(fetch).toHaveBeenCalledTimes(1);
	expect(String(fetch.mock.calls[0]![1]!.body)).toContain('uploadVersions');
	expect(resolved.get('img-1')).toEqual({
		src: 'https://s.test/hero-orig.webp',
		filename: 'hero.webp',
		mimeType: 'image/webp',
		width: 960,
		height: 540,
		variants: [
			{ url: 'https://s.test/hero-320.webp', width: 320, height: 180, format: 'webp', name: 'sm', size: 18000 },
			{ url: 'https://s.test/hero-960.webp', width: 960, height: 540, format: 'webp', name: 'lg', size: 84000 },
		],
	});
	expect(resolved.get('img-2')).toEqual({
		src: 'https://s.test/raw.png',
		filename: 'raw.png',
		mimeType: 'image/png',
	});
});
