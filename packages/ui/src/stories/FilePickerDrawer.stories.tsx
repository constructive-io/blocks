import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import {
	FilePickerDrawer,
	type ObjectSort,
	type StorageBucket,
	type StorageObject,
} from '../components/storage';

const meta: Meta<typeof FilePickerDrawer> = {
	title: 'UI/FilePickerDrawer',
	component: FilePickerDrawer,
	parameters: {
		layout: 'padded',
	},
	tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const svgData = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const TRANSPARENT_AMP = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect x="18" y="14" width="84" height="62" rx="6" fill="#18181b" stroke="#a1a1aa" stroke-width="3"/><rect x="28" y="24" width="64" height="36" rx="2" fill="#27272a" stroke="#71717a" stroke-width="1.5"/><circle cx="38" cy="68" r="3" fill="#e4e4e7"/><circle cx="50" cy="68" r="3" fill="#e4e4e7"/><circle cx="62" cy="68" r="3" fill="#e4e4e7"/><rect x="74" y="65" width="16" height="6" rx="2" fill="#a1a1aa"/></svg>',
);

const TRANSPARENT_LOGO = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect x="14" y="28" width="28" height="28" rx="4" fill="#18181b"/><text x="28" y="47" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="14" fill="#fafafa">LO</text><text x="52" y="48" font-family="system-ui,sans-serif" font-weight="600" font-size="17" letter-spacing="2" fill="#71717a">FIDELITY</text></svg>',
);

const TRANSPARENT_MARK = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><path d="M36 22 L84 68 M84 22 L36 68" stroke="#71717a" stroke-width="6" stroke-linecap="round"/></svg>',
);

const TRANSPARENT_GUITAR = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect x="57" y="10" width="6" height="34" rx="2" fill="#52525b"/><ellipse cx="60" cy="60" rx="18" ry="20" fill="#27272a" stroke="#a1a1aa" stroke-width="2.5"/><circle cx="60" cy="57" r="5" fill="#71717a"/></svg>',
);

const PHOTO_STAGE = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="s1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18181b"/><stop offset="1" stop-color="#3f3f46"/></linearGradient><radialGradient id="l1" cx="50%" cy="22%" r="60%"><stop offset="0" stop-color="#fafafa" stop-opacity="0.75"/><stop offset="1" stop-color="#18181b" stop-opacity="0"/></radialGradient></defs><rect width="320" height="240" fill="url(#s1)"/><rect width="320" height="240" fill="url(#l1)"/><path d="M0 190 Q80 155 160 185 T320 170 L320 240 L0 240Z" fill="#09090b" fill-opacity="0.8"/></svg>',
);

const PHOTO_SUNSET = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="s2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f59e0b"/><stop offset="0.55" stop-color="#ea580c"/><stop offset="1" stop-color="#292524"/></linearGradient></defs><rect width="320" height="240" fill="url(#s2)"/><circle cx="230" cy="84" r="34" fill="#fef3c7" fill-opacity="0.85"/><path d="M0 175 L105 120 L195 165 L265 130 L320 165 L320 240 L0 240Z" fill="#1c1917" fill-opacity="0.75"/></svg>',
);

const PHOTO_COAST = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="s3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f766e"/><stop offset="1" stop-color="#134e4a"/></linearGradient></defs><rect width="320" height="240" fill="url(#s3)"/><circle cx="95" cy="70" r="28" fill="#ccfbf1" fill-opacity="0.4"/><path d="M0 160 Q110 130 210 165 T320 155 L320 240 L0 240Z" fill="#042f2e" fill-opacity="0.7"/></svg>',
);

const PHOTO_STUDIO = svgData(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="s4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#52525b"/><stop offset="1" stop-color="#18181b"/></linearGradient></defs><rect width="320" height="240" fill="url(#s4)"/><circle cx="160" cy="98" r="42" fill="#e4e4e7" fill-opacity="0.22"/><rect x="112" y="150" width="96" height="54" rx="8" fill="#fafafa" fill-opacity="0.16"/></svg>',
);

