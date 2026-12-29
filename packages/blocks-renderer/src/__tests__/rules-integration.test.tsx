// @vitest-environment jsdom
import type { UIDocument, UINode } from 'blocks-schema';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

import { useBlockField, useRenderer } from '../context';
import { DocumentRenderer } from '../renderer';
import type { BlockProps, BlockRegistry } from '../types';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

function Container({ node, children }: BlockProps) {
	return <div data-type={node.type} data-key={node.key}>{children}</div>;
}

function Form({ node, props, children }: BlockProps) {
	const { onAction } = useRenderer();
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				onAction?.(node.actions?.submit ?? { type: 'handler', handler: 'submit' }, 'submit');
			}}
		>
			{children}
			<button type="submit" disabled={Boolean(props.disabled)}>Submit Form</button>
		</form>
	);
}

function TextField({ props }: BlockProps) {
	const name = String(props.name ?? '');
	const { value, error, setValue } = useBlockField(name);
	return (
		<div>
			<input
				data-field={name}
				value={value == null ? '' : String(value)}
				disabled={Boolean(props.disabled)}
				readOnly={Boolean(props.readOnly)}
				required={Boolean(props.required)}
				onChange={(e) => setValue(e.target.value)}
			/>
			{error && <span data-error={name}>{error}</span>}
		</div>
	);
}

function NumberField({ props }: BlockProps) {
	const name = String(props.name ?? '');
	const { value, error, setValue } = useBlockField(name);
	return (
		<div>
			<input
				data-field={name}
				type="number"
				value={value == null ? '' : String(value)}
				readOnly={Boolean(props.readOnly)}
				onChange={(e) => setValue(e.target.value === '' ? null : Number(e.target.value))}
			/>
			{error && <span data-error={name}>{error}</span>}
		</div>
	);
}

function SelectField({ props }: BlockProps) {
	const name = String(props.name ?? '');
	const { value, setValue } = useBlockField(name);
	const options = Array.isArray(props.options) ? props.options : [];
	return (
		<select
			data-field={name}
			value={value == null ? '' : String(value)}
			disabled={Boolean(props.disabled)}
			onChange={(e) => setValue(e.target.value)}
		>
			<option value="">--</option>
			{options.map((opt) => {
				const v = typeof opt === 'object' && opt !== null ? String((opt as { value: unknown }).value) : String(opt);
				const l = typeof opt === 'object' && opt !== null ? String((opt as { label?: unknown }).label ?? v) : v;
				return <option key={v} value={v}>{l}</option>;
			})}
		</select>
	);
}

function ActionButton({ props }: BlockProps) {
	return (
		<button type="submit" data-button={String(props.label ?? '')} disabled={Boolean(props.disabled)}>
			{String(props.label ?? 'Button')}
		</button>
	);
}

const registry: BlockRegistry = {
	Page: Container,
	Section: Container,
	Row: Container,
	Form,
	Input: TextField,
	NumberInput: NumberField,
	DatePicker: TextField,
	Select: SelectField,
	Button: ActionButton,
};

function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
	const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
	const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
	setter?.call(el, value);
	el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

