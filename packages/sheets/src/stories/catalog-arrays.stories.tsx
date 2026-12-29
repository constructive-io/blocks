import { useEffect, useMemo, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient } from '@tanstack/react-query';
import { buildSchema } from 'graphql';

import { tortureMeta } from '../adapter/__tests__/torture-backend';
import type { SheetsConfig } from '../context/sheets-context';
import { SheetsProvider } from '../context/sheets-provider';
import { Sheets } from '../grid/sheets';
import type { SheetsRowIdentifier } from '../row-identity';
import { buildMetaSchemaSdl } from '../testing/meta-schema';
import { createModelBackend } from '../testing/model-backend';
import { createUploadBackends } from '../uploads/__tests__/upload-backends';
import { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';

const recordId = '00000000-0000-4000-8000-0000000000d1';

function catalogPhoto(index: number, name: string, color: string, angle: number) {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
		<defs><pattern id="rug" width="18" height="18" patternUnits="userSpaceOnUse">
			<rect width="18" height="18" fill="${color}"/>
			<path d="M9 1l8 8-8 8-8-8z" stroke="#fff4da" stroke-opacity=".65" fill="none"/>
		</pattern></defs>
		<rect width="160" height="160" fill="#e8dfd0"/>
		<path d="M0 34h160M0 78h160M0 122h160M44 0v34m64 0v44M58 78v44m62 0v38" stroke="#d5c7b4"/>
		<g transform="rotate(${angle} 80 80)">
			<rect x="51" y="19" width="62" height="130" rx="3" fill="#3d2b26" opacity=".16"/>
			<rect x="49" y="15" width="62" height="130" rx="2" fill="${color}"/>
			<rect x="53" y="21" width="54" height="118" fill="url(#rug)" stroke="#fff4da" stroke-opacity=".65"/>
		</g>
	</svg>`;
	return {
		projection: { id: `00000000-0000-4000-8000-00000000004${index}`, key: name, filename: name, mime: 'image/svg+xml', size: 2_097_152 },
		downloadUrl: `data:image/svg+xml,${encodeURIComponent(svg)}`,
	};
}

function createCatalog(storageRows: Record<string, unknown>[]) {
	const source = tortureMeta('v2')._meta!.tables!;
	const domain = source.find((table) => table?.name === 'DomainKind')!;
	const arrays = source.find((table) => table?.name === 'ArrayKind')!;
	const field = (name: string) => [...domain.fields!, ...arrays.fields!].find((candidate) => candidate?.name === name)!;
	const name = field('contactEmail');
	const image = field('avatar');
	const catalog = {
		...domain,
		name: 'Catalog',
		tableName: 'catalog',
		query: { all: 'catalogItems', create: 'createCatalog', update: 'updateCatalog', delete: 'deleteCatalog' },
		inflection: { ...domain.inflection, tableType: 'Catalog', connection: 'CatalogConnection', allRows: 'catalogItems' },
		fields: [
			field('id'),
			{ ...name, name: 'name', columnName: 'name', type: { ...name.type, gqlType: 'String', pgType: 'text' } },
			{ ...image, name: 'thumbnail', columnName: 'thumbnail' },
			{ ...image, name: 'images', columnName: 'images', type: { ...image.type, pgType: 'imageArray', isArray: true }, file: { ...image.file!, isMultiple: true } },
			{ ...field('textList'), name: 'tags', columnName: 'tags' },
			{ ...field('intList'), name: 'widths', columnName: 'widths' },
			{ ...field('uuidList'), name: 'relatedIds', columnName: 'related_ids' },
		],
	};
	const images = [
		catalogPhoto(0, 'runner-front.svg', '#686c70', 24),
		catalogPhoto(1, 'runner-angle.svg', '#857765', 38),
		catalogPhoto(2, 'runner-weave.svg', '#746459', -18),
		catalogPhoto(3, 'runner-edge.svg', '#82878a', 60),
		catalogPhoto(4, 'runner-fold.svg', '#656a62', 74),
		catalogPhoto(5, 'runner-room.svg', '#a48a6f', -42),
		catalogPhoto(6, 'runner-border.svg', '#6d665e', -28),
	].map(({ projection, downloadUrl }) => {
		storageRows.push({ id: projection.id, key: projection.key, downloadUrl });
		return projection;
	});
	return createModelBackend({
		meta: { _meta: { tables: [catalog] } },
		schema: buildSchema(buildMetaSchemaSdl([catalog])),
		rows: {
			Catalog: [
				{ id: recordId, name: 'Woven Hallway Runner', thumbnail: images[0], images, tags: ['rug', 'furniture', 'Runner', 'Gray'], widths: [60, 75, 90], relatedIds: ['00000000-0000-4000-8000-0000000000d2'] },
				{ id: '00000000-0000-4000-8000-0000000000d2', name: 'Pebble Area Rug', thumbnail: images[1], images: [images[1]], tags: ['rug', 'Sand'], widths: [120, 150], relatedIds: [] },
				{ id: '00000000-0000-4000-8000-0000000000d3', name: 'Loom Entry Mat', thumbnail: null, images: [], tags: ['mat', 'Natural'], widths: [45, 60], relatedIds: [] },
			],
		},
	});
}

function CatalogGrid() {
	const [openRecord, setOpenRecord] = useState<SheetsRowIdentifier | null>(recordId);
	const { uploads, config } = useMemo(() => {
		const uploads = createUploadBackends();
		const config: SheetsConfig = {
			endpoint: 'mock://catalog',
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'story', getIdentityKey: () => 'story-user' },
			execute: createCatalog(uploads.storage.rows.AppFile).execute,
			storage: { endpoint: 'mock://catalog-storage', execute: uploads.storage.execute },
			queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
		};
		return { uploads, config };
	}, []);

	useEffect(() => {
		const original = window.XMLHttpRequest;
		window.XMLHttpRequest = uploads.FakeXhr as typeof XMLHttpRequest;
		return () => { window.XMLHttpRequest = original; };
	}, [uploads]);

	return (
		<div style={{ height: '100dvh' }}>
			<SheetsProvider config={config}>
				<Sheets tableName='Catalog' recordId={openRecord} onRecordOpenChange={setOpenRecord} />
			</SheetsProvider>
		</div>
	);
}

const meta: Meta<typeof CatalogGrid> = {
	title: 'Showcase/Catalog Arrays',
	component: CatalogGrid,
	parameters: { layout: 'fullscreen' },
};

export default meta;

export const Catalog: StoryObj<typeof CatalogGrid> = {};
