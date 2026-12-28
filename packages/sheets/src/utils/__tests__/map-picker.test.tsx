/* @vitest-environment jsdom */

import { act, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { ColumnModel } from '@constructive-io/data';
import { RecordForm } from '../../grid-dom/editors/record-editor';
import { GeometryEditor } from '../../grid/editors/geometry-editor';
import { MapPicker } from '../map-picker';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const leaflet = vi.hoisted(() => ({
	click: undefined as ((event: { latlng: { lat: number; lng: number } }) => void) | undefined,
	map: { setView: vi.fn(), fitBounds: vi.fn(), invalidateSize: vi.fn() },
	tileLayer: vi.fn<(props: object) => null>(() => null),
}));

vi.mock('leaflet', () => ({ divIcon: vi.fn(), CRS: { Simple: {} } }));
vi.mock('react-leaflet', () => ({
	MapContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
	TileLayer: leaflet.tileLayer,
	Polyline: () => null,
	Polygon: ({ positions }: { positions: unknown }) => <output aria-label='Polygon on map'>{JSON.stringify(positions)}</output>,
	Marker: ({ position, title, eventHandlers }: { position: number[]; title: string; eventHandlers?: { click?: () => void } }) =>
		<button type='button' aria-label={title} onClick={eventHandlers?.click}>{position.join(', ')}</button>,
	useMap: () => leaflet.map,
	useMapEvents: ({ click }: { click: typeof leaflet.click }) => { leaflet.click = click; },
}));

async function mount(element: ReactNode, test: (container: HTMLDivElement) => Promise<void>) {
	leaflet.click = undefined;
	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);
	try {
		await act(async () => root.render(element));
		await test(container);
	} finally {
		await act(async () => root.unmount());
		container.remove();
	}
}

async function clickMap(lng: number, lat: number) {
	await vi.waitFor(() => expect(leaflet.click).toBeTypeOf('function'));
	await act(async () => leaflet.click!({ latlng: { lat, lng } }));
}

function button(container: HTMLElement, name: string) {
	return Array.from(container.querySelectorAll('button')).find((entry) => entry.textContent?.trim() === name)!;
}

it('leaves tile subdomains to Leaflet unless the provider specifies them', async () => {
	leaflet.tileLayer.mockClear();
	await mount(<MapPicker placeSearch={null} />, async () => {
		await vi.waitFor(() => expect(leaflet.tileLayer).toHaveBeenCalled());
		expect(leaflet.tileLayer.mock.lastCall?.[0]).not.toHaveProperty('subdomains');
	});
	leaflet.tileLayer.mockClear();
	await mount(<MapPicker tiles={{ url: 'https://{s}.example.com/{z}/{x}/{y}', attribution: '', subdomains: 'xy' }} placeSearch={null} />, async () => {
		await vi.waitFor(() => expect(leaflet.tileLayer).toHaveBeenCalled());
		expect(leaflet.tileLayer.mock.lastCall?.[0]).toHaveProperty('subdomains', 'xy');
	});
});

it.each([
	['LINESTRING Z (0 0 12, 1 0 34)', { type: 'LineString', coordinates: [[0, 0, 12], [1, 0, 34], [2, 2, 34]] }],
	['POLYGON Z ((0 0 12, 1 0 34, 1 1 56, 0 0 12))', { type: 'Polygon', coordinates: [[[0, 0, 12], [1, 0, 34], [1, 1, 56], [2, 2, 56], [0, 0, 12]]] }],
])('inherits the last vertex elevation when extending %s', async (value, geojson) => {
	const onChange = vi.fn();
	await mount(<MapPicker value={value} onChange={onChange} placeSearch={null} />, async () => {
		await clickMap(2, 2);
		expect(onChange.mock.lastCall?.[0].geojson).toEqual(geojson);
	});
});

