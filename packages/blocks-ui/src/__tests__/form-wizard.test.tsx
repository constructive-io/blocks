import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import { WIZARD_PROGRESS_VARIANTS, type UIDocument, type WizardProgressVariant } from 'blocks-schema';
import { describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

if (typeof globalThis.PointerEvent === 'undefined') {
	globalThis.PointerEvent = MouseEvent as unknown as typeof PointerEvent;
}

function createWizardDoc(options?: {
	progressVariant?: WizardProgressVariant;
	allowStepJump?: boolean;
	showReview?: boolean;
}): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'wizard-test',
		page: {
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'FormWizard',
					key: 'wizard',
					props: {
						title: 'Join Our Team',
						subtitle: "We're excited to learn more about you",
						progressVariant: options?.progressVariant ?? 'numbered-with-bar',
						allowStepJump: options?.allowStepJump ?? false,
						showReview: options?.showReview ?? false,
						continueLabel: 'Continue',
						backLabel: 'Back',
						submitLabel: 'Submit Application',
					},
					children: [
						{
							type: 'FormStep',
							key: 'step-basic',
							props: { id: 'basic', title: 'Basic Information' },
							children: [
								{
									type: 'Row',
									key: 'row-name',
									props: { gap: 'normal' },
									children: [
										{
											type: 'Input',
											key: 'first_name',
											props: { name: 'first_name', label: 'First Name', required: true, width: 'medium' },
											children: [],
										},
										{
											type: 'Input',
											key: 'last_name',
											props: { name: 'last_name', label: 'Last Name', required: true, width: 'medium' },
											children: [],
										},
									],
								},
							],
						},
						{
							type: 'FormStep',
							key: 'step-contact',
							props: { id: 'contact', title: 'Contact Details', description: 'How can we reach you?' },
							children: [
								{
									type: 'Input',
									key: 'email',
									props: { name: 'email', label: 'Email Address', inputType: 'email', required: true },
									children: [],
								},
							],
						},
						{
							type: 'FormStep',
							key: 'step-notes',
							props: { id: 'notes', title: 'Additional Notes', optional: true },
							children: [
								{
									type: 'Textarea',
									key: 'notes',
									props: { name: 'notes', label: 'Notes' },
									children: [],
								},
							],
						},
					],
				},
			],
		},
	};
}

