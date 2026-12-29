import { defaultBlockRegistry, getFormBuilderPalette, MimeRenderer } from '@constructive-io/blocks-ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UINode } from 'blocks-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createLatexFormFieldRegistry, createLatexMimeRegistry, latexFormulaField } from '../index';

const field: UINode = {
	type: 'latex:FormulaField',
	key: 'formula',
	props: { name: 'formula', label: 'Formula source', required: true },
	children: [],
};
const document = createDocument({
	type: 'Page', key: 'page', props: {},
	children: [{ type: 'Form', key: 'form', props: {}, children: [field] }],
}, { id: 'latex-test' });
const fields = createLatexFormFieldRegistry();
const blocks = composeRegistry(defaultBlockRegistry, fields.toBlockRegistry());
const mime = createLatexMimeRegistry();
const invalidTex = String.raw`\begin{pspicture}(invalid)\end{pspicture}`;
const interactiveTex = String.raw`\psset{dialect=latex2js}
\begin{pspicture}(0,0)(3,2)
\slider{1}{8}{n}{Frequency}{4}
\psplot[algebraic]{0}{3}{cos(n*x)+1}
\end{pspicture}`;

beforeEach(() => {
	vi.stubGlobal('MathJax', { typesetPromise: () => Promise.resolve() });
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

describe('LaTeX form field', () => {
	// The builder must discover the plugin without assigning it to unrelated text columns.
	it('exposes a palette entry, column mappings, and an empty default', () => {
		expect(fields.isFieldType(field.type)).toBe(true);
		expect(fields.get(field.type)?.defaultValue?.()).toBe('');
		expect(getFormBuilderPalette(fields).fields).toContainEqual(expect.objectContaining({
			type: field.type, label: 'LaTeX formula', isPlugin: true,
		}));
		expect(fields.matchColumn({ format: 'tex', pgType: 'text' })?.definition).toBe(latexFormulaField);
		expect(fields.matchColumn({ columnName: 'result_formula', pgType: 'jsonb' })).toEqual({
			definition: latexFormulaField, props: { storage: 'object' },
		});
		expect(fields.matchColumn({ columnName: 'context', pgType: 'text' })).toBeUndefined();
		expect(fields.compatibleWithColumn({ pgType: 'varchar' })).toContain(latexFormulaField);
		expect(latexFormulaField.toColumns?.(field)).toEqual([{ name: 'formula', pgType: 'text', nullable: false }]);
		expect(latexFormulaField.toColumns?.({
			...field, props: { ...field.props, required: false, storage: 'object' },
		})).toEqual([{ name: 'formula', pgType: 'jsonb', nullable: true }]);

		const context = { node: field, values: {}, required: false };
		expect(fields.validate(field, '   ', context)).toBeNull();
		expect(fields.validate(field, invalidTex, context)).toMatch(/could not parse/i);
	});

	it('rejects unclosed or mismatched environments but accepts extension warnings', () => {
		const context = { node: field, values: {}, required: false };
		expect(fields.validate(field, String.raw`\begin{pspicture}(0,0)(2,2)`, context)).toMatch(/unclosed environment 'pspicture'/);
		expect(fields.validate(field, String.raw`\begin{pspicture}(0,0)(2,2)\end{psgraph}`, context)).toMatch(/does not match/);
		expect(fields.validate(field, interactiveTex.split('\n').slice(1).join('\n'), context)).toBeNull();
	});

	it('only automatically matches scalar text or JSON columns when a type is known', () => {
		expect(fields.matchColumn({ columnName: 'formula_version', pgType: 'integer', gqlType: 'Int' })).toBeUndefined();
		expect(fields.matchColumn({ columnName: 'formula', udtName: '_text' })).toBeUndefined();
		expect(fields.matchColumn({ columnName: 'formula', nodeType: 'boolean' })).toBeUndefined();
		expect(fields.matchColumn({ columnName: 'formula', subtype: 'date' })).toBeUndefined();
		expect(fields.matchColumn({ columnName: 'formula', gqlType: '[String!]!' })).toBeUndefined();
		expect(fields.matchColumn({ columnName: 'formula', pgType: 'character varying(100)', gqlType: 'String!' })?.definition).toBe(latexFormulaField);
		expect(fields.matchColumn({ columnName: 'formula', gqlType: 'JSON!' })?.props).toEqual({ storage: 'object' });
	});

	// The renderer, not only the definition, must validate and submit what the user edited.
	it('blocks empty submission, previews live, and preserves structured values', async () => {
		const onSubmit = vi.fn();
		const { rerender } = render(
			<DocumentRenderer document={document} fieldRegistry={fields} registry={blocks} onSubmit={onSubmit} />,
		);
		const source = screen.getByRole('textbox', { name: 'Formula source' }) as HTMLTextAreaElement;
		expect(source.value).toBe('');
		expect(screen.getByText('No LaTeX to preview.')).toBeTruthy();
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(await screen.findByText(/required/i)).toBeTruthy();
		expect(onSubmit).not.toHaveBeenCalled();

		const initialValues = { formula: { source: 'x', displayMode: true, macros: { R: String.raw`\mathbb{R}` } } };
		rerender(<DocumentRenderer key="structured" document={document} fieldRegistry={fields} registry={blocks} initialValues={initialValues} onSubmit={onSubmit} />);
		fireEvent.click(screen.getByRole('button', { name: 'Macros' }));
		expect(screen.getByText(String.raw`\R → \mathbb{R}`)).toBeTruthy();
		fireEvent.click(screen.getByRole('button', { name: 'Source' }));
		fireEvent.change(screen.getByRole('textbox', { name: 'Formula source' }), { target: { value: 'x+1' } });
		expect(await screen.findByText('$$x+1$$', { exact: false })).toBeTruthy();
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).toHaveBeenCalledWith({ formula: { ...initialValues.formula, source: 'x+1' } });
	});
});

describe('LaTeX MIME renderer', () => {
	// A generic content type must not be required for a .tex attachment; a cell must not fetch.
	it.each([{ mimeType: 'application/x-tex' }, { mimeType: 'text/x-tex' }, { filename: 'sample.TeX' }])(
		'dispatches $mimeType $filename to the lightweight cell',
		(meta) => {
			const resolveUrl = vi.fn();
			render(<MimeRenderer registry={mime} slot="cell" file={{ storageUri: 'storage://docs/sample.tex', ...meta }} resolveUrl={resolveUrl} />);
			expect(screen.getByText(meta.filename ?? 'LaTeX')).toBeTruthy();
			expect(resolveUrl).not.toHaveBeenCalled();
		},
	);

	// Exercise actual rendering, including the upstream macro control, and the host edit callback.
	it('previews inline TeX in a card and renders an editable interactive full viewer', async () => {
		const onChange = vi.fn();
		render(
			<>
				<MimeRenderer registry={mime} slot="card" mimeType="text/x-tex" content="Card equation $a+b$" />
				<MimeRenderer registry={mime} slot="full" filename="plot.tex" content={interactiveTex} onChange={onChange} />
			</>,
		);
		expect(await screen.findByText('Card equation $a+b$')).toBeTruthy();
		const slider = await screen.findByRole('slider', { name: 'Frequency' }) as HTMLInputElement;
		fireEvent.change(slider, { target: { value: slider.max } });
		expect(slider.value).toBe(slider.max);
		fireEvent.change(screen.getByRole('textbox', { name: 'LaTeX source' }), { target: { value: '$y$' } });
		expect(onChange).toHaveBeenCalledWith('$y$');
	});

	// Storage refs may have only a signed URL. Empty files are not network errors and read-only is enforced.
	it.each(['card', 'full'] as const)('fetches Storage URL content and reports errors in the %s slot', async (slot) => {
		const fetch = vi.fn()
			.mockResolvedValueOnce(new Response('Storage equation $a+b$'))
			.mockResolvedValueOnce(new Response('', { status: 403 }));
		vi.stubGlobal('fetch', fetch);
		const first = { filename: 'first.tex', storageUri: 'storage://docs/first.tex' };
		const second = { filename: 'second.tex', storageUri: 'storage://docs/second.tex' };
		const resolveUrl = vi.fn((file: { filename?: string }) => 'https://files.example.com/' + file.filename);
		const onChange = vi.fn();
		const { rerender } = render(
			<MimeRenderer registry={mime} slot={slot} file={first} resolveUrl={resolveUrl} onChange={onChange} readOnly />,
		);
		expect(await screen.findByText('Storage equation $a+b$')).toBeTruthy();
		expect(screen.queryByRole('textbox')).toBeNull();
		expect(resolveUrl).toHaveBeenCalledWith(first);
		expect(fetch).toHaveBeenCalledWith('https://files.example.com/first.tex', expect.objectContaining({ credentials: 'omit' }));

		rerender(<MimeRenderer registry={mime} slot={slot} file={second} resolveUrl={resolveUrl} />);
		expect((await screen.findByRole('alert')).textContent).toBe('Could not load LaTeX content.');

		rerender(<MimeRenderer registry={mime} slot={slot} file={second} resolveUrl={resolveUrl} content="" />);
		expect(await screen.findByText('No LaTeX to preview.')).toBeTruthy();
		await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
		expect(fetch).toHaveBeenCalledTimes(2);
	});
});
