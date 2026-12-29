'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { Button } from '@constructive-io/ui';
import { DocumentRenderer } from 'blocks-renderer';
import { WIZARD_PROGRESS_VARIANTS, type UIDocument, type WizardProgressVariant } from 'blocks-schema';
import { useMemo, useState } from 'react';

const VARIANT_LABELS: Record<WizardProgressVariant, string> = {
	'numbered-with-bar': 'Numbered + Bar',
	numbered: 'Numbered',
	bar: 'Bar',
	dots: 'Dots',
	tabs: 'Tabs',
};

export function createFormWizardDocument(options: {
	progressVariant: WizardProgressVariant;
	allowStepJump: boolean;
	showReview: boolean;
}): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'form-wizard-showcase',
		meta: { title: 'Join Our Team' },
		page: {
			type: 'Page',
			key: 'wizard-page',
			props: {},
			children: [
				{
					type: 'FormWizard',
					key: 'join-team-wizard',
					props: {
						title: 'Join Our Team',
						subtitle: "We're excited to learn more about you",
						progressVariant: options.progressVariant,
						allowStepJump: options.allowStepJump,
						showReview: options.showReview,
						continueLabel: 'Continue',
						backLabel: 'Back',
						submitLabel: 'Submit Application',
						reviewTitle: 'Review Application',
						reviewDescription: 'Check your responses before submitting.',
					},
					children: [
						{
							type: 'FormStep',
							key: 'step-basic',
							props: {
								id: 'basic',
								title: 'Basic Information',
							},
							children: [
								{
									type: 'Row',
									key: 'row-name',
									props: { gap: 'normal' },
									children: [
										{
											type: 'Input',
											key: 'first_name',
											props: {
												name: 'first_name',
												label: 'First Name',
												placeholder: 'Enter your first name',
												required: true,
												width: 'medium',
											},
											children: [],
										},
										{
											type: 'Input',
											key: 'last_name',
											props: {
												name: 'last_name',
												label: 'Last Name',
												placeholder: 'Enter your last name',
												required: true,
												width: 'medium',
											},
											children: [],
										},
									],
								},
								{
									type: 'Row',
									key: 'row-contact',
									props: { gap: 'normal' },
									children: [
										{
											type: 'Input',
											key: 'email',
											props: {
												name: 'email',
												label: 'Email Address',
												inputType: 'email',
												placeholder: 'you@example.com',
												required: true,
												width: 'medium',
											},
											children: [],
										},
										{
											type: 'PhoneInput',
											key: 'phone',
											props: {
												name: 'phone',
												label: 'Phone Number',
												placeholder: '+1 (555) 010-2030',
												width: 'medium',
											},
											children: [],
										},
									],
								},
							],
						},
						{
							type: 'FormStep',
							key: 'step-role',
							props: {
								id: 'role',
								title: 'Role & Experience',
								description: 'Tell us which team and level best matches your background.',
							},
							children: [
								{
									type: 'Row',
									key: 'row-role',
									props: { gap: 'normal' },
									children: [
										{
											type: 'Select',
											key: 'role',
											props: {
												name: 'role',
												label: 'Primary Role',
												placeholder: 'Select a role',
												required: true,
												width: 'medium',
												options: [
													{ value: 'frontend', label: 'Frontend Engineer' },
													{ value: 'backend', label: 'Backend Engineer' },
													{ value: 'fullstack', label: 'Full-Stack Engineer' },
													{ value: 'design', label: 'Product Designer' },
												],
											},
											children: [],
										},
										{
											type: 'Select',
											key: 'experience_level',
											props: {
												name: 'experience_level',
												label: 'Experience Level',
												placeholder: 'Select level',
												required: true,
												width: 'medium',
												options: [
													{ value: 'mid', label: 'Mid-Level (3-5 yrs)' },
													{ value: 'senior', label: 'Senior (5-8 yrs)' },
													{ value: 'staff', label: 'Staff / Principal (8+ yrs)' },
												],
											},
											children: [],
										},
									],
								},
								{
									type: 'Row',
									key: 'row-links',
									props: { gap: 'normal' },
									children: [
										{
											type: 'Input',
											key: 'location',
											props: {
												name: 'location',
												label: 'Location',
												placeholder: 'City, Country',
												width: 'medium',
											},
											children: [],
										},
										{
											type: 'Input',
											key: 'portfolio_url',
											props: {
												name: 'portfolio_url',
												label: 'Portfolio or GitHub URL',
												inputType: 'url',
												placeholder: 'https://github.com/username',
												width: 'medium',
											},
											children: [],
										},
									],
								},
							],
						},
						{
							type: 'FormStep',
							key: 'step-availability',
							props: {
								id: 'availability',
								title: 'Availability & Preferences',
								description: 'Share your preferred schedule and working style.',
								optional: true,
							},
							children: [
								{
									type: 'Row',
									key: 'row-availability',
									props: { gap: 'normal' },
									children: [
										{
											type: 'DatePicker',
											key: 'start_date',
											props: {
												name: 'start_date',
												label: 'Earliest Start Date',
												width: 'medium',
											},
											children: [],
										},
										{
											type: 'SegmentedControl',
											key: 'work_style',
											props: {
												name: 'work_style',
												label: 'Work Style',
												width: 'medium',
												options: [
													{ value: 'remote', label: 'Remote' },
													{ value: 'hybrid', label: 'Hybrid' },
													{ value: 'onsite', label: 'On-site' },
												],
											},
											children: [],
										},
									],
								},
								{
									type: 'Textarea',
									key: 'notes',
									props: {
										name: 'notes',
										label: 'Anything else we should know?',
										placeholder: 'Share highlights, open-source work, or questions...',
										width: 'full',
									},
									children: [],
								},
							],
						},
						{
							type: 'FormStep',
							key: 'step-confirm',
							props: {
								id: 'confirm',
								title: 'Final Details',
								description: 'Confirm your submission details below.',
							},
							children: [
								{
									type: 'Input',
									key: 'referral',
									props: {
										name: 'referral',
										label: 'How did you hear about us?',
										placeholder: 'Referral, GitHub, conference, etc.',
										width: 'full',
									},
									children: [],
								},
								{
									type: 'Checkbox',
									key: 'agree_terms',
									props: {
										name: 'agree_terms',
										label: 'I confirm that the information provided is accurate.',
										required: true,
									},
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

export function FormWizardShowcase() {
	const [progressVariant, setProgressVariant] = useState<WizardProgressVariant>('numbered-with-bar');
	const [allowStepJump, setAllowStepJump] = useState(true);
	const [showReview, setShowReview] = useState(false);
	const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);

	const document = useMemo(
		() => createFormWizardDocument({ progressVariant, allowStepJump, showReview }),
		[progressVariant, allowStepJump, showReview],
	);

	return (
		<div className="min-h-dvh bg-background px-4 py-8 text-foreground transition-colors sm:px-6 lg:px-8">
			<div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
					<div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Progress variant">
						{WIZARD_PROGRESS_VARIANTS.map((variant) => (
							<Button
								key={variant}
								type="button"
								size="sm"
								variant={progressVariant === variant ? 'default' : 'ghost'}
								onClick={() => setProgressVariant(variant)}
								className={
									progressVariant === variant
										? 'border-transparent bg-foreground text-background hover:bg-foreground/90'
										: undefined
								}
							>
								{VARIANT_LABELS[variant]}
							</Button>
						))}
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<Button
							type="button"
							size="sm"
							variant={allowStepJump ? 'secondary' : 'outline'}
							onClick={() => setAllowStepJump((prev) => !prev)}
						>
							Step jump: {allowStepJump ? 'On' : 'Off'}
						</Button>
						<Button
							type="button"
							size="sm"
							variant={showReview ? 'secondary' : 'outline'}
							onClick={() => setShowReview((prev) => !prev)}
						>
							Review step: {showReview ? 'On' : 'Off'}
						</Button>
					</div>
				</div>

				<DocumentRenderer
					document={document}
					registry={defaultBlockRegistry}
					onSubmit={(values) => setSubmitted(values)}
				/>

				{submitted && (
					<section
						data-slot="wizard-submitted-payload"
						className="rounded-2xl border border-border bg-card p-5"
					>
						<div className="mb-2 flex items-center justify-between">
							<h2 className="text-sm font-semibold text-foreground">Submitted payload</h2>
							<Button type="button" size="sm" variant="ghost" onClick={() => setSubmitted(null)}>
								Clear
							</Button>
						</div>
						<pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
							{JSON.stringify(submitted, null, 2)}
						</pre>
					</section>
				)}
			</div>
		</div>
	);
}
