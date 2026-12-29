// Showcase/All Cell Types — every column kind of a real tenant schema.
//
// The grid runs on the captured torture schema (packages/data/src/__tests__/fixtures/torture):
// its real `_meta`, its real introspection and its real rows, served by `createModelBackend`
// (graphql-js against the captured schema, writes applied in memory). Every cell is routed
// from the table model (`ColumnModel`), exactly as against a live server: exact whole numbers
// and decimals, enum labels, three-state booleans, ranges, records, geometry, files, read-only
// columns with their reasons, and values the server cannot send. No network.
//
// Pick another table or the older server (`baseline`, before the `_meta` additions) from the
// controls. Edits, pastes and drafts write to the in-memory rows of the story.
import { useMemo } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient } from '@tanstack/react-query';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';

import { createTortureBackend, type TortureBackend, type TortureServer } from '../adapter/__tests__/torture-backend';
import type { SheetsConfig } from '../context/sheets-context';
import { SheetsProvider } from '../context/sheets-provider';
import { Sheets } from '../grid/sheets';
import { renderCardStackRecordDrawer } from '../record/card-stack-record-drawer';
import { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';

const renderStackedRecord = renderCardStackRecordDrawer();

const TABLES = [
	'ScalarKind',
	'ArrayKind',
	'StructuredKind',
	'DomainKind',
	'GeneratedValue',
	'SpecialValue',
	'Task',
	'Country',
	'Project',
	'WarehouseItem',
	'AuditEvent',
	'OpenTask',
] as const;

type TortureTable = (typeof TABLES)[number];

interface TortureGridProps {
	table: TortureTable;
	server: TortureServer;
	stackedCards?: boolean;
	map?: SheetsConfig['map'];
	/** Change the in-memory rows before the grid loads (for example, a value the server cannot send). */
	prepare?: (backend: TortureBackend) => void;
}

function TortureGrid({ table, server, prepare, stackedCards, map }: TortureGridProps) {
	const config = useMemo<SheetsConfig>(() => {
		const backend = createTortureBackend({ server });
		prepare?.(backend);
		return {
			endpoint: 'mock://torture',
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'story' },
			execute: backend.execute,
			map,
			queryClient: new QueryClient({
				defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
			}),
		};
	}, [server, table, prepare, map]);

	const grid = (
		<div style={{ height: 640, width: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
			{/* Remount per table and server so each starts from the captured rows. */}
			<SheetsProvider key={`${server}:${table}`} config={config}>
				<Sheets
					tableName={table}
					__impl='dom'
					showSelection
					showPagination
					pageSize={25}
					renderRecordDrawer={stackedCards ? renderStackedRecord : undefined}
				/>
			</SheetsProvider>
		</div>
	);
	return stackedCards ? (
		<CardStackProvider layoutMode="side-by-side" defaultWidth={440} defaultPeekOffset={48}>
			{grid}
			<CardStackViewport peekDepth={3} />
		</CardStackProvider>
	) : grid;
}

const meta: Meta<typeof TortureGrid> = {
	title: 'Showcase/All Cell Types',
	component: TortureGrid,
	parameters: { layout: 'fullscreen' },
	args: { table: 'ScalarKind', server: 'v2' },
	argTypes: {
		table: { control: 'select', options: TABLES },
		server: { control: 'inline-radio', options: ['v2', 'baseline'] },
		prepare: { table: { disable: true } },
	},
};

export default meta;

type Story = StoryObj<typeof TortureGrid>;

/** One column per plain type: text, exact numbers, booleans, dates and times, durations, JSON, bytes, addresses, bits, paths. */
export const AllCellTypes: Story = {};

/** Lists of every element kind: commas and quotes inside items, empty lists, empty items, enum lists. */
export const Lists: Story = { args: { table: 'ArrayKind' } };

/** Records, ranges (closed, open-ended, any value), points, geometry and vectors. */
export const StructuredValues: Story = { args: { table: 'StructuredKind' } };

export const StackedMapCards: Story = {
	args: {
		table: 'StructuredKind',
		stackedCards: true,
		map: {
			tiles: {
				url: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}',
				attribution: 'U.S. Geological Survey, <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">The National Map</a>',
			},
		},
		prepare: (backend) => {
			const row = backend.rows.StructuredKind?.[0];
			if (!row) return;
			row.anyShape = {
				__typename: 'GeometryMultiPolygon',
				srid: 4326,
				geojson: {
					type: 'MultiPolygon',
					coordinates: [
						[[[-122.516, 37.779], [-122.475, 37.776], [-122.453, 37.789], [-122.476, 37.809], [-122.501, 37.806], [-122.516, 37.779]]],
						[
							[[-122.341, 37.818], [-122.319, 37.792], [-122.272, 37.789], [-122.249, 37.813], [-122.276, 37.837], [-122.314, 37.840], [-122.341, 37.818]],
							[[-122.310, 37.809], [-122.306, 37.822], [-122.284, 37.824], [-122.279, 37.809], [-122.310, 37.809]],
						],
						[[[-122.489, 37.881], [-122.474, 37.856], [-122.435, 37.860], [-122.419, 37.887], [-122.448, 37.905], [-122.482, 37.903], [-122.489, 37.881]]],
					],
				},
			};
		},
	},
};

/** Email, URL, host and origin text, and image, upload and attachment file columns. */
export const DomainValues: Story = { args: { table: 'DomainKind', stackedCards: true } };

/** Computed, insert-only and update-only columns: each read-only cell says why. */
export const WriteRules: Story = { args: { table: 'GeneratedValue' } };

/** Choices (enum and allowed values) and links to other tables. */
export const ChoicesAndLinks: Story = { args: { table: 'Task' } };

/** A key with no default: a new row asks for the key and sends it. */
export const KeyWithoutDefault: Story = { args: { table: 'Country' } };

/** Decimal NaN and Infinity show as they are; a float the server cannot send shows a notice. */
export const ValuesTheServerCannotSend: Story = {
	args: {
		table: 'SpecialValue',
		prepare: (backend) => {
			const row = backend.rows.SpecialValue?.[2];
			if (row) row.realValue = Number.NaN;
		},
	},
};

/** The same columns on an older server, before the `_meta` additions. */
export const OlderServer: Story = { args: { server: 'baseline' } };

/** Dark mode across every cell view. */
export const DarkMode: Story = {
	globals: { theme: 'dark' },
};
