'use client';

import type * as React from 'react';
import { useCallback, useRef, useState } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { clamp, roundTo, type RouteValue, type RouteWaypoint } from './types';

export const DEFAULT_ROUTE_VALUE: RouteValue = {
	type: 'LineString',
	coordinates: [
		[62, 168],
		[194, 62],
		[316, 114],
	],
	waypoints: [
		{ id: 'wp-1', x: 62, y: 168, label: 'Start' },
		{ id: 'wp-2', x: 194, y: 62, label: 'Stop 2' },
		{ id: 'wp-3', x: 316, y: 114, label: 'End' },
	],
};

export interface RouteFieldProps {
	value?: RouteValue | null;
	defaultValue?: RouteValue | null;
	onChange?: (value: RouteValue) => void;
	maxWaypoints?: number;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const VIEW_W = 400;
const VIEW_H = 220;
const PAD = 18;

function buildSmoothPath(points: Array<[number, number]>): string {
	if (points.length === 0) return '';
	if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
	if (points.length === 2) {
		return `M ${points[0][0]} ${points[0][1]} L ${points[1][0]} ${points[1][1]}`;
	}

	let d = `M ${points[0][0]} ${points[0][1]}`;
	for (let i = 0; i < points.length - 1; i++) {
		const p0 = points[Math.max(0, i - 1)];
		const p1 = points[i];
		const p2 = points[i + 1];
		const p3 = points[Math.min(points.length - 1, i + 2)];

		const cp1x = roundTo(p1[0] + (p2[0] - p0[0]) / 6, 1);
		const cp1y = roundTo(p1[1] + (p2[1] - p0[1]) / 6, 1);
		const cp2x = roundTo(p2[0] - (p3[0] - p1[0]) / 6, 1);
		const cp2y = roundTo(p2[1] - (p3[1] - p1[1]) / 6, 1);

		d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2[0]} ${p2[1]}`;
	}
	return d;
}

function normalizeWaypoints(value: RouteValue): RouteWaypoint[] {
	const coords = Array.isArray(value.coordinates) ? value.coordinates : DEFAULT_ROUTE_VALUE.coordinates;
	return coords.map(([x, y], index) => ({
		id: value.waypoints?.[index]?.id ?? `wp-${index + 1}`,
		x: roundTo(x, 1),
		y: roundTo(y, 1),
		...(value.waypoints?.[index]?.label ? { label: value.waypoints[index].label } : {}),
	}));
}

function toRouteValue(waypoints: RouteWaypoint[]): RouteValue {
	return {
		type: 'LineString',
		coordinates: waypoints.map((wp) => [roundTo(wp.x, 1), roundTo(wp.y, 1)]),
		waypoints,
	};
}

function RouteField({
	value: controlledValue,
	defaultValue = DEFAULT_ROUTE_VALUE,
	onChange,
	maxWaypoints = 12,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Route waypoint builder',
}: RouteFieldProps) {
	const [rawValue, setValue] = useControllableState<RouteValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_ROUTE_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_ROUTE_VALUE;
	const waypoints = normalizeWaypoints(value);

	const svgRef = useRef<SVGSVGElement | null>(null);
	const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
	const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

	const clientToSvg = useCallback((clientX: number, clientY: number): [number, number] | null => {
		const svg = svgRef.current;
		if (!svg) return null;
		const rect = svg.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return null;
		const x = clamp(((clientX - rect.left) / rect.width) * VIEW_W, PAD, VIEW_W - PAD);
		const y = clamp(((clientY - rect.top) / rect.height) * VIEW_H, PAD, VIEW_H - PAD);
		return [roundTo(x, 1), roundTo(y, 1)];
	}, []);

	const updateWaypoint = useCallback(
		(index: number, x: number, y: number) => {
			if (disabled) return;
			const next = waypoints.map((wp, i) =>
				i === index ? { ...wp, x: clamp(roundTo(x, 1), PAD, VIEW_W - PAD), y: clamp(roundTo(y, 1), PAD, VIEW_H - PAD) } : wp,
			);
			setValue(toRouteValue(next));
		},
		[disabled, setValue, waypoints],
	);

	const addWaypoint = useCallback(
		(coords?: [number, number]) => {
			if (disabled || waypoints.length >= maxWaypoints) return;
			const last = waypoints[waypoints.length - 1];
			const nextX = coords ? coords[0] : clamp((last ? last.x + 36 : 80) % (VIEW_W - 60) + 30, PAD, VIEW_W - PAD);
			const nextY = coords ? coords[1] : clamp(last ? (last.y > VIEW_H / 2 ? last.y - 38 : last.y + 38) : 110, PAD, VIEW_H - PAD);
			let maxId = 0;
			const existingIds = new Set<string>();
			for (const wp of waypoints) {
				existingIds.add(wp.id);
				const match = /^wp-(\d+)$/.exec(wp.id);
				if (match) {
					const num = Number(match[1]);
					if (Number.isSafeInteger(num) && num < Number.MAX_SAFE_INTEGER - waypoints.length && num > maxId) {
						maxId = num;
					}
				}
			}
			let nextNum = maxId + 1;
			while (existingIds.has(`wp-${nextNum}`)) nextNum += 1;
			const next: RouteWaypoint[] = [
				...waypoints,
				{ id: `wp-${nextNum}`, x: roundTo(nextX, 1), y: roundTo(nextY, 1) },
			];
			setSelectedIndex(next.length - 1);
			setValue(toRouteValue(next));
		},
		[disabled, maxWaypoints, setValue, waypoints],
	);

	const removeWaypoint = useCallback(
		(index: number) => {
			if (disabled || waypoints.length <= 2) return;
			const next = waypoints.filter((_, i) => i !== index);
			setSelectedIndex(Math.min(index, next.length - 1));
			setValue(toRouteValue(next));
		},
		[disabled, setValue, waypoints],
	);

	const handlePointerMove = useCallback(
		(event: React.PointerEvent<SVGSVGElement>) => {
			if (draggingIndex === null || disabled) return;
			const coords = clientToSvg(event.clientX, event.clientY);
			if (coords) updateWaypoint(draggingIndex, coords[0], coords[1]);
		},
		[clientToSvg, disabled, draggingIndex, updateWaypoint],
	);

	const handlePointerUp = useCallback(() => {
		setDraggingIndex(null);
	}, []);

	const pathD = buildSmoothPath(waypoints.map((wp) => [wp.x, wp.y]));

	return (
		<div
			id={id}
			data-slot="route-field"
			data-unset={controlledValue === null ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'relative w-full overflow-hidden rounded-lg border border-input bg-background transition-[border-color,box-shadow]',
				'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				'dark:bg-input/32',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={controlledValue === null ? '' : JSON.stringify(value)} /> : null}
			<svg
				ref={svgRef}
				viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
				role="group"
				aria-label={ariaLabel}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				onDoubleClick={(event) => {
					const coords = clientToSvg(event.clientX, event.clientY);
					if (coords) addWaypoint(coords);
				}}
				className="block h-auto w-full touch-none select-none"
			>
				{/* Stylized vector map background */}
				<rect x="0" y="0" width={VIEW_W} height={VIEW_H} className="fill-muted/55 dark:fill-card" />

				{/* Park blocks */}
				<g className="pointer-events-none fill-emerald-500/20 dark:fill-emerald-500/18">
					<polygon points="36,36 96,12 126,76 74,104" />
					<polygon points="154,174 226,162 240,218 164,218" />
					<polygon points="356,16 398,16 398,64 352,58" />
					<polygon points="0,126 30,118 40,168 0,180" />
				</g>

				{/* Winding river */}
				<path
					d="M312 -8 C294 24, 290 54, 326 82 C360 108, 376 136, 354 176 L332 228"
					fill="none"
					strokeWidth="22"
					strokeLinecap="round"
					className="pointer-events-none stroke-sky-400/40 dark:stroke-sky-400/25"
				/>

				{/* Street grid lines */}
				<g className="pointer-events-none stroke-background/85 dark:stroke-border/75" fill="none" strokeWidth="4">
					<path d="M-10 56 L410 18" />
					<path d="M-10 112 L410 68" />
					<path d="M-10 168 L410 124" />
					<path d="M-10 218 L410 176" />
					<path d="M48 -10 L108 230" />
					<path d="M126 -10 L186 230" />
					<path d="M206 -10 L266 230" />
					<path d="M284 -10 L344 230" />
				</g>

				{/* Smooth route curve */}
				{pathD ? (
					<>
						<path
							d={pathD}
							fill="none"
							strokeWidth="7"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="pointer-events-none stroke-primary/20"
						/>
						<path
							d={pathD}
							data-slot="route-path"
							fill="none"
							strokeWidth="3.5"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="pointer-events-none stroke-primary"
						/>
					</>
				) : null}

				{/* Numbered draggable waypoint handles */}
				{waypoints.map((wp, index) => {
					const isSelected = selectedIndex === index || draggingIndex === index;
					return (
						<g
							key={wp.id}
							data-slot="route-waypoint"
							data-index={index}
							transform={`translate(${wp.x}, ${wp.y})`}
							role="slider"
							tabIndex={disabled ? -1 : 0}
							aria-label={`Waypoint ${index + 1} (${Math.round(wp.x)}, ${Math.round(wp.y)})`}
							aria-valuenow={Math.round(wp.x)}
							aria-valuemin={PAD}
							aria-valuemax={VIEW_W - PAD}
							onPointerDown={(event) => {
								if (disabled) return;
								event.stopPropagation();
								event.currentTarget.setPointerCapture?.(event.pointerId);
								setDraggingIndex(index);
								setSelectedIndex(index);
							}}
							onKeyDown={(event) => {
								if (disabled) return;
								const step = event.shiftKey ? 16 : 6;
								if (event.key === 'ArrowRight') {
									event.preventDefault();
									updateWaypoint(index, wp.x + step, wp.y);
								} else if (event.key === 'ArrowLeft') {
									event.preventDefault();
									updateWaypoint(index, wp.x - step, wp.y);
								} else if (event.key === 'ArrowDown') {
									event.preventDefault();
									updateWaypoint(index, wp.x, wp.y + step);
								} else if (event.key === 'ArrowUp') {
									event.preventDefault();
									updateWaypoint(index, wp.x, wp.y - step);
								} else if (event.key === 'Delete' || event.key === 'Backspace') {
									event.preventDefault();
									removeWaypoint(index);
								}
							}}
							className="cursor-grab outline-none active:cursor-grabbing"
						>
							{isSelected ? <circle r="18" className="fill-primary/20" /> : null}
							<circle
								r="13.5"
								className="fill-background stroke-primary dark:fill-card"
								strokeWidth="2.5"
							/>
							<text
								y="4.5"
								textAnchor="middle"
								className="pointer-events-none fill-primary text-[12px] font-bold tabular-nums"
							>
								{index + 1}
							</text>
						</g>
					);
				})}
			</svg>

			{/* Floating add waypoint button */}
			<button
				type="button"
				disabled={disabled || waypoints.length >= maxWaypoints}
				onClick={() => addWaypoint()}
				aria-label="Add waypoint"
				data-slot="route-add-waypoint"
				className={cn(
					'absolute top-2.5 right-2.5 inline-flex size-8 items-center justify-center rounded-lg border border-input bg-background/95 text-foreground shadow-xs backdrop-blur-xs transition-colors',
					'hover:bg-accent focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:outline-none',
					'disabled:pointer-events-none disabled:opacity-50 dark:bg-card/95',
				)}
			>
				<svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
					<path d="M8 3.25v9.5M3.25 8h9.5" />
				</svg>
			</button>
		</div>
	);
}

export { RouteField };
