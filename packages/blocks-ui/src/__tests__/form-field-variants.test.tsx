import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentRenderer, missingTypes } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { parseDocument, walkNodes } from 'blocks-schema';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

beforeAll(() => {
	if (typeof window.PointerEvent === 'undefined') {
		(window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = MouseEvent;
	}
});

function field(type: string, props: Record<string, unknown>): UINode {
	return { type, key: String(props.name ?? type), props, children: [] };
}

function variantsDocument(): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'essential-form-variants',
		page: {
			type: 'Page',
			key: 'page',
			props: { title: 'Essential form field variants' },
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children: [
						field('Input', {
							name: 'handle',
							label: 'Workspace handle',
							prefix: '@',
							suffix: '.dev',
							suffixPill: true,
							clearable: true,
							showCharCount: true,
							maxLength: 24,
							valid: true,
						}),
						field('Input', {
							name: 'query',
							label: 'Quick search',
							variant: 'search',
							shortcut: '⌘K',
						}),
						field('Input', {
							name: 'website',
							label: 'Website',
							variant: 'url',
						}),
						field('Input', {
							name: 'contact',
							label: 'Contact email',
							variant: 'email',
						}),
						field('MaskedInput', {
							name: 'license',
							label: 'License key',
							preset: 'license-key',
						}),
						field('CreditCardInput', {
							name: 'card',
							label: 'Credit card',
							showAcceptedBrands: true,
						}),
						field('PasswordStrengthInput', {
							name: 'password',
							label: 'New password',
							showRequirements: true,
						}),
						field('Textarea', {
							name: 'bio',
							label: 'Release notes',
							autoGrow: true,
							minRows: 3,
							maxRows: 6,
							maxLength: 120,
							showCharCount: true,
							showWordCount: true,
							clearable: true,
							copyable: true,
						}),
						field('NumberInput', {
							name: 'retries',
							label: 'Max retries',
							variant: 'stepper',
							min: 0,
							max: 10,
							step: 1,
							unit: 'tries',
						}),
						field('NumberInput', {
							name: 'taxRate',
							label: 'Tax rate',
							variant: 'percent',
							decimals: 2,
							fixedDecimals: true,
						}),
						field('NumberRangeInput', {
							name: 'latency',
							label: 'Latency window',
							min: 0,
							max: 1000,
							step: 10,
							unit: 'ms',
							showSlider: true,
						}),
						field('RadioGroup', {
							name: 'plan',
							label: 'Billing tier',
							variant: 'card',
							options: [
								{ value: 'starter', label: 'Starter', description: 'Up to 3 projects' },
								{ value: 'pro', label: 'Pro', description: 'Unlimited projects', badge: 'Popular' },
							],
						}),
						field('RadioGroup', {
							name: 'billingCycle',
							label: 'Billing cycle',
							variant: 'pill',
							options: [
								{ value: 'monthly', label: 'Monthly' },
								{ value: 'annual', label: 'Annual', badge: '-20%' },
							],
						}),
						field('Checkbox', {
							name: 'partialFlag',
							label: 'Partial selection',
						}),
						field('CheckboxGroup', {
							name: 'notifications',
							label: 'Notification channels',
							variant: 'card',
							showSelectAll: true,
							options: [
								{ value: 'email', label: 'Email', description: 'Daily digest' },
								{ value: 'slack', label: 'Slack', description: 'Real-time alerts' },
							],
						}),
						field('MultiSelect', {
							name: 'regions',
							label: 'Deploy regions',
							maxSelected: 2,
							options: [
								{ value: 'us-east', label: 'US East', group: 'Americas' },
								{ value: 'us-west', label: 'US West', group: 'Americas' },
								{ value: 'eu-west', label: 'EU West', group: 'Europe' },
							],
						}),
						field('DeliveryMethod', {
							name: 'shipping',
							label: 'Delivery method',
							options: [
								{ value: 'dhl', label: 'DHL Standard', carrier: 'dhl', eta: '2-5 working days', price: '4.95 USD' },
								{ value: 'ups', label: 'UPS Ground', carrier: 'ups', eta: '3-6 working days', price: 'Free' },
							],
						}),
						field('ConsentCheckbox', {
							name: 'terms',
							label: 'I agree to the',
							links: [{ label: 'terms and conditions', href: 'https://example.com/terms' }],
							required: true,
						}),
					],
				},
			],
		},
	};
}

