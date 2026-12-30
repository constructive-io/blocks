'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import {
	createConstructiveMarkdownImageAdapter,
	useConstructiveMarkdownImages,
} from '@constructive-io/blocks-ui/connected';
import type { StorageResolvedImage, StorageTransport } from '@constructive-io/data';
import {
	createMarkdownFormRegistry,
	StorageMarkdownRenderer,
	TipTapMarkdownEditor,
} from '@constructive-forms/markdown';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { useEffect, useMemo, useState } from 'react';

function toBase64(value: string): string {
	if (typeof Buffer !== 'undefined') return Buffer.from(value, 'utf-8').toString('base64');
	return btoa(unescape(encodeURIComponent(value)));
}

function svgDataUri(label: string, width: number, height: number, accent: string, detail: string): string {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${accent}" stroke-opacity="0.14" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="#111113"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
  <rect x="36" y="36" width="${width - 72}" height="${height - 72}" rx="12" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="1.5"/>
  <rect x="64" y="68" width="140" height="24" rx="12" fill="${accent}" fill-opacity="0.14"/>
  <text x="80" y="84" fill="#f4f4f5" font-family="ui-monospace, SFMono-Regular, monospace" font-size="12">${width}w variant</text>
  <text x="64" y="${Math.round(height * 0.54)}" fill="#fafafa" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(width * 0.042)}" font-weight="600">${label}</text>
  <text x="64" y="${Math.round(height * 0.54) + 34}" fill="#a1a1aa" font-family="ui-monospace, SFMono-Regular, monospace" font-size="${Math.max(13, Math.round(width * 0.018))}">${detail}</text>
