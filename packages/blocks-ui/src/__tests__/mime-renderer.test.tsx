import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import { parseDocument } from 'blocks-schema';
import { lazy } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	createMimeRendererRegistry,
	defineMimeRenderer,
	mergeMimeRegistries,
	MimeRenderer,
	type MimeRendererDefinition,
} from '../mime-renderer';
import { defaultBlockRegistry } from '../registry';

function viewer(id: string, mimeTypes: string[], options: Partial<MimeRendererDefinition> = {}) {
	return defineMimeRenderer({ id, mimeTypes, capabilities: { view: true }, ...options });
}

afterEach(() => vi.restoreAllMocks());

describe('MIME renderer', () => {
	it('ranks specificity before priority, breaks ties by order, and respects edit capability', () => {
		const exact = viewer('exact', ['image/png']);
		const image = viewer('image', ['image/*'], { priority: 90, capabilities: { view: true, edit: true } });
		const wildcard = viewer('any', ['*/*'], { priority: 100 });
		const extension = viewer('tex', [], { extensions: ['.TEX'] });
		const predicate = viewer('large', [], { priority: 200, match: (meta) => (meta.size ?? 0) > 5 });
		const base = createMimeRendererRegistry([exact, image, wildcard, extension, predicate]);
		const later = viewer('later', ['IMAGE/PNG']);
		const priority = viewer('priority', ['image/png'], { priority: 1 });
		const merged = mergeMimeRegistries(base, undefined, createMimeRendererRegistry([later, priority]));

		expect(base.resolve({ mimeType: 'image/png; charset=utf-8' })).toBe(exact);
		expect(merged.resolve({ mimeType: 'image/png' })).toBe(priority);
		merged.register(viewer('priority', ['application/pdf']));
		expect(merged.resolve({ mimeType: 'image/png' })).toBe(later);
		expect(merged.resolve({ mimeType: 'image/png' }, { requireEdit: true })).toBe(image);
		expect(base.resolve({ mimeType: 'image/jpeg' })).toBe(image);
		expect(base.resolve({ mimeType: 'application/octet-stream', filename: 'foo.tex', size: 10 })).toBe(wildcard);
		expect(base.resolve({ filename: 'foo.TeX', size: 10 })).toBe(extension);
		expect(base.resolve({ size: 10 })).toBe(predicate);
		expect(base.resolve({})).toBeUndefined();
	});

	it('never loads a heavy viewer in cells, suspends in the drawer, and falls back when full rendering fails', async () => {
		let finish!: (module: { default: () => React.ReactNode }) => void;
		const loadCard = vi.fn(() => new Promise<{ default: () => React.ReactNode }>((resolve) => { finish = resolve; }));
		const failedFull = lazy(async () => {
			throw new Error('Extension failed');
		});
		const registry = createMimeRendererRegistry([
			viewer('custom', ['application/x-tex'], { card: lazy(loadCard), full: failedFull }),
		]);
		const file = { filename: 'equation.tex', mimeType: 'application/x-tex', url: 'https://example.test/equation.tex', size: 40 };
		const props = { registry, file, content: 'raw equation' };
		const view = render(<MimeRenderer {...props} slot="cell" />);
		expect(screen.getByText('equation.tex')).toBeDefined();
		expect(loadCard).not.toHaveBeenCalled();

		view.rerender(<MimeRenderer {...props} mode="card" />);
		expect(screen.getByRole('status').textContent).toMatch(/loading/i);
		expect(view.container.firstElementChild?.classList.contains('max-w-[440px]')).toBe(true);
		finish({ default: () => <div>Loaded formula</div> });
		expect(await screen.findByText('Loaded formula')).toBeDefined();

		vi.spyOn(console, 'error').mockImplementation(() => {});
		view.rerender(<MimeRenderer {...props} slot="full" />);
		expect(await screen.findByText('raw equation')).toBeDefined();
		expect(screen.getByRole('link', { name: 'Download' }).getAttribute('href')).toBe(file.url);
		expect(screen.getByText(/application\/x-tex/).textContent).toContain('40 B');
	});

	it('resolves storage references, fetches text outside cells, and supports safe text editing', async () => {
		const file = { id: 'one', storageUri: 'storage://private/notes', mimeType: 'text/plain', filename: 'notes.txt' };
		const resolveUrl = vi.fn(async () => 'https://example.test/signed/notes');
		const fetchContent = vi.fn(async () => 'Private notes');
		const onChange = vi.fn();
		const props = { file, resolveUrl, fetchContent, onChange };
		const view = render(<MimeRenderer {...props} slot="cell" />);
		expect(screen.getByText('notes.txt')).toBeDefined();
		expect(fetchContent).not.toHaveBeenCalled();

		view.rerender(<MimeRenderer {...props} />);
		const editor = await screen.findByRole('textbox', { name: 'notes.txt' });
		expect((editor as HTMLTextAreaElement).value).toBe('Private notes');
		expect(resolveUrl).toHaveBeenCalledWith(file);
		expect(fetchContent).toHaveBeenCalledWith(file);
		fireEvent.change(editor, { target: { value: 'Updated' } });
		expect(onChange).toHaveBeenCalledWith('Updated');
		view.rerender(<MimeRenderer {...props} readOnly />);
		expect(await screen.findByText('Private notes')).toBeDefined();
		expect(screen.queryByRole('textbox')).toBeNull();
	});

	it('fetches raw storage content without a matching viewer, but not in cells', async () => {
		const file = { storageUri: 'storage://private/log', mimeType: 'application/x-dispatch', filename: 'log.dispatch', url: 'https://example.test/log' };
		const fetchContent = vi.fn().mockResolvedValueOnce('Private dispatch').mockRejectedValueOnce(new Error('Unavailable'));
		const view = render(<MimeRenderer file={file} fetchContent={fetchContent} slot="cell" />);
		expect(screen.getByText('log.dispatch')).toBeDefined();
		expect(fetchContent).not.toHaveBeenCalled();

		view.rerender(<MimeRenderer file={file} fetchContent={fetchContent} slot="card" />);
		expect(await screen.findByText('Private dispatch')).toBeDefined();
		expect(fetchContent).toHaveBeenCalledWith(file);
		expect(screen.getByRole('link', { name: 'Download' }).getAttribute('href')).toBe(file.url);

		view.rerender(<MimeRenderer file={file} fetchContent={fetchContent} slot="full" />);
		expect(await screen.findByRole('link', { name: 'Download' })).toBeDefined();
		expect(screen.queryByText('Private dispatch')).toBeNull();
	});

	it('uses adaptive image variants and falls back gracefully on an image error', () => {
		const file = {
			filename: 'picture.png',
			mimeType: 'image/png',
			url: 'https://example.test/picture.png',
			variants: [
				{ url: 'https://example.test/large.png', width: 800 },
				{ url: 'https://example.test/small.png', width: 320 },
			],
		};
		const view = render(<MimeRenderer file={file} slot="cell" />);
		expect(view.container.querySelector('img')?.getAttribute('src')).toBe(file.variants[1].url);
		view.rerender(<MimeRenderer file={file} slot="card" />);
		const image = screen.getByRole('img', { name: 'picture.png' });
		expect(image.getAttribute('srcset')).toBe('https://example.test/small.png 320w, https://example.test/large.png 800w');
		fireEvent.error(image);
		expect(screen.getByRole('link', { name: 'Download' }).getAttribute('href')).toBe(file.url);
	});

	it('renders a FilePreview document node with JSON formatting and invalid-JSON fallback', () => {
		const makeDocument = (content: string) => parseDocument({
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'mime',
			page: { type: 'FilePreview', key: 'preview', props: { mimeType: 'application/json', content, mode: 'card' } },
		});
		const view = render(<DocumentRenderer document={makeDocument('{"count":2}')} registry={defaultBlockRegistry} />);
		expect(view.container.querySelector('pre')?.textContent).toBe('{\n  "count": 2\n}');
		view.rerender(<DocumentRenderer document={makeDocument('not JSON')} registry={defaultBlockRegistry} />);
		expect(screen.getByText('not JSON')).toBeDefined();
	});
});
