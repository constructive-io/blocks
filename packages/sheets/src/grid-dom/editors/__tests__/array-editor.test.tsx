/* @vitest-environment jsdom */

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ColumnModel } from '@constructive-io/data';

import type { SheetsCell } from '../../../cell-model/sheets-cell';
import { ArrayEditorDom } from '../array-editor';
import type { EditorProps } from '../editor-props';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeProps(value: unknown, over: Partial<EditorProps> = {}): EditorProps {
	const cell: SheetsCell = { kind: 'badges', data: value, displayData: '', readonly: false };
	return {
		value,
		cell,
		colKey: 'tags',
		rowId: 'row-1',
		rowIndex: 0,
		onCommit: vi.fn(),
		onCommitPatch: vi.fn(),
		onCancel: vi.fn(),
		overlay: { maxHeight: 400, flipped: false },
		...over,
	};
}

function typeInto(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
	// React tracks the input's value via its own setter; bypass it so the change
	// event reflects the new value (jsdom controlled-input idiom).
	const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
	const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set!;
	setter.call(input, text);
	input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('ArrayEditorDom (native EditorProps adapter)', () => {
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

	it('typed input + Save commits the merged array via onCommit', async () => {
		const onCommit = vi.fn();
		const onCommitPatch = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<ArrayEditorDom {...makeProps(['a'], { onCommit, onCommitPatch, onCancel })} />);
		});

		const input = container.querySelector('input') as HTMLInputElement;
		await act(async () => {
			typeInto(input, 'b');
		});
		const saveBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Save'));
		expect(saveBtn).toBeTruthy();
		await act(async () => {
			saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});

		expect(onCommit).toHaveBeenCalledTimes(1);
		expect(onCommit).toHaveBeenCalledWith(['a', 'b']);
		// Value-native editor commits through onCommit, never the self-commit patch path.
		expect(onCommitPatch).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('Cmd/Ctrl+Enter saves the pending input via onCommit', async () => {
		const onCommit = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<ArrayEditorDom {...makeProps([], { onCommit, onCancel })} />);
		});

		const input = container.querySelector('input') as HTMLInputElement;
		await act(async () => {
			typeInto(input, 'x');
		});
		// The reused ArrayEditor binds a native keydown listener; Cmd/Ctrl+Enter saves.
		await act(async () => {
			input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true }));
		});

		expect(onCommit).toHaveBeenCalledTimes(1);
		expect(onCommit).toHaveBeenCalledWith(['x']);
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('focuses the item input, updates the count and clears a validation error on edit or removal', async () => {
		const column = { name: 'values', value: { kind: 'integer', isArray: true } } as ColumnModel;
		await act(async () => root.render(<ArrayEditorDom {...makeProps([1], { column })} />));
		const input = container.querySelector('input')!;
		const header = container.querySelector('[data-slot="editor-header"]')!;
		const press = async (key: string, modifiers: KeyboardEventInit = {}) =>
			act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...modifiers })));
		expect(document.activeElement).toBe(input);
		expect(header.textContent).toContain('1 item');
		await act(async () => typeInto(input, 'not a number'));
		await press('Enter', { ctrlKey: true });
		expect(container.querySelector('[role="alert"]')?.textContent).toContain('Item 2');
		await act(async () => typeInto(input, '2'));
		expect(container.querySelector('[role="alert"]')).toBeNull();
		await press('Enter');
		expect(header.textContent).toContain('3 items');
		await press('Enter', { ctrlKey: true });
		expect(container.querySelector('[role="alert"]')).not.toBeNull();
		await press('Backspace');
		expect(container.querySelector('[role="alert"]')).toBeNull();
		expect(header.textContent).toContain('2 items');
	});

	it.each([
		['text', '{"rug, runner","Gray",NULL}', 'Gray', 'Grey', null, ['rug, runner', 'Grey']],
		['integer', '{1,2,3}', '2', '42', 'not a number', [1, 42]],
		['uuid', '{a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11}', 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'invalid', ['b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11']],
	])('edits existing %s items from a PostgreSQL array literal without appending the replacement', async (kind, literal, item, replacement, invalid, expected) => {
		const column = { name: 'values', value: { kind, isArray: true } } as ColumnModel;
		const onCommit = vi.fn();
		await act(async () => root.render(<ArrayEditorDom {...makeProps(literal, { column, onCommit })} />));
		const button = (label: string) => Array.from(container.querySelectorAll('button')).find(
			(entry) => entry.getAttribute('aria-label') === label || entry.textContent?.trim() === label,
		);
		await act(async () => button(`Edit ${item}`)!.click());
		const input = container.querySelector('input')!;
		expect(input.value).toBe(item);
		if (invalid) {
			await act(async () => typeInto(input, invalid));
			await act(async () => button('Save')!.click());
			expect(container.querySelector('[role="alert"]')?.textContent).toContain('Item');
			expect(onCommit).not.toHaveBeenCalled();
		}
		await act(async () => typeInto(input, replacement));
		await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
		if (kind === 'text' || kind === 'integer') {
			await act(async () => button(kind === 'text' ? 'Remove null' : 'Remove 3')!.click());
		}
		await act(async () => button('Save')!.click());
		expect(onCommit).toHaveBeenCalledExactlyOnceWith(expected);
	});

	it('preserves line breaks when editing and saving a multiline text item', async () => {
		const column = { name: 'values', value: { kind: 'text', isArray: true } } as ColumnModel;
		const onCommit = vi.fn();
		const original = 'First line\nSecond line';
		await act(async () => root.render(<ArrayEditorDom {...makeProps([original, 'other'], { column, onCommit })} />));
		const edit = Array.from(container.querySelectorAll('button')).find((button) => button.getAttribute('aria-label') === `Edit ${original}`)!;
		await act(async () => edit.click());
		const input = container.querySelector<HTMLInputElement | HTMLTextAreaElement>('[aria-label="Edit item"]')!;
		expect(input.value).toBe(original);
		await act(async () => typeInto(input, 'First line\nUpdated second line'));
		await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true })));
		expect(onCommit).toHaveBeenCalledExactlyOnceWith(['First line\nUpdated second line', 'other']);
	});

	it('can add the first item to an empty PostgreSQL array', async () => {
		const onCommit = vi.fn();
		await act(async () => root.render(<ArrayEditorDom {...makeProps('{}', { onCommit })} />));
		expect(container.textContent).not.toContain('{}');
		await act(async () => typeInto(container.querySelector('input')!, 'furniture'));
		await act(async () => Array.from(container.querySelectorAll('button')).find((entry) => entry.textContent?.trim() === 'Save')!.click());
		expect(onCommit).toHaveBeenCalledExactlyOnceWith(['furniture']);
	});

	it('Escape cancels via onFinished(undefined) and never commits', async () => {
		const onCommit = vi.fn();
		const onCommitPatch = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<ArrayEditorDom {...makeProps(['a'], { onCommit, onCommitPatch, onCancel })} />);
		});

		const input = container.querySelector('input') as HTMLInputElement;
		await act(async () => {
			input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		});

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onCommit).not.toHaveBeenCalled();
		expect(onCommitPatch).not.toHaveBeenCalled();
	});
});
