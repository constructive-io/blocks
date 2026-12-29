import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

// jsdom has no PointerEvent; MouseEvent carries the button and coordinates a drag reads.
beforeEach(() => {
	vi.stubGlobal('PointerEvent', window.PointerEvent ?? MouseEvent);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

function renderField(type: string, props: Record<string, unknown>, initial?: unknown) {
	const onChange = vi.fn();
	const document: UIDocument = {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'color-doc',
		page: {
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children: [{ type, key: 'color', props: { name: 'color', label: 'Color', ...props }, children: [] }],
				},
			],
		},
	};
	render(
		<DocumentRenderer
			document={document}
			registry={defaultBlockRegistry}
			initialValues={initial === undefined ? {} : { color: initial }}
			onChange={onChange}
		/>,
	);
	return { onChange, last: () => onChange.mock.lastCall?.[0]?.color };
}

function press(element: HTMLElement, type: 'pointerDown' | 'pointerMove' | 'pointerUp', clientX: number, clientY: number) {
	element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
	fireEvent[type](element, { button: 0, pointerId: 1, clientX, clientY });
}

describe('ColorPicker', () => {
	it('keeps the hue when a drag passes through black, and stops when the pointer lifts', () => {
		const { onChange, last } = renderField('ColorPicker', { variant: 'inline' }, '#0000FF');
		const area = screen.getByRole('slider', { name: 'Saturation and brightness' });

		press(area, 'pointerDown', 200, 100);
		expect(last()).toBe('#000000');
		press(area, 'pointerMove', 200, 0);
		expect(last()).toBe('#0000FF');
		press(area, 'pointerUp', 200, 0);

		const calls = onChange.mock.calls.length;
		press(area, 'pointerMove', 0, 0);
		expect(onChange).toHaveBeenCalledTimes(calls);
	});

	it('edits hue and opacity from the keyboard and stores translucent colors as 8-digit hex', () => {
		const { last } = renderField('ColorPicker', { variant: 'inline', alpha: true }, '#FF0000');

		fireEvent.keyDown(screen.getByRole('slider', { name: 'Opacity' }), { key: 'Home' });
		expect(last()).toBe('#FF000000');
		fireEvent.keyDown(screen.getByRole('slider', { name: 'Opacity' }), { key: 'End' });
		expect(last()).toBe('#FF0000');
	});

	it('edits the same color as HEX, RGB, and HSL, ignoring half-typed codes', () => {
		const { onChange, last } = renderField('ColorPicker', { variant: 'inline' });

		const hex = screen.getByRole('textbox', { name: 'Hex color' }) as HTMLInputElement;
		expect(hex.value).toBe('');
		fireEvent.change(hex, { target: { value: '#00F' } });
		expect(onChange).not.toHaveBeenCalled();
		fireEvent.blur(hex);
		expect(last()).toBe('#0000FF');

		fireEvent.click(screen.getByRole('button', { name: 'rgb' }));
		fireEvent.change(screen.getByRole('textbox', { name: 'Red' }), { target: { value: '255' } });
		expect(last()).toBe('#FF00FF');

		fireEvent.click(screen.getByRole('button', { name: 'hsl' }));
		expect((screen.getByRole('textbox', { name: 'Hue' }) as HTMLInputElement).value).toBe('300');
		fireEvent.change(screen.getByRole('textbox', { name: 'Hue' }), { target: { value: '120' } });
		expect(last()).toBe('#00FF00');

		const lightness = screen.getByRole('textbox', { name: 'Lightness' });
		for (const [extreme, hexValue] of [['0', '#000000'], ['100', '#FFFFFF']] as const) {
			fireEvent.change(lightness, { target: { value: extreme } });
			expect(last()).toBe(hexValue);
			fireEvent.change(lightness, { target: { value: '50' } });
			expect(last()).toBe('#00FF00');
		}
	});

	it('does not change a read-only color', () => {
		const { onChange } = renderField('ColorPicker', { variant: 'inline', readOnly: true }, '#0000FF');

		press(screen.getByRole('slider', { name: 'Saturation and brightness' }), 'pointerDown', 10, 10);
		fireEvent.keyDown(screen.getByRole('slider', { name: 'Hue' }), { key: 'Home' });
		expect(onChange).not.toHaveBeenCalled();
	});
});

describe('ColorTokenField', () => {
	it('stores a palette name, and null once cleared', async () => {
		const { last } = renderField('ColorTokenField', {});

		fireEvent.click(screen.getByLabelText('Color'));
		fireEvent.click(await screen.findByRole('radio', { name: 'Teal' }));
		expect(last()).toBe('teal');

		fireEvent.click(screen.getByRole('button', { name: 'Clear color' }));
		expect(last()).toBeNull();
	});

	it('normalizes a typed color in the swatch input and discards text that is not one', () => {
		const { onChange, last } = renderField('ColorTokenField', { variant: 'input' });
		const input = screen.getByLabelText('Color') as HTMLInputElement;

		fireEvent.change(input, { target: { value: 'nonsense' } });
		fireEvent.blur(input);
		expect(onChange).not.toHaveBeenCalled();
		expect(input.value).toBe('');

		fireEvent.change(input, { target: { value: 'rgb(59 130 246)' } });
		expect(last()).toBe('#3B82F6');
		fireEvent.change(input, { target: { value: 'rgb(100% 128 0 / 50%)' } });
		expect(last()).toBe('#FF8000');
		fireEvent.change(input, { target: { value: 'hsl(-120 100% 50%)' } });
		expect(last()).toBe('#0000FF');
	});
});
