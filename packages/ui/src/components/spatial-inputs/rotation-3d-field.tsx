'use client';

import type * as React from 'react';
import { useCallback, useRef } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { clamp, type Rotation3DValue } from './types';

export const DEFAULT_ROTATION_3D_VALUE: Rotation3DValue = {
	x: 25,
	y: -30,
	z: 45,
};

export interface Rotation3DFieldProps {
	value?: Rotation3DValue | null;
	defaultValue?: Rotation3DValue | null;
	onChange?: (value: Rotation3DValue) => void;
	min?: number;
	max?: number;
	step?: number;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

type Vec3 = [number, number, number];

const CUBE_VERTICES: Vec3[] = [
	[-1, -1, -1],
	[1, -1, -1],
	[1, 1, -1],
	[-1, 1, -1],
	[-1, -1, 1],
	[1, -1, 1],
	[1, 1, 1],
	[-1, 1, 1],
];

const CUBE_FACES: Array<{ indices: [number, number, number, number]; normal: Vec3 }> = [
	{ indices: [4, 5, 6, 7], normal: [0, 0, 1] },
	{ indices: [1, 0, 3, 2], normal: [0, 0, -1] },
	{ indices: [0, 4, 7, 3], normal: [-1, 0, 0] },
	{ indices: [5, 1, 2, 6], normal: [1, 0, 0] },
	{ indices: [3, 7, 6, 2], normal: [0, 1, 0] },
	{ indices: [0, 1, 5, 4], normal: [0, -1, 0] },
];

const DEG = Math.PI / 180;

function rotatePoint([x, y, z]: Vec3, rx: number, ry: number, rz: number): Vec3 {
	const cx = Math.cos(rx * DEG);
	const sx = Math.sin(rx * DEG);
	const y1 = y * cx - z * sx;
	const z1 = y * sx + z * cx;

	const cy = Math.cos(ry * DEG);
	const sy = Math.sin(ry * DEG);
	const x2 = x * cy + z1 * sy;
	const z2 = -x * sy + z1 * cy;

	const cz = Math.cos(rz * DEG);
	const sz = Math.sin(rz * DEG);
	const x3 = x2 * cz - y1 * sz;
	const y3 = x2 * sz + y1 * cz;

	return [x3, y3, z2];
}

function project([x, y, z]: Vec3, cx: number, cy: number, scale: number): [number, number] {
	const perspective = 4.6 / (4.6 - z * 0.65);
	return [cx + x * scale * perspective, cy - y * scale * perspective];
}

function buildRingPath(
	axis: 'x' | 'y' | 'z',
	rx: number,
	ry: number,
	rz: number,
	cx: number,
	cy: number,
	radius: number,
): string {
	const steps = 40;
	const pts: string[] = [];
	for (let i = 0; i <= steps; i++) {
		const t = (i / steps) * Math.PI * 2;
		const local: Vec3 =
			axis === 'x'
				? [0, Math.cos(t) * radius, Math.sin(t) * radius]
				: axis === 'y'
					? [Math.cos(t) * radius, 0, Math.sin(t) * radius]
					: [Math.cos(t) * radius, Math.sin(t) * radius, 0];
		const rotated = rotatePoint(local, rx, ry, rz);
		const [px, py] = project(rotated, cx, cy, 34);
		pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`);
	}
	return `${pts.join(' ')} Z`;
}

function Rotation3DField({
	value: controlledValue,
	defaultValue = DEFAULT_ROTATION_3D_VALUE,
	onChange,
	min = -180,
	max = 180,
	step = 5,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = '3D rotation control',
}: Rotation3DFieldProps) {
	const [rawValue, setValue] = useControllableState<Rotation3DValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_ROTATION_3D_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_ROTATION_3D_VALUE;

	const dragRef = useRef<{ startX: number; startY: number; initial: Rotation3DValue } | null>(null);

	const updateAxis = useCallback(
		(axis: keyof Rotation3DValue, nextVal: number) => {
			if (disabled || !Number.isFinite(nextVal)) return;
			setValue({
				...value,
				[axis]: Math.round(clamp(nextVal, min, max)),
			});
		},
		[disabled, max, min, setValue, value],
	);

	const handlePointerDown = useCallback(
		(event: React.PointerEvent<SVGSVGElement>) => {
			if (disabled) return;
			event.currentTarget.setPointerCapture?.(event.pointerId);
			dragRef.current = {
				startX: event.clientX,
				startY: event.clientY,
				initial: { ...value },
			};
		},
		[disabled, value],
	);

	const handlePointerMove = useCallback(
		(event: React.PointerEvent<SVGSVGElement>) => {
			if (!dragRef.current || disabled) return;
			const dx = event.clientX - dragRef.current.startX;
			const dy = event.clientY - dragRef.current.startY;
			const { initial } = dragRef.current;
			if (event.shiftKey) {
				setValue({
					...initial,
					z: Math.round(clamp(initial.z + dx * 0.9, min, max)),
				});
			} else {
				setValue({
					x: Math.round(clamp(initial.x - dy * 0.85, min, max)),
					y: Math.round(clamp(initial.y + dx * 0.85, min, max)),
					z: initial.z,
				});
			}
		},
		[disabled, max, min, setValue],
	);

	const handlePointerUp = useCallback(() => {
		dragRef.current = null;
	}, []);

	const cx = 100;
	const cy = 92;
	const scale = 34;

	const rotatedVerts = CUBE_VERTICES.map((v) => rotatePoint(v, value.x, value.y, value.z));
	const projectedVerts = rotatedVerts.map((v) => project(v, cx, cy, scale));

	const lightDir: Vec3 = [0.35, 0.75, 0.56];
	const visibleFaces = CUBE_FACES.map((face) => {
		const n = rotatePoint(face.normal, value.x, value.y, value.z);
		const avgZ =
			face.indices.reduce((sum, idx) => sum + rotatedVerts[idx][2], 0) / face.indices.length;
		const dot = n[0] * lightDir[0] + n[1] * lightDir[1] + n[2] * lightDir[2];
		return {
			indices: face.indices,
			avgZ,
			visible: n[2] > -0.05,
			shade: clamp((dot + 1) / 2, 0.15, 0.98),
		};
	})
		.filter((f) => f.visible)
		.sort((a, b) => a.avgZ - b.avgZ);

	const xRing = buildRingPath('x', value.x, value.y, value.z, cx, cy, 1.92);
	const yRing = buildRingPath('y', value.x, value.y, value.z, cx, cy, 1.92);
	const zRing = buildRingPath('z', value.x, value.y, value.z, cx, cy, 1.92);

	const axes: Array<{ key: keyof Rotation3DValue; label: string }> = [
		{ key: 'x', label: 'X' },
		{ key: 'y', label: 'Y' },
		{ key: 'z', label: 'Z' },
	];

	return (
		<div
			id={id}
			data-slot="rotation-3d-field"
			data-unset={controlledValue === null ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'flex w-full flex-wrap items-center justify-between gap-4 rounded-lg border border-input bg-background p-3 transition-[border-color,box-shadow]',
				'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				'dark:bg-input/32',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={controlledValue === null ? '' : JSON.stringify(value)} /> : null}

			{/* Interactive 3D cube viewport */}
			<svg
				viewBox="0 0 200 184"
				role="application"
				tabIndex={disabled ? -1 : 0}
				aria-label={`${ariaLabel}: X ${value.x}°, Y ${value.y}°, Z ${value.z}°`}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				onKeyDown={(event) => {
					if (disabled) return;
					if (event.shiftKey && event.key === 'ArrowRight') {
						event.preventDefault();
						updateAxis('z', value.z + step);
					} else if (event.shiftKey && event.key === 'ArrowLeft') {
						event.preventDefault();
						updateAxis('z', value.z - step);
					} else if (event.key === 'ArrowRight') {
						event.preventDefault();
						updateAxis('y', value.y + step);
					} else if (event.key === 'ArrowLeft') {
						event.preventDefault();
						updateAxis('y', value.y - step);
					} else if (event.key === 'ArrowUp') {
						event.preventDefault();
						updateAxis('x', value.x + step);
					} else if (event.key === 'ArrowDown') {
						event.preventDefault();
						updateAxis('x', value.x - step);
					}
				}}
				className="h-44 w-48 shrink-0 cursor-grab touch-none select-none outline-none active:cursor-grabbing"
			>
				{/* Back half of rings */}
				<path d={yRing} fill="none" stroke="#16a34a" strokeWidth="1.8" strokeOpacity="0.85" />
				<path d={xRing} fill="none" stroke="#ef4444" strokeWidth="1.8" strokeOpacity="0.85" />

				{/* Shaded 3D cube faces */}
				<g data-slot="rotation-3d-cube">
					{visibleFaces.map((face, idx) => {
						const pts = face.indices
							.map((i) => `${projectedVerts[i][0].toFixed(1)},${projectedVerts[i][1].toFixed(1)}`)
							.join(' ');
						const lightness = Math.round(52 + face.shade * 42);
						return (
							<polygon
								key={idx}
								points={pts}
								fill={`hsl(215 16% ${lightness}%)`}
								className="stroke-border/80 dark:stroke-border"
								strokeWidth="1"
								strokeLinejoin="round"
							/>
						);
					})}
				</g>

				{/* Front Z axis ring */}
				<path d={zRing} fill="none" className="stroke-primary" strokeWidth="2" />
			</svg>

			{/* Synchronized X / Y / Z degree inputs */}
			<div className="flex min-w-36 flex-1 flex-col gap-2">
				{axes.map(({ key, label }) => (
					<div key={key} className="flex items-center gap-2">
						<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-xs font-semibold text-foreground">
							{label}
						</span>
						<div className="relative flex flex-1 items-center rounded-lg border border-input bg-background px-2.5 shadow-2xs dark:bg-card">
							<input
								type="number"
								aria-label={`${label} rotation degrees`}
								value={value[key]}
								min={min}
								max={max}
								step={1}
								disabled={disabled}
								onChange={(event) => {
									const parsed = Number(event.target.value);
									if (Number.isFinite(parsed)) updateAxis(key, parsed);
								}}
								className="h-8 w-full min-w-0 appearance-none bg-transparent pr-5 text-sm font-medium text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
							/>
							<span className="pointer-events-none mr-1 text-xs text-muted-foreground">°</span>
							<div className="flex flex-col">
								<button
									type="button"
									tabIndex={-1}
									disabled={disabled}
									aria-label={`Increase ${label} rotation`}
									onClick={() => updateAxis(key, value[key] + step)}
									className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
								>
									<svg viewBox="0 0 10 6" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
										<path d="M1.5 4.5L5 1.5l3.5 3" />
									</svg>
								</button>
								<button
									type="button"
									tabIndex={-1}
									disabled={disabled}
									aria-label={`Decrease ${label} rotation`}
									onClick={() => updateAxis(key, value[key] - step)}
									className="flex h-3.5 w-4 items-center justify-center text-muted-foreground hover:text-foreground"
								>
									<svg viewBox="0 0 10 6" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
										<path d="M1.5 1.5L5 4.5l3.5-3" />
									</svg>
								</button>
							</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}

export { Rotation3DField };