const BUCKETS: StorageBucket[] = [
	{
		id: 'media',
		key: 'brand-media',
		name: 'Brand media',
		visibility: 'public',
		isPublic: true,
		allowCustomKeys: true,
		objectCount: 12,
	},
	{
		id: 'docs',
		key: 'press-kit',
		name: 'Press kit',
		visibility: 'public',
		isPublic: true,
		allowCustomKeys: true,
		objectCount: 3,
	},
];

const INITIAL_OBJECTS: StorageObject[] = [
	{
		id: 'v-1',
		bucketId: 'media',
		key: 'videos/17A059_453.mp4',
		filename: '17A059_453.mp4',
		mimeType: 'video/mp4',
		size: 18_420_000,
		isPublic: true,
		createdAt: '2026-07-27T11:40:00.000Z',
	},
	{
		id: 'i-1',
		bucketId: 'media',
		key: 'logos/lo-fi-logo.png',
		filename: 'lo-fi-logo.png',
		mimeType: 'image/png',
		size: 42_180,
		isPublic: true,
		createdAt: '2026-07-26T16:20:00.000Z',
		downloadUrl: TRANSPARENT_LOGO,
	},
	{
		id: 'i-2',
		bucketId: 'media',
		key: 'icons/amp.png',
		filename: 'amp.png',
		mimeType: 'image/png',
		size: 28_400,
		isPublic: true,
		createdAt: '2026-07-26T14:10:00.000Z',
		downloadUrl: TRANSPARENT_AMP,
	},
	{
		id: 'i-3',
		bucketId: 'media',
		key: 'photos/stage-crowd.jpg',
		filename: 'stage-crowd.jpg',
		mimeType: 'image/jpeg',
		size: 2_482_132,
		isPublic: true,
		createdAt: '2026-07-25T08:30:00.000Z',
		downloadUrl: PHOTO_STAGE,
	},
	{
		id: 'vec-1',
		bucketId: 'media',
		key: 'vectors/drum-sticks.svg',
		filename: 'drum-sticks.svg',
		mimeType: 'image/svg+xml',
		size: 6_240,
		isPublic: true,
		createdAt: '2026-07-24T19:00:00.000Z',
		downloadUrl: TRANSPARENT_MARK,
	},
	{
		id: 'i-4',
		bucketId: 'media',
		key: 'photos/sunset-tour.jpg',
		filename: 'sunset-tour.jpg',
		mimeType: 'image/jpeg',
		size: 3_190_440,
		isPublic: true,
		createdAt: '2026-07-24T12:15:00.000Z',
		downloadUrl: PHOTO_SUNSET,
	},
	{
		id: 'i-5',
		bucketId: 'media',
		key: 'icons/guitar.png',
		filename: 'guitar.png',
		mimeType: 'image/png',
		size: 19_850,
		isPublic: true,
		createdAt: '2026-07-23T09:45:00.000Z',
		downloadUrl: TRANSPARENT_GUITAR,
	},
	{
		id: 'i-6',
		bucketId: 'media',
		key: 'photos/coast-session.jpg',
		filename: 'coast-session.jpg',
		mimeType: 'image/jpeg',
		size: 1_940_210,
		isPublic: true,
		createdAt: '2026-07-22T15:30:00.000Z',
		downloadUrl: PHOTO_COAST,
	},
	{
		id: 'i-7',
		bucketId: 'media',
		key: 'photos/studio-portrait.jpg',
		filename: 'studio-portrait.jpg',
		mimeType: 'image/jpeg',
		size: 1_620_000,
		isPublic: true,
		createdAt: '2026-07-21T10:05:00.000Z',
		downloadUrl: PHOTO_STUDIO,
	},
	{
		id: 'd-1',
		bucketId: 'media',
		key: 'docs/tour-poster.pdf',
		filename: 'tour-poster.pdf',
		mimeType: 'application/pdf',
		size: 5_410_200,
		isPublic: true,
		createdAt: '2026-07-20T09:00:00.000Z',
	},
	{
		id: 'd-2',
		bucketId: 'docs',
		key: 'press/brand-guide.pdf',
		filename: 'brand-guide.pdf',
		mimeType: 'application/pdf',
		size: 8_220_100,
		isPublic: true,
		createdAt: '2026-07-19T14:20:00.000Z',
	},
	{
		id: 'd-3',
		bucketId: 'docs',
		key: 'press/release-notes.md',
		filename: 'release-notes.md',
		mimeType: 'text/markdown',
		size: 14_300,
		isPublic: true,
		createdAt: '2026-07-18T11:10:00.000Z',
	},
];

