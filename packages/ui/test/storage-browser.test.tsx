import { scanPageContext } from '@constructive-io/data/page-context';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StorageBrowser, type ObjectSort, type StorageBucket, type StorageObject } from '../src/components/storage';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.PointerEvent ??= MouseEvent as unknown as typeof PointerEvent;

class NoopObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}

const BUCKETS: StorageBucket[] = [
	{ id: 'assets', key: 'product-assets', name: 'Product assets', visibility: 'public', isPublic: true, allowCustomKeys: true, objectCount: 2 },
	{ id: 'exports', key: 'customer-exports', visibility: 'private', isPublic: false, allowCustomKeys: false, objectCount: 0 },
];

const OBJECTS: StorageObject[] = [
	{
		id: 'cover',
		bucketId: 'assets',
		key: 'launch/cover.png',
		filename: 'cover.png',
		mimeType: 'image/png',
		size: 2048,
		isPublic: true,
		createdAt: '2026-07-25T08:30:00.000Z',
		downloadUrl: 'https://storage.example.test/cover.png?token=signed-secret',
	},
	{ id: 'guide', bucketId: 'assets', key: 'brand/guide.pdf', filename: 'guide.pdf', mimeType: 'application/pdf', size: 4096, isPublic: true, createdAt: '2026-07-22T08:30:00.000Z' },
];

let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', NoopObserver);
	vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	root = undefined;
	vi.unstubAllGlobals();
});

const within = () => container!.querySelector<HTMLElement>('[data-slot="storage-browser"]')!;
const button = (name: RegExp | string) =>
	[...within().querySelectorAll<HTMLButtonElement>('button, [role="checkbox"]')].find((element) => {
		const label = element.getAttribute('aria-label') ?? element.textContent ?? '';
		return typeof name === 'string' ? label.trim() === name : name.test(label);
	});

function Host({ onBulkDelete, onSelectBucket }: { onBulkDelete: (ids: string[]) => void; onSelectBucket: (id: string) => void }) {
	const [bucketId, setBucketId] = React.useState('assets');
	const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
	const [sort, setSort] = React.useState<ObjectSort>({ column: 'filename', direction: 'asc' });
	return (
		<StorageBrowser
			buckets={BUCKETS}
			selectedBucketId={bucketId}
			onSelectBucket={(id) => {
				onSelectBucket(id);
				setBucketId(id);
				setSelectedIds([]);
			}}
			objects={OBJECTS.filter((object) => object.bucketId === bucketId)}
			selectedIds={selectedIds}
			onSelectionChange={setSelectedIds}
			sort={sort}
			onSortChange={setSort}
			query=""
			onQueryChange={() => {}}
			onBulkDelete={onBulkDelete}
			emptyState={bucketId === 'exports' ? 'empty-bucket' : null}
			onUpload={() => {}}
		/>
	);
}

describe('StorageBrowser', () => {
	it('selects files, bulk-deletes from the floating bar, and switches buckets from the sidebar', async () => {
		const onBulkDelete = vi.fn();
		const onSelectBucket = vi.fn();
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
		await act(async () => root!.render(<Host onBulkDelete={onBulkDelete} onSelectBucket={onSelectBucket} />));

		expect(within().querySelector('h1')?.textContent).toContain('Product assets');
		expect(within().textContent).toContain('2 files');

		await act(async () => button('Select cover.png')!.click());
		await act(async () => button('Select guide.pdf')!.click());
		expect(within().textContent).toContain('2 selected');

		await act(async () => button('Delete')!.click());
		expect(onBulkDelete).toHaveBeenCalledWith(['cover', 'guide']);

		await act(async () => button('Clear selection')!.click());
		expect(within().textContent).not.toContain('2 selected');

		await act(async () => button(/^customer-exports/)!.click());
		expect(onSelectBucket).toHaveBeenCalledWith('exports');
		expect(within().textContent).toContain('This bucket is empty');
	});

	it('marks the bucket rail and file table as page context without leaking signed URLs', async () => {
		const onBulkDelete = vi.fn();
		const onSelectBucket = vi.fn();
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
		await act(async () => root!.render(<Host onBulkDelete={onBulkDelete} onSelectBucket={onSelectBucket} />));

		let snapshot = scanPageContext(container);
		expect(snapshot.views).toEqual(expect.arrayContaining([
			expect.objectContaining({ view: 'storage/buckets', label: 'Buckets' }),
			expect.objectContaining({ view: 'storage/files', label: 'Product assets', extra: { bucket: 'assets' } }),
		]));
		expect(snapshot.collections).toEqual(expect.arrayContaining([
			expect.objectContaining({ entity: 'storage-bucket', count: 2, visibleIds: ['assets', 'exports'] }),
			expect.objectContaining({ entity: 'storage-object', count: 2, visibleIds: ['cover', 'guide'] }),
		]));
		expect(snapshot.focus).toEqual(expect.arrayContaining([
			expect.objectContaining({ entity: 'storage-bucket', id: 'assets', label: 'Product assets', state: ['active'] }),
		]));
		expect(JSON.stringify(snapshot)).not.toContain('signed-secret');

		await act(async () => button('Select cover.png')!.click());
		snapshot = scanPageContext(container);
		expect(snapshot.focus).toEqual(expect.arrayContaining([
			expect.objectContaining({ entity: 'storage-object', id: 'cover', label: 'cover.png', state: ['selected'], extra: { kind: 'file' } }),
		]));

		await act(async () => button(/^customer-exports/)!.click());
		snapshot = scanPageContext(container);
		expect(snapshot.views).toEqual(expect.arrayContaining([expect.objectContaining({ view: 'storage/files', label: 'customer-exports', extra: { bucket: 'exports' } })]));
		expect(snapshot.collections.map((collection) => collection.entity)).not.toContain('storage-object');
		expect(snapshot.collections).toContainEqual(expect.objectContaining({ entity: 'storage-bucket', count: 2 }));
	});
});