</svg>`;
	return `data:image/svg+xml;base64,${toBase64(svg)}`;
}

function makeAdaptiveImage(label: string, detail: string): StorageResolvedImage {
	return {
		src: svgDataUri(label, 800, 420, '#e4e4e7', detail),
		width: 800,
		height: 420,
		variants: [
			{ url: svgDataUri(label, 400, 210, '#d4d4d8', detail), width: 400, height: 210, format: 'svg' },
			{ url: svgDataUri(label, 800, 420, '#e4e4e7', detail), width: 800, height: 420, format: 'svg' },
			{ url: svgDataUri(label, 1200, 630, '#f4f4f5', detail), width: 1200, height: 630, format: 'svg' },
		],
	};
}

const DEMO_STORAGE_FILES = [
	{
		id: 'file-arch-diagram',
		bucketId: 'bucket-docs',
		key: 'docs/storage-pipeline.svg',
		filename: 'storage-pipeline.svg',
		mimeType: 'image/svg+xml',
		size: 18420,
		createdAt: '2026-12-28T18:10:00Z',
		resolved: makeAdaptiveImage('Storage Adaptive Pipeline', 'storage://file-arch-diagram · 400w / 800w / 1200w'),
	},
	{
		id: 'file-schema-graph',
		bucketId: 'bucket-docs',
		key: 'docs/schema-topology.svg',
		filename: 'schema-topology.svg',
		mimeType: 'image/svg+xml',
		size: 24190,
		createdAt: '2026-12-29T09:40:00Z',
		resolved: makeAdaptiveImage('Schema Topology Map', 'storage://file-schema-graph · 400w / 800w / 1200w'),
	},
	{
		id: 'file-release-metrics',
		bucketId: 'bucket-docs',
		key: 'docs/release-metrics.svg',
		filename: 'release-metrics.svg',
		mimeType: 'image/svg+xml',
		size: 15280,
		createdAt: '2026-12-30T08:15:00Z',
		resolved: makeAdaptiveImage('Release Latency Snapshot', 'storage://file-release-metrics · 400w / 800w / 1200w'),
	},
];

function createDemoStorageTransport(): StorageTransport & { dispose(): void } {
	const files = new Map(DEMO_STORAGE_FILES.map((item) => [item.id, item]));
	const objectUrls = new Set<string>();
	let uploadCounter = 1;

	return {
		async listBuckets() {
			return [
				{
					id: 'bucket-docs',
					key: 'docs-media',
					type: 'PUBLIC',
					visibility: 'public' as const,
					isPublic: true,
					allowCustomKeys: true,
				},
			];
		},
		async listObjects(input) {
			const query = input?.query?.trim().toLowerCase() ?? '';
			return [...files.values()]
				.filter((item) => {
					if (query && !item.filename.toLowerCase().includes(query) && !item.key.toLowerCase().includes(query)) {
						return false;
					}
					return true;
				})
				.map((item) => ({
					id: item.id,
					bucketId: item.bucketId,
					key: item.key,
					filename: item.filename,
					mimeType: item.mimeType,
					size: item.size,
					isPublic: true,
					createdAt: item.createdAt,
					downloadUrl: item.resolved.src,
				}));
		},
		async getDownloadUrl(fileId) {
			return files.get(fileId)?.resolved.src ?? null;
		},
		async getImageUrls(fileIds) {
			const result = new Map<string, string>();
			for (const id of fileIds) {
				const src = files.get(id)?.resolved.src;
				if (src) result.set(id, src);
			}
			return result;
		},
		async getImageVariants(fileIds) {
			const result = new Map<string, StorageResolvedImage>();
			for (const id of fileIds) {
				const resolved = files.get(id)?.resolved;
				if (resolved) result.set(id, resolved);
			}
			return result;
		},
		async uploadObject({ file }) {
			const id = `file-upload-${uploadCounter++}`;
			let previewUrl: string;
			if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
				previewUrl = URL.createObjectURL(file);
				objectUrls.add(previewUrl);
			} else {
				previewUrl = svgDataUri(file.name, 800, 420, '#e4e4e7', `storage://${id}`);
			}
			files.set(id, {
				id,
				bucketId: 'bucket-docs',
				key: `docs/${file.name}`,
				filename: file.name,
				mimeType: file.type || 'image/png',
				size: file.size,
				createdAt: new Date().toISOString(),
				resolved: {
					src: previewUrl,
					filename: file.name,
					mimeType: file.type || 'image/png',
				},
			});
			return {
				uploadUrl: null,
				uploadHeaders: null,
				fileId: id,
				key: `docs/${file.name}`,
				deduplicated: false,
				expiresAt: null,
				file: {
					id,
					key: `docs/${file.name}`,
					bucket_id: 'bucket-docs',
					mime: file.type || 'image/png',
					size: file.size,
					filename: file.name,
				},
			};
		},
		async deleteObject(fileId) {
			files.delete(fileId);
		},
		dispose() {
			if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
				for (const url of objectUrls) URL.revokeObjectURL(url);
			}
			objectUrls.clear();
		},
	};
}

const INITIAL_STORAGE_DOC = [
	'## Architecture Overview',
	'',
	'Documents store portable `storage://<file-id>` references so signed URLs are never persisted in Markdown.',
	'',
	'![Storage adaptive pipeline](storage://file-arch-diagram)',
	'',
	'- Use **Choose from Files** to pick from `FilePickerDrawer`',
	'- Use **Upload image** (or paste/drop) to upload directly via the dedicated Storage API',
	'- Variants resolve into responsive `srcset` and `sizes` automatically',
].join('\n');

const INITIAL_COMPACT_LABEL = '**Event date** *(required)*';
const INITIAL_COMPACT_HELP = 'Select a date in `YYYY-MM-DD` format or view [scheduling guidelines](https://constructive.io).';

const INITIAL_FULL_DESCRIPTION = [
	'## Field Description',
	'',
	'Provide clear instructions with **bold**, *italic*, and <u>underlined</u> formatting.',
	'',
	'- Collect accurate dates for kickoff milestones',
	'- Link supporting specs when needed',
	'',
	'- [x] Validate timezone offset',
	'- [ ] Confirm reviewer sign-off',
	'',
	'> Tip: Switch to **Markdown** in the toolbar to inspect or edit raw source.',
	'',
	'| Field | Type | Required |',
	'| --- | --- | --- |',
	'| Event date | Date | Yes |',
	'| Owner | User | No |',
].join('\n');

