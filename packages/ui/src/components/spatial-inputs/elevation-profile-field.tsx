'use client';

import type * as React from 'react';
import { useCallback, useId, useRef, useState } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import {
	clamp,
	roundTo,
	type ElevationProfileValue,
	type ElevationSample,
	type GeoJsonLineStringZ,
} from './types';

export const DEFAULT_ELEVATION_SAMPLES: ElevationSample[] = [
	{ distance: 0, elevation: 520 },
	{ distance: 0.8, elevation: 620 },
	{ distance: 1.6, elevation: 740 },
	{ distance: 2.3, elevation: 920 },
	{ distance: 3.0, elevation: 950 },
	{ distance: 3.6, elevation: 1080 },
	{ distance: 4.3, elevation: 1010 },
	{ distance: 5.0, elevation: 880 },
	{ distance: 5.7, elevation: 870 },
	{ distance: 6.2, elevation: 840 },
	{ distance: 7.0, elevation: 710 },
	{ distance: 7.8, elevation: 720 },
	{ distance: 8.6, elevation: 800 },
	{ distance: 9.3, elevation: 720 },
	{ distance: 10.0, elevation: 660 },
];

export function samplesToLineStringZ(samples: ElevationSample[]): GeoJsonLineStringZ {
	return {
		type: 'LineString',
		coordinates: samples.map((s) => [s.distance, 0, s.elevation]),
	};
}

export function interpolateElevation(samples: ElevationSample[], distance: number): number {
	if (samples.length === 0) return 0;
	if (distance <= samples[0].distance) return samples[0].elevation;
	const last = samples[samples.length - 1];
	if (distance >= last.distance) return last.elevation;

	for (let i = 0; i < samples.length - 1; i++) {
		const a = samples[i];
		const b = samples[i + 1];
		if (distance >= a.distance && distance <= b.distance) {
			const span = b.distance - a.distance;
			const t = span > 0 ? (distance - a.distance) / span : 0;
			return Math.round(a.elevation + (b.elevation - a.elevation) * t);
		}
	}
	return last.elevation;
}

export const DEFAULT_ELEVATION_PROFILE_VALUE: ElevationProfileValue = {
	distance: 6.2,
	elevation: interpolateElevation(DEFAULT_ELEVATION_SAMPLES, 6.2),
	profile: samplesToLineStringZ(DEFAULT_ELEVATION_SAMPLES),
};

