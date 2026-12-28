/* @vitest-environment jsdom */

import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SheetsCell } from '../../../cell-model/sheets-cell';
import type { EditorProps } from '../editor-props';
import { GeometryEditorDom } from '../geometry-editor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../../utils/map-settings', () => ({
	useMapSettings: () => ({ tiles: null, placeSearch: null }),
}));

const LINE = { type: 'LineString', coordinates: [[0, 0], [1, 1], [2, 0]] } as const;

function makeProps(value: unknown, over: Partial<EditorProps> = {}): EditorProps {
	const cell: SheetsCell = { kind: 'custom', data: value, displayData: '', readonly: false } as SheetsCell;
	return {
		value,
		cell,
		colKey: 'location',
		rowId: 'row-1',
		rowIndex: 0,
		fieldMeta: undefined,
		onCommit: vi.fn(),
		onCommitPatch: vi.fn(),
		onCancel: vi.fn(),
		overlay: { maxHeight: 400, flipped: false },
		...over,
	};
}

function setTextarea(ta: HTMLTextAreaElement, text: string) {
	const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
	setter.call(ta, text);
	ta.dispatchEvent(new Event('input', { bubbles: true }));
}

function findSave(container: HTMLElement) {
	return Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Save');
}

describe('GeometryEditorDom (native EditorProps adapter)', () => {
	let root: Root;
	let container: HTMLDivElement;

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
		vi.clearAllMocks();
	});

	it('renders with data-slot and seeds the textarea from the raw geojson value', async () => {
		await act(async () => {
			root.render(<GeometryEditorDom {...makeProps(LINE)} />);
		});

		expect(container.querySelector('[data-slot="geometry-editor"]')).toBeTruthy();
		const ta = container.querySelector('textarea') as HTMLTextAreaElement;
		expect(ta).toBeTruthy();
		expect(JSON.parse(ta.value)).toEqual(LINE);
	});

	it('edit + Save commits the raw geojson value (onCommit only)', async () => {
		const onCommit = vi.fn();
		const onCommitPatch = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<GeometryEditorDom {...makeProps(LINE, { onCommit, onCommitPatch, onCancel })} />);
		});

		const ta = container.querySelector('textarea') as HTMLTextAreaElement;
		const next = { type: 'Point', coordinates: [3, 4] };
		await act(async () => {
			setTextarea(ta, JSON.stringify(next, null, 2));
		});

		const saveBtn = findSave(container);
		expect(saveBtn).toBeTruthy();
		await act(async () => {
			saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});

		expect(onCommit).toHaveBeenCalledTimes(1);
		// Value editor: commits the raw geojson string (compact, top-level geometry).
		expect(JSON.parse(onCommit.mock.calls[0][0] as string)).toEqual(next);
		expect(onCommitPatch).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('does not commit invalid JSON (Save disabled)', async () => {
		const onCommit = vi.fn();
		await act(async () => {
			root.render(<GeometryEditorDom {...makeProps(LINE, { onCommit })} />);
		});

		const ta = container.querySelector('textarea') as HTMLTextAreaElement;
		await act(async () => {
			setTextarea(ta, '{ not valid');
		});
		await act(async () => {
			findSave(container)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});

		expect(onCommit).not.toHaveBeenCalled();
	});

	it('synchronizes WKT and GeoJSON without losing explicit SRID and saves by shortcut', async () => {
		const onCommit = vi.fn();
		await act(async () => {
			root.render(<GeometryEditorDom {...makeProps(LINE, {
				onCommit,
				fieldMeta: {
					name: 'location',
					type: { gqlType: 'Geometry', pgType: 'geometry', isArray: false, encoding: { kind: 'geojson', srid: 3857 } },
				},
			})} />);
		});
		const tab = (name: string) => Array.from(container.querySelectorAll('[role="tab"]')).find((button) => button.textContent === name) as HTMLElement;
		await act(async () => tab('WKT').click());
		const wkt = container.querySelector<HTMLTextAreaElement>('#geometry-wkt')!;
		expect(wkt.value).toBe('SRID=3857;LINESTRING (0 0, 1 1, 2 0)');
		await act(async () => setTextarea(wkt, 'SRID=4326;LINESTRING (-3 4, -5 6)'));
		await act(async () => tab('GeoJSON').click());
		const json = container.querySelector<HTMLTextAreaElement>('#geometry-json')!;
		const next = { type: 'LineString', coordinates: [[-3, 4], [-5, 6]] };
		expect(JSON.parse(json.value)).toEqual(next);
		await act(async () => json.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })));
		expect(JSON.parse(onCommit.mock.calls[0][0] as string)).toEqual(next);
	});

	it('Escape cancels via onFinishedEditing(undefined) and never commits', async () => {
		const onCommit = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<GeometryEditorDom {...makeProps(LINE, { onCommit, onCancel })} />);
		});

		// The reused GeometryEditor's EditorFocusTrap binds Escape -> handleCancel ->
		// onFinishedEditing(undefined) -> onCancel.
		const ta = container.querySelector('textarea') as HTMLTextAreaElement;
		await act(async () => {
			ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		});

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onCommit).not.toHaveBeenCalled();
	});

	it('hands off the inline draft to a map card and only commits when saved there', async () => {
		const onCommit = vi.fn();
		function Host() {
			const [open, setOpen] = useState(true);
			return (
				<CardStackProvider>
					<button onClick={() => setOpen(true)}>Edit location</button>
					{open && <GeometryEditorDom {...makeProps(LINE, { onCommit, onCancel: () => setOpen(false) })} />}
					<CardStackViewport />
				</CardStackProvider>
			);
		}
		await act(async () => root.render(<Host />));

		const button = (label: string) => Array.from(document.querySelectorAll('button')).find(
			(item) => (item.getAttribute('aria-label') ?? item.textContent?.trim()) === label,
		)!;
		const card = () => document.querySelector<HTMLElement>('[data-slot="sheets-map-stack-card"]');

		await act(async () => button('WKT').click());
		await act(async () => setTextarea(container.querySelector<HTMLTextAreaElement>('#geometry-wkt')!, 'LINESTRING ('));
		await act(async () => button('Open in card').click());
		expect(container.querySelector('[data-slot="geometry-editor"]')).toBeNull();
		expect(card()?.querySelector('textarea[aria-label="WKT"]')).toHaveProperty('value', 'LINESTRING (');
		expect(card()?.querySelector('[role="alert"]')?.textContent).toContain('Invalid WKT');
		await act(async () => button('Save').click());
		expect(onCommit).not.toHaveBeenCalled();
		await act(async () => button('Cancel').click());
		await vi.waitFor(() => expect(card()).toBeNull());
		expect(onCommit).not.toHaveBeenCalled();

		await act(async () => button('Edit location').click());
		await act(async () => setTextarea(container.querySelector('textarea')!, ''));
		await act(async () => button('Open in card').click());
		expect(card()?.querySelector('textarea')).toHaveProperty('value', '');
		const next = { type: 'LineString', coordinates: [[-3, 4], [-5, 6]] };
		await act(async () => setTextarea(card()!.querySelector('textarea')!, JSON.stringify(next)));
		await act(async () => button('Save').click());
		expect(onCommit).toHaveBeenCalledExactlyOnceWith(JSON.stringify(next));
		await vi.waitFor(() => expect(card()).toBeNull());
	});

	it('keeps keyboard focus in the map card when the grid editor unmounts', async () => {
		const onGridKeyDown = vi.fn();
		function Host() {
			const [open, setOpen] = useState(false);
			return (
				<CardStackProvider>
					<button onClick={() => setOpen(true)} onKeyDown={onGridKeyDown}>Edit location</button>
					{open && <GeometryEditorDom {...makeProps(LINE, { onCancel: () => setOpen(false) })} />}
					<CardStackViewport />
				</CardStackProvider>
			);
		}
		await act(async () => root.render(<Host />));
		const grid = container.querySelector('button')!;
		await act(async () => {
			grid.focus();
			grid.click();
		});
		await act(async () => container.querySelector<HTMLButtonElement>('button[aria-label="Open in card"]')!.click());
		const card = document.querySelector('[data-slot="sheets-map-stack-card"]')!;
		expect(card.contains(document.activeElement)).toBe(true);
		await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true })));
		expect(onGridKeyDown).not.toHaveBeenCalled();
	});
});
