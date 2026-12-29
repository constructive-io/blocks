'use client';

import type * as React from 'react';
import { useCallback, useId, useRef, useState } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { clamp, type LightDirectionValue } from './types';

export const DEFAULT_LIGHT_DIRECTION_VALUE: LightDirectionValue = {
	angle: 132,
	elevation: 66,
};

export interface LightDirectionFieldProps {
	value?: LightDirectionValue | null;
	defaultValue?: LightDirectionValue | null;
	onChange?: (value: LightDirectionValue) => void;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const CX = 180;
const CY = 128;
const ARC_R = 112;
const SPHERE_R = 56;

function LightDirectionField({
	value: controlledValue,
	defaultValue = DEFAULT_LIGHT_DIRECTION_VALUE,
	onChange,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Light direction',
}: LightDirectionFieldProps) {
	const [rawValue, setValue] = useControllableState<LightDirectionValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_LIGHT_DIRECTION_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_LIGHT_DIRECTION_VALUE;
	const uid = useId().replace(/:/g, '');

	const svgRef = useRef<SVGSVGElement | null>(null);
	const [dragging, setDragging] = useState(false);

	const updateFromPointer = useCallback(
		(clientX: number, clientY: number) => {
			if (disabled || !svgRef.current) return;
			const rect = svgRef.current.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) return;
			const x = ((clientX - rect.left) / rect.width) * 360;
			const y = ((clientY - rect.top) / rect.height) * 196;
			const dx = x - CX;
			const dy = CY - y;
			// Angle along the top semicircle: 0° = left horizon, 90° = zenith, 180° = right horizon
			const rad = Math.atan2(Math.max(4, dy), -dx);
			const nextAngle = Math.round(clamp((rad * 180) / Math.PI, 8, 172));
			const nextElevation = Math.round(clamp(Math.sin((nextAngle * Math.PI) / 180) * 90, 5, 90));
			setValue({ angle: nextAngle, elevation: nextElevation });
		},
		[disabled, setValue],
	);

	// Sun position on the semicircular arc
	const angleRad = (clamp(value.angle, 0, 180) * Math.PI) / 180;
	const sunX = CX - Math.cos(angleRad) * ARC_R;
	const sunY = CY - Math.sin(angleRad) * ARC_R;

	// Highlight focal point on the sphere (percentage inside radialGradient)
	const hlX = 50 - Math.cos(angleRad) * 28;
	const hlY = 48 - Math.sin(angleRad) * 28;

	// Cast shadow opposite the light direction
	const shadowOffsetX = Math.cos(angleRad) * 44;
	const shadowRx = 46 + Math.abs(Math.cos(angleRad)) * 24;

	return (
		<div
			id={id}
			data-slot="light-direction-field"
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
				viewBox="0 0 360 196"
				role="slider"
				tabIndex={disabled ? -1 : 0}
				aria-label={ariaLabel}
				aria-valuemin={0}
				aria-valuemax={180}
				aria-valuenow={value.angle}
				aria-valuetext={`${value.angle}° azimuth, ${value.elevation}° elevation`}
				onPointerDown={(event) => {
					if (disabled) return;
					event.currentTarget.setPointerCapture?.(event.pointerId);
					setDragging(true);
					updateFromPointer(event.clientX, event.clientY);
				}}
				onPointerMove={(event) => {
					if (!dragging || disabled) return;
					updateFromPointer(event.clientX, event.clientY);
				}}
				onPointerUp={() => setDragging(false)}
				onPointerCancel={() => setDragging(false)}
				onKeyDown={(event) => {
					if (disabled) return;
					const step = event.shiftKey ? 15 : 5;
					if (event.key === 'ArrowRight') {
						event.preventDefault();
						const nextAngle = clamp(value.angle + step, 8, 172);
						setValue({
							angle: nextAngle,
							elevation: Math.round(clamp(Math.sin((nextAngle * Math.PI) / 180) * 90, 5, 90)),
						});
					} else if (event.key === 'ArrowLeft') {
						event.preventDefault();
						const nextAngle = clamp(value.angle - step, 8, 172);
						setValue({
							angle: nextAngle,
							elevation: Math.round(clamp(Math.sin((nextAngle * Math.PI) / 180) * 90, 5, 90)),
						});
					} else if (event.key === 'ArrowUp') {
						event.preventDefault();
						setValue({ ...value, elevation: clamp(value.elevation + step, 0, 90) });
					} else if (event.key === 'ArrowDown') {
						event.preventDefault();
						setValue({ ...value, elevation: clamp(value.elevation - step, 0, 90) });
					}
				}}
				className="block h-auto w-full cursor-pointer touch-none select-none outline-none"
			>
				<defs>
					<radialGradient id={`sphere-${uid}`} cx={`${hlX.toFixed(1)}%`} cy={`${hlY.toFixed(1)}%`} r="68%">
						<stop offset="0%" stopColor="#ffffff" />
						<stop offset="38%" stopColor="#e2e8f0" />
						<stop offset="76%" stopColor="#94a3b8" />
						<stop offset="100%" stopColor="#64748b" />
					</radialGradient>
					<radialGradient id={`shadow-${uid}`} cx="50%" cy="50%" r="50%">
						<stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
						<stop offset="65%" stopColor="currentColor" stopOpacity="0.1" />
						<stop offset="100%" stopColor="currentColor" stopOpacity="0" />
					</radialGradient>
				</defs>

				{/* Semicircular dashed sun arc */}
				<path
					d={`M ${CX - ARC_R} ${CY} A ${ARC_R} ${ARC_R} 0 0 1 ${CX + ARC_R} ${CY}`}
					fill="none"
					strokeDasharray="4 4"
					strokeWidth="1.5"
					className="stroke-muted-foreground/55"
				/>
				<circle cx={CX - ARC_R} cy={CY} r="3" className="fill-muted-foreground/65" />
				<circle cx={CX + ARC_R} cy={CY} r="3" className="fill-muted-foreground/65" />

				{/* Dynamic cast shadow */}
				<ellipse
					data-slot="light-direction-shadow"
					cx={CX + shadowOffsetX}
					cy={CY + SPHERE_R - 4}
					rx={shadowRx}
					ry="15"
					fill={`url(#shadow-${uid})`}
					className="text-foreground"
				/>

				{/* Dynamically shaded sphere */}
				<circle
					data-slot="light-direction-sphere"
					cx={CX}
					cy={CY - 4}
					r={SPHERE_R}
					fill={`url(#sphere-${uid})`}
					className="stroke-border/60"
					strokeWidth="1"
				/>

				{/* Interactive Sun Handle */}
				<g
					data-slot="light-direction-sun"
					transform={`translate(${sunX.toFixed(1)}, ${sunY.toFixed(1)})`}
					className="cursor-grab active:cursor-grabbing"
				>
					<circle r="19" className="fill-amber-400/20" />
					<circle r="14" className="fill-background stroke-amber-400 dark:fill-card" strokeWidth="2" />
					<circle r="4.5" className="fill-amber-500" />
					{[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
						const r = (deg * Math.PI) / 180;
						return (
							<line
								key={deg}
								x1={(Math.cos(r) * 7).toFixed(1)}
								y1={(Math.sin(r) * 7).toFixed(1)}
								x2={(Math.cos(r) * 9.5).toFixed(1)}
								y2={(Math.sin(r) * 9.5).toFixed(1)}
								strokeWidth="1.6"
								strokeLinecap="round"
								className="stroke-amber-500"
							/>
						);
					})}
				</g>
			</svg>
		</div>
	);
}

export { LightDirectionField };