describe('FormWizardBlock', () => {
	it('validates the current step before advancing, preserves values across Back/Continue, and submits one unified payload', async () => {
		const onSubmit = vi.fn();
		render(<DocumentRenderer document={createWizardDoc()} registry={defaultBlockRegistry} onSubmit={onSubmit} />);

		expect(screen.getByRole('heading', { name: 'Join Our Team' })).toBeDefined();
		expect(screen.getByRole('heading', { name: 'Basic Information' })).toBeDefined();
		expect(screen.queryByRole('button', { name: /Back/ })).toBeNull();

		// Clicking Continue with empty required fields blocks advancement
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
		await waitFor(() => {
			expect(screen.getAllByText(/required/i).length).toBeGreaterThanOrEqual(2);
		});
		expect(screen.getByRole('heading', { name: 'Basic Information' })).toBeDefined();

		// Fill Step 1 and advance
		fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: 'Ada' } });
		fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: 'Lovelace' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Contact Details' })).toBeDefined();
		});

		// Navigate Back and confirm Step 1 values are preserved
		fireEvent.click(screen.getByRole('button', { name: /Back/ }));
		await waitFor(() => {
			expect((screen.getByLabelText(/First Name/) as HTMLInputElement).value).toBe('Ada');
			expect((screen.getByLabelText(/Last Name/) as HTMLInputElement).value).toBe('Lovelace');
		});

		// Advance to Step 2 and fill email
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Contact Details' })).toBeDefined();
		});
		fireEvent.change(screen.getByLabelText(/Email Address/), { target: { value: 'ada@example.com' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		// Step 3 (optional)
		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Additional Notes' })).toBeDefined();
			expect(screen.getByText('Optional')).toBeDefined();
		});
		fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Excited to collaborate' } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit Application' }));

		await waitFor(() => {
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(onSubmit).toHaveBeenCalledWith({
				first_name: 'Ada',
				last_name: 'Lovelace',
				email: 'ada@example.com',
				notes: 'Excited to collaborate',
			});
		});
	});

	it('renders every progressVariant cleanly', () => {
		for (const variant of WIZARD_PROGRESS_VARIANTS) {
			const { container, unmount } = render(
				<DocumentRenderer
					document={createWizardDoc({ progressVariant: variant })}
					registry={defaultBlockRegistry}
				/>,
			);
			const progress = container.querySelector('[data-slot="form-wizard-progress"]');
			expect(progress?.getAttribute('data-variant')).toBe(variant);
			unmount();
		}
	});

	it('supports allowStepJump with forward validation and showReview summary editing', async () => {
		const onSubmit = vi.fn();
		render(
			<DocumentRenderer
				document={createWizardDoc({ allowStepJump: true, showReview: true })}
				registry={defaultBlockRegistry}
				onSubmit={onSubmit}
			/>,
		);

		// Trying to jump ahead to step 2 with empty required fields stays on step 1
		fireEvent.click(screen.getByRole('button', { name: /Step 2: Contact Details/ }));
		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Basic Information' })).toBeDefined();
		});

		// Fill Step 1, Step 2, skip optional Step 3, land on Review
		fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: 'Grace' } });
		fireEvent.change(screen.getByLabelText(/Last Name/), { target: { value: 'Hopper' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Contact Details' })).toBeDefined();
		});
		fireEvent.change(screen.getByLabelText(/Email Address/), { target: { value: 'grace@example.com' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Additional Notes' })).toBeDefined();
		});
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Review & Submit' })).toBeDefined();
			expect(screen.getByText('Grace')).toBeDefined();
			expect(screen.getByText('grace@example.com')).toBeDefined();
		});

		// Edit jumps back to Step 1
		const editButtons = screen.getAllByRole('button', { name: 'Edit' });
		fireEvent.click(editButtons[0]!);
		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Basic Information' })).toBeDefined();
		});
	});

	it('rejects malformed email/URL values and unchecked required confirmations', async () => {
		const onSubmit = vi.fn();
		const doc: UIDocument = {
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'contact-wizard-doc',
			page: {
				type: 'Page',
				key: 'page',
				props: {},
				children: [
					{
						type: 'FormWizard',
						key: 'contact-wizard',
						props: { title: 'Apply', progressVariant: 'tabs', allowStepJump: true },
						children: [
							{
								type: 'FormStep',
								key: 'step-contact',
								props: { id: 'contact', title: 'Contact' },
								children: [
									{
										type: 'Input',
										key: 'email',
										props: { name: 'email', label: 'Email', inputType: 'email', required: true },
										children: [],
									},
									{
										type: 'Input',
										key: 'portfolio',
										props: { name: 'portfolio', label: 'Portfolio URL', inputType: 'url' },
										children: [],
									},
								],
							},
							{
								type: 'FormStep',
								key: 'step-confirm',
								props: { id: 'confirm', title: 'Confirm' },
								children: [
									{
										type: 'Checkbox',
										key: 'terms',
										props: { name: 'terms', label: 'I confirm', required: true },
										children: [],
									},
								],
							},
						],
					},
				],
			},
		};

		render(<DocumentRenderer document={doc} registry={defaultBlockRegistry} onSubmit={onSubmit} />);

		fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'not-an-email' } });
		fireEvent.change(screen.getByLabelText(/Portfolio URL/), { target: { value: 'notaurl' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByText('Enter a valid email address')).toBeDefined();
			expect(screen.getByText('Enter a valid URL')).toBeDefined();
		});
		expect(screen.getByRole('heading', { name: 'Contact' })).toBeDefined();

		fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'ada@constructive.io' } });
		fireEvent.change(screen.getByLabelText(/Portfolio URL/), { target: { value: 'https://github.com/ada' } });
		fireEvent.click(screen.getByRole('button', { name: /Continue/ }));

		await waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Confirm' })).toBeDefined();
		});

		const checkbox = screen.getByRole('checkbox');
		fireEvent.click(checkbox);
		fireEvent.click(checkbox);
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

		await waitFor(() => {
			expect(screen.getByText('This field is required')).toBeDefined();
		});
		expect(onSubmit).not.toHaveBeenCalled();

		fireEvent.click(checkbox);
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

		await waitFor(() => {
			expect(onSubmit).toHaveBeenCalledWith({
				email: 'ada@constructive.io',
				portfolio: 'https://github.com/ada',
				terms: true,
			});
		});
	});
});
