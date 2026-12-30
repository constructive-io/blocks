import type { StorageTransport } from '@constructive-io/data';
import { scanPageContext } from '@constructive-io/data/page-context';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	FilePickerDrawer,
	StorageFilePickerDrawer,
	type ObjectSort,
	type StorageBucket,
	type StorageObject,
} from '../../src/components/storage';

const BUCKETS: StorageBucket[] = [
	{
		id: 'b-public',
		key: 'Public',
		visibility: 'public',
		isPublic: true,
		allowCustomKeys: false,
		objectCount: 4,
	},
	{
		id: 'b-private',
		key: 'Private',
		visibility: 'private',
		isPublic: false,
		allowCustomKeys: false,
		objectCount: 1,
	},
];

const OBJECTS: StorageObject[] = [
	{
		id: 'o-img',
		bucketId: 'b-public',
		key: 'a.png',
		filename: 'a.png',
		mimeType: 'image/png',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: 'https://cdn.example.com/a.png',
	},
	{
		id: 'o-vid',
		bucketId: 'b-public',
		key: 'intro.mp4',
		filename: 'intro.mp4',
		mimeType: 'video/mp4',
		size: 4_000_000,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
	},
	{
		id: 'o-vec',
		bucketId: 'b-public',
		key: 'mark.svg',
		filename: 'mark.svg',
		mimeType: 'image/svg+xml',
		size: 1024,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
	},
	{
		id: 'o-doc',
		bucketId: 'b-public',
		key: 'field-notes.pdf',
		filename: 'field-notes.pdf',
		mimeType: 'application/pdf',
		size: 8192,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
	},
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	vi.stubGlobal('PointerEvent', MouseEvent);
});

afterEach(async () => {
	await act(async () => {
		root.unmount();
	});
	container.remove();
	vi.unstubAllGlobals();
});

async function render(node: React.ReactElement) {
	await act(async () => {
		root.render(node);
	});
}

