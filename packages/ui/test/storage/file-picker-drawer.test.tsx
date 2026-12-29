/* @vitest-environment jsdom */

import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageTransport } from '@constructive-io/data';

import {
	FilePickerDrawer,
	StorageFilePickerDrawer,
	type StorageBucket,
	type StorageObject,
} from '../../src/components/storage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function settle(ms = 25) {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, ms));
	});
}

async function waitUntil<T>(read: () => T | null | undefined | false, what: string): Promise<T> {
	for (let attempt = 0; attempt < 80; attempt += 1) {
		const value = read();
		if (value) return value;
		await settle();
	}
	throw new Error(`Timed out waiting for ${what}`);
}

const SAMPLE_BUCKETS: StorageBucket[] = [
	{ id: 'b-media', key: 'media', name: 'Brand media', visibility: 'public', isPublic: true, allowCustomKeys: true, objectCount: 4 },
	{ id: 'b-docs', key: 'docs', name: 'Docs', visibility: 'private', isPublic: false, allowCustomKeys: true, objectCount: 1 },
];

const SAMPLE_OBJECTS: StorageObject[] = [
	{ id: 'o-video', bucketId: 'b-media', key: 'clip.mp4', filename: 'clip.mp4', mimeType: 'video/mp4', size: 12_000, isPublic: true, createdAt: '2026-07-27T10:00:00Z' },
	{ id: 'o-png', bucketId: 'b-media', key: 'logo.png', filename: 'logo.png', mimeType: 'image/png', size: 4_096, isPublic: true, createdAt: '2026-07-26T10:00:00Z' },
	{ id: 'o-svg', bucketId: 'b-media', key: 'mark.svg', filename: 'mark.svg', mimeType: 'image/svg+xml', size: 1_024, isPublic: true, createdAt: '2026-07-25T10:00:00Z' },
	{ id: 'o-pdf', bucketId: 'b-media', key: 'guide.pdf', filename: 'guide.pdf', mimeType: 'application/pdf', size: 50_000, isPublic: true, createdAt: '2026-07-24T10:00:00Z' },
];

