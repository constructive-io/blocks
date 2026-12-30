import { fireEvent, render, screen, within } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

function node(type: string, props: Record<string, unknown> = {}, children: UINode[] = []): UINode {
	return { type, key: String(props.name ?? props.label ?? props.title ?? type), props, children };
}

function renderForm(children: UINode[], initialValues: Record<string, unknown> = {}, root = 'Form') {
	const onChange = vi.fn();
	const onSubmit = vi.fn();
	const document: UIDocument = {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'composite-doc',
		page: node('Page', {}, [node(root, { key: 'form' }, children)]),
	};
	render(
		<DocumentRenderer
			document={document}
			registry={defaultBlockRegistry}
			initialValues={initialValues}
			onChange={onChange}
			onSubmit={onSubmit}
		/>,
	);
	return {
		onChange,
		onSubmit,
		last: () => onChange.mock.lastCall?.[0],
		submit: () => fireEvent.click(screen.getByRole('button', { name: 'Submit' })),
	};
}

// jsdom has no PointerEvent, which the checkbox dispatches on click.
beforeEach(() => {
	vi.stubGlobal('PointerEvent', window.PointerEvent ?? MouseEvent);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('one component bound to several columns', () => {
	it('edits three numeric columns through one color picker', () => {
		const { onChange, onSubmit, last, submit } = renderForm(
			[node('ColorPicker', { label: 'Color', variant: 'inline', required: true, fieldBindings: { r: 'r', g: 'g', b: 'b' } })],
			{ r: 0, g: 0, b: 255 },
		);
		const hex = screen.getByLabelText(/Color/, { selector: 'input' }) as HTMLInputElement;
		expect(hex.value).toBe('#0000FF');

		fireEvent.change(hex, { target: { value: '#FF8000' } });
		expect(last()).toEqual({ r: 255, g: 128, b: 0 });
		expect(onChange).toHaveBeenCalledTimes(1);

		submit();
		expect(onSubmit).toHaveBeenCalledWith({ r: 255, g: 128, b: 0 });
	});

	it('blocks submit and shows the error when a required column is empty', () => {
		const { onSubmit, submit } = renderForm(
			[node('ColorPicker', { label: 'Color', required: true, fieldBindings: { r: 'r', g: 'g', b: 'b' } })],
			{ r: 1 },
		);
		submit();
		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByText('This field is required')).toBeTruthy();
	});

	it('works for existing composite fields, without erroring parts nobody has typed in yet', () => {
		const { last } = renderForm([
			node('FullNameField', {
				label: 'Name',
				required: true,
				showPrefix: false,
				fieldBindings: { firstName: 'first_name', lastName: 'last_name' },
			}),
		]);
		fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'Ada' } });
		expect(last().first_name).toBe('Ada');
		expect(screen.queryByText('This field is required')).toBeNull();
	});
});

describe('TermsOfServiceField', () => {
	const NOW = '2026-03-04T05:06:07.000Z';
	const accept = () => fireEvent.click(screen.getByRole('checkbox'));

	it.each([
		['a timestamp column', { name: 'tos' }, { tos: NOW }, { tos: null }],
		[
			'a jsonb column',
			{ name: 'tos', storage: 'object' },
			{ tos: { accepted: true, acceptedAt: NOW, version: '2.1' } },
			{ tos: { accepted: false, acceptedAt: null, version: null } },
		],
		[
			'separate columns',
			{ fieldBindings: { accepted: 'ok', acceptedAt: 'ok_at', version: 'ok_version' } },
			{ ok: true, ok_at: NOW, ok_version: '2.1' },
			{ ok: false, ok_at: null, ok_version: null },
		],
	])('stamps and clears acceptance in %s', (_name, props, accepted, cleared) => {
		vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
		const { last, onSubmit, submit } = renderForm([node('TermsOfServiceField', { version: '2.1', required: true, ...props })]);

		submit();
		expect(onSubmit).not.toHaveBeenCalled();

		accept();
		expect(last()).toEqual(accepted);
		expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
		submit();
		expect(onSubmit).toHaveBeenCalledWith(accepted);

		accept();
		expect(last()).toEqual(cleared);
	});

	it('unlocks the checkbox once the text has been scrolled to the end', () => {
		const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
		const client = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
		const { last } = renderForm([node('TermsOfServiceField', { name: 'tos', content: 'Lorem ipsum', requireScrollToBottom: true })]);

		accept();
		expect(last()).toBeUndefined();

		const text = screen.getByRole('region', { name: 'Terms of Service' });
		text.scrollTop = 400;
		fireEvent.scroll(text);
		accept();
		expect(typeof last().tos).toBe('string');
		height.mockRestore();
		client.mockRestore();
	});
});