it('shows an empty point without a marker and lets the user draw it', async () => {
	const onChange = vi.fn();
	await mount(<MapPicker value='POINT EMPTY' onChange={onChange} placeSearch={null} />, async (container) => {
		await vi.waitFor(() => expect(leaflet.click).toBeTypeOf('function'));
		expect(container.querySelector('[aria-label="Point on map"]')).toBeNull();
		await clickMap(2, 3);
		expect(onChange.mock.lastCall?.[0].geojson).toEqual({ type: 'Point', coordinates: [2, 3] });
	});
});

it('draws and edits separate polygons without publishing incomplete exterior rings', async () => {
	const onChange = vi.fn();
	function Editor() {
		const [value, setValue] = useState<Parameters<NonNullable<React.ComponentProps<typeof MapPicker>['onChange']>>[0]>();
		return <MapPicker value={value} onChange={(next) => { setValue(next); onChange(next); }} expectedType='MultiPolygon' placeSearch={null} />;
	}
	await mount(<Editor />, async (container) => {
		await vi.waitFor(() => expect(leaflet.click).toBeTypeOf('function'));
		await clickMap(0, 0);
		await clickMap(1, 0);
		expect(onChange).not.toHaveBeenCalled();
		await clickMap(1, 1);
		expect(onChange.mock.lastCall?.[0].geojson).toEqual({
			type: 'MultiPolygon', coordinates: [[[[0, 0], [1, 0], [1, 1], [0, 0]]]],
		});
		await act(async () => button(container, '+ Part').click());
		await clickMap(10, 10);
		await clickMap(11, 10);
		await clickMap(11, 11);
		expect(container.querySelectorAll('[aria-label="Polygon on map"]')).toHaveLength(2);
		await act(async () => button(container, 'Remove part').click());
		expect(onChange.mock.lastCall?.[0].geojson.coordinates).toHaveLength(1);
	});
});

it('keeps an unfinished drawing in the popover until it can be opened in a card', async () => {
	const onExpandToCard = vi.fn();
	await mount(<GeometryEditor value={null} expectedType='Polygon' onFinishedEditing={vi.fn()} onExpandToCard={onExpandToCard} />, async (container) => {
		const expand = container.querySelector<HTMLButtonElement>('[aria-label="Open in card"]')!;
		expect(expand.getAttribute('aria-disabled')).not.toBe('true');
		await clickMap(0, 0);
		expect(expand.title).toBe('Add at least three vertices to each ring.');
		await act(async () => expand.click());
		expect(onExpandToCard).not.toHaveBeenCalled();
		await clickMap(1, 0);
		await clickMap(1, 1);
		await act(async () => expand.click());
		expect(onExpandToCard).toHaveBeenCalledWith(
			JSON.stringify({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }),
			undefined,
		);
	});
});

it('opens a PostgreSQL point on the map, syncs inputs both ways and commits the x/y pair', async () => {
	const column = {
		name: 'location', nullable: true,
		value: { kind: 'point', input: { fields: ['x', 'y'].map((name) => ({ name, required: true, value: { typeName: 'Float' } })) } },
	} as unknown as ColumnModel;
	const onCommit = vi.fn();
	await mount(<RecordForm column={column} value='(1,2)' title='Location' onCommit={onCommit} />, async (container) => {
		const x = container.querySelector<HTMLInputElement>('input[id$="-x"]')!;
		const y = container.querySelector<HTMLInputElement>('input[id$="-y"]')!;
		expect([x.value, y.value]).toEqual(['1', '2']);
		await act(async () => button(container, 'Map').click());
		await vi.waitFor(() => expect(container.textContent).toContain('Latitude: 2.000000, Longitude: 1.000000'));
		await clickMap(3, 4);
		expect([x.value, y.value]).toEqual(['3', '4']);
		await act(async () => {
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(x, '5');
			x.dispatchEvent(new Event('input', { bubbles: true }));
		});
		expect(container.textContent).toContain('Latitude: 4.000000, Longitude: 5.000000');
		await act(async () => button(container, 'Save').click());
		expect(onCommit).toHaveBeenCalledWith({ x: 5, y: 4 });
	});
});
