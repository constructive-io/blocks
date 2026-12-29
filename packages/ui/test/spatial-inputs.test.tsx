import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	AnchorPointField,
	CameraAngleField,
	Dimensions3DField,
	ElevationProfileField,
	FloorPlanField,
	LightDirectionField,
	Rotation3DField,
	RouteField,
} from '../src/components/spatial-inputs';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const activeRoots = new Set<Root>();

function createTestRoot() {
	const container = document.createElement('div');
	document.body.appendChild(container);
	const root = createRoot(container);
	activeRoots.add(root);
	return {
		container,
		render: async (nextElement: React.ReactNode) => {
			await act(async () => root.render(nextElement));
		},
		root,
	};
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
	const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
	descriptor?.set?.call(input, value);
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

afterEach(async () => {
	for (const root of activeRoots) {
		await act(async () => root.unmount());
	}
	activeRoots.clear();
	document.body.replaceChildren();
});

describe('spatial input fields', () => {
	it('FloorPlanField selects a zone and emits GeoJSON Point + Polygon', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<FloorPlanField onChange={onChange} />);

		const bedroom = view.container.querySelector<HTMLElement>('[aria-label*="Bedroom"]');
		expect(bedroom).not.toBeNull();
		await act(async () => {
			bedroom!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});
		expect(onChange).toHaveBeenCalledTimes(1);
		const value = onChange.mock.calls[0][0];
		expect(value.zoneId).toBe('bedroom');
		expect(value.point?.type).toBe('Point');
		expect(value.polygon?.type).toBe('Polygon');
		expect(value.polygon?.coordinates[0][0]).toEqual(
			value.polygon?.coordinates[0][value.polygon.coordinates[0].length - 1],
		);
	});

	it('RouteField adds waypoints and nudges them via keyboard in GeoJSON LineString format', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<RouteField onChange={onChange} />);

		const addBtn = view.container.querySelector<HTMLButtonElement>('[aria-label="Add waypoint"]');
		expect(addBtn).not.toBeNull();
		await act(async () => {
			addBtn!.click();
		});
		expect(onChange).toHaveBeenCalledTimes(1);
		const added = onChange.mock.calls[0][0];
		expect(added.type).toBe('LineString');
		expect(added.coordinates).toHaveLength(4);

		const wp1 = view.container.querySelector<HTMLElement>('[aria-label*="Waypoint 1"]');
		expect(wp1).not.toBeNull();
		await act(async () => {
			wp1!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		});
		const nudged = onChange.mock.calls[1][0];
		expect(nudged.coordinates[0][0]).toBeGreaterThan(added.coordinates[0][0]);
	});

	it('Rotation3DField synchronizes X, Y, Z degree inputs and step buttons', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<Rotation3DField onChange={onChange} />);

		const xInput = view.container.querySelector<HTMLInputElement>(
			'input[aria-label="X rotation degrees"]',
		);
		expect(xInput).not.toBeNull();
		await act(async () => {
			setNativeInputValue(xInput!, '60');
		});
		expect(onChange).toHaveBeenLastCalledWith({ x: 60, y: -30, z: 45 });

		const zInc = view.container.querySelector<HTMLButtonElement>(
			'button[aria-label="Increase Z rotation"]',
		);
		expect(zInc).not.toBeNull();
		await act(async () => {
			zInc!.click();
		});
		expect(onChange).toHaveBeenLastCalledWith({ x: 60, y: -30, z: 50 });
	});

	it('LightDirectionField adjusts angle and elevation via keyboard', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<LightDirectionField onChange={onChange} />);

		const slider = view.container.querySelector<HTMLElement>('[aria-label="Light direction"]');
		expect(slider).not.toBeNull();
		await act(async () => {
			slider!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
		});
		expect(onChange).toHaveBeenCalledTimes(1);
		const next = onChange.mock.calls[0][0];
		expect(next.angle).toBe(127);
		expect(next.elevation).toBeGreaterThan(0);
	});

	it('AnchorPointField selects anchor positions via click and 2D arrow keys', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<AnchorPointField onChange={onChange} />);

		const center = view.container.querySelector<HTMLElement>(
			'[role="radio"][aria-label="Center"]',
		);
		expect(center).not.toBeNull();
		await act(async () => {
			center!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});
		expect(onChange).toHaveBeenLastCalledWith('center');

		await act(async () => {
			center!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		});
		expect(onChange).toHaveBeenLastCalledWith('bottom-center');
	});

	it('Dimensions3DField updates length, width, height with unit', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<Dimensions3DField unit='in' onChange={onChange} />);

		const widthInput = view.container.querySelector<HTMLInputElement>(
			'input[aria-label="Width (in)"]',
		);
		expect(widthInput).not.toBeNull();
		await act(async () => {
			setNativeInputValue(widthInput!, '24');
		});
		expect(onChange).toHaveBeenLastCalledWith({
			length: 40,
			width: 24,
			height: 20,
			unit: 'in',
		});
	});

	it('CameraAngleField adjusts FOV via keyboard within bounds', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<CameraAngleField onChange={onChange} />);

		const slider = view.container.querySelector<HTMLElement>(
			'[aria-label="Camera field of view angle"]',
		);
		expect(slider).not.toBeNull();
		await act(async () => {
			slider!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
		});
		expect(onChange).toHaveBeenLastCalledWith({ fov: 70, heading: 0 });
	});

	it('ElevationProfileField scrubs distance and interpolates altitude with LineStringZ profile', async () => {
		const onChange = vi.fn();
		const view = createTestRoot();
		await view.render(<ElevationProfileField onChange={onChange} />);

		const slider = view.container.querySelector<HTMLElement>('[aria-label="Elevation profile"]');
		expect(slider).not.toBeNull();
		await act(async () => {
			slider!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
		});
		expect(onChange).toHaveBeenCalledTimes(1);
		const next = onChange.mock.calls[0][0];
		expect(next.distance).toBe(6);
		expect(next.elevation).toBeGreaterThan(0);
		expect(next.profile?.type).toBe('LineString');
		expect(next.profile?.coordinates[0]).toHaveLength(3);
	});
});
