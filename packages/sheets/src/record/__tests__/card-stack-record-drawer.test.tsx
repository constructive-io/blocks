/* @vitest-environment jsdom */
//
// Host record-drawer integration: verifies `<Sheets renderRecordDrawer={renderCardStackRecordDrawer()} />`
// pushes root and linked records onto `@constructive-io/ui/stack`'s CardStackProvider
// without mounting the built-in right-side Sheet, and keeps dismissal in sync with
// `onRecordOpenChange`.

import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';

import type { SheetsConfig } from '../../context/sheets-context';
import { SheetsProvider } from '../../context/sheets-provider';
import { Sheets } from '../../grid/sheets';
import type { SheetsHandle } from '../../grid/sheets.types';
import type { SheetsRowIdentifier } from '../../row-identity';
import { createTortureBackend, type TortureBackend } from '../../adapter/__tests__/torture-backend';
import { renderCardStackRecordDrawer } from '../card-stack-record-drawer';
import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() }));
vi.mock('@constructive-io/ui/toast', () => ({ toast }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function settle(ms = 20) {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, ms));
	});
}

async function waitUntil<T>(read: () => T | null | undefined | false, what: string): Promise<T> {
	for (let attempt = 0; attempt < 100; attempt += 1) {
		const found = read();
		if (found) return found;
		await settle();
	}
	throw new Error(`Timed out waiting for ${what}`);
}