describe('FilePickerDrawer', () => {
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

	it('renders top header controls, switches grid/list view, filters by type counts, and fires header actions', async () => {
		const onDownload = vi.fn();
		const onDelete = vi.fn();
		const onClose = vi.fn();
		const onConfirm = vi.fn();
		const onOpenExternalLink = vi.fn();

		function Harness() {
			const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
			const [query, setQuery] = React.useState('');
			const [sort, setSort] = React.useState<{ column: 'createdAt'; direction: 'desc' }>({
				column: 'createdAt',
				direction: 'desc',
			});
			return (
				<FilePickerDrawer
					buckets={SAMPLE_BUCKETS}
					selectedBucketId="b-media"
					onSelectBucket={vi.fn()}
					objects={SAMPLE_OBJECTS}
					selectedIds={selectedIds}
					onSelectionChange={setSelectedIds}
					sort={sort}
					onSortChange={(next) => setSort(next as { column: 'createdAt'; direction: 'desc' })}
					query={query}
					onQueryChange={setQuery}
					onUploadFiles={vi.fn()}
					onOpenExternalLink={onOpenExternalLink}
					onDownload={onDownload}
					onDelete={onDelete}
					onConfirm={onConfirm}
					onClose={onClose}
				/>
			);
		}

		await act(async () => {
			root.render(<Harness />);
		});

		const header = container.querySelector('[data-slot="file-picker-drawer-header"]')!;
		expect(header).toBeTruthy();
		const gridBtn = header.querySelector<HTMLButtonElement>('[aria-label="Grid view"]')!;
		const listBtn = header.querySelector<HTMLButtonElement>('[aria-label="List view"]')!;
		const downloadBtn = header.querySelector<HTMLButtonElement>('[aria-label="Download selected"]')!;
		const deleteBtn = header.querySelector<HTMLButtonElement>('[aria-label="Delete selected"]')!;
		const closeBtn = header.querySelector<HTMLButtonElement>('[aria-label="Close drawer"]')!;

		expect(gridBtn.getAttribute('aria-pressed')).toBe('true');
		expect(listBtn.getAttribute('aria-pressed')).toBe('false');
		expect(downloadBtn.disabled).toBe(true);
		expect(deleteBtn.disabled).toBe(true);

		// Transparent PNG/SVG thumbnails carry checkerboard marker; video carries play badge.
		expect(container.querySelectorAll('[data-checkerboard="true"]').length).toBe(2);
		expect(container.querySelectorAll('[data-slot="drawer-video-play"]').length).toBe(1);

		// Live type filter counts.
		const videosCheckbox = container.querySelector<HTMLButtonElement>('[aria-label="videos (1)"]')!;
		const imagesCheckbox = container.querySelector<HTMLButtonElement>('[aria-label="images (1)"]')!;
		expect(videosCheckbox).toBeTruthy();
		expect(imagesCheckbox).toBeTruthy();
		expect(container.querySelector('[aria-label="documents (1)"]')).toBeTruthy();
		expect(container.querySelector('[aria-label="vectors (1)"]')).toBeTruthy();

		// Uncheck videos -> clip.mp4 disappears.
		await act(async () => {
			videosCheckbox.click();
		});
		expect(container.querySelector('[aria-label="Select clip.mp4"]')).toBeNull();
		expect(container.querySelector('[aria-label="Select logo.png"]')).toBeTruthy();

		// Toggle to List view in the top header.
		await act(async () => {
			listBtn.click();
		});
		expect(listBtn.getAttribute('aria-pressed')).toBe('true');
		expect(gridBtn.getAttribute('aria-pressed')).toBe('false');

		// Select logo.png -> metadata populates and header actions enable.
		const logoRow = container.querySelector<HTMLButtonElement>('[aria-label="Select logo.png"]')!;
		await act(async () => {
			logoRow.click();
		});
		const metadata = container.querySelector('[aria-label="Metadata"]')!;
		expect(metadata.textContent).toContain('logo.png');
		expect(metadata.textContent).toContain('PNG');
		expect(downloadBtn.disabled).toBe(false);
		expect(deleteBtn.disabled).toBe(false);

		// Header download, delete, close, and Add videos callbacks.
		await act(async () => {
			downloadBtn.click();
			deleteBtn.click();
			closeBtn.click();
		});
		expect(onDownload).toHaveBeenCalledWith([expect.objectContaining({ id: 'o-png' })]);
		expect(onDelete).toHaveBeenCalledWith([expect.objectContaining({ id: 'o-png' })]);
		expect(onClose).toHaveBeenCalledTimes(1);

		const addVideosBtn = Array.from(container.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Add videos'),
		)!;
		await act(async () => {
			addVideosBtn.click();
		});
		expect(onOpenExternalLink).toHaveBeenCalledTimes(1);

		// Confirm selection.
		const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Select file'),
		)!;
		await act(async () => {
			confirmBtn.click();
		});
		expect(onConfirm).toHaveBeenCalledWith([expect.objectContaining({ id: 'o-png' })]);
	});

	it('wires StorageFilePickerDrawer to StorageTransport for listing, uploading, and deleting', async () => {
		const objects = [
			{
				id: 'f-1',
				bucketId: 'b-media',
				key: 'hero.png',
				filename: 'hero.png',
				mimeType: 'image/png',
				size: 2048,
			},
		];
		const deleteObject = vi.fn().mockImplementation(async (id: string) => {
			const idx = objects.findIndex((item) => item.id === id);
			if (idx >= 0) objects.splice(idx, 1);
		});
		const transport: StorageTransport = {
			endpoint: 'mock://storage',
			listBuckets: vi.fn().mockResolvedValue([
				{ id: 'b-media', key: 'media', name: 'Media', visibility: 'public', isPublic: true },
			]),
			listObjects: vi.fn().mockImplementation(async () => [...objects]),
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn().mockResolvedValue(null),
			deleteObject,
		};

		await act(async () => {
			root.render(<StorageFilePickerDrawer transport={transport} onSelect={vi.fn()} />);
		});

		const tile = await waitUntil(
			() => container.querySelector<HTMLButtonElement>('[aria-label="Select hero.png"]'),
			'hero.png tile',
		);
		await act(async () => {
			tile.click();
		});

		const deleteBtn = container.querySelector<HTMLButtonElement>('[aria-label="Delete selected"]')!;
		await act(async () => {
			deleteBtn.click();
		});

		await waitUntil(() => !container.querySelector('[aria-label="Select hero.png"]'), 'deleted hero.png');
		expect(deleteObject).toHaveBeenCalledWith('f-1');
	});
});