export interface ElevationProfileFieldProps {
	value?: ElevationProfileValue | null;
	defaultValue?: ElevationProfileValue | null;
	onChange?: (value: ElevationProfileValue) => void;
	samples?: ElevationSample[];
	distanceUnit?: string;
	elevationUnit?: string;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const PAD_L = 54;
const PAD_R = 16;
const PAD_T = 26;
const PAD_B = 26;
const VIEW_W = 380;
const VIEW_H = 196;
const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;

function ElevationProfileField({
	value: controlledValue,
	defaultValue = DEFAULT_ELEVATION_PROFILE_VALUE,
	onChange,
	samples: samplesProp,
	distanceUnit = 'km',
	elevationUnit = 'm',
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Elevation profile',
}: ElevationProfileFieldProps) {
	const [rawValue, setValue] = useControllableState<ElevationProfileValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_ELEVATION_PROFILE_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_ELEVATION_PROFILE_VALUE;
	const uid = useId().replace(/:/g, '');
	const svgRef = useRef<SVGSVGElement | null>(null);
	const [dragging, setDragging] = useState(false);

	const samples: ElevationSample[] =
		samplesProp && samplesProp.length >= 2
			? samplesProp
			: value.profile?.coordinates && value.profile.coordinates.length >= 2
				? value.profile.coordinates.map(([distance, , elevation]) => ({ distance, elevation }))
				: DEFAULT_ELEVATION_SAMPLES;

	const minDist = samples[0]?.distance ?? 0;
	const maxDist = samples[samples.length - 1]?.distance ?? 10;
	const rawMaxElev = Math.max(...samples.map((s) => s.elevation), 1200);
	const minElev = 0;
	const maxElev = Math.ceil(rawMaxElev / 200) * 200;

	const distToX = (d: number) =>
		PAD_L + ((d - minDist) / Math.max(maxDist - minDist, 0.0001)) * PLOT_W;
	const elevToY = (e: number) =>
		PAD_T + PLOT_H - ((e - minElev) / Math.max(maxElev - minElev, 1)) * PLOT_H;

	const setDistance = useCallback(
		(nextDist: number) => {
			if (disabled) return;
			const clamped = roundTo(clamp(nextDist, minDist, maxDist), 2);
			const nextElev = interpolateElevation(samples, clamped);
			setValue({
				distance: clamped,
				elevation: nextElev,
				profile: samplesToLineStringZ(samples),
			});
		},
		[disabled, maxDist, minDist, samples, setValue],
	);

	const updateFromPointer = useCallback(
		(clientX: number) => {
			if (disabled || !svgRef.current) return;
			const rect = svgRef.current.getBoundingClientRect();
			if (rect.width === 0) return;
			const svgX = ((clientX - rect.left) / rect.width) * VIEW_W;
			const ratio = clamp((svgX - PAD_L) / PLOT_W, 0, 1);
			setDistance(minDist + ratio * (maxDist - minDist));
		},
		[disabled, maxDist, minDist, setDistance],
	);

	const selectedDist = clamp(value.distance, minDist, maxDist);
	const selectedElev = interpolateElevation(samples, selectedDist);
	const markerX = distToX(selectedDist);
	const markerY = elevToY(selectedElev);

	const linePoints = samples.map((s) => `${distToX(s.distance).toFixed(1)},${elevToY(s.elevation).toFixed(1)}`);
	const linePath = linePoints.length > 0 ? `M ${linePoints.join(' L ')}` : '';
	const areaPath =
		samples.length > 0
			? `${linePath} L ${distToX(maxDist).toFixed(1)},${(PAD_T + PLOT_H).toFixed(1)} L ${distToX(minDist).toFixed(1)},${(PAD_T + PLOT_H).toFixed(1)} Z`
			: '';

	const yTicks = [200, 400, 600, 800, 1000, 1200].filter((t) => t <= maxElev);
	const xTickCount = 5;
	const xTicks = Array.from({ length: xTickCount + 1 }, (_, i) =>
		roundTo(minDist + ((maxDist - minDist) * i) / xTickCount, 1),
	);

	// Keep floating callout pill inside horizontal bounds
	const pillX = clamp(markerX, PAD_L + 38, VIEW_W - PAD_R - 38);

	return (
		<div
			id={id}
			data-slot="elevation-profile-field"
			data-unset={controlledValue === null ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'relative w-full overflow-hidden rounded-lg border border-input bg-background p-2 transition-[border-color,box-shadow]',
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
				role="slider"
				tabIndex={disabled ? -1 : 0}
				aria-label={ariaLabel}
				aria-valuemin={minDist}
				aria-valuemax={maxDist}
				aria-valuenow={selectedDist}
				aria-valuetext={`${selectedElev} ${elevationUnit} at ${selectedDist} ${distanceUnit}`}
				onPointerDown={(event) => {
					if (disabled) return;
					event.currentTarget.setPointerCapture?.(event.pointerId);
					setDragging(true);
					updateFromPointer(event.clientX);
				}}
				onPointerMove={(event) => {
					if (!dragging || disabled) return;
					updateFromPointer(event.clientX);
				}}
				onPointerUp={() => setDragging(false)}
				onPointerCancel={() => setDragging(false)}
				onKeyDown={(event) => {
					if (disabled) return;
					const step = event.shiftKey ? 1 : 0.2;
					if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
						event.preventDefault();
						setDistance(selectedDist + step);
					} else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
						event.preventDefault();
						setDistance(selectedDist - step);
					} else if (event.key === 'Home') {
						event.preventDefault();
						setDistance(minDist);
					} else if (event.key === 'End') {
						event.preventDefault();
						setDistance(maxDist);
					}
				}}
				className="block h-auto w-full cursor-ew-resize touch-none select-none outline-none"
			>
				<defs>
					<linearGradient id={`elev-area-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
						<stop offset="0%" stopColor="#22c55e" stopOpacity="0.48" />
						<stop offset="100%" stopColor="#22c55e" stopOpacity="0.06" />
					</linearGradient>
				</defs>

				{/* Horizontal gridlines + Y labels */}
				{yTicks.map((tick) => {
					const y = elevToY(tick);
					return (
						<g key={tick} className="pointer-events-none">
							<line
								x1={PAD_L}
								y1={y}
								x2={VIEW_W - PAD_R}
								y2={y}
								className="stroke-border/80"
								strokeWidth="1"
							/>
							<text
								x={PAD_L - 8}
								y={y + 3.5}
								textAnchor="end"
								className="fill-muted-foreground text-[9.5px] tabular-nums"
							>
								{tick.toLocaleString('en-US')} {elevationUnit}
							</text>
						</g>
					);
				})}

				{/* Axes */}
				<line
					x1={PAD_L}
					y1={PAD_T}
					x2={PAD_L}
					y2={PAD_T + PLOT_H}
					className="pointer-events-none stroke-border"
					strokeWidth="1.2"
				/>
				<line
					x1={PAD_L}
					y1={PAD_T + PLOT_H}
					x2={VIEW_W - PAD_R}
					y2={PAD_T + PLOT_H}
					className="pointer-events-none stroke-border"
					strokeWidth="1.2"
				/>

				{/* X distance labels */}
				{xTicks.map((tick) => (
					<text
						key={tick}
						x={distToX(tick)}
						y={VIEW_H - 7}
						textAnchor="middle"
						className="pointer-events-none fill-muted-foreground text-[9.5px] tabular-nums"
					>
						{tick} {distanceUnit}
					</text>
				))}

				{/* Terrain elevation area + curve */}
				{areaPath ? <path d={areaPath} fill={`url(#elev-area-${uid})`} className="pointer-events-none" /> : null}
				{linePath ? (
					<path
						d={linePath}
						fill="none"
						stroke="#16a34a"
						strokeWidth="2.2"
						strokeLinejoin="round"
						className="pointer-events-none"
					/>
				) : null}

				{/* Scrubbable vertical marker */}
				<line
					data-slot="elevation-marker-line"
					x1={markerX}
					y1={PAD_T + 14}
					x2={markerX}
					y2={PAD_T + PLOT_H}
					className="pointer-events-none stroke-primary"
					strokeWidth="2"
				/>
				<circle
					data-slot="elevation-marker-dot"
					cx={markerX}
					cy={markerY}
					r="5.5"
					className="pointer-events-none fill-background stroke-primary dark:fill-card"
					strokeWidth="2.5"
				/>

				{/* Live altitude callout pill */}
				<g data-slot="elevation-readout" transform={`translate(${pillX.toFixed(1)}, ${PAD_T + 4})`} className="pointer-events-none">
					<rect
						x="-34"
						y="-13"
						width="68"
						height="22"
						rx="6"
						className="fill-background stroke-primary dark:fill-card"
						strokeWidth="1.5"
					/>
					<text
						y="2"
						textAnchor="middle"
						className="fill-primary text-[11px] font-bold tabular-nums"
					>
						{selectedElev.toLocaleString('en-US')} {elevationUnit}
					</text>
				</g>
			</svg>
		</div>
	);
}

export { ElevationProfileField };