describe('Sheets renderRecordDrawer with CardStackProvider', () => {
	let backend: TortureBackend;
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		backend = createTortureBackend();
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => {
			root.unmount();
		});
		container.remove();
		vi.restoreAllMocks();
	});

	it.each([
		[3, 'saves to the original row after it moves'],
		[1, 'keeps the draft until the original row is available again'],
	])('with page size %i, the Map card %s', async (pageSize) => {
		vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(4000);
		vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4000, 33));
		const config: SheetsConfig = {
			endpoint: 'http://test.local/graphql',
			execute: backend.execute,
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'test-token' },
			map: { tiles: 'off' },
		};
		const render = (direction: 'asc' | 'desc') => (
			<CardStackProvider>
				<SheetsProvider config={config}>
					<div style={{ height: 800, width: 20000 }}>
						<Sheets tableName='StructuredKind' pageSize={pageSize} sort={[{ column: 'id', direction }]} />
					</div>
				</SheetsProvider>
				<CardStackViewport />
			</CardStackProvider>
		);
		const cell = (field: string) => {
			const headers = [...container.querySelectorAll<HTMLElement>('[role="columnheader"][data-col-key]')];
			const column = headers.findIndex((header) => header.dataset.colKey === field);
			return container.querySelector<HTMLElement>(`#sheets-cell-0-${column}`);
		};
		const first = backend.rows.StructuredKind[0]!;
		const last = backend.rows.StructuredKind.at(-1)!;
		const lastPoint = last.nativePoint;
		await act(async () => root.render(render('asc')));
		await waitUntil(() => cell('id')?.textContent?.trim() === first.id, 'the original first row');
		await act(async () => cell('nativePoint')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
		const open = await waitUntil(
			() => document.querySelector<HTMLButtonElement>('button[aria-label="Open in card"]'), 'open in card',
		);
		await act(async () => open.click());
		const map = await waitUntil(() => document.querySelector('[data-slot="sheets-map-stack-card"]'), 'map card');
		await act(async () => root.render(render('desc')));
		await waitUntil(() => cell('id')?.textContent?.trim() === last.id, 'the new first row after sort');
		const input = map.querySelector('textarea')!;
		await act(async () => {
			Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
				input, '{"type":"Point","coordinates":[3,4]}',
			);
			input.dispatchEvent(new Event('input', { bubbles: true }));
		});
		const save = Array.from(map.querySelectorAll('button')).find((button) => button.textContent === 'Save')!;
		await act(async () => save.click());
		if (pageSize === 1) {
			await waitUntil(() => toast.error.mock.calls.some(([message]) =>
				message.description === 'This row is no longer available in the grid.'), 'the refused save');
			await settle(350);
			expect(map.isConnected).toBe(true);
			expect(map.querySelector('[role="alert"]')?.textContent).toBe('Could not save changes. Check the field requirements or try again.');
			expect(backend.mutationRequests()).toHaveLength(0);
			expect(JSON.parse(input.value)).toEqual({ type: 'Point', coordinates: [3, 4] });
			await act(async () => {
				Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, ` ${input.value}`);
				input.dispatchEvent(new Event('input', { bubbles: true }));
			});
			expect(map.querySelector('[role="alert"]')).toBeNull();
			await act(async () => root.render(render('asc')));
			await waitUntil(() => cell('id')?.textContent?.trim() === first.id, 'the original row back on the page');
			await act(async () => save.click());
		}
		await waitUntil(() => backend.mutationRequests().length > 0, 'the saved point mutation');
		await waitUntil(() => !map.isConnected, 'the saved Map card to close');
		expect(backend.rows.StructuredKind.find((row) => row.id === first.id)?.nativePoint).toEqual({ x: 3, y: 4 });
		expect(backend.rows.StructuredKind.find((row) => row.id === last.id)?.nativePoint).toEqual(lastPoint);
	});

	it('renders the record panel inside CardStackProvider instead of the built-in Sheet and syncs close', async () => {
		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		const config: SheetsConfig = {
			endpoint: 'http://test.local/graphql',
			execute: backend.execute,
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'test-token' },
		};
		const handleRef = createRef<SheetsHandle>();
		const onRecordOpenChange = vi.fn();

		await act(async () => {
			root.render(
				<QueryClientProvider client={queryClient}>
					<CardStackProvider>
						<SheetsProvider config={config}>
							<div style={{ height: 600 }}>
								<Sheets
									ref={handleRef}
									tableName='Project'
									onRecordOpenChange={onRecordOpenChange}
									renderRecordDrawer={renderCardStackRecordDrawer({ width: 520 })}
								/>
							</div>
						</SheetsProvider>
						<CardStackViewport />
					</CardStackProvider>
				</QueryClientProvider>,
			);
		});

		await waitUntil(() => container.querySelector('[role="grid"]'), 'grid render');

		const firstId = backend.rows.Project[0]!.id as SheetsRowIdentifier;

		await act(async () => {
			handleRef.current?.openRecord(firstId);
		});

		// Record content should render inside a CardStack card, NOT the built-in Sheet.
		const stackCard = await waitUntil(
			() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"]'),
			'record stack card',
		);
		expect(document.querySelector('[data-slot="record-panel"]')).toBeNull();
		expect(stackCard.querySelector('[data-slot="record-view"]')).toBeTruthy();
		expect(onRecordOpenChange).toHaveBeenCalledWith(firstId);

		// Closing via the imperative handle dismisses the card and notifies the host.
		await act(async () => {
			handleRef.current?.closeRecord();
		});

		await waitUntil(
			() => document.querySelector('[data-slot="sheets-record-stack-card"]') === null,
			'record stack card dismissed',
		);
		expect(onRecordOpenChange).toHaveBeenLastCalledWith(null);
	});

	it('edits only the selected polygon part and persists the overview draft on its own Save', async () => {
		const first = [[[0, 0], [1, 0], [1, 1], [0, 0]]];
		const second = [[[2, 2], [3, 2], [3, 3], [2, 2]]];
		const third = [[[4, 4], [5, 4], [5, 5], [4, 4]]];
		const edited = [[[2, 2], [3, 2], [3, 4], [2, 2]]];
		const original = { type: 'MultiPolygon', coordinates: [first, second, third] };
		const row = backend.rows.StructuredKind[0]!;
		row.anyShape = { __typename: 'GeometryMultiPolygon', geojson: original, srid: 4326 };
		const config: SheetsConfig = {
			endpoint: 'http://test.local/graphql',
			execute: backend.execute,
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'test-token' },
			map: { tiles: 'off' },
		};
		const handleRef = createRef<SheetsHandle>();
		await act(async () => root.render(
			<CardStackProvider>
				<SheetsProvider config={config}>
					<Sheets ref={handleRef} tableName='StructuredKind' renderRecordDrawer={renderCardStackRecordDrawer()} />
				</SheetsProvider>
				<CardStackViewport />
			</CardStackProvider>,
		));

		const cards = () => Array.from(document.querySelectorAll<HTMLElement>('[data-slot="sheets-map-stack-card"]'));
		const button = (card: HTMLElement, name: string) => Array.from(card.querySelectorAll('button'))
			.find((element) => (element.getAttribute('aria-label') ?? element.textContent?.trim()) === name)!;
		const replaceText = async (card: HTMLElement, value: string) => act(async () => {
			const input = card.querySelector<HTMLTextAreaElement>('textarea[aria-label="GeoJSON"]')!;
			Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value);
			input.dispatchEvent(new Event('input', { bubbles: true }));
		});
		const readText = (card: HTMLElement) => JSON.parse(card.querySelector<HTMLTextAreaElement>('textarea[aria-label="GeoJSON"]')!.value);

		await waitUntil(() => container.querySelector('[role="grid"]'), 'grid render');
		await act(async () => handleRef.current?.openRecord(row.id as SheetsRowIdentifier));
		const expand = await waitUntil(
			() => document.querySelector<HTMLButtonElement>('button[aria-label="Open Any shape in map card"]'),
			'geometry card button',
		);
		const record = expand.closest('[data-slot="sheets-record-stack-card"]');
		await act(async () => expand.click());
		const overview = await waitUntil(() => cards()[0], 'overview card');
		expect(overview.textContent).toContain('3 vertices · 1 ring');
		const invalidText = '{"type":"MultiPolygon",';
		await replaceText(overview, invalidText);
		expect(overview.querySelector('[role="alert"]')?.textContent).toContain('Invalid JSON');
		for (const name of ['Part 2', 'Add part', 'Remove Part 1']) {
			expect(button(overview, name).disabled).toBe(true);
			await act(async () => button(overview, name).click());
		}
		expect(cards()).toEqual([overview]);
		expect(overview.querySelector<HTMLTextAreaElement>('textarea[aria-label="GeoJSON"]')!.value).toBe(invalidText);
		await replaceText(overview, JSON.stringify(original));
		await act(async () => button(overview, 'Part 2').click());
		const part = await waitUntil(() => cards()[1], 'part card');
		expect(record?.isConnected).toBe(true);
		expect(overview.isConnected).toBe(true);
		expect(readText(part)).toEqual({ type: 'Polygon', coordinates: second });

		await replaceText(part, '{"type":"Point","coordinates":[2,2]}');
		expect(part.querySelector('[role="alert"]')?.textContent).toContain('expects Polygon');
		expect(button(part, 'Save').getAttribute('aria-disabled')).toBe('true');
		await replaceText(part, JSON.stringify({
			type: 'Polygon',
			coordinates: edited,
			crs: { type: 'name', properties: { name: 'EPSG:3857' } },
		}));
		expect(part.querySelector('[role="alert"]')?.textContent).toContain('must use SRID 4326');
		expect(button(part, 'Save').getAttribute('aria-disabled')).toBe('true');
		await replaceText(part, JSON.stringify({ type: 'Polygon', coordinates: edited }));
		expect(part.querySelector('[role="alert"]')).toBeNull();
		await act(async () => button(part, 'Save').click());
		await waitUntil(() => !part.isConnected, 'part card dismissed');
		expect(readText(overview)).toEqual({ type: 'MultiPolygon', coordinates: [first, edited, third] });
		expect(row.anyShape).toMatchObject({ geojson: original });

		await act(async () => button(overview, 'Add part').click());
		const added = await waitUntil(() => cards()[1], 'new part card');
		expect(button(added, 'Save').getAttribute('aria-disabled')).toBe('true');
		await act(async () => button(added, 'Cancel').click());
		await waitUntil(() => !added.isConnected, 'new part canceled');
		expect(readText(overview)).toEqual({ type: 'MultiPolygon', coordinates: [first, edited, third] });

		await act(async () => button(overview, 'Remove Part 1').click());
		const expected = { type: 'MultiPolygon', coordinates: [edited, third] };
		expect(readText(overview)).toEqual(expected);
		await act(async () => button(overview, 'Save').click());
		await waitUntil(() => !overview.isConnected, 'overview saved');
		expect(backend.rows.StructuredKind[0]!.anyShape).toMatchObject({ geojson: expected });
		expect(record?.isConnected).toBe(true);
	});

	it('opens a native point in a second card and saves it back to the same record', async () => {
		const config: SheetsConfig = {
			endpoint: 'http://test.local/graphql',
			execute: backend.execute,
			adapter: createPostGraphileAdapter(),
			auth: { mode: 'embedded', getToken: () => 'test-token' },
			map: { tiles: 'off' },
		};
		const handleRef = createRef<SheetsHandle>();
		await act(async () => {
			root.render(
				<CardStackProvider>
					<SheetsProvider config={config}>
						<Sheets ref={handleRef} tableName='StructuredKind' renderRecordDrawer={renderCardStackRecordDrawer()} />
					</SheetsProvider>
					<CardStackViewport />
				</CardStackProvider>,
			);
		});
		await waitUntil(() => container.querySelector('[role="grid"]'), 'grid render');
		await act(async () => handleRef.current?.openRecord(backend.rows.StructuredKind[0]!.id as SheetsRowIdentifier));
		const expand = await waitUntil(
			() => document.querySelector<HTMLButtonElement>('button[aria-label="Open Native point in map card"]'),
			'native point card button',
		);
		const record = expand.closest('[data-slot="sheets-record-stack-card"]');
		expect(record).not.toBeNull();
		await act(async () => expand.click());
		const map = await waitUntil(() => document.querySelector('[data-slot="sheets-map-stack-card"]'), 'map card');
		expect(record?.isConnected).toBe(true);
		expect(Array.from(map.querySelectorAll('[role="tab"]'), (tab) => tab.textContent)).toEqual(['GeoJSON', 'WKT']);
		const input = map.querySelector('textarea')!;
		expect(JSON.parse(input.value)).toEqual({ type: 'Point', coordinates: [1.5, -2.25] });
		await act(async () => {
			Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
				input, '{"type":"Point","coordinates":[3,4]}',
			);
			input.dispatchEvent(new Event('input', { bubbles: true }));
		});
		await act(async () => Array.from(map.querySelectorAll('button')).find((button) => button.textContent === 'Save')!.click());
		await waitUntil(() => !map.isConnected, 'map card dismissed');
		await waitUntil(() => backend.rows.StructuredKind[0]!.nativePoint &&
			(backend.rows.StructuredKind[0]!.nativePoint as { x: number }).x === 3, 'native point saved');
		expect(backend.rows.StructuredKind[0]!.nativePoint).toEqual({ x: 3, y: 4 });
		expect(record?.isConnected).toBe(true);
	});
});