function compareObjects(left: StorageObject, right: StorageObject, sort: ObjectSort) {
	let comparison = 0;
	if (sort.column === 'filename') comparison = (left.filename ?? left.key).localeCompare(right.filename ?? right.key);
	else if (sort.column === 'mimeType') comparison = left.mimeType.localeCompare(right.mimeType);
	else if (sort.column === 'size') comparison = left.size - right.size;
	else comparison = Date.parse(left.createdAt) - Date.parse(right.createdAt);
	return sort.direction === 'asc' ? comparison : -comparison;
}

function DrawerDemo({
	dark = false,
	defaultView = 'grid',
	initialSelected = ['i-2'],
}: {
	dark?: boolean;
	defaultView?: 'grid' | 'list';
	initialSelected?: string[];
}) {
	const [bucketId, setBucketId] = React.useState<string | null>('media');
	const [objects, setObjects] = React.useState<StorageObject[]>(INITIAL_OBJECTS);
	const [selectedIds, setSelectedIds] = React.useState<string[]>(initialSelected);
	const [sort, setSort] = React.useState<ObjectSort>({ column: 'createdAt', direction: 'desc' });
	const [query, setQuery] = React.useState('');

	const bucketObjects = React.useMemo(() => {
		const trimmed = query.trim().toLowerCase();
		return objects
			.filter((obj) => obj.bucketId === bucketId)
			.filter((obj) => !trimmed || (obj.filename ?? obj.key).toLowerCase().includes(trimmed))
			.sort((a, b) => compareObjects(a, b, sort));
	}, [bucketId, objects, query, sort]);

	return (
		<div className={dark ? 'dark bg-background p-6' : 'bg-background p-6'}>
			<div className="mx-auto h-[680px] max-w-[960px] overflow-hidden rounded-xl border border-border shadow-lg">
				<FilePickerDrawer
					buckets={BUCKETS}
					selectedBucketId={bucketId}
					onSelectBucket={(next) => {
						setBucketId(next);
						setSelectedIds([]);
					}}
					objects={bucketObjects}
					selectedIds={selectedIds}
					onSelectionChange={setSelectedIds}
					defaultView={defaultView}
					sort={sort}
					onSortChange={setSort}
					query={query}
					onQueryChange={setQuery}
					multiple
					onUploadFiles={(files) => {
						const added: StorageObject[] = Array.from(files).map((file, idx) => ({
							id: `upload-${Date.now()}-${idx}`,
							bucketId: bucketId ?? 'media',
							key: `uploads/${file.name}`,
							filename: file.name,
							mimeType: file.type || 'application/octet-stream',
							size: file.size,
							isPublic: true,
							createdAt: new Date().toISOString(),
						}));
						setObjects((prev) => [...added, ...prev]);
						if (added[0]) setSelectedIds([added[0].id]);
					}}
					onSelectLink={() => true}
					onDownload={() => {}}
					onDelete={(chosen) => {
						const ids = new Set(chosen.map((item) => item.id));
						setObjects((prev) => prev.filter((item) => !ids.has(item.id)));
						setSelectedIds([]);
					}}
					onConfirm={() => {}}
					onClose={() => {}}
				/>
			</div>
		</div>
	);
}

export const Light: Story = {
	render: () => <DrawerDemo dark={false} />,
};

export const Dark: Story = {
	render: () => <DrawerDemo dark={true} />,
};

export const ListView: Story = {
	render: () => <DrawerDemo dark={false} defaultView="list" />,
};
