import { fireEvent, render, screen, within } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import type { UINode } from 'blocks-schema';
import { expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

function translated(name: string, label: string, control: string, props: Record<string, unknown> = {}): UINode {
	return {
		type: 'TranslationsField',
		key: name,
		props: { name, label, ...props },
		children: [{ type: control, key: 'control', props: {}, children: [] }],
	};
}

function renderFields(initialValues: Record<string, unknown>, ...fields: UINode[]) {
	const onChange = vi.fn();
	render(
		<DocumentRenderer
			document={{
				formatVersion: '1.0',
				type: 'UISchema',
				id: 'translations',
				page: {
					type: 'FormLocaleProvider',
					key: 'locales',
					props: { locales: ['en', 'es'] },
					children: [{ type: 'LocaleSwitcher', key: 'switcher', props: {}, children: [] }, ...fields],
				},
			}}
			registry={defaultBlockRegistry}
			initialValues={initialValues}
			onChange={onChange}
		/>,
	);
	return onChange;
}

function pick(group: string, locale: RegExp) {
	fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name: locale }));
}

it('switches every field together, lets one field differ, and edits only the active language', () => {
	const onChange = renderFields(
		{ title: { en: 'Hello', es: 'Hola' }, body: { en: 'World' } },
		translated('title', 'Title', 'Input'),
		translated('body', 'Body', 'Textarea'),
	);

	pick('Form language', /Spanish/);
	expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Hola');
	expect(screen.getByLabelText('Body')).toHaveProperty('value', '');
	expect(screen.getByLabelText('Body')).toHaveProperty('placeholder', 'World');
	expect(screen.getByRole('status').textContent).toBe('1/2 translated');

	fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Mundo' } });
	expect(onChange).toHaveBeenLastCalledWith({
		title: { en: 'Hello', es: 'Hola' },
		body: { en: 'World', es: 'Mundo' },
	});
	expect(screen.getByRole('status').textContent).toBe('2/2 translated');

	pick('Title language', /English/);
	expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Hello');
	expect(screen.getByLabelText('Body')).toHaveProperty('value', 'Mundo');

	pick('Form language', /Spanish/);
	expect(screen.getByLabelText('Title')).toHaveProperty('value', 'Hola');
});

it('writes translation rows keyed by langCode without losing sibling columns or row ids', () => {
	const table = { storage: 'table' };
	const onChange = renderFields(
		{ title: 'Hello', body: 'World', translations: [{ id: 'r1', langCode: 'es', title: 'Hola', body: null }] },
		translated('title', 'Title', 'Input', table),
		translated('body', 'Body', 'Textarea', table),
	);

	fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hello there' } });
	pick('Form language', /Spanish/);
	fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Mundo' } });
	fireEvent.change(screen.getByLabelText('Title'), { target: { value: '' } });

	expect(onChange).toHaveBeenLastCalledWith({
		title: 'Hello there',
		body: 'World',
		translations: [{ id: 'r1', langCode: 'es', title: null, body: 'Mundo' }],
	});
});

it('leaves the base column alone when another language is edited, even if a default-language row overrides it', () => {
	const onChange = renderFields(
		{ title: 'Source', translations: [{ id: 'r1', langCode: 'en', title: 'Override' }] },
		translated('title', 'Title', 'Input', { storage: 'table' }),
	);

	pick('Form language', /Spanish/);
	fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hola' } });

	expect(onChange).toHaveBeenLastCalledWith({
		title: 'Source',
		translations: [
			{ id: 'r1', langCode: 'en', title: 'Override' },
			{ langCode: 'es', title: 'Hola' },
		],
	});
});

it('keeps leading spaces while typing, and still rejects a required field holding only spaces', () => {
	const onChange = renderFields({ title: {} }, translated('title', 'Title', 'Textarea', { required: true }));
	const control = screen.getByLabelText(/^Title/, { selector: 'textarea' });

	fireEvent.change(control, { target: { value: '  ' } });
	expect(control).toHaveProperty('value', '  ');
	expect(screen.getByRole('alert').textContent).toBe('This field is required');

	fireEvent.change(control, { target: { value: '  Hello' } });
	expect(onChange).toHaveBeenLastCalledWith({ title: { en: '  Hello' } });
	expect(screen.queryByRole('alert')).toBeNull();
});

it('offers a base language outside the common list by its code', () => {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	Element.prototype.scrollIntoView = () => {};
	renderFields({ title: { en: 'Hello' } }, translated('title', 'Title', 'Input'));

	fireEvent.click(screen.getAllByRole('button', { name: 'Add language' })[0]);
	fireEvent.change(screen.getByLabelText('Search languages'), { target: { value: 'ca' } });
	fireEvent.click(screen.getByText('Catalan'));

	pick('Title language', /Catalan/);
	expect(screen.getByLabelText('Title')).toHaveProperty('placeholder', 'Hello');
});

it('disables locale controls and renders grayscale flags when disabled', () => {
	render(
		<DocumentRenderer
			document={{
				formatVersion: '1.0',
				type: 'UISchema',
				id: 'disabled-translations',
				page: {
					type: 'FormLocaleProvider',
					key: 'locales',
					props: { locales: ['en', 'es'] },
					children: [
						{ type: 'LocaleSwitcher', key: 'switcher', props: { disabled: true }, children: [] },
						translated('title', 'Title', 'Input', { disabled: true }),
					],
				},
			}}
			registry={defaultBlockRegistry}
			initialValues={{ title: { en: 'Hello', es: 'Hola' } }}
		/>,
	);

	const switcherButtons = within(screen.getByRole('group', { name: 'Form language' })).getAllByRole('button');
	const fieldButtons = within(screen.getByRole('group', { name: 'Title language' })).getAllByRole('button');
	for (const button of [...switcherButtons, ...fieldButtons]) {
		expect(button).toHaveProperty('disabled', true);
		const flag = button.querySelector('[data-slot="country-flag-badge"]');
		expect(flag?.className).toContain('grayscale');
		expect(flag?.className).toContain('opacity-50');
	}
});