describe('FilePickerDrawer', () => {
	it('renders the minimal header, single control bar, inline URL bar, view modes, and bottom selection bar', async () => {
		const onSelectLink = vi.fn();
		const onConfirm = vi.fn();
		const onClose = vi.fn();

		function Harness() {
			const [selectedIds, setSelectedIds] = React.useState<string[]>(['o-img']);
			const [query, setQuery] = React.useState('');
			const [sort, setSort] = React.useState<ObjectSort>({ column: 'createdAt', direction: 'desc' });
			return (
				<FilePickerDrawer
					buckets={BUCKETS}
					selectedBucketId="b-public"
					onSelectBucket={() => {}}
					objects={OBJECTS}
					selectedIds={selectedIds}
					onSelectionChange={setSelectedIds}
					defaultShowLinkBar
					sort={sort}
					onSortChange={setSort}
					query={query}
					onQueryChange={setQuery}
					onUploadFiles={() => {}}
					onSelectLink={onSelectLink}
					onConfirm={onConfirm}
					onClose={onClose}
				/>
			);
		}

		await render(<Harness />);

		// Top header with + Add menu trigger
		const header = container.querySelector('[data-slot="file-picker-drawer-header"]')!;
		expect(header.textContent).toContain('File Picker');
		expect(header.querySelector('button[aria-label="Add content"]')).not.toBeNull();

		// Single control bar: bucket selector, search, Filter, sort, view switcher
		const controls = container.querySelector('[data-slot="file-picker-drawer-controls"]')!;
		expect(controls.querySelector('button[aria-label="Select bucket"]')?.textContent).toContain('Public');
		expect(controls.querySelector('input[aria-label="Search files"]')).not.toBeNull();
		expect(controls.querySelector('button[aria-label="Filter by file type"]')).not.toBeNull();
		expect(controls.querySelector('button[aria-label="View mode: Gallery"]')).not.toBeNull();

		// Transparent PNG/SVG thumbnails carry checkerboard; video carries play badge
		expect(container.querySelectorAll('[data-checkerboard="true"]').length).toBeGreaterThanOrEqual(2);
		expect(container.querySelectorAll('[data-slot="drawer-video-play"]').length).toBe(1);

		// Inline URL bar submits parsed link
		const urlInput = container.querySelector<HTMLInputElement>('input[aria-label="External file or video URL"]')!;
		await act(async () => {
			const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
			setValue.call(urlInput, 'https://vimeo.com/123456789');
			urlInput.dispatchEvent(new Event('input', { bubbles: true }));
		});
		const addLinkBtn = Array.from(container.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Add link'),
		)!;
		await act(async () => {
			addLinkBtn.click();
		});
		expect(onSelectLink).toHaveBeenCalledWith(
			expect.objectContaining({ provider: 'vimeo', url: 'https://vimeo.com/123456789' }),
		);

		// Bottom selection bar shows selected file summary + Cancel + Select file
		const footer = container.querySelector('[data-slot="file-picker-drawer-footer"]')!;
		expect(footer.textContent).toContain('a.png');
		expect(footer.textContent).toContain('PNG');

		const selectBtn = Array.from(footer.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Select file'),
		)!;
		await act(async () => {
			selectBtn.click();
		});
		expect(onConfirm).toHaveBeenCalledWith([OBJECTS[0]]);

		const cancelBtn = Array.from(footer.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Cancel'),
		)!;
		await act(async () => {
			cancelBtn.click();
		});
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it.each(['list', 'gallery', 'captioned', 'masonry'] as const)(
		'marks the %s view with its collection, selected record, and no query or signed-URL leakage',
		async (view) => {
			const objects = OBJECTS.map((object) =>
				object.id === 'o-img'
					? { ...object, downloadUrl: 'https://cdn.example.com/a.png?token=drawer-secret-token' }
					: object,
			);
			await render(
				<FilePickerDrawer
					buckets={BUCKETS}
					selectedBucketId="b-public"
					onSelectBucket={() => {}}
					objects={objects}
					selectedIds={['o-img']}
					onSelectionChange={() => {}}
					defaultView={view}
					sort={{ column: 'createdAt', direction: 'desc' }}
					onSortChange={() => {}}
					query="secret-drawer-query"
					onQueryChange={() => {}}
				/>,
			);

			const snapshot = scanPageContext(container);
			expect(snapshot.views).toEqual([
				expect.objectContaining({ view: 'storage/files', label: 'Public', extra: { bucket: 'b-public' } }),
			]);
			expect(snapshot.collections).toEqual([
				expect.objectContaining({
					entity: 'storage-object',
					count: 4,
					visibleIds: ['o-img', 'o-vid', 'o-vec', 'o-doc'],
				}),
			]);
			expect(snapshot.focus).toContainEqual(expect.objectContaining({
				entity: 'storage-object',
				id: 'o-img',
				label: 'a.png',
				state: ['selected'],
			}));

			const markerAttributes = [...container.querySelectorAll('[data-page-context]')]
				.flatMap((element) => [...element.attributes].filter((attribute) => attribute.name.startsWith('data-page-context')))
				.map((attribute) => `${attribute.name}=${attribute.value}`)
				.join(' ');
			expect(markerAttributes).not.toContain('drawer-secret-token');
			expect(markerAttributes).not.toContain('secret-drawer-query');
			expect(JSON.stringify(snapshot)).not.toContain('drawer-secret-token');
			expect(JSON.stringify(snapshot)).not.toContain('secret-drawer-query');
			expect(container.querySelector<HTMLInputElement>('input[aria-label="Search files"]')?.value).toBe('secret-drawer-query');
		},
	);

	it('marks an empty drawer as a zero-count collection with no records', async () => {
		await render(
			<FilePickerDrawer
				buckets={BUCKETS}
				selectedBucketId="b-private"
				onSelectBucket={() => {}}
				objects={[]}
				selectedIds={[]}
				onSelectionChange={() => {}}
				defaultView="gallery"
				sort={{ column: 'createdAt', direction: 'desc' }}
				onSortChange={() => {}}
				query=""
				onQueryChange={() => {}}
			/>,
		);
		const snapshot = scanPageContext(container);
		expect(snapshot.views).toEqual([
			expect.objectContaining({ view: 'storage/files', label: 'Private', extra: { bucket: 'b-private' } }),
		]);
		expect(snapshot.collections).toEqual([expect.objectContaining({ entity: 'storage-object', count: 0, visibleIds: [] })]);
		expect(snapshot.records).toEqual([]);
		expect(container.querySelectorAll('[data-page-context="record"]')).toHaveLength(0);
	});

	it('renders compact list view with table rows and supports StorageFilePickerDrawer transport listing', async () => {
		const listObjects = vi.fn().mockResolvedValue([OBJECTS[0]]);
		const transport: StorageTransport = {
			listBuckets: vi.fn().mockResolvedValue([BUCKETS[0]]),
			listObjects,
			getDownloadUrl: vi.fn().mockResolvedValue('https://cdn.example.com/a.png'),
			uploadObject: vi.fn(),
			deleteObject: vi.fn().mockResolvedValue(undefined),
			createBucket: vi.fn(),
			updateBucket: vi.fn(),
			deleteBucket: vi.fn(),
			getObject: vi.fn(),
		} as unknown as StorageTransport;

		const onSelect = vi.fn();
		await render(
			<StorageFilePickerDrawer
				transport={transport}
				databaseId="db-1"
				defaultView="list"
				onSelect={onSelect}
			/>,
		);
		await act(async () => {
			await Promise.resolve();
		});

		expect(listObjects).toHaveBeenCalled();
		expect(container.querySelector('table')).not.toBeNull();
		const row = container.querySelector<HTMLTableRowElement>('tbody tr')!;
		expect(row.textContent).toContain('a.png');
		await act(async () => {
			row.click();
		});
		const selectBtn = Array.from(container.querySelectorAll('footer button')).find((b) =>
			b.textContent?.includes('Select file'),
		)!;
		await act(async () => {
			selectBtn.click();
		});
		expect(onSelect).toHaveBeenCalledWith([expect.objectContaining({ id: 'o-img' })]);
	});

	it('ignores internal object drags for the upload overlay while keeping external OS file drops active', async () => {
		const onObjectDragStart = vi.fn();
		const onObjectDragEnd = vi.fn();
		const onUploadFiles = vi.fn();

		await render(
			<FilePickerDrawer
				buckets={BUCKETS}
				selectedBucketId="b-public"
				onSelectBucket={() => {}}
				objects={OBJECTS}
				selectedIds={[]}
				onSelectionChange={() => {}}
				onObjectDragStart={onObjectDragStart}
				onObjectDragEnd={onObjectDragEnd}
				onUploadFiles={onUploadFiles}
				defaultView="gallery"
				sort={{ column: 'createdAt', direction: 'desc' }}
				onSortChange={() => {}}
				query=""
				onQueryChange={() => {}}
			/>,
		);

		const drawer = container.querySelector<HTMLElement>('[data-slot="file-picker-drawer"]')!;
		const tile = container.querySelector<HTMLButtonElement>('[aria-label="Select a.png"]')!;
		const img = tile.querySelector<HTMLImageElement>('img')!;
		expect(img.getAttribute('draggable')).toBe('false');

		const internalTransfer = { types: ['application/x-constructive-storage-object'], files: [] };
		await act(async () => {
			const startEvent = new Event('dragstart', { bubbles: true, cancelable: true });
			Object.defineProperty(startEvent, 'dataTransfer', { value: internalTransfer });
			tile.dispatchEvent(startEvent);

			const enterEvent = new Event('dragenter', { bubbles: true, cancelable: true });
			Object.defineProperty(enterEvent, 'dataTransfer', { value: internalTransfer });
			drawer.dispatchEvent(enterEvent);
		});
		expect(onObjectDragStart).toHaveBeenCalledWith(OBJECTS[0], expect.anything());
		expect(drawer.textContent).not.toContain('Drop files to upload');

		await act(async () => {
			const endEvent = new Event('dragend', { bubbles: true, cancelable: true });
			Object.defineProperty(endEvent, 'dataTransfer', { value: internalTransfer });
			tile.dispatchEvent(endEvent);
		});
		expect(onObjectDragEnd).toHaveBeenCalledWith(OBJECTS[0], expect.anything());

		const droppedFiles = [new File(['img'], 'photo.png', { type: 'image/png' })] as unknown as FileList;
		const externalTransfer = { types: ['Files'], files: droppedFiles, dropEffect: 'none' };
		await act(async () => {
			const enterEvent = new Event('dragenter', { bubbles: true, cancelable: true });
			Object.defineProperty(enterEvent, 'dataTransfer', { value: externalTransfer });
			drawer.dispatchEvent(enterEvent);
		});
		expect(drawer.textContent).toContain('Drop files to upload');

		await act(async () => {
			const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
			Object.defineProperty(dropEvent, 'dataTransfer', { value: externalTransfer });
			drawer.dispatchEvent(dropEvent);
		});
		expect(onUploadFiles).toHaveBeenCalledWith(droppedFiles);
		expect(drawer.textContent).not.toContain('Drop files to upload');
	});
});
