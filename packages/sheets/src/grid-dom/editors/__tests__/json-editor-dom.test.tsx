/* @vitest-environment jsdom */

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SheetsCell } from '../../../cell-model/sheets-cell';
import type { EditorProps } from '../editor-props';
import { JsonEditorDom } from '../json-editor';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeProps(value: unknown, over: Partial<EditorProps> = {}): EditorProps {
	const cell: SheetsCell = { kind: 'text', data: value, displayData: '', readonly: false };
	return {
		value,
		cell,
		colKey: 'config',
		rowId: 'row-1',
		rowIndex: 0,
		onCommit: vi.fn(),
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

describe('JsonEditorDom (native EditorProps adapter)', () => {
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

	it('formats and minifies JSON, preserves indentation, and reports the parser error before save', async () => {
		const onCommit = vi.fn();
		await act(async () => root.render(<JsonEditorDom {...makeProps({ a: 1 }, { onCommit })} />));
		const textarea = container.querySelector('textarea')!;
		const button = (label: string) => [...container.querySelectorAll('button')].find((entry) => entry.textContent === label)!;
		const key = async (value: string, modifiers: KeyboardEventInit = {}) =>
			act(async () => textarea.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, ...modifiers })));

		await act(async () => button('Minify').click());
		expect(textarea.value).toBe('{"a":1}');
		await key('F', { shiftKey: true, altKey: true });
		expect(textarea.value).toBe('{\n  "a": 1\n}');
		textarea.setSelectionRange(2, 2);
		await key('Tab');
		expect(textarea.value).toBe('{\n    "a": 1\n}');
		await key('s', { ctrlKey: true });
		expect(onCommit).toHaveBeenCalledWith({ a: 1 });

		await act(async () => setTextarea(textarea, '{"a":'));
		expect(container.querySelector('[role="alert"]')?.textContent).toContain('Unexpected end of JSON input');
		expect(button('Format').disabled).toBe(true);
		await key('Enter', { metaKey: true });
		expect(onCommit).toHaveBeenCalledTimes(1);
		await act(async () => setTextarea(textarea, ''));
		expect(button('Minify').disabled).toBe(true);
		expect(container.querySelector('[role="alert"]')).toBeNull();
	});

	it('Escape cancels via onFinished(undefined) and never commits', async () => {
		const onCommit = vi.fn();
		const onCancel = vi.fn();
		await act(async () => {
			root.render(<JsonEditorDom {...makeProps({ a: 1 }, { onCommit, onCancel })} />);
		});

		// The reused JsonEditor binds a native keydown listener on its key container;
		// Escape there routes to onFinished(undefined) -> onCancel.
		const ta = container.querySelector('textarea') as HTMLTextAreaElement;
		await act(async () => {
			ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		});

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onCommit).not.toHaveBeenCalled();
	});
});
