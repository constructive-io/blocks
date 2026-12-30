// Showcase/Files — image, upload, upload-list and attachment cells, the file editor
// and the files-table preview, on the captured torture schema.
//
// The data API and the storage API are the in-memory backends of the upload tests
// (`uploads/__tests__/upload-backends.ts`): the storage service's upload mutation, its
// files table and the presigned PUT (a recording XMLHttpRequest stand-in, installed
// while the story is mounted) all run in the browser. No network. The stored images
// are inline SVG, so thumbnails render offline; a pale one and a dark one show the
// image outline against both themes.
//
// Open a file cell (double-click, Enter or F2) to see the file editor. In "Upload in
// progress" every PUT stays at half way, so the progress bar stays on screen. In "File
// not confirmed" the server never confirms an uploaded file: close the editor while it
// says "Processing file…" and the cell shows that state, then "Not saved" with a retry.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient } from '@tanstack/react-query';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';
import type { FilePickerGridVariant } from '@constructive-io/ui/storage';

import { useSheetsContext, type SheetsConfig } from '../context/sheets-context';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import { SheetsProvider } from '../context/sheets-provider';
import { Sheets } from '../grid/sheets';
import type { SheetsColumnLayout } from '../grid/view-state/view-state.types';
import { filePickerTransport, useOpenFilePickerCard } from '../record/card-stack-file-picker-card';
import { renderCardStackRecordDrawer } from '../record/card-stack-record-drawer';
import type { RecordMediaVariant } from '../record/record-display-options';
import { createUploadBackends, type UploadBackends } from '../uploads/__tests__/upload-backends';
import { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';

function scenicSvg(skyTop: string, skyBottom: string, sun: string, hillBack: string, hillFront: string, water?: string): string {
	const waterRect = water ? `<rect x="0" y="138" width="320" height="62" fill="${water}" opacity="0.85"/>` : '';
	const svg = [
		'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">',
		'<defs>',
		`<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="1" stop-color="${skyBottom}"/></linearGradient>`,
		'</defs>',
		'<rect width="320" height="200" fill="url(#sky)"/>',
		`<circle cx="235" cy="54" r="24" fill="${sun}" opacity="0.92"/>`,
		`<path d="M0 132 Q80 76 165 112 T320 102 L320 200 L0 200 Z" fill="${hillBack}"/>`,
		`<path d="M0 156 Q95 104 205 144 T320 132 L320 200 L0 200 Z" fill="${hillFront}"/>`,
		waterRect,
		'</svg>',
	].join('');
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const COAST_SUNSET = scenicSvg('#f59e0b', '#fef3c7', '#fffbeb', '#475569', '#1e293b', '#0f766e');
const NIGHT_SKY = scenicSvg('#020617', '#1e1b4b', '#e2e8f0', '#1e293b', '#0f172a');
const DUSK_CLIFFS = scenicSvg('#fb923c', '#7c3aed', '#fde68a', '#3b0764', '#1e1b4b', '#312e81');
const GREEN_HILLS = scenicSvg('#38bdf8', '#e0f2fe', '#fef9c3', '#15803d', '#166534');
const ALPINE_LAKE = scenicSvg('#0284c7', '#bae6fd', '#ffffff', '#334155', '#14532d', '#0369a1');
const MEADOW_BLOOM = scenicSvg('#60a5fa', '#fef08a', '#ffffff', '#16a34a', '#15803d');
const FOREST_MIST = scenicSvg('#0f172a', '#334155', '#cbd5e1', '#1e293b', '#064e3b');
const LIGHTHOUSE_DUSK = scenicSvg('#f97316', '#fde047', '#fff7ed', '#57534e', '#292524', '#1d4ed8');

const storyImages = new Map([
	['avatars/a.png', COAST_SUNSET],
	['avatars/night.png', NIGHT_SKY],
	['gallery/1.jpg', ALPINE_LAKE],
	['gallery/2.jpg', NIGHT_SKY],
	['gallery/3.jpg', DUSK_CLIFFS],
	['gallery/4.jpg', GREEN_HILLS],
	['photos/spring-sky.png', MEADOW_BLOOM],
	['photos/night-sky.jpg', FOREST_MIST],
	['photos/lighthouse.jpg', LIGHTHOUSE_DUSK],
]);

function withStoryImages(execute: SheetsExecuteFn): SheetsExecuteFn {
	return async <T,>(document: unknown, variables?: Record<string, unknown>, options?: Parameters<SheetsExecuteFn>[2]) => {
		const result = await execute<T>(document, variables, options);
		if (!String(document).includes('downloadUrl')) return result;
		return JSON.parse(JSON.stringify(result), (_key, value) => {
			if (typeof value !== 'string') return value;
			const match = /^https:\/\/storage\.mock\/download\/([^?]+)/.exec(value);
			return match ? storyImages.get(match[1]!) ?? value : value;
		}) as T;
	};
}

const F1 = '00000000-0000-4000-8000-0000000000f1';
const F2 = '00000000-0000-4000-8000-0000000000f2';
const F3 = '00000000-0000-4000-8000-0000000000f3';
const F4 = '00000000-0000-4000-8000-0000000000f9';
const F5 = '00000000-0000-4000-8000-0000000000fa';
const F6 = '00000000-0000-4000-8000-0000000000fb';
const FIRST_RECORD = '00000000-0000-4000-8000-0000000000d1';
const pickerColumns: SheetsColumnLayout = {
	order: ['avatar', 'document', 'gallery', 'attachmentLink'],
	hidden: [],
	frozenCount: 0,
	widths: {},
	rowHeight: 'medium',
};

/** Stored images with public URLs, a long file name and a large size, on top of the captured rows. */
function prepareRows(backends: UploadBackends) {
	const rows = backends.data.rows.DomainKind ?? [];
	const first = rows.find((row) => row.id === FIRST_RECORD);
	if (first) {
		first.avatar = { id: F1, key: 'avatars/a.png', mime: 'image/png', size: 2048, filename: 'a.png' };
		first.document = {
			url: 'https://cdn.example.com/doc.pdf',
			mime: 'application/pdf',
			size: 18_432,
			filename: 'doc.pdf',
		};
		first.gallery = [
			{ id: F2, key: 'gallery/1.jpg', mime: 'image/jpeg', size: 4096, filename: 'sky.jpg' },
			{ id: F3, key: 'gallery/2.jpg', mime: 'image/jpeg', size: 1_048_576, filename: 'night.jpg' },
			{ id: F4, key: 'gallery/3.jpg', mime: 'image/jpeg', size: 734_003, filename: 'dusk.jpg' },
			{ id: F5, key: 'gallery/4.jpg', mime: 'image/jpeg', size: 12_582_912, filename: 'field.jpg' },
		];
	}
	rows.push({
		id: '00000000-0000-4000-8000-0000000000d3',
		contactEmail: 'files@example.com',
		homepage: null,
		host: null,
		allowedOrigin: 'https://files.example.com',
		avatar: { id: F6, key: 'avatars/night.png', mime: 'image/png', size: 18_431, filename: 'night.png' },
		document: {
			url: 'https://cdn.example.com/quarterly-report-with-a-very-long-file-name-final-version.pdf',
			mime: 'application/pdf',
			size: 2_621_440,
			filename: 'quarterly-report-with-a-very-long-file-name-final-version.pdf',
		},
		gallery: [{ id: F4, key: 'gallery/3.jpg', mime: 'image/jpeg', size: 734_003, filename: 'dusk.jpg' }],
		attachmentLink: 'https://example.com/files/2026/contracts/signed-contract-with-a-long-name.pdf',
	});
	const files = backends.storage.rows.AppFile;
	const template = files?.[0];
	if (files && template) {
		for (const [id, key] of [
			[F1, 'avatars/a.png'],
			[F2, 'gallery/1.jpg'],
			[F3, 'gallery/2.jpg'],
			[F4, 'gallery/3.jpg'],
			[F5, 'gallery/4.jpg'],
			[F6, 'avatars/night.png'],
		] as const) {
			const projection = { id, key, status: 'uploaded' };
			const existing = files.find((file) => file.id === id || file.key === key);
			if (existing) Object.assign(existing, projection);
			else files.push({ ...template, ...projection, filename: key.split('/').at(-1), mimeType: key.endsWith('.png') ? 'image/png' : 'image/jpeg' });
		}
	}
}

interface FilesGridProps {
	table: 'DomainKind' | 'AppFile';
	stackPicker?: boolean;
	openPickerBesideGrid?: boolean;
	openRecordOnMount?: boolean;
	mediaVariant?: RecordMediaVariant;
	gridVariant?: FilePickerGridVariant;
	showMediaVariantToggle?: boolean;
	/**
	 * `hang` keeps every PUT at half way, so the progress bar stays on screen.
	 * `unconfirmed` uploads, but the server refuses the cell write until the file is
	 * confirmed, which never happens.
	 */
	uploads: 'complete' | 'hang' | 'unconfirmed';
}

function AutoOpenFilePicker({ gridVariant }: { gridVariant: FilePickerGridVariant }) {
	const context = useSheetsContext();
	const openFilePicker = useOpenFilePickerCard();
	const opened = useRef(false);

	useEffect(() => {
		if (opened.current || !openFilePicker) return;
		const transport = filePickerTransport(context);
		if (!transport) return;
		opened.current = true;
		openFilePicker({
			transport,
			initialBucketKey: 'public',
			width: 680,
			title: 'File Picker',
			description: 'Drag an image or file directly onto any compatible spreadsheet cell.',
			gridVariant,
			showGridVariantToggle: true,
			onCommit: () => true,
		});
	}, [context, gridVariant, openFilePicker]);

	return null;
}

function FilesGrid({
	table,
	uploads,
	stackPicker,
	openPickerBesideGrid,
	openRecordOnMount = true,
	mediaVariant: initialMediaVariant = 'banner',
	gridVariant: initialGridVariant = 'overlay',
	showMediaVariantToggle = true,
}: FilesGridProps) {
	const [mediaVariant, setMediaVariant] = useState<RecordMediaVariant>(initialMediaVariant);
	const [gridVariant, setGridVariant] = useState<FilePickerGridVariant>(initialGridVariant);

	useEffect(() => { setMediaVariant(initialMediaVariant); }, [initialMediaVariant]);
	useEffect(() => { setGridVariant(initialGridVariant); }, [initialGridVariant]);

	const backends = useMemo(() => {
		const created = createUploadBackends(
			uploads === 'hang'
				? { put: () => 'hang' }
				: uploads === 'unconfirmed'
					? { managedColumns: ['DomainKind.avatar', 'DomainKind.document', 'DomainKind.gallery'] }
					: {},
		);
		prepareRows(created);
		if (stackPicker) {
			const galleryImage = created.data.rows.AppFile?.find((file) => file.key === 'gallery/1.jpg');
			if (galleryImage) galleryImage.status = 'uploaded';
			const files = created.storage.rows.AppFile;
			const image = files?.[0];
			if (files && image) {
				files.push(
					{ ...image, id: '00000000-0000-4000-8000-0000000000f4', key: 'photos/spring-sky.png', filename: 'spring-sky.png', isPublic: true },
					{ ...image, id: '00000000-0000-4000-8000-0000000000f5', key: 'photos/night-sky.jpg', filename: 'night-sky.jpg', mimeType: 'image/jpeg', size: '4096', isPublic: true },
					{ ...image, id: '00000000-0000-4000-8000-0000000000f6', key: 'documents/field-notes.pdf', filename: 'field-notes.pdf', mimeType: 'application/pdf', size: '18431', isPublic: true },
					{ ...image, id: '00000000-0000-4000-8000-0000000000f7', key: 'video/launch-teaser.mp4', filename: 'launch-teaser.mp4', mimeType: 'video/mp4', size: '8388608', isPublic: true },
					{ ...image, id: '00000000-0000-4000-8000-0000000000f8', key: 'brand/logo.svg', filename: 'logo.svg', mimeType: 'image/svg+xml', size: '2048', isPublic: true },
					{ ...image, id: '00000000-0000-4000-8000-0000000000fc', key: 'photos/lighthouse.jpg', filename: 'lighthouse.jpg', mimeType: 'image/jpeg', size: '6144', isPublic: true },
				);
			}
		}
		return created;
	}, [stackPicker, uploads]);

	// The presigned PUT goes through XMLHttpRequest; the stand-in plays it while the story is mounted.
	useEffect(() => {
		const original = window.XMLHttpRequest;
		window.XMLHttpRequest = backends.FakeXhr as typeof XMLHttpRequest;
		return () => {
			window.XMLHttpRequest = original;
		};
	}, [backends]);

	const config = useMemo<SheetsConfig>(
		() => ({
			endpoint: 'mock://files',
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'story', getIdentityKey: () => 'story-user' },
			execute: backends.data.execute,
			storage: { endpoint: 'mock://storage', execute: withStoryImages(backends.storage.execute) },
			// Short waits, so an unconfirmed file reaches "Not saved" in a few seconds.
			upload: { processing: { timeoutMs: 6000, initialDelayMs: 500, maxDelayMs: 1000 } },
			queryClient: new QueryClient({
				defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
			}),
		}),
		[backends],
	);

	const renderRecordDrawer = useMemo(
		() => renderCardStackRecordDrawer({
			mediaVariant,
			filePickerGridVariant: gridVariant,
			showMediaVariantToggle,
			showGridVariantToggle: true,
			onMediaVariantChange: setMediaVariant,
			onFilePickerGridVariantChange: setGridVariant,
		}),
		[gridVariant, mediaVariant, showMediaVariantToggle],
	);

	const grid = (
		<div style={{ height: stackPicker ? '100vh' : 520, width: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
			<SheetsProvider key={`${table}:${uploads}`} config={config}>
				{openPickerBesideGrid ? <AutoOpenFilePicker gridVariant={gridVariant} /> : null}
				<Sheets
					tableName={table}
					__impl='dom'
					showSelection
					showPagination
					pageSize={25}
					columns={stackPicker && table === 'DomainKind' ? pickerColumns : undefined}
					recordId={stackPicker && openRecordOnMount && !openPickerBesideGrid && table === 'DomainKind' ? FIRST_RECORD : undefined}
					renderRecordDrawer={stackPicker ? renderRecordDrawer : undefined}
				/>
			</SheetsProvider>
		</div>
	);
	return stackPicker ? (
		<CardStackProvider layoutMode="side-by-side" defaultWidth={440} defaultPeekOffset={48}>
			{grid}
			<CardStackViewport peekDepth={3} />
		</CardStackProvider>
	) : grid;
}

const meta: Meta<typeof FilesGrid> = {
	title: 'Showcase/Files',
	component: FilesGrid,
	parameters: { layout: 'fullscreen' },
	args: {
		table: 'DomainKind',
		uploads: 'complete',
		mediaVariant: 'banner',
		gridVariant: 'overlay',
		showMediaVariantToggle: true,
	},
	argTypes: {
		table: { control: 'inline-radio', options: ['DomainKind', 'AppFile'] },
		uploads: { control: 'inline-radio', options: ['complete', 'hang', 'unconfirmed'] },
		mediaVariant: { control: 'inline-radio', options: ['banner', 'square', 'circle'] },
		gridVariant: { control: 'inline-radio', options: ['overlay', 'captioned', 'masonry'] },
		showMediaVariantToggle: { control: 'boolean' },
	},
};

export default meta;

type Story = StoryObj<typeof FilesGrid>;

/** Image thumbnails, file chips, lists of uploads with their count, attachment links and empty cells. */
export const Files: Story = {};

/** Every upload stays at half way, so the file editor shows its progress bar. */
export const UploadInProgress: Story = { args: { uploads: 'hang' } };

/** The server never confirms an uploaded file: the cell shows "Processing file…", then "Not saved" with a retry. */
export const FileNotConfirmed: Story = { args: { uploads: 'unconfirmed' } };

/** The storage files table: each row gets a preview column with the file and a download link. */
export const FilesTable: Story = { args: { table: 'AppFile' } };

/** Pick a file, drag it to a Record field, toggle Banner/Square/Circle & Overlay/Captioned/Masonry layouts, or open the stacked External Link / Add Video Link card. */
export const FilePickerCardStack: Story = {
	args: { stackPicker: true, mediaVariant: 'banner', gridVariant: 'overlay' },
};

/** Mockup 2 preset: Square avatar thumbnail + 3-column Captioned File Picker grid. */
export const FilePickerSquareCaptioned: Story = {
	args: { stackPicker: true, mediaVariant: 'square', gridVariant: 'captioned' },
};

/** Mockup 3 preset: Circle avatar with camera badge + Masonry/bento File Picker grid. */
export const FilePickerCircleMasonry: Story = {
	args: { stackPicker: true, mediaVariant: 'circle', gridVariant: 'masonry' },
};

/** Spreadsheet with side-by-side CardStack: right-click any file/image cell and click "Choose file" to open the large FilePickerDrawer, then drag storage items (the drawer slides ~80% aside) or local OS files into cells. */
export const FilePickerCellDrop: Story = {
	args: { stackPicker: true, openPickerBesideGrid: false, openRecordOnMount: false, gridVariant: 'captioned' },
};
