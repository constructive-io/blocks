import * as React from 'react';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InputOtp } from '../src/components/input-otp';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	root = undefined;
});

async function render(node: React.ReactNode) {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	await act(async () => root!.render(node));
}

function Harness({ onComplete }: { onComplete?: (value: string) => void }) {
	const [value, setValue] = useState('');
	return (
		<>
			<InputOtp value={value} onChange={setValue} onComplete={onComplete} groupEvery={3} />
			<output data-testid="value">{value}</output>
		</>
	);
}

const field = () => container!.querySelector<HTMLInputElement>('input')!;
const slots = () => Array.from(container!.querySelectorAll('[data-slot="input-otp-slot"]'));
const value = () => container!.querySelector('[data-testid="value"]')!.textContent;

async function type(input: HTMLInputElement, text: string) {
	const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
	await act(async () => {
		setter.call(input, text);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
}

async function paste(input: HTMLInputElement, text: string) {
	const event = new Event('paste', { bubbles: true, cancelable: true });
	Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
	await act(async () => input.dispatchEvent(event));
}

async function edit(input: HTMLInputElement, text: string, inputType: string) {
	await act(async () => {
		input.setRangeText(text, input.selectionStart!, input.selectionEnd!, 'end');
		input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data: text || null }));
		document.dispatchEvent(new Event('selectionchange'));
	});
}

describe('InputOtp', () => {
	it('mirrors the single field into one slot per digit', async () => {
		await render(<Harness />);
		await type(field(), '42');
		expect(value()).toBe('42');
		expect(slots().map((slot) => slot.textContent)).toEqual(['4', '2', '', '', '', '']);
	});

	it('drops non-digits', async () => {
		await render(<Harness />);
		await type(field(), '4a');
		expect(value()).toBe('4');
	});

	it('keeps digits typed or pasted in other numeral systems', async () => {
		await render(<Harness />);
		await type(field(), '\u0661\u0662\u0663');
		expect(value()).toBe('123');
		await type(field(), '\u06F4\u06F5\u06F6');
		expect(value()).toBe('456');
		await type(field(), '\uFF17\uFF18\u0969');
		expect(value()).toBe('783');
		await paste(field(), '\u0664\u0665\u0666 \u0667\u0668\u0669');
		expect(value()).toBe('456789');
	});

	it('strips separators from a pasted code and reports completion', async () => {
		const onComplete = vi.fn();
		await render(<Harness onComplete={onComplete} />);
		await act(async () => field().setSelectionRange(0, 0));
		await paste(field(), '123 456');
		expect(value()).toBe('123456');
		expect(onComplete).toHaveBeenCalledWith('123456');
	});

	it('lets a complete code replace the value wherever the caret is', async () => {
		await render(<Harness />);
		await type(field(), '99');
		await act(async () => field().setSelectionRange(1, 1));
		await paste(field(), '123456');
		expect(value()).toBe('123456');
	});

	it('completes again only when a full code changes', async () => {
		const onComplete = vi.fn();
		await render(<Harness onComplete={onComplete} />);
		await type(field(), '123456');
		await paste(field(), '123456');
		expect(onComplete).toHaveBeenCalledTimes(1);
		await type(field(), '123457');
		expect(onComplete).toHaveBeenLastCalledWith('123457');
		expect(onComplete).toHaveBeenCalledTimes(2);
	});

	it('inserts a retyped digit after an interior Backspace without replacing the next digit', async () => {
		const onComplete = vi.fn();
		await render(<Harness onComplete={onComplete} />);
		const input = field();
		await type(input, '123456');
		await act(async () => {
			input.focus();
			input.setSelectionRange(2, 3);
			document.dispatchEvent(new Event('selectionchange'));
		});

		await edit(input, '', 'deleteContentBackward');
		expect(value()).toBe('12456');
		expect(onComplete).toHaveBeenCalledTimes(1);

		await edit(input, '9', 'insertText');
		expect(value()).toBe('129456');
		expect(slots().map((slot) => slot.textContent)).toEqual(['1', '2', '9', '4', '5', '6']);
		expect(onComplete).toHaveBeenCalledTimes(2);
		expect(onComplete).toHaveBeenLastCalledWith('129456');
	});

	it('still selects a digit when the caret moves away from the deletion', async () => {
		await render(<Harness />);
		const input = field();
		await type(input, '123456');
		await act(async () => {
			input.focus();
			input.setSelectionRange(2, 3);
			document.dispatchEvent(new Event('selectionchange'));
		});

		await edit(input, '', 'deleteContentBackward');
		await act(async () => {
			input.setSelectionRange(0, 0);
			document.dispatchEvent(new Event('selectionchange'));
		});
		await edit(input, '9', 'insertText');
		expect(value()).toBe('92456');
	});

	it('replaces the digit when clicking again at the deletion position', async () => {
		await render(<Harness />);
		const input = field();
		await type(input, '123456');
		await act(async () => {
			input.focus();
			input.setSelectionRange(2, 3);
			document.dispatchEvent(new Event('selectionchange'));
		});

		await edit(input, '', 'deleteContentBackward');
		await act(async () => {
			input.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
			input.click();
		});
		await edit(input, '9', 'insertText');
		expect(value()).toBe('12956');
	});

	it('can retype from empty after deleting the whole code', async () => {
		await render(<Harness />);
		const input = field();
		await type(input, '123456');
		await act(async () => {
			input.focus();
			input.select();
		});

		await edit(input, '', 'deleteContentBackward');
		expect(value()).toBe('');
		await edit(input, '9', 'insertText');
		expect(value()).toBe('9');
	});


	it('exposes one labelled field and marks it invalid', async () => {
		await render(<InputOtp isInvalid aria-label="Verification code" />);
		expect(container!.querySelectorAll('input')).toHaveLength(1);
		expect(field().getAttribute('aria-label')).toBe('Verification code');
		expect(field().getAttribute('aria-invalid')).toBe('true');
		expect(slots().every((slot) => slot.getAttribute('aria-hidden') === 'true')).toBe(true);
	});

	it('stays left to right inside a right-to-left page', async () => {
		await render(
			<div dir="rtl">
				<InputOtp aria-label="Verification code" groupEvery={3} />
			</div>,
		);

		expect(container!.querySelector('[data-slot="input-otp"]')?.getAttribute('dir')).toBe('ltr');
	});
});
