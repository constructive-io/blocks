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
