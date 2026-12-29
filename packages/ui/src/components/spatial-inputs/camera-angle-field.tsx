'use client';

import type * as React from 'react';
import { useCallback, useId, useRef, useState } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { clamp, type CameraAngleValue } from './types';

export const DEFAULT_CAMERA_ANGLE_VALUE: CameraAngleValue = {
	fov: 65,
	heading: 0,
};

export interface CameraAngleFieldProps {
	value?: CameraAngleValue | null;
	defaultValue?: CameraAngleValue | null;
	onChange?: (value: CameraAngleValue) => void;
	minFov?: number;
	maxFov?: number;
	allowHeading?: boolean;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const ORIGIN_X = 76;
const ORIGIN_Y = 104;
const CONE_R = 216;
const DEG = Math.PI / 180;
const HANDLE_OFFSET_RATIO = 0.42;

function normalizeAngleDelta(deg: number): number {
	return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function CameraAngleField({
	value: controlledValue,
	defaultValue = DEFAULT_CAMERA_ANGLE_VALUE,
	onChange,
	minFov = 15,
	maxFov = 140,
	allowHeading = false,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Camera field of view angle',
}: CameraAngleFieldProps) {
	const [rawValue, setValue] = useControllableState<CameraAngleValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_CAMERA_ANGLE_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_CAMERA_ANGLE_VALUE;
	const uid = useId().replace(/:/g, '');
	const svgRef = useRef<SVGSVGElement | null>(null);
	const [dragging, setDragging] = useState(false);

	const fov = clamp(value.fov, minFov, maxFov);
	const heading = value.heading ?? 0;

	const updateFromPointer = useCallback(
		(clientX: number, clientY: number, shiftKey: boolean) => {
			if (disabled || !svgRef.current) return;
			const rect = svgRef.current.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) return;
			const x = ((clientX - rect.left) / rect.width) * 360;
			const y = ((clientY - rect.top) / rect.height) * 208;
			const dx = x - ORIGIN_X;
			const dy = y - ORIGIN_Y;

			if (allowHeading && shiftKey) {
				const nextHeading = Math.round(((Math.atan2(dy, dx) / DEG) + 360) % 360);
				setValue({ fov, heading: nextHeading });
				return;
			}

			const pointerDeg = Math.atan2(dy, dx) / DEG;
			const relAngle = Math.abs(normalizeAngleDelta(pointerDeg - heading));
			const nextFov = Math.round(clamp((relAngle * 2) / HANDLE_OFFSET_RATIO, minFov, maxFov));
			setValue({ fov: nextFov, ...(value.heading !== undefined ? { heading } : {}) });
		},
		[allowHeading, disabled, fov, heading, maxFov, minFov, setValue, value.heading],
	);

	const halfRad = (fov / 2) * DEG;
	const headRad = heading * DEG;
	const startRad = headRad - halfRad;
	const endRad = headRad + halfRad;

	const x1 = ORIGIN_X + Math.cos(startRad) * CONE_R;
	const y1 = ORIGIN_Y + Math.sin(startRad) * CONE_R;
	const x2 = ORIGIN_X + Math.cos(endRad) * CONE_R;
	const y2 = ORIGIN_Y + Math.sin(endRad) * CONE_R;

	// Draggable handle on the upper-middle portion of the outer arc
	const handleRad = headRad - halfRad * HANDLE_OFFSET_RATIO;
	const handleX = ORIGIN_X + Math.cos(handleRad) * CONE_R;
	const handleY = ORIGIN_Y + Math.sin(handleRad) * CONE_R;

	const largeArc = fov > 180 ? 1 : 0;
	const conePath = `M ${ORIGIN_X} ${ORIGIN_Y} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${CONE_R} ${CONE_R} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
	const arcPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${CONE_R} ${CONE_R} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;

	const badgeX = ORIGIN_X + Math.cos(headRad) * (CONE_R * 0.54);
	const badgeY = ORIGIN_Y + Math.sin(headRad) * (CONE_R * 0.54);

	return (
		<div
			id={id}
			data-slot="camera-angle-field"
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
				viewBox="0 0 360 208"
				role="slider"
				tabIndex={disabled ? -1 : 0}
				aria-label={ariaLabel}
				aria-valuemin={minFov}
				aria-valuemax={maxFov}
				aria-valuenow={fov}
				aria-valuetext={`${fov}° field of view`}
				onPointerDown={(event) => {
					if (disabled) return;
					event.currentTarget.setPointerCapture?.(event.pointerId);
					setDragging(true);
					updateFromPointer(event.clientX, event.clientY, event.shiftKey);
				}}
				onPointerMove={(event) => {
					if (!dragging || disabled) return;
					updateFromPointer(event.clientX, event.clientY, event.shiftKey);
				}}
				onPointerUp={() => setDragging(false)}
				onPointerCancel={() => setDragging(false)}
				onKeyDown={(event) => {
					if (disabled) return;
					const step = event.shiftKey ? 10 : 5;
					if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
						event.preventDefault();
						setValue({ ...value, fov: clamp(fov + step, minFov, maxFov) });
					} else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
						event.preventDefault();
						setValue({ ...value, fov: clamp(fov - step, minFov, maxFov) });
					}
				}}
				className="block h-auto w-full cursor-pointer touch-none select-none outline-none"
			>
				<defs>
					<linearGradient id={`fov-grad-${uid}`} x1="0%" y1="50%" x2="100%" y2="50%">
						<stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
						<stop offset="100%" stopColor="var(--primary)" stopOpacity="0.06" />
					</linearGradient>
					<clipPath id={`fov-clip-${uid}`}>
						<path d={conePath} />
					</clipPath>
				</defs>

				{/* Subtle isometric scene clipped inside the FOV cone */}
				<g clipPath={`url(#fov-clip-${uid})`} className="pointer-events-none">
					{/* Subtle roads */}
					<path d="M120 120 L270 190" strokeWidth="14" className="stroke-muted/80 dark:stroke-muted/40" />
					<path d="M165 65 L285 125" strokeWidth="10" className="stroke-muted/70 dark:stroke-muted/35" />
					{/* Stylized isometric blocks */}
					<polygon points="154,84 180,72 204,84 178,96" className="fill-background/80 stroke-border dark:fill-card/80" />
					<polygon points="154,84 178,96 178,118 154,106" className="fill-muted/90 stroke-border dark:fill-muted/60" />
					<polygon points="178,96 204,84 204,106 178,118" className="fill-muted/60 stroke-border dark:fill-muted/40" />

					<polygon points="212,132 242,118 270,132 240,146" className="fill-background/85 stroke-border dark:fill-card/85" />
					<polygon points="212,132 240,146 240,174 212,160" className="fill-muted/90 stroke-border dark:fill-muted/60" />
					<polygon points="240,146 270,132 270,160 240,174" className="fill-muted/60 stroke-border dark:fill-muted/40" />

					{/* Trees */}
					<circle cx="198" cy="54" r="9" className="fill-emerald-500/45" />
					<circle cx="242" cy="84" r="10" className="fill-emerald-500/45" />
					<circle cx="152" cy="108" r="8" className="fill-emerald-500/40" />
					<circle cx="196" cy="148" r="8" className="fill-emerald-500/40" />
				</g>

				{/* FOV cone fill and edge rays */}
				<path d={conePath} fill={`url(#fov-grad-${uid})`} className="pointer-events-none" />
				<line x1={ORIGIN_X} y1={ORIGIN_Y} x2={x1} y2={y1} className="pointer-events-none stroke-primary" strokeWidth="1.6" />
				<line x1={ORIGIN_X} y1={ORIGIN_Y} x2={x2} y2={y2} className="pointer-events-none stroke-primary" strokeWidth="1.6" />

				{/* Outer dashed arc */}
				<path
					d={arcPath}
					fill="none"
					strokeDasharray="5 4"
					strokeWidth="1.6"
					className="pointer-events-none stroke-primary/80"
				/>

				{/* Draggable FOV arc handle */}
				<circle
					data-slot="camera-angle-handle"
					cx={handleX}
					cy={handleY}
					r="7"
					className="cursor-grab fill-background stroke-primary active:cursor-grabbing dark:fill-card"
					strokeWidth="2.5"
				/>

				{/* Live FOV degree pill */}
				<g
					data-slot="camera-angle-readout"
					transform={`translate(${badgeX.toFixed(1)}, ${badgeY.toFixed(1)})`}
					className="pointer-events-none"
				>
					<rect
						x="-26"
						y="-13"
						width="52"
						height="26"
						rx="7"
						className="fill-background/95 stroke-primary/40 dark:fill-card/95"
						strokeWidth="1.4"
					/>
					<text
						y="4.5"
						textAnchor="middle"
						className="fill-primary text-[13px] font-bold tabular-nums"
					>
						{fov}°
					</text>
				</g>

				{/* Stylized camera icon at vertex */}
				<g transform={`translate(${ORIGIN_X - 42}, ${ORIGIN_Y - 14})`} className="pointer-events-none">
					<rect x="6" y="0" width="12" height="5" rx="1.5" className="fill-muted-foreground/80" />
					<rect
						x="0"
						y="4"
						width="34"
						height="23"
						rx="5"
						className="fill-muted-foreground/90 stroke-foreground/40 dark:fill-muted-foreground/75"
						strokeWidth="1.2"
					/>
					<circle cx="17" cy="15.5" r="7.5" className="fill-background/85 stroke-foreground/50 dark:fill-card" strokeWidth="1.5" />
					<circle cx="17" cy="15.5" r="4" className="fill-primary/70" />
				</g>
			</svg>
		</div>
	);
}

export { CameraAngleField };