describe('groups', () => {
	it('nests groups, and opens a collapsed one when a field inside it fails', async () => {
		const { onSubmit, submit } = renderForm([
			node('FieldGroup', { title: 'Company' }, [
				node('CollapsibleGroup', { title: 'Billing', defaultOpen: false }, [
					node('Row', {}, [node('Input', { name: 'tax_id', label: 'Tax ID', required: true })]),
				]),
			]),
		]);
		const toggle = screen.getByRole('button', { name: /Billing/ });
		expect(toggle.getAttribute('aria-expanded')).toBe('false');

		submit();
		expect(onSubmit).not.toHaveBeenCalled();
		await screen.findByText('This field is required');
		expect(toggle.getAttribute('aria-expanded')).toBe('true');
	});

	it('draws a labelled divider', () => {
		renderForm([node('Divider', { label: 'Or', variant: 'dashed' }), node('Divider')]);
		expect(screen.getAllByRole('separator')).toHaveLength(2);
		expect(screen.getByText('Or')).toBeTruthy();
	});
});

describe('RepeaterGroup', () => {
	const lines = (props: Record<string, unknown> = {}) =>
		node('RepeaterGroup', { name: 'lines', title: 'Lines', itemLabel: 'Line', ...props }, [
			node('Input', { name: 'sku', label: 'SKU', required: true }),
			node('NumberInput', { name: 'qty', label: 'Quantity', defaultValue: 1 }),
		]);

	it('adds, edits, reorders, and removes items', () => {
		const { last } = renderForm([lines()], { lines: [{ sku: 'A', qty: 5 }] });

		fireEvent.click(screen.getByRole('button', { name: 'Add line' }));
		expect(last().lines).toEqual([{ sku: 'A', qty: 5 }, { qty: 1 }]);

		fireEvent.change(screen.getAllByLabelText(/SKU/)[1]!, { target: { value: 'B' } });
		expect(last().lines).toEqual([{ sku: 'A', qty: 5 }, { sku: 'B', qty: 1 }]);

		fireEvent.click(screen.getByRole('button', { name: 'Move line 2 up' }));
		expect(last().lines.map((line: { sku: string }) => line.sku)).toEqual(['B', 'A']);

		fireEvent.click(screen.getByRole('button', { name: 'Remove line 1' }));
		expect(last().lines).toEqual([{ sku: 'A', qty: 5 }]);
	});

	it('shows an item error on that item and clears it with the item', () => {
		const { onSubmit, submit } = renderForm([lines()], { lines: [{ sku: 'A' }, {}] });
		submit();
		expect(onSubmit).not.toHaveBeenCalled();

		const [first, second] = screen.getAllByRole('group', { name: /^Line \d/ });
		expect(within(first!).queryByText('This field is required')).toBeNull();
		expect(within(second!).getByText('This field is required')).toBeTruthy();

		fireEvent.click(screen.getByRole('button', { name: 'Remove line 2' }));
		submit();
		expect(onSubmit).toHaveBeenCalledWith({ lines: [{ sku: 'A' }] });
	});

	it('keeps within its item limits', () => {
		renderForm([lines({ minItems: 1, maxItems: 1 })], { lines: [{ sku: 'A' }] });
		expect((screen.getByRole('button', { name: 'Add line' }) as HTMLButtonElement).disabled).toBe(true);
		expect((screen.getByRole('button', { name: 'Remove line 1' }) as HTMLButtonElement).disabled).toBe(true);
	});

	it('binds several columns inside an item', () => {
		const { last } = renderForm(
			[
				node('RepeaterGroup', { name: 'swatches', itemLabel: 'Swatch' }, [
					node('ColorPicker', { label: 'Color', variant: 'inline', fieldBindings: { r: 'r', g: 'g', b: 'b' } }),
				]),
			],
			{ swatches: [{ id: 7, r: 0, g: 0, b: 0 }] },
		);
		fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#010203' } });
		expect(last().swatches).toEqual([{ id: 7, r: 1, g: 2, b: 3 }]);
	});
});