const REGISTRY_DEMO_DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'markdown-registry-demo',
	page: {
		type: 'Page',
		key: 'page',
		props: { title: 'Opt-in registry composition' },
		children: [
			{
				type: 'Markdown',
				key: 'intro',
				props: {
					content:
						'Composed via `composeRegistry(defaultBlockRegistry, createMarkdownFormRegistry({ resolveImage }))` — upgrades `Markdown`, `MarkdownEditor`, and `RichTextEditor` with zero core `@constructive-io/ui` dependencies.\n\n![Schema topology](storage://file-schema-graph)',
				},
				children: [],
			},
			{
				type: 'Form',
				key: 'form',
				props: {},
				children: [
					{
						type: 'MarkdownEditor',
						key: 'field_label',
						props: {
							name: 'field_label',
							label: 'Field label',
							description: 'Compact inline preset inside DocumentRenderer.',
							variant: 'compact',
						},
						children: [],
					},
					{
						type: 'RichTextEditor',
						key: 'field_instructions',
						props: {
							name: 'field_instructions',
							label: 'Field instructions',
							description: 'Full WYSIWYG preset with portable storage:// image round-trip.',
							variant: 'full',
							minHeight: 140,
						},
						children: [],
					},
				],
			},
		],
	},
};

const INITIAL_REGISTRY_VALUES: Record<string, unknown> = {
	field_label: 'Confirm **submission details**',
	field_instructions: 'Review the attached checklist before submitting your request.',
};

