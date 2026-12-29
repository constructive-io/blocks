import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { describe, expect, it, vi } from 'vitest';

import { markdownFormRegistry, TipTapMarkdownEditor } from '../index';

function formDoc(...children: UINode[]): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'md-form-doc',
		page: {
			type: 'Page',
			key: 'page',
			props: { title: 'Field settings' },
			children: [{ type: 'Form', key: 'form', props: {}, children }],
		},
	};
}

describe('TipTapMarkdownEditor', () => {
	it('renders the compact variant with inline controls only and clean empty default', () => {
		const { container } = render(<TipTapMarkdownEditor variant="compact" aria-label="Field label" />);

		const root = container.querySelector('[data-slot="forms-markdown-editor"]');
		expect(root?.getAttribute('data-variant')).toBe('compact');

		expect(screen.getByRole('button', { name: 'Bold' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Italic' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Underline' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Clear formatting' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Link' })).toBeDefined();

		expect(screen.queryByLabelText('Text style')).toBeNull();
		expect(screen.queryByRole('button', { name: 'Insert table' })).toBeNull();
		expect(screen.queryByRole('button', { name: 'Toggle Markdown source' })).toBeNull();
	});

	it('renders the full variant with WYSIWYG controls and round-trips through Markdown source mode', async () => {
		const onChange = vi.fn();
		const { container } = render(
			<TipTapMarkdownEditor
				variant="full"
				value={'## Overview\n\nWrite **clean** markdown.'}
				onChange={onChange}
				aria-label="Description"
			/>,
		);

		await waitFor(() => {
			expect(container.querySelector('.ProseMirror h2')?.textContent).toBe('Overview');
			expect(container.querySelector('.ProseMirror strong')?.textContent).toBe('clean');
		});

		expect(screen.getByLabelText('Text style')).toBeDefined();
		expect(screen.getByRole('button', { name: 'Ordered list' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Bullet list' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Task list' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Blockquote' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Insert table' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Redo' })).toBeDefined();

		// Switch to Markdown source mode and edit raw markdown
		fireEvent.click(screen.getByRole('button', { name: 'Toggle Markdown source' }));
		const source = container.querySelector('[data-slot="markdown-source"]') as HTMLTextAreaElement;
		expect(source).not.toBeNull();
		expect(source.value).toContain('## Overview');
		expect(source.value).toContain('**clean**');

		fireEvent.change(source, { target: { value: '### Updated\n\n- Item one\n- Item two' } });
		expect(onChange).toHaveBeenLastCalledWith('### Updated\n\n- Item one\n- Item two');

		// Toggle back to WYSIWYG and verify parsed nodes render
		fireEvent.click(screen.getByRole('button', { name: 'Toggle Markdown source' }));
		await waitFor(() => {
			expect(container.querySelector('.ProseMirror h3')?.textContent).toBe('Updated');
			expect(container.querySelectorAll('.ProseMirror ul li')).toHaveLength(2);
		});
	});

	it('overrides MarkdownEditor and RichTextEditor in blocks-renderer via composeRegistry', async () => {
		const onChange = vi.fn();
		const registry = composeRegistry(defaultBlockRegistry, markdownFormRegistry);

		const { container } = render(
			<DocumentRenderer
				document={formDoc(
					{
						type: 'MarkdownEditor',
						key: 'label_md',
						props: { name: 'label_md', label: 'Label', variant: 'compact' },
						children: [],
					},
					{
						type: 'RichTextEditor',
						key: 'desc_md',
						props: { name: 'desc_md', label: 'Description' },
						children: [],
					},
				)}
				registry={registry}
				initialValues={{ label_md: '**Event date**', desc_md: 'Field help text' }}
				onChange={onChange}
			/>,
		);

		const editors = container.querySelectorAll('[data-slot="forms-markdown-editor"]');
		expect(editors).toHaveLength(2);
		expect(editors[0]?.getAttribute('data-variant')).toBe('compact');
		expect(editors[1]?.getAttribute('data-variant')).toBe('full');

		await waitFor(() => {
			expect(editors[0]?.querySelector('.ProseMirror strong')?.textContent).toBe('Event date');
			expect(editors[1]?.querySelector('.ProseMirror p')?.textContent).toBe('Field help text');
		});

		// Edit via source toggle on the full Description editor and verify form state updates
		fireEvent.click(screen.getByRole('button', { name: 'Toggle Markdown source' }));
		const source = container.querySelector('[data-slot="markdown-source"]') as HTMLTextAreaElement;
		fireEvent.change(source, { target: { value: 'Updated **instructions**' } });
		expect(onChange).toHaveBeenLastCalledWith({
			label_md: '**Event date**',
			desc_md: 'Updated **instructions**',
		});
	});
});