describe('rules inside a repeater item', () => {
	it('shows, requires, and computes from the item they are in', () => {
		const { last, onSubmit, submit } = renderForm(
			[
				node('RepeaterGroup', { name: 'lines', itemLabel: 'Line' }, [
					node('NumberInput', { name: 'qty', label: 'Quantity' }),
					node('NumberInput', { name: 'total', label: 'Total', computed: { op: 'mul', args: [{ fieldRef: 'qty' }, 2] } }),
					node('Input', { name: 'why', label: 'Reason', required: true, visibleWhen: { field: 'qty', operator: 'gt', value: 10 } }),
				]),
			],
			{ lines: [{ qty: 1 }, { qty: 1 }] },
		);
		fireEvent.change(screen.getAllByLabelText('Quantity')[1]!, { target: { value: '20' } });
		expect(last().lines).toEqual([{ qty: 1, total: 2 }, { qty: 20, total: 40 }]);
		expect(screen.getAllByLabelText(/Reason/)).toHaveLength(1);

		submit();
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Restock' } });
		submit();
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});
});

describe('computed values inside a repeater item', () => {
	const total = node('NumberInput', { name: 'total', label: 'Total', computed: { op: 'mul', args: [{ fieldRef: 'qty' }, { fieldRef: 'rate' }] } });

	it('are current for rows nobody has edited, on load and after a form field they read changes', () => {
		const { onSubmit, submit } = renderForm(
			[
				node('NumberInput', { name: 'rate', label: 'Rate' }),
				node('RepeaterGroup', { name: 'lines' }, [node('NumberInput', { name: 'qty', label: 'Quantity' }), total]),
			],
			{ rate: 2, lines: [{ qty: 3, total: 99 }] },
		);
		submit();
		expect(onSubmit).toHaveBeenLastCalledWith({ rate: 2, lines: [{ qty: 3, total: 6 }] });

		fireEvent.change(screen.getByLabelText('Rate'), { target: { value: '5' } });
		submit();
		expect(onSubmit).toHaveBeenLastCalledWith({ rate: 5, lines: [{ qty: 3, total: 15 }] });
	});

	it('do not use a value the same edit cleared, or a form field of the same name', () => {
		const { last } = renderForm(
			[
				node('RepeaterGroup', { name: 'lines' }, [
					node('Input', { name: 'sku', label: 'SKU' }),
					node('NumberInput', { name: 'qty', label: 'Quantity', dependsOn: ['sku'] }),
					node('Input', { name: 'copy', label: 'Copy', computed: { op: 'concat', args: ['qty ', { fieldRef: 'qty' }] } }),
				]),
			],
			{ qty: 7, lines: [{ sku: 'A', qty: 3 }] },
		);
		fireEvent.change(screen.getByLabelText('SKU'), { target: { value: 'B' } });
		expect(last().lines[0].copy.trim()).toBe('qty');
	});
});

describe('a locked repeater', () => {
	it.each(['disabled', 'readOnly'])('locks the fields of its items when %s', (lock) => {
		renderForm(
			[node('RepeaterGroup', { name: 'lines', [lock]: true }, [node('Input', { name: 'sku', label: 'SKU' })])],
			{ lines: [{ sku: 'A' }] },
		);
		expect((screen.getByLabelText('SKU') as HTMLInputElement)[lock as 'disabled' | 'readOnly']).toBe(true);
	});
});

describe('ColorTokenField bound to channels', () => {
	it('offers colors rather than token names, which have no channels', () => {
		const { last } = renderForm(
			[node('ColorTokenField', { label: 'Color', fieldBindings: { r: 'r', g: 'g', b: 'b' } })],
			{ r: 0, g: 0, b: 255 },
		);
		fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#FF8000' } });
		expect(last()).toEqual({ r: 255, g: 128, b: 0 });
	});
});