export function MarkdownEditorShowcase() {
	const [storageDoc, setStorageDoc] = useState(INITIAL_STORAGE_DOC);
	const [compactLabel, setCompactLabel] = useState(INITIAL_COMPACT_LABEL);
	const [compactHelp, setCompactHelp] = useState(INITIAL_COMPACT_HELP);
	const [fullDescription, setFullDescription] = useState(INITIAL_FULL_DESCRIPTION);
	const [submittedValues, setSubmittedValues] = useState<Record<string, unknown> | null>(null);

	const demoTransport = useMemo(() => createDemoStorageTransport(), []);
	const storageAdapter = useMemo(
		() =>
			createConstructiveMarkdownImageAdapter({
				transport: demoTransport,
				databaseId: 'demo-db',
				bucketKey: 'docs-media',
			}),
		[demoTransport],
	);

	useEffect(
		() => () => {
			storageAdapter.dispose();
			demoTransport.dispose();
		},
		[storageAdapter, demoTransport],
	);

	const { onUploadImage, onChooseImage, resolveImage, element: pickerElement } =
		useConstructiveMarkdownImages(storageAdapter);

	const composedRegistry = useMemo(
		() =>
			composeRegistry(
				defaultBlockRegistry,
				createMarkdownFormRegistry({
					onUploadImage,
					onChooseImage,
					resolveImage,
				}),
			),
		[onUploadImage, onChooseImage, resolveImage],
	);

	return (
		<div className="mx-auto max-w-5xl space-y-8">
			{pickerElement}

			<header className="space-y-1.5 border-b border-border pb-5">
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					@constructive-forms/markdown
				</p>
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">
					TipTap Markdown Form Pack
				</h1>
				<p className="text-sm text-muted-foreground">
					Opt-in WYSIWYG Markdown editor and renderer with portable <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">storage://&lt;file-id&gt;</code> images,
					FilePickerDrawer integration, direct Storage API upload, and adaptive <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">srcset</code> rendering.
				</p>
			</header>

			<section className="space-y-4 rounded-xl border border-border bg-card p-5">
				<div>
					<h2 className="text-base font-semibold text-foreground">
						Storage-backed images &amp; adaptive srcset
					</h2>
					<p className="text-xs text-muted-foreground">
						Insert images via FilePickerDrawer or direct upload. Markdown keeps portable <code className="font-mono">storage://&lt;file-id&gt;</code> URIs while the editor and renderer resolve responsive 400w / 800w / 1200w variants.
					</p>
				</div>

				<div className="grid gap-5 lg:grid-cols-2">
					<div className="space-y-3">
						<TipTapMarkdownEditor
							id="demo-storage-images"
							variant="full"
							value={storageDoc}
							onChange={setStorageDoc}
							onUploadImage={onUploadImage}
							onChooseImage={onChooseImage}
							resolveImage={resolveImage}
							imageSizes="(max-width: 1024px) 100vw, 480px"
							minHeight={260}
							aria-label="Storage-backed Markdown editor"
						/>
						<div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
							<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
								Portable Markdown source (no signed URLs)
							</p>
							<pre
								data-testid="storage-markdown-output"
								className="max-h-36 overflow-auto whitespace-pre-wrap font-mono text-xs text-foreground"
							>
								{storageDoc}
							</pre>
						</div>
					</div>

					<div className="space-y-2 rounded-lg border border-border bg-background p-4">
						<div className="flex items-center justify-between border-b border-border pb-2">
							<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
								Adaptive rendered preview
							</p>
							<span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
								srcset: 400w, 800w, 1200w
							</span>
						</div>
						<StorageMarkdownRenderer
							content={storageDoc}
							resolveImage={resolveImage}
							imageSizes="(max-width: 1024px) 100vw, 480px"
						/>
					</div>
				</div>
			</section>

			<div className="grid gap-6 lg:grid-cols-2">
				<section className="space-y-4 rounded-xl border border-border bg-card p-5">
					<div>
						<h2 className="text-base font-semibold text-foreground">Compact variant</h2>
						<p className="text-xs text-muted-foreground">
							Inline toolbar (Bold, Italic, Underline, Clear formatting, Link) for labels and help text.
						</p>
					</div>

					<div className="space-y-3">
						<div className="space-y-1.5">
							<label htmlFor="demo-compact-label" className="text-xs font-medium text-foreground">
								Label
							</label>
							<TipTapMarkdownEditor
								id="demo-compact-label"
								variant="compact"
								value={compactLabel}
								onChange={setCompactLabel}
								aria-label="Compact label editor"
							/>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="demo-compact-help" className="text-xs font-medium text-foreground">
								Help text
							</label>
							<TipTapMarkdownEditor
								id="demo-compact-help"
								variant="compact"
								value={compactHelp}
								onChange={setCompactHelp}
								aria-label="Compact help text editor"
							/>
						</div>
					</div>

					<div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
						<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
							Markdown output
						</p>
						<pre
							data-testid="compact-markdown-output"
							className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-foreground"
						>
							{compactLabel}
						</pre>
					</div>
				</section>

				<section className="space-y-4 rounded-xl border border-border bg-card p-5">
					<div>
						<h2 className="text-base font-semibold text-foreground">Full variant</h2>
						<p className="text-xs text-muted-foreground">
							Headings, inline marks, lists, task lists, blockquotes, links, tables, code, undo/redo, and
							Markdown source toggle.
						</p>
					</div>

					<TipTapMarkdownEditor
						id="demo-full-description"
						variant="full"
						value={fullDescription}
						onChange={setFullDescription}
						minHeight={220}
						aria-label="Full description editor"
					/>

					<div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
						<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
							Markdown output
						</p>
						<pre
							data-testid="full-markdown-output"
							className="max-h-36 overflow-auto whitespace-pre-wrap font-mono text-xs text-foreground"
						>
							{fullDescription}
						</pre>
					</div>
				</section>
			</div>

			<section className="space-y-4 rounded-xl border border-border bg-card p-5">
				<DocumentRenderer
					document={REGISTRY_DEMO_DOCUMENT}
					registry={composedRegistry}
					initialValues={INITIAL_REGISTRY_VALUES}
					onSubmit={(values) => setSubmittedValues(values)}
				/>
				{submittedValues && (
					<pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs text-foreground">
						{JSON.stringify(submittedValues, null, 2)}
					</pre>
				)}
			</section>
		</div>
	);
}
