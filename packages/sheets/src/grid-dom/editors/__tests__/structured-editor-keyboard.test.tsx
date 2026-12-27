/* @vitest-environment jsdom */

import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { ColumnModel } from '@constructive-io/data';
import type { EditorProps } from '../editor-props';
import { RangeEditorDom } from '../range-editor';
import { RecordEditorDom } from '../record-editor';
import { SelectEditorDom } from '../select-editor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function props(value: unknown, column: ColumnModel) {
	return {
		value, column, colKey: column.name, rowId: 'row-1', rowIndex: 0,
		cell: { kind: 'text', data: value, displayData: '', readonly: false },
		onCommit: vi.fn(), onCancel: vi.fn(), overlay: { maxHeight: 400, flipped: false },
	} satisfies EditorProps;
}

async function mount(element: ReactNode, test: (container: HTMLElement) => Promise<void>) {
	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);
	try {
		await act(async () => root.render(element));
		await test(container);
	} finally {
		await act(async () => root.unmount());
		container.remove();
	}
}

async function key(target: HTMLElement, value: string, modifiers: KeyboardEventInit = {}) {
	await act(async () => target.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, ...modifiers })));
}

const header = (container: HTMLElement) => container.querySelector('[data-slot="editor-header"]')?.textContent;

it('updates range notation as a bound opens, supports both save shortcuts, and cancels with Escape', async () => {
	const column = { name: 'limits', value: { kind: 'range' } } as ColumnModel;
	const editor = props({ start: { value: 1, inclusive: true }, end: { value: 10, inclusive: false } }, column);
	await mount(<RangeEditorDom {...editor} />, async (container) => {
		expect(header(container)).toContain('[1, 10)');
		const checkboxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
		await act(async () => checkboxes[1].click());
		expect(header(container)).toContain('(-∞, 10)');
		const end = container.querySelector<HTMLInputElement>('[aria-label="End value"]')!;
		await key(end, 'Enter');
		await key(end, 'Enter', { ctrlKey: true });
		expect(editor.onCommit).toHaveBeenCalledTimes(2);
		expect(editor.onCommit).toHaveBeenLastCalledWith({ start: null, end: { value: '10', inclusive: false } });
		await key(end, 'Escape');
		expect(editor.onCancel).toHaveBeenCalledOnce();
	});
});

it('annotates a composite and saves its fields from either Enter shortcut', async () => {
	const column = {
		name: 'address',
		value: { kind: 'composite', input: { fields: ['street', 'zip'].map((name) => ({ name, value: { typeName: 'String' } })) } },
	} as unknown as ColumnModel;
	const editor = props({ street: 'Main', zip: '01234' }, column);
	await mount(<RecordEditorDom {...editor} />, async (container) => {
		expect(header(container)).toContain('2 fields');
		const input = container.querySelector('input')!;
		await key(input, 'Enter');
		await key(input, 'Enter', { metaKey: true });
		expect(editor.onCommit).toHaveBeenCalledTimes(2);
		expect(editor.onCommit).toHaveBeenLastCalledWith({ street: 'Main', zip: '01234' });
	});
});

it('jumps to the list ends and toggles the active choice before saving a multi-select', async () => {
	const column = {
		name: 'labels',
		value: { kind: 'enum', isArray: true, options: ['Alpha', 'Beta', 'Gamma'].map((label) => ({ label, value: label.toLowerCase() })) },
	} as unknown as ColumnModel;
	const editor = props([], column);
	await mount(<SelectEditorDom {...editor} />, async (container) => {
		const list = container.querySelector<HTMLElement>('[role="listbox"]')!;
		expect(header(container)).not.toContain('selected');
		await key(list, 'End');
		await key(list, ' ');
		expect(header(container)).toContain('1 selected');
		await key(list, 'Home');
		await key(list, ' ');
		expect(header(container)).toContain('2 selected');
		await key(list, 'Enter', { ctrlKey: true });
		expect(editor.onCommit).toHaveBeenCalledWith(['gamma', 'alpha']);
	});
});
