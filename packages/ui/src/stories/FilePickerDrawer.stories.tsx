import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';
import {
	FilePickerDrawer,
	type FilePickerDrawerView,
	type ObjectSort,
	type StorageBucket,
	type StorageObject,
} from '../components/storage';

const meta: Meta<typeof FilePickerDrawer> = {
	title: 'UI/FilePickerDrawer',
	component: FilePickerDrawer,
	parameters: {
		layout: 'fullscreen',
	},
};

export default meta;
type Story = StoryObj<typeof FilePickerDrawer>;

function svgDataUrl(svg: string): string {
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function landscapeSvg(skyTop: string, skyBot: string, sun: string, hillBack: string, hillFront: string): string {
	return svgDataUrl(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
			<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${skyTop}"/><stop offset="100%" stop-color="${skyBot}"/></linearGradient></defs>
			<rect width="320" height="200" fill="url(#g)"/>
			<circle cx="240" cy="56" r="24" fill="${sun}"/>
			<path d="M0 142 Q90 94 185 132 T320 124 L320 200 L0 200 Z" fill="${hillBack}"/>
			<path d="M0 162 Q105 130 215 162 T320 152 L320 200 L0 200 Z" fill="${hillFront}"/>
		</svg>`,
	);
}

const SAMPLE_BUCKETS: StorageBucket[] = [
	{
		id: 'b-public',
		key: 'Public',
		visibility: 'public',
		isPublic: true,
		allowCustomKeys: false,
		objectCount: 8,
	},
	{
		id: 'b-brand',
		key: 'Brand media',
		visibility: 'public',
		isPublic: true,
		allowCustomKeys: false,
		objectCount: 12,
	},
	{
		id: 'b-private',
		key: 'Private',
		visibility: 'private',
		isPublic: false,
		allowCustomKeys: true,
		objectCount: 3,
	},
];

const SAMPLE_OBJECTS: StorageObject[] = [
	{
		id: 'o-1',
		bucketId: 'b-public',
		key: 'a.png',
		filename: 'a.png',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#f59e0b', '#fcd34d', '#fef9c3', '#334155', '#0f766e'),
	},
	{
		id: 'o-2',
		bucketId: 'b-public',
		key: '2.jpg',
		filename: '2.jpg',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#0f172a', '#1e1b4b', '#e2e8f0', '#1e293b', '#020617'),
	},
	{
		id: 'o-3',
		bucketId: 'b-public',
		key: '3.jpg',
		filename: '3.jpg',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#fb923c', '#c084fc', '#fde68a', '#3b0764', '#1e1b4b'),
	},
	{
		id: 'o-4',
		bucketId: 'b-public',
		key: '4.jpg',
		filename: '4.jpg',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#38bdf8', '#bae6fd', '#fef9c3', '#15803d', '#064e3b'),
	},
	{
		id: 'o-5',
		bucketId: 'b-public',
		key: 'night.png',
		filename: 'night.png',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#0f172a', '#172554', '#e2e8f0', '#1e293b', '#020617'),
	},
	{
		id: 'o-6',
		bucketId: 'b-public',
		key: 'spring-sky.png',
		filename: 'spring-sky.png',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#60a5fa', '#e0f2fe', '#ffffff', '#16a34a', '#14532d'),
	},
	{
		id: 'o-7',
		bucketId: 'b-public',
		key: 'night-sky.jpg',
		filename: 'night-sky.jpg',
		mimeType: 'image/jpeg',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
		downloadUrl: landscapeSvg('#1e293b', '#334155', '#e2e8f0', '#064e3b', '#020617'),
	},
	{
		id: 'o-8',
		bucketId: 'b-public',
		key: 'field-notes.pdf',
		filename: 'field-notes.pdf',
		mimeType: 'application/pdf',
		size: 2048,
		isPublic: true,
		createdAt: '2026-11-13T09:10:00Z',
	},
];

function DrawerDemo({
	dark,
	defaultView = 'gallery',
	defaultShowLinkBar = false,
}: {
	dark: boolean;
	defaultView?: FilePickerDrawerView;
	defaultShowLinkBar?: boolean;
}) {
	const [bucketId, setBucketId] = React.useState<string | null>('b-public');
	const [objects, setObjects] = React.useState<StorageObject[]>(SAMPLE_OBJECTS);
	const [selectedIds, setSelectedIds] = React.useState<string[]>(['o-1']);
	const [query, setQuery] = React.useState('');
	const [sort, setSort] = React.useState<ObjectSort>({ column: 'createdAt', direction: 'desc' });

	const filtered = React.useMemo(() => {
		const q = query.trim().toLowerCase();
		const list = objects.filter((obj) => {
			if (bucketId && obj.bucketId !== bucketId) return false;
			if (q && !(obj.filename ?? obj.key).toLowerCase().includes(q)) return false;
			return true;
		});
		const dir = sort.direction === 'asc' ? 1 : -1;
		return [...list].sort((a, b) => {
			if (sort.column === 'filename') return (a.filename ?? a.key).localeCompare(b.filename ?? b.key) * dir;
			if (sort.column === 'size') return ((a.size ?? 0) - (b.size ?? 0)) * dir;
			if (sort.column === 'mimeType') return (a.mimeType ?? '').localeCompare(b.mimeType ?? '') * dir;
			return (a.createdAt ?? '').localeCompare(b.createdAt ?? '') * dir;
		});
	}, [bucketId, objects, query, sort]);

	return (
		<div
			className={dark ? 'dark' : ''}
			style={{
				minHeight: '100vh',
				padding: '32px',
				background: dark ? '#0a0a0a' : '#f4f4f5',
			}}
		>
			<div className="mx-auto h-[620px] max-w-[960px] overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
				<FilePickerDrawer
					buckets={SAMPLE_BUCKETS}
					selectedBucketId={bucketId}
					onSelectBucket={(next) => {
						setBucketId(next);
						setSelectedIds([]);
					}}
					objects={filtered}
					selectedIds={selectedIds}
					onSelectionChange={setSelectedIds}
					defaultView={defaultView}
					defaultShowLinkBar={defaultShowLinkBar}
					sort={sort}
					onSortChange={setSort}
					query={query}
					onQueryChange={setQuery}
					onUploadFiles={(files) => {
						const added: StorageObject[] = Array.from(files).map((file, idx) => ({
							id: `uploaded-${Date.now()}-${idx}`,
							bucketId: bucketId ?? 'b-public',
							key: file.name,
							filename: file.name,
							mimeType: file.type || 'application/octet-stream',
							size: file.size,
							isPublic: true,
							createdAt: new Date().toISOString(),
						}));
						setObjects((prev) => [...added, ...prev]);
						if (added[0]) setSelectedIds([added[0].id]);
					}}
					onSelectLink={(link) => {
						const added: StorageObject = {
							id: `link-${Date.now()}`,
							bucketId: bucketId ?? 'b-public',
							key: link.url,
							filename: link.url,
							mimeType: link.provider === 'external' ? 'application/octet-stream' : 'video/mp4',
							size: 0,
							isPublic: true,
							createdAt: new Date().toISOString(),
							downloadUrl: link.url,
						};
						setObjects((prev) => [added, ...prev]);
						setSelectedIds([added.id]);
					}}
					onDownload={() => {}}
					onDelete={(chosen) => {
						const removed = new Set(chosen.map((o) => o.id));
						setObjects((prev) => prev.filter((o) => !removed.has(o.id)));
						setSelectedIds((prev) => prev.filter((id) => !removed.has(id)));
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

export const InlineUrlBarLight: Story = {
	render: () => <DrawerDemo dark={false} defaultShowLinkBar={true} />,
};

export const InlineUrlBarDark: Story = {
	render: () => <DrawerDemo dark={true} defaultShowLinkBar={true} />,
};

export const ListViewLight: Story = {
	render: () => <DrawerDemo dark={false} defaultView="list" />,
};

export const ListViewDark: Story = {
	render: () => <DrawerDemo dark={true} defaultView="list" />,
};
