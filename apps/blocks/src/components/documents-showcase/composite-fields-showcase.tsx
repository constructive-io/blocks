'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode, UINodeProps } from 'blocks-schema';
import { useState } from 'react';

const LOREM = `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.

Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.`;

function node(type: string, key: string, props: UINodeProps = {}, ...children: UINode[]): UINode {
	return { type, key, props, children };
}

function row(key: string, ...children: UINode[]): UINode {
	return node('Row', key, { gap: 'normal', align: 'start' }, ...children);
}

function section(key: string, title: string, ...children: UINode[]): UINode {
	return node('Section', key, { title, variant: 'plain', spacing: 'normal' }, ...children);
}

const INITIAL_VALUES: Record<string, unknown> = {
	color_r: 14,
	color_g: 165,
	color_b: 233,
	first_name: 'Ada',
	last_name: 'Lovelace',
	starts_at: '2026-06-01',
	ends_at: '2026-06-05',
	terms_accepted: true,
	terms_accepted_at: '2026-03-04T17:06:00.000Z',
	terms_version: '2.1',
	company: 'Analytical Engines',
	line_items: [
		{ description: 'Brass gears', quantity: 12 },
		{ description: 'Punch cards', quantity: 500 },
	],
	theme: {
		preset: 'raised',
		mode: 'system',
		surface: 'elevated',
		inputStyle: 'outline',
		primary: '#4F46E5',
		accent: '#06B6D4',
		neutral: 'zinc',
		radius: 'lg',
		fontFamily: 'sans',
		fontScale: 'md',
		headingWeight: 'semibold',
		headerLayout: 'banner',
		headerCoverTone: 'primary',
	},
};

const DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'composite-fields-showcase',
	page: node(
		'Page',
		'page',
		{},
		node(
			'Form',
			'form',
			{ submitLabel: 'Save' },
			section(
				'bindings',
				'One component, several columns',
				row(
					'bindings-row',
					node('ColorPicker', 'color', {
						label: 'Color',
						description: 'Stored in color_r, color_g, and color_b',
						variant: 'inline',
						format: 'rgb',
						required: true,
						fieldBindings: { r: 'color_r', g: 'color_g', b: 'color_b' },
					}),
					node(
						'FieldGroup',
						'bindings-more',
						{ variant: 'subtle' },
						node('FullNameField', 'full-name', {
							label: 'Name',
							description: 'Stored in first_name and last_name',
							showPrefix: false,
							fieldBindings: { firstName: 'first_name', lastName: 'last_name' },
						}),
						node('DateRangePicker', 'dates', {
							label: 'Dates',
							description: 'Stored in starts_at and ends_at',
							fieldBindings: { start: 'starts_at', end: 'ends_at' },
						}),
					),
				),
			),
			section(
				'terms',
				'Terms of Service',
				row(
					'terms-row',
					node('TermsOfServiceField', 'terms-columns', {
						description: 'Accepted, time, and version in three columns',
						content: LOREM,
						version: '2.1',
						required: true,
						fieldBindings: { accepted: 'terms_accepted', acceptedAt: 'terms_accepted_at', version: 'terms_version' },
					}),
					node('TermsOfServiceField', 'privacy', {
						name: 'privacy_accepted_at',
						title: 'Privacy Policy',
						description: 'Only the time, in one column',
						content: LOREM,
						requireScrollToBottom: true,
						required: true,
					}),
				),
			),
			section(
				'groups',
				'Groups and dividers',
				node(
					'FieldGroup',
					'company-group',
					{ title: 'Company', description: 'Groups can hold rows, fields, and other groups', icon: 'building', variant: 'card' },
					row(
						'company-row',
						node('Input', 'company', { name: 'company', label: 'Company name' }),
						node('Input', 'website', { name: 'website', label: 'Website', inputType: 'url' }),
					),
					node('Divider', 'or', { label: 'Billing', variant: 'dashed', spacing: 'sm' }),
					node(
						'CollapsibleGroup',
						'billing-group',
						{ title: 'Billing contact', icon: 'credit-card' },
						row(
							'billing-row',
							node('Input', 'billing_email', { name: 'billing_email', label: 'Email', inputType: 'email' }),
							node('Input', 'tax_id', { name: 'tax_id', label: 'Tax ID' }),
						),
					),
					node(
						'CollapsibleGroup',
						'shipping-group',
						{ title: 'Shipping', icon: 'truck', variant: 'subtle', defaultOpen: false },
						node('Input', 'dock', { name: 'dock', label: 'Loading dock' }),
					),
				),
				node('Divider', 'start-label', { label: 'Order', align: 'start', variant: 'dotted' }),
				node(
					'RepeaterGroup',
					'line_items',
					{ name: 'line_items', title: 'Line items', icon: 'list', itemLabel: 'Item', minItems: 1, maxItems: 5 },
					row(
						'line-row',
						node('Input', 'description', { name: 'description', label: 'Description', required: true }),
						node('NumberInput', 'quantity', { name: 'quantity', label: 'Quantity', width: 'small', defaultValue: 1 }),
					),
				),
			),
			section('theme-section', 'Color theme', node('ColorThemePickerField', 'theme', { name: 'theme', label: 'Form theme' })),
		),
	),
};

export function CompositeFieldsShowcase() {
	const [values, setValues] = useState(INITIAL_VALUES);
	const [saved, setSaved] = useState(false);

	return (
		<div
			data-testid="composite-fields-showcase"
			className="mx-auto w-full max-w-5xl rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8"
		>
			<header className="mb-6 space-y-1">
				<h1 className="text-xl font-semibold tracking-tight text-foreground">Composite fields and groups</h1>
				<p className="text-sm text-muted-foreground">
					Components that edit several columns at once, and containers that nest and repeat.
				</p>
			</header>
			<DocumentRenderer
				document={DOCUMENT}
				registry={defaultBlockRegistry}
				initialValues={INITIAL_VALUES}
				onChange={(next) => {
					setValues(next);
					setSaved(false);
				}}
				onSubmit={() => setSaved(true)}
			/>
			<p role="status" className="mt-3 text-sm text-muted-foreground empty:hidden">
				{saved ? 'Saved' : ''}
			</p>
			<details className="mt-6 rounded-xl border border-border bg-muted/40 p-4">
				<summary className="cursor-pointer text-sm font-medium text-foreground">Stored values</summary>
				<pre data-testid="composite-fields-values" className="mt-3 overflow-x-auto font-mono text-xs text-muted-foreground">
					{JSON.stringify(values, null, 2)}
				</pre>
			</details>
		</div>
	);
}
