'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';

function field(type: string, props: Record<string, unknown> & { name: string }): UINode {
	return { type, key: props.name, props: { width: 'medium', ...props }, children: [] };
}

function row(key: string, ...children: UINode[]): UINode {
	return { type: 'Row', key, props: { gap: 'loose', align: 'start' }, children };
}

function section(key: string, title: string, ...children: UINode[]): UINode {
	return { type: 'Section', key, props: { title, variant: 'plain', spacing: 'normal' }, children };
}

const INITIAL_VALUES: Record<string, unknown> = {
	brand_color: '#3B82F6',
	overlay_color: '#8B5CF6B3',
	theme_color: '#10B981',
	highlight_color: '#F59E0B99',
	label_color: '#3B82F6',
	swatch_color: '#8B5CF6',
	status_tone: 'green',
	tag_tone: 'purple',
	locked_color: '#EC4899',
	disabled_color: '#71717A',
	invalid_color: '#EF4444',
};

const DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'color-fields-showcase',
	page: {
		type: 'Page',
		key: 'color-fields-page',
		props: {},
		children: [
			{
				type: 'Form',
				key: 'color-fields-form',
				props: { hideSubmit: true },
				children: [
					section(
						'inline',
						'Inline picker',
						row(
							'inline-row',
							field('ColorPicker', { name: 'theme_color', label: 'Theme color', variant: 'inline' }),
							field('ColorPicker', {
								name: 'highlight_color',
								label: 'With opacity',
								variant: 'inline',
								alpha: true,
								format: 'rgb',
							}),
						),
					),
					section(
						'popover',
						'Popover picker',
						row(
							'popover-row',
							field('ColorPicker', { name: 'brand_color', label: 'Brand color' }),
							field('ColorPicker', { name: 'overlay_color', label: 'With opacity', alpha: true }),
							field('ColorPicker', { name: 'empty_color', label: 'Empty' }),
						),
					),
					section(
						'inputs',
						'Swatch input and swatch row',
						row(
							'inputs-row',
							field('ColorTokenField', { name: 'label_color', label: 'Label color', variant: 'input' }),
							field('ColorTokenField', { name: 'empty_input', label: 'Empty', variant: 'input' }),
							field('ColorTokenField', { name: 'swatch_color', label: 'Swatches', variant: 'swatches' }),
						),
					),
					section(
						'tokens',
						'Palette tokens',
						row(
							'tokens-row',
							field('ColorTokenField', { name: 'status_tone', label: 'Status color' }),
							field('ColorTokenField', { name: 'tag_tone', label: 'Tag color' }),
							field('ColorTokenField', { name: 'empty_tone', label: 'Empty' }),
						),
					),
					section(
						'states',
						'Field states',
						row(
							'states-row',
							field('ColorPicker', { name: 'locked_color', label: 'Read only', readOnly: true }),
							field('ColorTokenField', { name: 'disabled_color', label: 'Disabled', variant: 'input', disabled: true }),
							field('ColorTokenField', {
								name: 'invalid_color',
								label: 'Invalid',
								variant: 'input',
								error: 'Choose a color with more contrast',
							}),
						),
					),
				],
			},
		],
	},
};

export function ColorFieldsShowcase() {
	return (
		<div
			data-testid="color-fields-showcase"
			className="mx-auto w-full max-w-5xl rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8"
		>
			<header className="mb-6 space-y-1">
				<h1 className="text-xl font-semibold tracking-tight text-foreground">Color fields</h1>
				<p className="text-sm text-muted-foreground">
					Color pickers, swatch inputs, and palette tokens for schema-driven forms.
				</p>
			</header>
			<DocumentRenderer document={DOCUMENT} registry={defaultBlockRegistry} initialValues={INITIAL_VALUES} />
		</div>
	);
}