describe('ColorThemePickerField', () => {
	it('starts empty, stores all seven style presets as canonical tokens, and switches to custom on override', () => {
		const { last } = renderForm([node('ColorThemePickerField', { name: 'theme', label: 'Theme' })]);
		expect(screen.queryByRole('radio', { checked: true })).toBeNull();
		expect(screen.getByText('Default preview')).toBeTruthy();

		const presetGroup = screen.getByRole('radiogroup', { name: 'Theme preset' });
		for (const label of ['Classic', 'Borderless', 'Muted', 'Outline', 'Raised', 'Soft', 'Monochrome']) {
			expect(within(presetGroup).getByRole('radio', { name: label })).toBeTruthy();
		}

		fireEvent.click(within(presetGroup).getByRole('radio', { name: 'Raised' }));
		const raised = last().theme;
		expect(raised).toMatchObject({
			preset: 'raised',
			mode: 'system',
			surface: 'elevated',
			inputStyle: 'outline',
			fontFamily: 'sans',
			headerLayout: 'banner',
			headerCoverTone: 'primary',
		});
		expect(Object.keys(raised).sort()).toEqual([
			'accent',
			'fontFamily',
			'fontScale',
			'headerCoverTone',
			'headerLayout',
			'headingWeight',
			'inputStyle',
			'mode',
			'neutral',
			'preset',
			'primary',
			'radius',
			'surface',
		]);

		fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
		expect(last().theme).toEqual({ ...raised, preset: null, mode: 'dark' });
		expect(screen.getByRole('radio', { name: 'Raised' }).getAttribute('aria-checked')).toBe('false');
	});

	it('updates typography, header copy, and live preview without storing empty header defaults', () => {
		const { last } = renderForm([node('ColorThemePickerField', { name: 'theme', label: 'Theme' })]);
		fireEvent.click(screen.getByRole('radio', { name: 'Classic' }));

		fireEvent.click(screen.getByRole('tab', { name: 'Header' }));
		const titleInput = screen.getByLabelText('Header title') as HTMLInputElement;
		expect(titleInput.value).toBe('');

		fireEvent.change(titleInput, { target: { value: 'Customer Onboarding' } });
		expect(last().theme).toMatchObject({ preset: 'classic', headerTitle: 'Customer Onboarding' });
		expect('headerSubtitle' in last().theme).toBe(false);
		expect(screen.getByRole('heading', { name: 'Customer Onboarding' })).toBeTruthy();

		fireEvent.change(titleInput, { target: { value: '' } });
		expect('headerTitle' in last().theme).toBe(false);

		fireEvent.click(screen.getByRole('tab', { name: 'Typography' }));
		fireEvent.click(screen.getByRole('radio', { name: /Serif/ }));
		expect(last().theme).toMatchObject({ preset: null, fontFamily: 'serif' });
		const preview = document.querySelector('[data-slot="theme-live-preview"]');
		expect(preview?.getAttribute('data-font-family')).toBe('serif');
	});

	it('can keep each token in its own column and optionally hide the live preview', () => {
		const { last } = renderForm([
			node('ColorThemePickerField', {
				label: 'Theme',
				showPreview: false,
				fieldBindings: { primary: 'brand', radius: 'corner' },
			}),
		]);
		expect(document.querySelector('[data-slot="theme-live-preview"]')).toBeNull();
		fireEvent.click(screen.getByRole('radio', { name: 'Soft' }));
		expect(Object.keys(last()).sort()).toEqual(['brand', 'corner']);
		expect(screen.getByRole('radio', { name: 'Soft' }).getAttribute('aria-checked')).toBe('true');
	});
});

describe('FormWizard', () => {
	it('checks bound columns before continuing and summarizes them on review', async () => {
		const document: UIDocument = {
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'wizard-doc',
			page: node('Page', {}, [
				node('FormWizard', { showReview: true }, [
					node('FormStep', { title: 'Terms' }, [
						node('TermsOfServiceField', { label: 'Terms', required: true, fieldBindings: { accepted: 'ok', acceptedAt: 'ok_at' } }),
						node('RepeaterGroup', { name: 'people', title: 'People' }, [node('Input', { name: 'email' })]),
					]),
				]),
			]),
		};
		render(<DocumentRenderer document={document} registry={defaultBlockRegistry} initialValues={{ people: [{ email: 'a@b.co' }] }} />);

		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		await screen.findByText('You must accept to continue');

		fireEvent.click(screen.getByRole('checkbox'));
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		await screen.findByText('1 item');
		expect(screen.getByText(/^Accepted/)).toBeTruthy();
	});

	it('holds items to the same checks as other fields of the step', async () => {
		const document: UIDocument = {
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'wizard-items',
			page: node('Page', {}, [
				node('FormWizard', { showReview: true }, [
					node('FormStep', { title: 'People' }, [
						node('RepeaterGroup', { name: 'people' }, [
							node('Input', { name: 'email', label: 'Email', inputType: 'email' }),
							node('Checkbox', { name: 'agreed', label: 'Agreed', required: true }),
						]),
					]),
				]),
			]),
		};
		render(
			<DocumentRenderer
				document={document}
				registry={defaultBlockRegistry}
				initialValues={{ people: [{ email: 'nope', agreed: false }] }}
			/>,
		);
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		await screen.findByText('Enter a valid email address');
		expect(screen.getByText('This field is required')).toBeTruthy();
	});
});
