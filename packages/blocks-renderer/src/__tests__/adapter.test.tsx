import type { UIDocument, UINode } from 'blocks-schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { reactAdapter } from '../adapter';
import { composeRegistry, missingTypes } from '../registry';
import type { BlockProps, BlockRegistry, RendererContextValue } from '../types';

function Text({ props }: BlockProps) {
	return <span>{String(props.text ?? '')}</span>;
}

const registry: BlockRegistry = { Markdown: Text };

const page: UINode = {
	type: 'Markdown',
	key: 'text',
	props: { text: 'static' },
	bindings: { text: '{{ row.title }}' },
	children: [],
};

const document: UIDocument = { formatVersion: '1.0', type: 'UISchema', id: 'doc-1', page };

function context(): RendererContextValue {
	return {
		document,
		registry,
		mode: 'preview',
		values: {},
		errors: {},
		setValue: () => {},
		setValues: () => {},
		setError: () => {},
		scope: { row: { title: 'Bound Title' } },
	};
}

describe('reactAdapter', () => {
	it('renders authored scene types by category without shadowing an exact match', () => {
		function GenericScene() { return <span>Authored scene</span>; }
		function ExactScene() { return <span>Exact scene</span>; }
		const sceneRegistry = composeRegistry(
			{ 'scene:hero': ExactScene },
			{ 'scene:*': GenericScene },
		);
		const renderContext = { ...context(), registry: sceneRegistry };
		for (const [type, handler, output] of [
			['scene:hero', ExactScene, 'Exact scene'],
			['scene:orbit', GenericScene, 'Authored scene'],
		] as const) {
			const node = { ...page, type };
			expect(reactAdapter.resolve(type, renderContext)).toEqual({ status: 'resolved', type, handler });
			expect(renderToStaticMarkup(reactAdapter.renderNode(node, renderContext))).toContain(output);
		}
		expect(missingTypes(sceneRegistry, ['scene:hero', 'scene:orbit', 'latex2js:Tex'])).toEqual(['latex2js:Tex']);
	});

	it('resolves a node type to a registered component', () => {
		expect(reactAdapter.resolve('Markdown', context())).toMatchObject({ status: 'resolved', handler: Text });
		expect(reactAdapter.resolve('HoloDeck', context()).status).toBe('unknown');
	});

	it('renders a document and an unknown node', () => {
		expect(renderToStaticMarkup(reactAdapter.renderDocument(document, context()))).toContain(
			'<span>Bound Title</span>',
		);
		expect(
			renderToStaticMarkup(
				reactAdapter.renderUnknown({ type: 'HoloDeck', key: 'holo', props: {}, children: [] }, context()),
			),
		).toContain('data-block-unknown="HoloDeck"');
	});
});
