// @vitest-environment jsdom
import { createDocument, type UINode, type UINodeProps } from 'blocks-schema';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

import {
	composeRegistry,
	createReactFormFieldRegistry,
	defineReactFormField,
	DocumentRenderer,
	mergeReactFormFieldRegistries,
	toBlockRegistry,
	useBlockField,
	useRenderer,
	type BlockProps,
} from '..';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const pluginType = 'postgis:GeometryPicker';

function node(type: string, key: string, props: UINodeProps = {}, children: UINode[] = []): UINode {
	return { type, key, props, children };
}

function Form({ children }: BlockProps) {
	const { errors, onAction } = useRenderer();
	return (
		<form onSubmit={(event) => {
			event.preventDefault();
			onAction?.({ type: 'handler', handler: 'submit' }, 'submit');
		}}>
			{children}
			<output aria-label="Form errors">{Object.entries(errors).map(([key, error]) => `${key}: ${error}`).join('; ')}</output>
			<button type="submit">Submit</button>
		</form>
	);
}

function GeometryPicker({ node, props }: BlockProps) {
	const { value, error, setValue } = useBlockField(props.name, props.fieldBindings);
	return (
		<div>
			<output aria-label={node.key}>{JSON.stringify(value)}</output>
			{error && <span role="alert">{error}</span>}
			<button type="button" onClick={() => setValue({ x: 5, y: 6 })}>Set {node.key}</button>
		</div>
	);
}

function Placeholder() {
	return <span>Placeholder</span>;
}

function render(element: React.ReactNode) {
	const host = document.createElement('div');
	document.body.append(host);
	const root = createRoot(host);
	act(() => root.render(element));
	return {
		host,
		submit: () => act(() => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))),
		unmount: () => {
			act(() => root.unmount());
			host.remove();
		},
	};
}

describe('DocumentRenderer field plugins', () => {
	it('composes instance overrides, validates assembled field values, and submits both storage shapes', () => {
		const base = createReactFormFieldRegistry([{ name: 'postgis', fields: [
			defineReactFormField({ type: pluginType, component: Placeholder }),
		] }]);
		const instanceField = defineReactFormField({
			type: pluginType,
			component: GeometryPicker,
			palette: { label: 'Geometry' },
			defaultValue: () => ({ x: 1, y: 2 }),
			validate: (value, _props, { node }) => (value as { x?: number } | undefined)?.x === 5
				? null : `Choose a valid ${node.key}`,
		});
		const fieldRegistry = mergeReactFormFieldRegistries(base, undefined, createReactFormFieldRegistry([instanceField]));
		const registry = composeRegistry({ Form }, base.toBlockRegistry(), toBlockRegistry(fieldRegistry));
		expect(base.get(pluginType)?.component).toBe(Placeholder);
		expect(fieldRegistry.listByCategory('field')).toEqual([instanceField]);
		const document = createDocument(node('Form', 'form', {}, [
			node(pluginType, 'shape', { name: 'geometry' }),
			node(pluginType, 'coordinates', { fieldBindings: { x: 'lng', y: 'lat' } }),
		]));
		const onSubmit = vi.fn();
		const view = render(<DocumentRenderer document={document} registry={registry} fieldRegistry={fieldRegistry} onSubmit={onSubmit} />);
		try {
			expect(view.host.querySelector('[aria-label="shape"]')?.textContent).toBe('{"x":1,"y":2}');
			expect(view.host.querySelector('[aria-label="coordinates"]')?.textContent).toBe('{"x":1,"y":2}');
			view.submit();
			expect(onSubmit).not.toHaveBeenCalled();
			expect(view.host.querySelector('[aria-label="Form errors"]')?.textContent).toBe(
				'geometry: Choose a valid shape; lng: Choose a valid coordinates',
			);
			act(() => {
				for (const button of view.host.querySelectorAll<HTMLButtonElement>('button[type="button"]')) button.click();
			});
			view.submit();
			expect(onSubmit).toHaveBeenCalledWith({ geometry: { x: 5, y: 6 }, lng: 5, lat: 6 });
		} finally {
			view.unmount();
		}
	});

	it('shows missing plugins and blocks submission with each affected field or form error', () => {
		const document = createDocument(node('Form', 'form', {}, [
			node(pluginType, 'point', { fieldBindings: { x: 'lng', y: 'lat' } }),
			node('example:Unbound', 'unbound'),
		]));
		const onSubmit = vi.fn();
		const onAction = vi.fn();
		const view = render(<DocumentRenderer document={document} registry={{ Form }} onSubmit={onSubmit} onAction={onAction} />);
		try {
			const missing = view.host.querySelector(`[data-block-missing-plugin="${pluginType}"]`);
			expect(missing?.getAttribute('role')).toBe('alert');
			expect(missing?.getAttribute('data-block-unknown')).toBe(pluginType);
			view.submit();
			expect(onSubmit).not.toHaveBeenCalled();
			expect(onAction).not.toHaveBeenCalled();
			const errors = view.host.querySelector('[aria-label="Form errors"]')?.textContent;
			expect(errors).toContain(`lng: The required plugin for ${pluginType} is not installed`);
			expect(errors).toContain(`lat: The required plugin for ${pluginType} is not installed`);
			expect(errors).toContain('_form: The required plugin for example:Unbound is not installed');
		} finally {
			view.unmount();
		}
	});

	it('does not render or block on missing plugins hidden directly, by a rule, or by an ancestor', () => {
		const document = createDocument(node('Form', 'form', {}, [
			node(pluginType, 'explicit', { name: 'geometry', hidden: true }),
			node(pluginType, 'conditional', { name: 'point', visibleWhen: { field: 'showMap', operator: 'eq', value: true } }),
			node('Section', 'hidden-ancestor', { hidden: true }, [node(pluginType, 'unbound')]),
		]));
		const onSubmit = vi.fn();
		const view = render(<DocumentRenderer document={document} registry={{ Form }} onSubmit={onSubmit} initialValues={{ showMap: false }} />);
		try {
			expect(view.host.querySelector('[data-block-missing-plugin]')).toBeNull();
			view.submit();
			expect(onSubmit).toHaveBeenCalledWith({ showMap: false });
		} finally {
			view.unmount();
		}
	});
});
