import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, createReactFormFieldRegistry, DocumentRenderer, useBlockField, type BlockProps } from 'blocks-renderer';
import { createDocument, type UINode } from 'blocks-schema';
import { describe, expect, it, vi } from 'vitest';

import { getCompatibleFieldVariants, getFormBuilderPalette } from '../form-builder-palette';
import { defaultBlockRegistry } from '../registry';

const pluginType = 'postgis:GeometryPicker';

function GeometryPicker({ props }: BlockProps) {
	const field = useBlockField(props.name, props.fieldBindings);
	return (
		<div>
			<button type="button" onClick={() => field.setValue('POINT (1 2)')}>Set geometry</button>
			{field.error && <p role="alert">{field.error}</p>}
		</div>
	);
}

function wizard(hidden = false) {
	const geometry: UINode = { type: pluginType, key: 'point', props: { name: 'shape', label: 'Geometry', hidden }, children: [] };
	return createDocument({
		type: 'FormWizard', key: 'wizard', props: { showReview: true }, children: [
			{ type: 'FormStep', key: 'location', props: { title: 'Location' }, children: [geometry] },
			{ type: 'FormStep', key: 'notes', props: { title: 'Notes' }, children: [] },
		],
	}, { id: 'wizard-plugin' });
}

const fieldRegistry = createReactFormFieldRegistry([
	{
		type: pluginType,
		component: GeometryPicker,
		palette: { label: 'Geometry', keywords: ['map'] },
		supportedColumnTypes: ['geometry', 'geography'],
		validate: (value) => value === 'POINT (1 2)' ? null : 'Choose a geometry',
	},
	{ type: 'example:Layout', category: 'layout', component: () => null, palette: { label: 'Map Layout' } },
]);

describe('form field plugins in Blocks UI', () => {
	it('offers split date only when column metadata explicitly describes split-date storage', () => {
		const types = (pgType: string) => getCompatibleFieldVariants({ pgType }).map(({ type }) => type);
		expect(types('date')).toContain('DatePicker');
		expect(types('date')).not.toContain('SplitDateField');
		expect(types('json')).not.toContain('SplitDateField');
		expect(types('jsonb')).toContain('JsonEditor');
		expect(types('jsonb')).not.toContain('SplitDateField');
		expect(types('geometry')).not.toContain('SplitDateField');
		expect(types('split-date')).toContain('SplitDateField');
		expect(getCompatibleFieldVariants({ pgType: 'jsonb', nodeType: 'split-date' }).map(({ type }) => type))
			.toEqual(expect.arrayContaining(['JsonEditor', 'SplitDateField']));
		expect(getCompatibleFieldVariants({ nodeType: 'split-date', isArray: true })).toEqual([]);
		expect(getFormBuilderPalette().fields.find(({ type }) => type === 'SplitDateField')?.supportedColumnTypes)
			.toEqual(['split-date']);
	});

	it('offers only array-capable plugins for array column variants', () => {
		const registry = createReactFormFieldRegistry([
			{ type: 'demo:Scalar', component: GeometryPicker, supportedColumnTypes: ['text'] },
			{ type: 'demo:TextArray', component: GeometryPicker, supportedColumnTypes: ['_text'] },
			{ type: 'demo:AnyArray', component: GeometryPicker, supportedColumnTypes: ['array'] },
		]);
		const variants = getCompatibleFieldVariants({ pgType: 'text', isArray: true }, registry);
		expect(variants.filter(({ isPlugin }) => isPlugin).map(({ type }) => type)).toEqual(['demo:TextArray', 'demo:AnyArray']);
		expect(variants.some(({ type }) => type === 'TagInput')).toBe(true);
	});

	it('validates a plugin field before advancing and includes the value in review and submission', async () => {
		const onSubmit = vi.fn();
		render(<DocumentRenderer
			document={wizard()}
			fieldRegistry={fieldRegistry}
			registry={composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry())}
			onSubmit={onSubmit}
		/>);
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		expect((await screen.findByRole('alert')).textContent).toBe('Choose a geometry');
		expect(screen.getByRole('heading', { name: 'Location' })).toBeDefined();

		fireEvent.click(screen.getByRole('button', { name: 'Set geometry' }));
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		expect(await screen.findByRole('heading', { name: 'Notes' })).toBeDefined();
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		expect(await screen.findByText('POINT (1 2)')).toBeDefined();
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ shape: 'POINT (1 2)' }));
	});

	it('blocks advancing past a visible missing plugin, but not a hidden one', async () => {
		const { rerender } = render(<DocumentRenderer document={wizard()} registry={defaultBlockRegistry} />);
		expect(screen.getByRole('alert').getAttribute('data-block-missing-plugin')).toBe(pluginType);
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toHaveProperty('disabled', false));
		expect(screen.getByRole('heading', { name: 'Location' })).toBeDefined();

		rerender(<DocumentRenderer document={wizard(true)} registry={defaultBlockRegistry} />);
		expect(screen.queryByRole('alert')).toBeNull();
		fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
		expect(await screen.findByRole('heading', { name: 'Notes' })).toBeDefined();
	});

	it('combines categorized palette items and limits variants to compatible column storage', () => {
		const palette = getFormBuilderPalette(fieldRegistry);
		expect(palette.fields).toContainEqual(expect.objectContaining({ type: pluginType, label: 'Geometry', category: 'field', isPlugin: true }));
		expect(palette.fields.filter(({ type }) => type === 'RepeaterGroup')).toHaveLength(1);
		expect(palette.layout.map(({ type }) => type)).toEqual(expect.arrayContaining(['Row', 'example:Layout']));
		expect(palette.decorative.map(({ type }) => type)).toContain('StaticText');

		const geometry = getCompatibleFieldVariants({ pgType: 'geometry', gqlType: 'String' }, fieldRegistry);
		expect(geometry.map(({ type }) => type)).toContain(pluginType);
		expect(geometry.map(({ type }) => type)).not.toContain('Input');
		const strings = getCompatibleFieldVariants({ pgType: 'varchar(120)' }, fieldRegistry);
		expect(strings.map(({ type }) => type)).toEqual(expect.arrayContaining(['Input', 'Textarea']));
		expect(strings.map(({ type }) => type)).not.toContain(pluginType);
		expect(getCompatibleFieldVariants({ nodeType: 'Boolean' }).map(({ type }) => type)).toEqual(expect.arrayContaining(['Checkbox', 'Switch']));
		expect(getCompatibleFieldVariants({}, fieldRegistry)).toEqual([]);
	});
});
