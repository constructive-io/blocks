/* @vitest-environment jsdom */

import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CardStackProvider, CardStackViewport, useCardStack } from '@constructive-io/ui/stack';
import type { StorageObject } from '@constructive-io/ui/storage';
import type { StorageTransport } from '@constructive-io/data';
import { toast } from '@constructive-io/ui/toast';

import { SheetsProvider } from '../../context/sheets-provider';
import { Sheets } from '../../grid/sheets';
import type { SheetsHandle } from '../../grid/sheets.types';
import { createUploadBackends } from '../../uploads/__tests__/upload-backends';
import { CONSTRUCTIVE_STORAGE_OBJECT_MIME, openFilePickerCard } from '../card-stack-file-picker-card';
import { renderCardStackRecordDrawer } from '../card-stack-record-drawer';
import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';
import { parseExternalLink } from '@constructive-io/ui/storage';

vi.mock('@constructive-io/ui/toast', () => ({
	toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OBJECT: StorageObject = {
	id: '00000000-0000-4000-8000-0000000000f9',
	bucketId: 'demo-bucket',
	key: 'photos/sunset.png',
	filename: 'sunset.png',
	mimeType: 'image/png',
	size: 16,
	isPublic: true,
	createdAt: '2026-01-01T00:00:00Z',
};

const transport = {
	endpoint: 'mock://picker',
	listBuckets: async () => [{ id: OBJECT.bucketId, key: 'photos', name: 'Photos', visibility: 'public', isPublic: true, allowCustomKeys: true }],
	listObjects: async () => [OBJECT],
	uploadObject: async () => { throw new Error('No uploads in this test'); },
	getDownloadUrl: async () => null,
	deleteObject: async () => {},
} satisfies StorageTransport;

let container: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

beforeEach(() => {
	container = document.createElement('div');
	document.body.append(container);
	root = createRoot(container);
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
	vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(4000);
	vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(800);
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4000, 33));
	vi.stubGlobal('PointerEvent', MouseEvent);
});

afterEach(async () => {
	await act(async () => root.unmount());
	queryClient.clear();
	container.remove();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

async function waitFor<T>(read: () => T | null | undefined | false): Promise<T> {
	for (let attempt = 0; attempt < 100; attempt++) {
		const found = read();
		if (found) return found;
		await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
	}
	throw new Error(`The expected picker or grid state did not appear. Toasts: ${JSON.stringify(vi.mocked(toast.error).mock.calls)}`);
}

const pickerCard = () => document.querySelector<HTMLElement>('[data-slot="sheets-file-picker-stack-card"]');
const linkCard = () => document.querySelector<HTMLElement>('[data-slot="sheets-external-link-stack-card"]');
const button = (label: string, within: ParentNode = document) =>
	Array.from(within.querySelectorAll('button')).find((item) => item.textContent?.trim() === label);
const click = async (element: HTMLElement) => act(async () => { element.click(); });
const openMenu = async (trigger: HTMLElement) => act(async () => {
	trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' }));
	trigger.click();
});
const selectMenuItem = async (trigger: HTMLElement, label: string, role: 'menuitem' | 'menuitemradio' | 'menuitemcheckbox' = 'menuitem') => {
	await openMenu(trigger);
	const item = await waitFor(() =>
		Array.from(document.querySelectorAll<HTMLElement>(`[role="${role}"]`)).find((candidate) => candidate.textContent?.includes(label)));
	await click(item);
};
const selectBucket = async (card: HTMLElement, name: string) => {
	const trigger = await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select bucket"]'));
	await selectMenuItem(trigger, name, 'menuitemradio');
};

function drag(target: HTMLElement, type: string, dataTransfer: Partial<DataTransfer>) {
	const event = new Event(type, { bubbles: true, cancelable: true });
	Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
	return act(async () => { target.dispatchEvent(event); });
}

it('keeps the parent and selection when saving is refused, then pops just the picker on success', async () => {
	const save = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
	function Launch() {
		const stack = useCardStack();
		return <button onClick={() => stack.push({ id: 'parent', title: 'Parent record', Component: Parent })}>Open record</button>;
	}
	function Parent() {
		const stack = useCardStack();
		return (
			<button onClick={() => openFilePickerCard(stack, {
				transport,
				confirmLabel: 'Select file',
				onCommit: save,
			})}>Choose a photo</button>
		);
	}
	await act(async () => root.render(<CardStackProvider><Launch /><CardStackViewport /></CardStackProvider>));
	await click(button('Open record')!);
	const parent = await waitFor(() => button('Choose a photo'));
	await click(parent);
	const card = await waitFor(pickerCard);
	const confirm = await waitFor(() => button('Select file', card));
	expect(confirm.disabled).toBe(true);
	await selectMenuItem(card.querySelector<HTMLElement>('[aria-label^="View mode:"]')!, 'List', 'menuitemradio');
	const source = await waitFor(() => Array.from(card.querySelectorAll('tr')).find((row) => row.textContent?.includes('sunset.png')));
	const setData = vi.fn();
	await drag(source, 'dragstart', { setData });
	expect(setData).toHaveBeenCalledWith(CONSTRUCTIVE_STORAGE_OBJECT_MIME, expect.any(String));
	await drag(source, 'dragend', {});
	await click(await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select sunset.png"]')));
	await click(confirm);
	await waitFor(() => card.querySelector('[role="alert"]'));
	expect(confirm.disabled).toBe(false);
	await click(confirm);
	await waitFor(() => !pickerCard());
	expect(parent.isConnected).toBe(true);
	expect(save).toHaveBeenLastCalledWith([OBJECT]);
});

async function mountGrid({ failFirstFileWrite = false } = {}) {
	const backends = createUploadBackends();
	backends.data.rows.AppFile!.find((file) => file.key === 'gallery/1.jpg')!.status = 'uploaded';
	vi.stubGlobal('XMLHttpRequest', backends.FakeXhr);
	const handle = createRef<SheetsHandle>();
	const bucket = backends.storage.rows.AppBucket!.find((candidate) => candidate.isPublic === true)!;
	const object = { ...OBJECT, bucketId: String(bucket.id) };
	backends.storage.rows.AppFile!.push({
		...backends.storage.rows.AppFile![0],
		id: object.id, bucketId: bucket.id, key: object.key, filename: object.filename,
		mimeType: object.mimeType, size: String(object.size), isPublic: true, status: 'uploaded', createdAt: object.createdAt,
	});
	await act(async () => root.render(
		<CardStackProvider>
			<SheetsProvider config={{
				endpoint: 'mock://files',
				adapter: createPostGraphileAdapter(),
				auth: { mode: 'embedded', getToken: () => 'test' },
				execute: (document, variables) => {
					if (failFirstFileWrite && /\bupdateDomainKind\(/.test(String(document))) {
						failFirstFileWrite = false;
						throw new Error('The first file write failed.');
					}
					return backends.data.execute(document, variables);
				},
				storage: { endpoint: 'mock://storage', execute: backends.storage.execute },
				queryClient,
			}}>
				<div style={{ height: 800, width: 4000 }}>
					<Sheets ref={handle} tableName='DomainKind' renderRecordDrawer={renderCardStackRecordDrawer()} />
				</div>
			</SheetsProvider>
			<CardStackViewport />
		</CardStackProvider>,
	));
	function cell(key: string, rowIndex = 0) {
		const headers = Array.from(container.querySelectorAll<HTMLElement>('[role="columnheader"][data-col-key]'));
		const index = headers.findIndex((header) => header.dataset.colKey === key);
		return container.querySelector<HTMLElement>(`#sheets-cell-${rowIndex}-${index}`);
	}
	const row = backends.data.rows.DomainKind![0]!;
	await waitFor(() => cell('id')?.querySelector('[data-slot="text-cell"]')?.getAttribute('title')?.startsWith(String(row.id)));
	return { backends, bucket, cell, handle, object, row };
}

it('writes a picked file from the record field and leaves the record open', async () => {
	const { bucket, handle, row, object } = await mountGrid();
	await act(async () => { handle.current!.openRecord(String(row.id)); });
	const record = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"]'));
	await click(await waitFor(() => record.querySelector<HTMLElement>('[data-field="document"] [data-slot="record-field-open-file-picker-card"]')));
	const card = await waitFor(pickerCard);
	await selectBucket(card, String(bucket.name ?? bucket.key));
	await click(await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select sunset.png"]')));
	await click(button('Select file', card)!);
	await waitFor(() => !pickerCard());
	expect(record.isConnected).toBe(true);
	expect(row.document).toMatchObject({ id: object.id, key: object.key });
});

it('drops a picker thumbnail on the Record image field and previews the saved image', async () => {
	const grid = await mountGrid();
	const picker = await openRecordPicker(grid, 'avatar');
	const avatar = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"] [data-field="avatar"]'));
	await selectBucket(picker, String(grid.bucket.name ?? grid.bucket.key));
	const tile = await waitFor(() => picker.querySelector<HTMLElement>('[aria-label="Select sunset.png"]'));
	const transfer = {
		types: [CONSTRUCTIVE_STORAGE_OBJECT_MIME],
		getData: vi.fn().mockReturnValueOnce('{"id":true}'),
		setData: vi.fn((_key: string, value: string) => transfer.getData.mockReturnValue(value)),
	};
	const before = grid.row.avatar;
	await drag(avatar, 'drop', transfer);
	expect(toast.error).toHaveBeenCalledWith({ message: 'The dropped storage file could not be read.' });
	expect(grid.row.avatar).toEqual(before);

	await drag(tile, 'dragstart', transfer);
	await drag(avatar, 'dragover', transfer);
	expect(avatar.dataset.dropTarget).toBe('true');
	await drag(avatar, 'drop', transfer);
	await drag(tile, 'dragend', transfer);
	expect(avatar.dataset.dropTarget).toBeUndefined();
	await waitFor(() => avatar.querySelector('img[src="https://storage.mock/download/photos/sunset.png"]'));
	expect(grid.row.avatar).toMatchObject({ id: grid.object.id, key: grid.object.key });
});

it('ignores picker drops while the Record gallery editor is open', async () => {
	const grid = await mountGrid();
	await openRecordPicker(grid, 'gallery');
	const gallery = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"] [data-field="gallery"]'));
	const edit = await waitFor(() => gallery.querySelector<HTMLButtonElement>('[aria-label^="Add to "]'));
	await click(edit);
	expect(edit.isConnected).toBe(false);

	const before = grid.row.gallery;
	const transfer = { types: [CONSTRUCTIVE_STORAGE_OBJECT_MIME], getData: vi.fn(() => JSON.stringify(grid.object)) };
	await drag(gallery, 'dragover', transfer);
	expect(gallery.dataset.dropTarget).toBeUndefined();
	await drag(gallery, 'drop', transfer);
	expect(transfer.getData).not.toHaveBeenCalled();
	expect(grid.row.gallery).toEqual(before);
});

it('keeps staged files in the grid editor when cancelling its storage picker', async () => {
	const { cell } = await mountGrid();
	await act(async () => {
		cell('gallery')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
	});
	const overlay = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-editor-overlay"]'));
	const input = await waitFor(() => overlay.querySelector<HTMLInputElement>('input[type="file"]'));
	Object.defineProperty(input, 'files', { value: [new File(['image'], 'staged.png', { type: 'image/png' })] });
	await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
	await waitFor(() => overlay.textContent?.includes('staged.png'));
	await click(await waitFor(() => button('Choose from storage', overlay)));
	const modal = await waitFor(() => Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((dialog) =>
		!overlay.contains(dialog) && dialog.textContent?.includes('Choose file from storage')));
	expect(pickerCard()).toBeNull();
	const cancel = await waitFor(() => button('Cancel', modal));
	await act(async () => { cancel.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
	await click(cancel);
	await waitFor(() => !modal.isConnected);
	expect(overlay.isConnected).toBe(true);
	expect(overlay.textContent).toContain('staged.png');
});

it('keeps a file dropped on the grid while the same record field picker is open', async () => {
	const { bucket, cell, handle, object, row } = await mountGrid();
	const before = (row.gallery as unknown[]).slice();
	await act(async () => { handle.current!.openRecord(String(row.id)); });
	const record = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"]'));
	await click(await waitFor(() => record.querySelector<HTMLElement>('[aria-label="Choose file for Gallery"]')));
	const card = await waitFor(pickerCard);
	const dropped = { ...object, id: '00000000-0000-4000-8000-0000000000fb', key: 'photos/dropped.png', filename: 'dropped.png' };
	await drag(cell('gallery')!, 'drop', { types: [CONSTRUCTIVE_STORAGE_OBJECT_MIME], getData: () => JSON.stringify(dropped) });
	await waitFor(() => record.querySelector('[data-field="gallery"]')?.textContent?.includes(`${before.length + 1} files`));
	await selectBucket(card, String(bucket.name ?? bucket.key));
	await click(await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select sunset.png"]')));
	await click(await waitFor(() => button('Select file', card)));
	await waitFor(() => !pickerCard());
	expect(row.gallery).toEqual([
		...before,
		expect.objectContaining({ id: dropped.id }),
		expect.objectContaining({ id: object.id }),
	]);
});

async function openCellPicker(targetCell: HTMLElement): Promise<HTMLElement> {
	await act(async () => {
		targetCell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }));
	});
	const item = await waitFor(() => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
		.find((el) => el.textContent?.trim() === 'Choose file'));
	await click(item);
	return waitFor(pickerCard);
}

it('retries a file write to the row already created by a draft picker', async () => {
	const { backends, bucket, cell, object } = await mountGrid({ failFirstFileWrite: true });
	const initialCount = backends.data.rows.DomainKind!.length;
	await click(await waitFor(() => button('Add row')));
	const card = await openCellPicker(await waitFor(() => cell('avatar', initialCount)));
	await selectBucket(card, String(bucket.name ?? bucket.key));
	await click(await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select sunset.png"]')));
	const confirm = await waitFor(() => button('Select file', card));
	await click(confirm);
	await waitFor(() => card.querySelector('[role="alert"]')?.textContent?.includes('The first file write failed.'));
	expect(backends.data.rows.DomainKind).toHaveLength(initialCount + 1);
	await click(confirm);
	await waitFor(() => !pickerCard());
	expect(backends.data.rows.DomainKind).toHaveLength(initialCount + 1);
	expect(backends.data.rows.DomainKind!.at(-1)?.avatar).toMatchObject({ id: object.id, key: object.key });
});

it('keeps a new row unsaved when its image column refuses the link', async () => {
	const { backends, cell } = await mountGrid();
	const initialCount = backends.data.rows.DomainKind!.length;
	await click(await waitFor(() => button('Add row')));
	const card = await openExternalLink(await openCellPicker(await waitFor(() => cell('avatar', initialCount))));
	await pasteLink(card, 'https://example.com/report.pdf');
	await waitFor(() => card.querySelector('[role="alert"]')?.textContent?.includes('This column takes images.'));
	expect(backends.data.rows.DomainKind).toHaveLength(initialCount);
});

it('opens the picker from a grid cell and accepts local and stored drops without writing malformed data', async () => {
	const { backends, cell, object, row } = await mountGrid();
	const avatar = cell('avatar')!;
	expect(avatar.querySelector('[aria-label="Choose file"]')).toBeNull();
	const card = await openCellPicker(avatar);
	await click(await waitFor(() => button('Cancel', card)));
	await waitFor(() => !pickerCard());

	const local = { types: ['Files'], files: [new File(['image'], 'local.png', { type: 'image/png' })] } as unknown as DataTransfer;
	await drag(avatar, 'dragenter', local);
	expect(avatar.dataset.dropTarget).toBe('true');
	await drag(avatar, 'dragleave', local);
	expect(avatar.dataset.dropTarget).toBeUndefined();
	await drag(avatar, 'dragover', local);
	await drag(avatar, 'drop', local);
	expect(avatar.dataset.dropTarget).toBeUndefined();
	await waitFor(() => (row.avatar as { filename?: string } | null)?.filename === 'local.png');
	await waitFor(() => cell('avatar')?.querySelector('[title*="local.png"]'));
	expect(backends.puts).toHaveLength(1);

	const gallery = cell('gallery')!;
	const before = Array.isArray(row.gallery) ? row.gallery.slice() : [];
	const stored = { types: [CONSTRUCTIVE_STORAGE_OBJECT_MIME], getData: () => JSON.stringify(object) };
	await drag(gallery, 'dragover', stored);
	expect(gallery.dataset.dropTarget).toBe('true');
	await drag(gallery, 'drop', stored);
	await waitFor(() => Array.isArray(row.gallery) && row.gallery.length === before.length + 1);
	expect(row.gallery).toEqual([...before, expect.objectContaining({ id: object.id, key: object.key })]);
	await waitFor(() => cell('gallery')?.textContent?.includes(`${before.length + 1} files`));
	const second = { ...object, id: '00000000-0000-4000-8000-0000000000fa', key: 'photos/second.png' };
	await drag(cell('gallery')!, 'drop', { ...stored, getData: () => JSON.stringify(second) });
	await waitFor(() => Array.isArray(row.gallery) && row.gallery.length === before.length + 2);
	expect(row.gallery).toEqual([
		...before,
		expect.objectContaining({ id: object.id, key: object.key }),
		expect.objectContaining({ id: second.id, key: second.key }),
	]);
	const saved = row.gallery;
	await drag(gallery, 'drop', { ...stored, getData: () => '{"id":true}' });
	expect(toast.error).toHaveBeenCalledWith({ message: 'The dropped storage file could not be read.' });
	expect(row.gallery).toEqual(saved);
	expect(backends.puts).toHaveLength(1);
});

const VIMEO = 'https://vimeo.com/76979871';

async function pasteLink(within: ParentNode, url: string) {
	if (!within.querySelector('[aria-label="External link URL"]')) await click(await waitFor(() => button('Use external link', within)));
	const input = await waitFor(() => within.querySelector<HTMLInputElement>('[aria-label="External link URL"]'));
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, url);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
	await click(await waitFor(() => button('Use link', within)));
}

async function openExternalLink(picker: HTMLElement) {
	const addTrigger = await waitFor(() => picker.querySelector<HTMLElement>('[aria-label="Add content"]'));
	await selectMenuItem(addTrigger, 'Add from URL', 'menuitem');
	const card = await waitFor(linkCard);
	expect(picker.querySelector('[aria-label="External link URL"]')).toBeNull();
	return card;
}

async function openRecordPicker(grid: Awaited<ReturnType<typeof mountGrid>>, field: string) {
	await act(async () => { grid.handle.current!.openRecord(String(grid.row.id)); });
	const record = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"]'));
	await click(await waitFor(() => record.querySelector<HTMLElement>(`[data-field="${field}"] [data-slot="record-field-open-file-picker-card"]`)));
	return waitFor(pickerCard);
}

it.each([
	['document', { url: VIMEO, provider: 'vimeo', mime: 'video/vimeo' }],
	['attachmentLink', VIMEO],
])('writes an external link to the %s column', async (field, stored) => {
	const grid = await mountGrid();
	const picker = await openRecordPicker(grid, field);
	const card = await openExternalLink(picker);
	expect(button('Use link', card)?.disabled).toBe(true);
	await pasteLink(card, VIMEO);
	await waitFor(() => !pickerCard() && !linkCard());
	expect(document.querySelector('[data-slot="sheets-record-stack-card"]')).not.toBeNull();
	expect(grid.row[field]).toEqual(stored);
});

it('closes the External Link card when cancelling its File Picker', async () => {
	const grid = await mountGrid();
	const picker = await openRecordPicker(grid, 'document');
	await openExternalLink(picker);
	const before = grid.row.document;
	await click(button('Cancel', picker)!);
	await waitFor(() => !pickerCard() && !linkCard());
	expect(document.querySelector('[data-slot="sheets-record-stack-card"]')).not.toBeNull();
	expect(grid.row.document).toEqual(before);
});

it('appends an external link to a list and leaves the files already there', async () => {
	const grid = await mountGrid();
	const before = (grid.row.gallery as unknown[] | null) ?? [];
	const card = await openExternalLink(await openRecordPicker(grid, 'gallery'));
	await pasteLink(card, 'https://youtu.be/dQw4w9WgXcQ');
	await waitFor(() => !pickerCard() && !linkCard());
	expect(grid.row.gallery).toEqual([...before, { url: 'https://youtu.be/dQw4w9WgXcQ', provider: 'youtube', mime: 'video/youtube' }]);
});

it('refuses a document link on an image column and accepts an image link', async () => {
	const grid = await mountGrid();
	const before = grid.row.avatar;
	const picker = await openRecordPicker(grid, 'avatar');
	const card = await openExternalLink(picker);
	await pasteLink(card, 'https://example.com/report.pdf');
	await waitFor(() => card.querySelector('[role="alert"]'));
	expect(card.querySelector<HTMLInputElement>('[aria-label="External link URL"]')?.value).toBe('https://example.com/report.pdf');
	expect(grid.row.avatar).toEqual(before);
	await click(button('Cancel', card)!);
	await waitFor(() => !linkCard());
	expect(pickerCard()).toBe(picker);
	await pasteLink(await openExternalLink(picker), 'https://example.com/photo.png');
	await waitFor(() => !pickerCard() && !linkCard());
	expect(grid.row.avatar).toEqual({ url: 'https://example.com/photo.png', provider: 'external', mime: 'image/png' });
});

it('saves an external link from the grid cell editor', async () => {
	const grid = await mountGrid();
	await act(async () => { grid.cell('document')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
	const overlay = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-editor-overlay"]'));
	await pasteLink(overlay, VIMEO);
	await click(await waitFor(() => button('Save', overlay)));
	await waitFor(() => (grid.row.document as { provider?: string } | null)?.provider === 'vimeo');
	expect(grid.row.document).toEqual({ url: VIMEO, provider: 'vimeo', mime: 'video/vimeo' });
});

it('keeps the cell editor picker open on a refused link, and closes it on an accepted one', async () => {
	const { cell } = await mountGrid();
	await act(async () => { cell('avatar')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
	const overlay = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="sheets-editor-overlay"]'));
	await click(await waitFor(() => button('Choose from storage', overlay)));
	const modal = await waitFor(() => Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((dialog) =>
		!overlay.contains(dialog) && dialog.textContent?.includes('Choose file from storage')));
	await pasteLink(modal, 'https://example.com/report.pdf');
	expect(toast.error).toHaveBeenCalledWith({ message: 'This column takes images. Enter an image, Vimeo or YouTube link.' });
	expect(modal.isConnected).toBe(true);
	expect(modal.querySelector<HTMLInputElement>('[aria-label="External link URL"]')?.value).toBe('https://example.com/report.pdf');
	await pasteLink(modal, 'https://example.com/photo.png');
	await waitFor(() => !modal.isConnected);
	expect(overlay.textContent).toContain('photo.png');
});

it('browses thumbnails, filters by type, shows details and submits the chosen file', async () => {
	const pdf = { ...OBJECT, id: '00000000-0000-4000-8000-0000000000fc', key: 'docs/notes.pdf', filename: 'notes.pdf', mimeType: 'application/pdf' };
	const image = { ...OBJECT, downloadUrl: 'https://cdn.example.com/sunset.png' };
	const save = vi.fn();
	function Launch() {
		const stack = useCardStack();
		return <button onClick={() => openFilePickerCard(stack, { transport: { ...transport, listObjects: async () => [image, pdf] }, onCommit: save })}>Open</button>;
	}
	await act(async () => root.render(<CardStackProvider><Launch /><CardStackViewport /></CardStackProvider>));
	await click(button('Open')!);
	const card = await waitFor(pickerCard);
	const tile = (name: string) => card.querySelector<HTMLElement>(`[aria-label="Select ${name}"]`);
	await waitFor(() => tile('notes.pdf'));
	expect(card.querySelector(`img[src="${image.downloadUrl}"]`)).not.toBeNull();
	await selectMenuItem(card.querySelector<HTMLElement>('[aria-label="Filter by file type"]')!, 'Documents', 'menuitemcheckbox');
	await waitFor(() => !tile('notes.pdf'));
	await click(tile('sunset.png')!);
	await click(await waitFor(() => card.querySelector<HTMLElement>('[aria-label="File details"]')));
	const details = await waitFor(() => document.querySelector<HTMLElement>('[data-slot="popover-content"]'));
	expect(details.textContent).toContain('sunset.png');
	expect(details.textContent).toContain('16 B');
	await click(button('Select file', card)!);
	await waitFor(() => save.mock.calls.length > 0);
	expect(save).toHaveBeenCalledWith([expect.objectContaining({ id: image.id })]);
});

it.each([
	['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'youtube', 'dQw4w9WgXcQ'],
	['https://youtube.com/shorts/dQw4w9WgXcQ', 'youtube', 'dQw4w9WgXcQ'],
	['https://player.vimeo.com/video/76979871?h=abc', 'vimeo', '76979871'],
	['https://vimeo.com/channels/staffpicks/76979871', 'vimeo', '76979871'],
	['https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'external', undefined],
	['https://example.com/vimeo.com/76979871', 'external', undefined],
])('reads the provider of %s', (url, provider, videoId) => {
	expect(parseExternalLink(url)).toMatchObject({ provider, ...(videoId ? { videoId } : {}) });
});

it.each(['javascript:alert(1)', 'ftp://example.com/a.png', 'vimeo.com/76979871', 'https://exa mple.com', ''])('rejects %j, which the column domains refuse', (url) => {
	expect(parseExternalLink(url)).toBeNull();
});

it('lights up compatible cells during a picker drag, rejects non-image objects on image columns, and clears state on drag end', async () => {
	const grid = await mountGrid();
	const beforeAvatar = grid.row.avatar;
	const pdfObject: StorageObject = {
		...OBJECT,
		id: '00000000-0000-4000-8000-0000000000fe',
		key: 'docs/report.pdf',
		filename: 'report.pdf',
		mimeType: 'application/pdf',
	};
	grid.backends.storage.rows.AppFile?.push({
		...grid.backends.storage.rows.AppFile[0],
		id: pdfObject.id,
		key: pdfObject.key,
		filename: pdfObject.filename,
		mimeType: pdfObject.mimeType,
		status: 'uploaded',
		isPublic: true,
	});

	const card = await openCellPicker(grid.cell('document')!);
	await selectBucket(card, String(grid.bucket.name ?? grid.bucket.key));
	const pdfTile = await waitFor(() => card.querySelector<HTMLElement>('[aria-label="Select report.pdf"]'));
	const avatarCell = grid.cell('avatar')!;
	const documentCell = grid.cell('document')!;

	const store = new Map<string, string>();
	const dt = {
		effectAllowed: 'none',
		dropEffect: 'none',
		files: [] as unknown as FileList,
		get types() { return Array.from(store.keys()); },
		setData(type: string, value: string) { store.set(type, value); },
		getData(type: string) { return store.get(type) ?? ''; },
		setDragImage: vi.fn(),
	};

	await act(async () => {
		const start = new Event('dragstart', { bubbles: true, cancelable: true });
		Object.defineProperty(start, 'dataTransfer', { value: dt });
		pdfTile.dispatchEvent(start);
	});
	// The drawer card slides ~80% aside on the next animation frame so the grid is exposed.
	const stackCard = card.closest<HTMLElement>('[data-slot="stack-card"]');
	if (stackCard) {
		await waitFor(() => stackCard.style.translate === '80% 0');
	}

	// Document cell accepts PDFs; image-only avatar cell does not.
	expect(documentCell.getAttribute('data-drop-ready')).toBe('true');
	expect(avatarCell.getAttribute('data-drop-ready')).toBeNull();

	await act(async () => {
		const over = new Event('dragover', { bubbles: true, cancelable: true });
		Object.defineProperty(over, 'dataTransfer', { value: dt });
		avatarCell.dispatchEvent(over);
	});
	expect(avatarCell.getAttribute('data-drop-incompatible')).toBe('true');
	expect(dt.dropEffect).toBe('none');

	await act(async () => {
		const drop = new Event('drop', { bubbles: true, cancelable: true });
		Object.defineProperty(drop, 'dataTransfer', { value: dt });
		avatarCell.dispatchEvent(drop);
	});
	await waitFor(() => vi.mocked(toast.error).mock.calls.length > 0);
	expect(toast.error).toHaveBeenCalledWith({ message: 'Please drop an image file.' });
	expect(grid.row.avatar).toEqual(beforeAvatar);
	expect(documentCell.getAttribute('data-drop-ready')).toBeNull();
	expect(avatarCell.getAttribute('data-drop-incompatible')).toBeNull();
});

it('lights up compatible cells during an OS file drag over the grid and clears on drag leave', async () => {
	const grid = await mountGrid();
	const region = container.querySelector<HTMLElement>('[role="region"]')!;
	const avatarCell = grid.cell('avatar')!;
	const documentCell = grid.cell('document')!;

	const file = new File(['img'], 'photo.png', { type: 'image/png' });
	const dt = {
		types: ['Files'],
		files: [file] as unknown as FileList,
		items: [{ kind: 'file', type: 'image/png' }],
		dropEffect: 'none',
	};

	await act(async () => {
		const enter = new Event('dragenter', { bubbles: true, cancelable: true });
		Object.defineProperty(enter, 'dataTransfer', { value: dt });
		region.dispatchEvent(enter);
	});

	expect(avatarCell.getAttribute('data-drop-ready')).toBe('true');
	expect(documentCell.getAttribute('data-drop-ready')).toBe('true');

	await act(async () => {
		const leave = new Event('dragleave', { bubbles: true, cancelable: true });
		Object.defineProperty(leave, 'dataTransfer', { value: dt });
		region.dispatchEvent(leave);
	});

	expect(avatarCell.getAttribute('data-drop-ready')).toBeNull();
	expect(documentCell.getAttribute('data-drop-ready')).toBeNull();
});