describe('essential form field variants in defaultBlockRegistry', () => {
	it('renders all variants and propagates user interactions to form state', () => {
		const document = parseDocument(variantsDocument());
		const usedTypes = [...walkNodes(document.page)].map((node) => node.type);
		expect(missingTypes(defaultBlockRegistry, usedTypes)).toEqual([]);

		const onChange = vi.fn();
		const { container } = render(
			<DocumentRenderer
				document={document}
				registry={defaultBlockRegistry}
				initialValues={{
					handle: 'acme',
					partialFlag: 'indeterminate',
					notifications: ['email'],
					regions: ['us-east'],
				}}
				onChange={onChange}
			/>,
		);

		// 1. EnhancedTextField renders adornments, valid state, counter, and clears on click
		expect(screen.getByText('4 / 24')).toBeDefined();
		fireEvent.click(screen.getByRole('button', { name: 'Clear input' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ handle: '' }));

		// 2. MaskedInput formats raw alphanumeric input into ####-#### groups
		const licenseInput = screen.getByLabelText('License key') as HTMLInputElement;
		fireEvent.change(licenseInput, { target: { value: 'ab12cd34' } });
		expect(licenseInput.value).toBe('AB12-CD34');
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ license: 'AB12CD34' }));

		// 2b. CreditCardInput formats Visa and Amex and detects brand badge
		const cardInput = screen.getByLabelText('Credit card') as HTMLInputElement;
		fireEvent.change(cardInput, { target: { value: '4242424242424242' } });
		expect(cardInput.value).toBe('4242 4242 4242 4242');
		expect(
			container.querySelector('[data-slot="credit-card-input-box"]')?.getAttribute('data-brand'),
		).toBe('visa');
		fireEvent.change(cardInput, { target: { value: '378282246310005' } });
		expect(cardInput.value).toBe('3782 822463 10005');
		expect(
			container.querySelector('[data-slot="credit-card-input-box"]')?.getAttribute('data-brand'),
		).toBe('amex');

		// 3. PasswordStrengthField updates live strength meter
		const pwInput = screen.getByLabelText('New password');
		fireEvent.change(pwInput, { target: { value: 'Str0ng!Pass#99' } });
		expect(screen.getByText('Strong')).toBeDefined();

		// 4. AutoGrowTextareaField updates word & character counts
		const bioInput = screen.getByLabelText('Release notes');
		fireEvent.change(bioInput, { target: { value: 'Shipped new form variants' } });
		expect(screen.getByText('4 words')).toBeDefined();
		expect(screen.getByText('25 / 120')).toBeDefined();

		// 5. NumberStepperField increments via + button
		fireEvent.click(screen.getByRole('button', { name: 'Increase value' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ retries: 1 }));

		// 6. RadioGroup pill variant selects Annual
		fireEvent.click(screen.getByRole('radio', { name: /Annual/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ billingCycle: 'annual' }));

		// 7. CheckboxGroup Select all selects all enabled options
		fireEvent.click(screen.getByRole('checkbox', { name: 'Select all' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ notifications: ['email', 'slack'] }),
		);

		// 8. MultiSelect removes existing chip via inline X button
		fireEvent.click(screen.getByRole('button', { name: 'Remove US East' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ regions: [] }));

		// 9. DeliveryMethod selects carrier option and shows ETA + price
		expect(screen.getByText('4.95 USD')).toBeDefined();
		fireEvent.click(screen.getByRole('radio', { name: /DHL Standard/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ shipping: 'dhl' }));

		// 10. ConsentCheckbox toggles and renders inline policy link
		expect(screen.getByRole('link', { name: 'terms and conditions' })).toBeDefined();
		fireEvent.click(screen.getByRole('checkbox', { name: /I agree to the/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ terms: true }));
	});
});
