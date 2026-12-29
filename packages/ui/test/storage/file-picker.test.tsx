/* @vitest-environment jsdom */

import { scanPageContext } from '@constructive-io/data/page-context';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageTransport } from '@constructive-io/data';

import { StorageFilePicker } from '../../src/components/storage/file-picker';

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

describe('StorageFilePicker', () => {
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => {
			root.unmount();
		});
		container.remove();
	});

	it.each([true, false])('opens a host link editor when supplied (%s), otherwise keeps the inline form', async (hosted) => {
		const transport: StorageTransport = {
			endpoint: 'mock://storage',
			listBuckets: vi.fn().mockResolvedValue([]),
			listObjects: vi.fn().mockResolvedValue([]),
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn(),
			deleteObject: vi.fn(),
		};
		const onOpenExternalLink = vi.fn();
		await act(async () => {
			root.render(
				<StorageFilePicker
					transport={transport}
					inline
					open
					onOpenChange={vi.fn()}
					onSelect={vi.fn()}
					onSelectLink={hosted ? undefined : vi.fn()}
					onOpenExternalLink={hosted ? onOpenExternalLink : undefined}
				/>,
			);
		});

		const trigger = Array.from(container.querySelectorAll('button')).find((item) => item.textContent === 'Use external link');
		await act(async () => trigger!.click());
		expect(onOpenExternalLink).toHaveBeenCalledTimes(hosted ? 1 : 0);
		expect(Boolean(container.querySelector('[aria-label="External link URL"]'))).toBe(!hosted);
	});

	it('loads buckets and objects through StorageTransport, switches buckets, and confirms an existing file', async () => {
		const listBuckets = vi.fn().mockResolvedValue([
			{ id: 'b-public', key: 'public', name: 'Public', visibility: 'public', isPublic: true },
			{ id: 'b-avatars', key: 'avatars', name: 'Avatars', visibility: 'public', isPublic: true },
		]);
		const listObjects = vi.fn().mockImplementation(async ({ bucketId }: { bucketId: string }) => {
			if (bucketId === 'b-avatars') {
				return [
					{
						id: 'f-avatar',
						bucketId: 'b-avatars',
						key: 'avatars/ada.png',
						filename: 'ada.png',
						mimeType: 'image/png',
						size: 4096,
					},
				];
			}
			return [
				{
					id: 'f-readme',
					bucketId: 'b-public',
					key: 'docs/readme.pdf',
					filename: 'readme.pdf',
					mimeType: 'application/pdf',
					size: 1024,
				},
			];
		});
		const transport: StorageTransport = {
			endpoint: 'https://storage.example.test/graphql',
			listBuckets,
			listObjects,
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn(),
			deleteObject: vi.fn(),
		};
		const onConfirm = vi.fn();

		await act(async () => {
			root.render(
				<StorageFilePicker
					transport={transport}
					inline
					onSelect={onConfirm}
				/>,
			);
		});

		await waitUntil(() => container.textContent?.includes('readme.pdf'), 'initial bucket object');

		// Switch to the avatars bucket.
		const avatarsButton = Array.from(container.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('avatars') || b.textContent?.includes('Avatars'),
		);
		expect(avatarsButton).toBeTruthy();
		await act(async () => {
			avatarsButton!.click();
		});

		await waitUntil(() => container.textContent?.includes('ada.png'), 'switched bucket object');

		// Select the object row and confirm.
		const objectRow = Array.from(container.querySelectorAll('tr')).find((tr) =>
			tr.textContent?.includes('ada.png'),
		);
		expect(objectRow).toBeTruthy();
		await act(async () => {
			objectRow!.click();
		});

		const confirmButton = await waitUntil(
			() =>
				Array.from(container.querySelectorAll('button')).find(
					(b) => b.textContent?.includes('Select file') && !b.disabled,
				),
			'enabled confirm button',
		);
		await act(async () => {
			confirmButton.click();
		});

		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onConfirm.mock.calls[0]![0]).toEqual([
			expect.objectContaining({ id: 'f-avatar', key: 'avatars/ada.png', bucketId: 'b-avatars' }),
		]);
	});

	it('asks again for a preview that storage could not give yet', async () => {
		const url = 'https://cdn.example.test/ada.png';
		const transport: StorageTransport = {
			endpoint: 'https://storage.example.test/graphql',
			listBuckets: vi.fn().mockResolvedValue([{ id: 'b', key: 'public', name: 'Public', visibility: 'public', isPublic: true }]),
			listObjects: vi.fn().mockResolvedValue([
				{ id: 'f', bucketId: 'b', key: 'ada.png', filename: 'ada.png', mimeType: 'image/png', size: 4096 },
			]),
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn().mockResolvedValueOnce(null).mockResolvedValue(url),
			deleteObject: vi.fn(),
		};

		await act(async () => {
			root.render(<StorageFilePicker transport={transport} inline open onOpenChange={() => {}} onSelect={() => {}} defaultView="grid" />);
		});
		const tile = await waitUntil(() => container.querySelector<HTMLElement>('[aria-label="Select ada.png"]'), 'the object tile');
		expect(container.querySelector('img')).toBeNull();

		await act(async () => {
			tile.click();
		});
		await waitUntil(() => container.querySelector(`[aria-label="File details"] img[src="${url}"]`), 'the preview after confirmation');
	});

	it('marks the picker view, buckets, list rows, and selected record without leaking query or signed URLs', async () => {
		const transport: StorageTransport = {
			endpoint: 'https://storage.example.test/graphql',
			listBuckets: vi.fn().mockResolvedValue([
				{ id: 'b-public', key: 'public', name: 'Public', visibility: 'public', isPublic: true },
				{ id: 'b-avatars', key: 'avatars', name: 'Avatars', visibility: 'public', isPublic: true },
			]),
			listObjects: vi.fn().mockResolvedValue([
				{
					id: 'f-readme',
					bucketId: 'b-public',
					key: 'docs/readme.pdf',
					filename: 'readme.pdf',
					mimeType: 'application/pdf',
					size: 1024,
					downloadUrl: 'https://storage.example.test/readme.pdf?token=picker-secret-token',
				},
			]),
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn(),
			deleteObject: vi.fn(),
		};

		await act(async () => {
			root.render(<StorageFilePicker transport={transport} inline open onOpenChange={() => {}} onSelect={() => {}} />);
		});
		await waitUntil(() => container.textContent?.includes('readme.pdf'), 'initial bucket object');

		let snapshot = scanPageContext(container);
		expect(snapshot.views).toEqual(expect.arrayContaining([
			expect.objectContaining({ view: 'storage/buckets', label: 'Buckets' }),
			expect.objectContaining({ view: 'storage/files', label: 'Public', extra: { bucket: 'b-public' } }),
		]));
		expect(snapshot.collections).toEqual(expect.arrayContaining([
			expect.objectContaining({ entity: 'storage-bucket', count: 2, visibleIds: ['b-public', 'b-avatars'] }),
			expect.objectContaining({ entity: 'storage-object', count: 1, visibleIds: ['f-readme'] }),
		]));
		expect(JSON.stringify(snapshot)).not.toContain('picker-secret-token');

		const row = [...container.querySelectorAll('tr')].find((tr) => tr.textContent?.includes('readme.pdf'))!;
		await act(async () => row.click());
		await waitUntil(
			() => container.querySelector('tr[data-page-context="record"][data-page-context-id="f-readme"][data-page-context-state~="selected"]'),
			'selected picker row',
		);
		snapshot = scanPageContext(container);
		expect(snapshot.focus).toContainEqual(expect.objectContaining({
			entity: 'storage-object',
			id: 'f-readme',
			label: 'readme.pdf',
			state: ['selected'],
		}));

		// Grid view keeps the same collection and selected-record pointers.
		const gridButton = [...container.querySelectorAll('button')].find((button) => button.getAttribute('aria-label') === 'Grid view')!;
		await act(async () => gridButton.click());
		await waitUntil(() => container.querySelector('ul[data-grid-variant] li[data-page-context="record"]'), 'grid tile marker');
		snapshot = scanPageContext(container);
		expect(snapshot.collections).toContainEqual(expect.objectContaining({ entity: 'storage-object', count: 1, visibleIds: ['f-readme'] }));
		expect(snapshot.focus).toContainEqual(expect.objectContaining({ entity: 'storage-object', id: 'f-readme', state: ['selected'] }));

		const search = container.querySelector<HTMLInputElement>('input[aria-label="Filter storage files"]')!;
		await act(async () => {
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'secret-query-value');
			search.dispatchEvent(new Event('input', { bubbles: true }));
		});
		snapshot = scanPageContext(container);
		expect(search.value).toBe('secret-query-value');
		expect(JSON.stringify(snapshot)).not.toContain('secret-query-value');
		expect(JSON.stringify(snapshot)).not.toContain('picker-secret-token');
		const markerAttributes = [...container.querySelectorAll('[data-page-context]')]
			.flatMap((element) => [...element.attributes].filter((attribute) => attribute.name.startsWith('data-page-context')))
			.map((attribute) => `${attribute.name}=${attribute.value}`)
			.join(' ');
		expect(markerAttributes).not.toContain('picker-secret-token');
		expect(markerAttributes).not.toContain('secret-query-value');
	});

	it('marks an empty bucket as a zero-count picker collection', async () => {
		const transport: StorageTransport = {
			endpoint: 'https://storage.example.test/graphql',
			listBuckets: vi.fn().mockResolvedValue([{ id: 'b-empty', key: 'empty', name: 'Empty', visibility: 'private', isPublic: false }]),
			listObjects: vi.fn().mockResolvedValue([]),
			uploadObject: vi.fn(),
			getDownloadUrl: vi.fn(),
			deleteObject: vi.fn(),
		};
		await act(async () => {
			root.render(<StorageFilePicker transport={transport} inline open onOpenChange={() => {}} onSelect={() => {}} />);
		});
		await waitUntil(() => container.textContent?.includes('This bucket has no files yet'), 'empty bucket message');

		const snapshot = scanPageContext(container);
		expect(snapshot.views).toEqual(expect.arrayContaining([
			expect.objectContaining({ view: 'storage/files', label: 'Empty', extra: { bucket: 'b-empty' } }),
		]));
		expect(snapshot.collections).toEqual(expect.arrayContaining([
			expect.objectContaining({ entity: 'storage-bucket', count: 1, visibleIds: ['b-empty'] }),
			expect.objectContaining({ entity: 'storage-object', count: 0, visibleIds: [] }),
		]));
		expect(snapshot.records).toEqual([]);
		expect(container.querySelectorAll('tbody [data-page-context="record"]')).toHaveLength(0);
	});

	it('uploads a new file through StorageTransport with progress and auto-selects it', async () => {
		const objects = [
			{
				id: 'f-existing',
				bucketId: 'b-public',
				key: 'existing.png',
				filename: 'existing.png',
				mimeType: 'image/png',
				size: 100,
			},
		];
		const uploadObject = vi.fn().mockImplementation(async ({ file, onProgress }) => {
			onProgress?.({ loaded: 50, total: 100, percent: 50 });
			onProgress?.({ loaded: 100, total: 100, percent: 100 });
			objects.push({
				id: 'f-uploaded',
				bucketId: 'b-public',
				key: `uploads/${file.name}`,
				filename: file.name,
				mimeType: file.type,
				size: file.size,
			});
			return {
				file: {
					id: 'f-uploaded',
					key: `uploads/${file.name}`,
					bucket_id: 'b-public',
					mime: file.type,
					size: file.size,
					filename: file.name,
				},
				deduplicated: false,
			};
		});
		const transport: StorageTransport = {
			endpoint: 'https://storage.example.test/graphql',
			listBuckets: vi.fn().mockResolvedValue([
				{ id: 'b-public', key: 'public', name: 'Public', visibility: 'public', isPublic: true },
			]),
			listObjects: vi.fn().mockImplementation(async () => [...objects]),
			uploadObject,
			getDownloadUrl: vi.fn(),
			deleteObject: vi.fn(),
		};
		const onConfirm = vi.fn();

		await act(async () => {
			root.render(
				<StorageFilePicker
					transport={transport}
					inline
					onSelect={onConfirm}
				/>,
			);
		});

		await waitUntil(() => container.textContent?.includes('existing.png'), 'initial object list');

		const uploadToggle = Array.from(container.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Upload'),
		);
		expect(uploadToggle).toBeTruthy();
		await act(async () => {
			uploadToggle!.click();
		});

		const input = await waitUntil(
			() => container.querySelector<HTMLInputElement>('input[type="file"]'),
			'upload file input',
		);

		const file = new File(['hello'], 'hero.png', { type: 'image/png' });
		Object.defineProperty(input!, 'files', { value: [file], configurable: true });
		await act(async () => {
			input!.dispatchEvent(new Event('change', { bubbles: true }));
		});

		await waitUntil(() => container.textContent?.includes('hero.png'), 'uploaded object in table');
		expect(uploadObject).toHaveBeenCalledTimes(1);

		const confirmButton = await waitUntil(
			() =>
				Array.from(container.querySelectorAll('button')).find(
					(b) => b.textContent?.includes('Select file') && !b.disabled,
				),
			'confirm button enabled after upload auto-select',
		);
		await act(async () => {
			confirmButton.click();
		});

		expect(onConfirm).toHaveBeenCalledWith([
			expect.objectContaining({ id: 'f-uploaded', filename: 'hero.png' }),
		]);
	});
});
