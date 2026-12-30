import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
	// ProseMirror's scrollToSelection calls getClientRects/getBoundingClientRect on DOM nodes/ranges, which jsdom omits.
	const emptyRect = { top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) };
	const emptyRects = () =>
		({ length: 0, item: () => null, [Symbol.iterator]: function* () {} }) as unknown as DOMRectList;
	if (typeof Range !== 'undefined') {
		if (!Range.prototype.getClientRects) Range.prototype.getClientRects = emptyRects;
		if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => emptyRect as DOMRect;
	}
	if (typeof Text !== 'undefined') {
		const proto = Text.prototype as unknown as {
			getClientRects?: () => DOMRectList;
			getBoundingClientRect?: () => DOMRect;
		};
		if (!proto.getClientRects) proto.getClientRects = emptyRects;
		if (!proto.getBoundingClientRect) proto.getBoundingClientRect = () => emptyRect as DOMRect;
	}
});
import {
	createMarkdownFormRegistry,
	StorageMarkdownRenderer,
	TipTapMarkdownEditor,
	type MarkdownImageMetadataMap,
	type MarkdownImageResolver,
} from '../index';

const SAMPLE_METADATA: MarkdownImageMetadataMap = {
	'file-hero-01': {
		src: 'https://storage.example/hero-original.webp',
		width: 1200,
		height: 675,
		variants: [
			{ url: 'https://storage.example/hero-1200.webp', width: 1200, format: 'webp' },
			{ url: 'https://storage.example/hero-400.webp', width: 400, format: 'webp' },
			{ url: 'https://storage.example/hero-800.webp', width: 800, format: 'webp' },
		],
	},
	'file-fallback-02': {
		src: 'https://storage.example/single.png',
	},
};

describe('StorageMarkdownRenderer', () => {
	it('resolves storage://<file-id> from companion metadata into sorted srcset and sizes', () => {
		render(
			<StorageMarkdownRenderer
				content={[
					'## Release Notes',
					'',
					'![Architecture diagram](storage://file-hero-01)',
					'',
					'![Fallback image](storage://file-fallback-02)',
				].join('\n')}
				imageMetadata={SAMPLE_METADATA}
				imageSizes="(max-width: 768px) 100vw, 720px"
			/>,
		);

		const hero = screen.getByRole('img', { name: 'Architecture diagram' });
		expect(hero.getAttribute('src')).toBe('https://storage.example/hero-original.webp');
		expect(hero.getAttribute('srcset')).toBe(
			'https://storage.example/hero-400.webp 400w, https://storage.example/hero-800.webp 800w, https://storage.example/hero-1200.webp 1200w',
		);
		expect(hero.getAttribute('sizes')).toBe('(max-width: 768px) 100vw, 720px');

		const fallback = screen.getByRole('img', { name: 'Fallback image' });
		expect(fallback.getAttribute('src')).toBe('https://storage.example/single.png');
		expect(fallback.getAttribute('srcset')).toBeNull();
	});

	it('resolves storage://<file-id> asynchronously via resolveImage and renders clean fallback on failure', async () => {
		const resolveImage = vi.fn<MarkdownImageResolver>(async (fileId) => {
			if (fileId === 'file-async-01') {
				return {
					src: 'https://storage.example/async-800.webp',
					variants: [
						{ url: 'https://storage.example/async-400.webp', width: 400 },
						{ url: 'https://storage.example/async-800.webp', width: 800 },
					],
				};
			}
			return null;
		});

		render(
			<StorageMarkdownRenderer
				content={'![Async diagram](storage://file-async-01)\n\n![Missing diagram](storage://file-missing)'}
				resolveImage={resolveImage}
			/>,
		);

		await waitFor(() => {
			const img = screen.getByRole('img', { name: 'Async diagram' });
			expect(img.getAttribute('src')).toBe('https://storage.example/async-800.webp');
			expect(img.getAttribute('srcset')).toBe(
				'https://storage.example/async-400.webp 400w, https://storage.example/async-800.webp 800w',
			);
		});

		await waitFor(() => {
			expect(screen.getByText('Missing diagram')).toBeTruthy();
			expect(screen.getByText('storage://file-missing')).toBeTruthy();
		});
		expect(resolveImage).toHaveBeenCalledWith('file-async-01', expect.objectContaining({ signal: expect.any(AbortSignal) }));
	});

	it('handles nested code fences, parenthesized image URLs, and escaped table pipes/backslashes', () => {
		render(
			<StorageMarkdownRenderer
				content={[
					'```` markdown',
					'``` js',
					'const x = 1;',
					'```',
					'````',
					'',
					'Inline ![Chart](https://storage.example/chart(1).png) end.',
					'',
					'| Path | Meaning |',
					'| --- | --- |',
					'| C:\\\\ | root |',
					'| a \\| b | logical or |',
				].join('\n')}
			/>,
		);

		expect(screen.getByText(/const x = 1;/)).toBeTruthy();
		const chart = screen.getByRole('img', { name: 'Chart' });
		expect(chart.getAttribute('src')).toBe('https://storage.example/chart(1).png');
		expect(screen.getByText('C:\\')).toBeTruthy();
		expect(screen.getByText('root')).toBeTruthy();
		expect(screen.getByText('a | b')).toBeTruthy();
		expect(screen.getByText('logical or')).toBeTruthy();
	});
});