describe('DocumentRenderer reactive rules integration', () => {
	it('evaluates visibleWhen, disabledWhen, readOnlyWhen, dependsOn resets, optionsWhen, computed, validateWhen, and omitWhenHidden', () => {
		const doc: UIDocument = {
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'order-rules',
			page: {
				type: 'Page',
				key: 'page',
				props: {},
				children: [
					{
						type: 'Form',
						key: 'form',
						props: {},
						children: [
							{
								type: 'Select',
								key: 'accountType',
								props: {
									name: 'accountType',
									defaultValue: 'personal',
									options: ['personal', 'business'],
								},
								children: [],
							},
							{
								type: 'Section',
								key: 'biz-section',
								props: {
									visibleWhen: { field: 'accountType', operator: 'eq', value: 'business' },
								},
								children: [
									{
										type: 'Input',
										key: 'companyName',
										props: {
											name: 'companyName',
											requiredWhen: { field: 'accountType', operator: 'eq', value: 'business' },
											omitWhenHidden: true,
										},
										children: [],
									},
								],
							},
							{
								type: 'Select',
								key: 'country',
								props: { name: 'country', defaultValue: 'US', options: ['US', 'CA'] },
								children: [],
							},
							{
								type: 'Select',
								key: 'state',
								props: {
									name: 'state',
									defaultValue: 'CA',
									dependsOn: ['country'],
									options: [
										{ value: 'CA', label: 'California' },
										{ value: 'NY', label: 'New York' },
										{ value: 'ON', label: 'Ontario' },
									],
									optionsWhen: [
										{ when: { field: 'country', operator: 'eq', value: 'US' }, allowValues: ['CA', 'NY'] },
										{ when: { field: 'country', operator: 'eq', value: 'CA' }, allowValues: ['ON'] },
									],
								},
								children: [],
							},
							{
								type: 'NumberInput',
								key: 'quantity',
								props: { name: 'quantity', defaultValue: 2 },
								children: [],
							},
							{
								type: 'NumberInput',
								key: 'unitPrice',
								props: { name: 'unitPrice', defaultValue: 50 },
								children: [],
							},
							{
								type: 'NumberInput',
								key: 'total',
								props: {
									name: 'total',
									readOnlyWhen: { field: 'quantity', operator: 'isNotEmpty' },
									computed: { op: 'mul', args: [{ fieldRef: 'quantity' }, { fieldRef: 'unitPrice' }] },
								},
								children: [],
							},
							{
								type: 'DatePicker',
								key: 'startDate',
								props: { name: 'startDate', defaultValue: '2026-06-10' },
								children: [],
							},
							{
								type: 'DatePicker',
								key: 'endDate',
								props: {
									name: 'endDate',
									defaultValue: '2026-06-05',
									validateWhen: [
										{
											when: { field: 'endDate', operator: 'gt', value: { fieldRef: 'startDate' } },
											message: 'End date must be after start date',
										},
									],
								},
								children: [],
							},
							{
								type: 'Button',
								key: 'confirm',
								props: {
									label: 'Confirm Order',
									disabledWhen: { field: 'total', operator: 'lte', value: 0 },
								},
								children: [],
							},
						],
					},
				],
			},
		};

		const onSubmit = vi.fn();
		const host = document.createElement('div');
		document.body.appendChild(host);
		const root = createRoot(host);

		act(() => {
			root.render(<DocumentRenderer document={doc} registry={registry} onSubmit={onSubmit} />);
		});

		// Initial computed value & readOnlyWhen
		const totalInput = host.querySelector<HTMLInputElement>('[data-field="total"]')!;
		expect(totalInput.value).toBe('100');
		expect(totalInput.readOnly).toBe(true);

		// Business section hidden initially
		expect(host.querySelector('[data-key="biz-section"]')).toBeNull();

		// Switch accountType to business -> section appears, companyName is required
		act(() => {
			setNativeValue(host.querySelector<HTMLSelectElement>('[data-field="accountType"]')!, 'business');
		});
		expect(host.querySelector('[data-key="biz-section"]')).not.toBeNull();
		expect(host.querySelector<HTMLInputElement>('[data-field="companyName"]')!.required).toBe(true);

		// Change country from US -> CA: state resets and options filter to Ontario only
		const stateSelect = host.querySelector<HTMLSelectElement>('[data-field="state"]')!;
		expect(stateSelect.value).toBe('CA');
		act(() => {
			setNativeValue(host.querySelector<HTMLSelectElement>('[data-field="country"]')!, 'CA');
		});
		expect(stateSelect.value).toBe('');
		const optionValues = [...stateSelect.querySelectorAll('option')].map((o) => o.value);
		expect(optionValues).toEqual(['', 'ON']);

		// Change quantity to 0 -> total becomes 0 and Confirm Order button is disabled via disabledWhen
		act(() => {
			setNativeValue(host.querySelector<HTMLInputElement>('[data-field="quantity"]')!, '0');
		});
		expect(totalInput.value).toBe('0');
		expect(host.querySelector<HTMLButtonElement>('[data-button="Confirm Order"]')!.disabled).toBe(true);

		// Restore quantity to 3 -> total becomes 150, button enabled
		act(() => {
			setNativeValue(host.querySelector<HTMLInputElement>('[data-field="quantity"]')!, '3');
		});
		expect(totalInput.value).toBe('150');
		expect(host.querySelector<HTMLButtonElement>('[data-button="Confirm Order"]')!.disabled).toBe(false);

		// Fill companyName, then switch back to personal so it becomes hidden (and omitted on submit)
		act(() => {
			setNativeValue(host.querySelector<HTMLInputElement>('[data-field="companyName"]')!, 'Acme LLC');
		});
		act(() => {
			setNativeValue(host.querySelector<HTMLSelectElement>('[data-field="accountType"]')!, 'personal');
		});

		// Submit fails due to endDate <= startDate cross-field validation
		act(() => {
			host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
		});
		expect(onSubmit).not.toHaveBeenCalled();
		expect(host.querySelector('[data-error="endDate"]')?.textContent).toBe('End date must be after start date');

		// Fix endDate -> error clears and submit succeeds with companyName omitted
		act(() => {
			setNativeValue(host.querySelector<HTMLInputElement>('[data-field="endDate"]')!, '2026-06-20');
		});
		expect(host.querySelector('[data-error="endDate"]')).toBeNull();

		act(() => {
			host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
		});
		expect(onSubmit).toHaveBeenCalledTimes(1);
		const submitted = onSubmit.mock.calls[0]![0] as Record<string, unknown>;
		expect(submitted.total).toBe(150);
		expect(submitted).not.toHaveProperty('companyName');

		act(() => root.unmount());
		host.remove();
	});
});