describe('TipTapMarkdownEditor storage:// images', () => {
	it('preserves portable storage://<file-id> references across WYSIWYG and Markdown source mode', async () => {
		const onChange = vi.fn();
		const initial = 'Intro paragraph\n\n![System overview](storage://file-hero-01)';

		render(
			<TipTapMarkdownEditor
				variant="full"
				value={initial}
				onChange={onChange}
				imageMetadata={SAMPLE_METADATA}
			/>,
		);

		await waitFor(() => {
			const img = screen.getByRole('img', { name: 'System overview' });
			expect(img.getAttribute('src')).toBe('https://storage.example/hero-original.webp');
			expect(img.getAttribute('srcset')).toContain('hero-400.webp 400w');
		});

		fireEvent.click(screen.getByRole('button', { name: 'Toggle Markdown source' }));
		const source = screen.getByRole('textbox', { name: 'Markdown source' }) as HTMLTextAreaElement;
		expect(source.value).toContain('![System overview](storage://file-hero-01)');
		expect(source.value).not.toContain('https://storage.example');
	});

	it('inserts portable storage://<file-id> on Choose from Files and direct Upload image without persisting signed URLs', async () => {
		const onChange = vi.fn();
		const onChooseImage = vi.fn(async () => ({
			fileId: 'file-picked-99',
			alt: 'Picked blueprint',
			resolved: {
				src: 'https://signed.example/expires-in-60s.png',
				variants: [{ url: 'https://signed.example/picked-640.webp', width: 640 }],
			},
		}));
		const onUploadImage = vi.fn(async (file: File) => ({
			fileId: 'file-uploaded-42',
			alt: file.name.replace(/\.[^.]+$/, ''),
			resolved: {
				src: 'blob:local-preview',
			},
		}));

		const { container } = render(
			<TipTapMarkdownEditor
				variant="full"
				value="Draft notes"
				onChange={onChange}
				onChooseImage={onChooseImage}
				onUploadImage={onUploadImage}
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: 'Insert image' }));
		fireEvent.click(screen.getByRole('button', { name: 'Choose from Files' }));
		await waitFor(() => {
			expect(onChooseImage).toHaveBeenCalledWith({ accept: 'image/*' });
			expect(onChange).toHaveBeenCalled();
		});
		const afterChoose = String(onChange.mock.calls.at(-1)?.[0] ?? '');
		expect(afterChoose).toContain('storage://file-picked-99');
		expect(afterChoose).not.toContain('https://signed.example');

		fireEvent.click(screen.getByRole('button', { name: 'Insert image' }));
		const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
		const uploadFile = new File(['png-bytes'], 'release-chart.png', { type: 'image/png' });
		fireEvent.change(fileInput, { target: { files: [uploadFile] } });

		await waitFor(() => {
			expect(onUploadImage).toHaveBeenCalledWith(uploadFile);
		});
		await waitFor(() => {
			const latest = String(onChange.mock.calls.at(-1)?.[0] ?? '');
			expect(latest).toContain('storage://file-uploaded-42');
			expect(latest).not.toContain('blob:local-preview');
		});
	});

	it('wires Storage-backed Markdown rendering and editing through createMarkdownFormRegistry', async () => {
		const registry = composeRegistry(
			defaultBlockRegistry,
			createMarkdownFormRegistry({
				imageMetadata: SAMPLE_METADATA,
				imageSizes: '(max-width: 640px) 100vw, 640px',
			}),
		);

		const doc: UIDocument = {
			formatVersion: '1.0',
			type: 'UISchema',
			id: 'storage-markdown-doc',
			page: {
				type: 'Page',
				key: 'page',
				props: {},
				children: [
					{
						type: 'Markdown',
						key: 'md',
						props: { content: '![Hero](storage://file-hero-01)' },
						children: [],
					},
				],
			},
		};

		render(<DocumentRenderer document={doc} registry={registry} />);

		const img = screen.getByRole('img', { name: 'Hero' });
		expect(img.getAttribute('srcset')).toContain('hero-800.webp 800w');
		expect(img.getAttribute('sizes')).toBe('(max-width: 640px) 100vw, 640px');
	});
});
