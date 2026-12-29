'use client';

import type * as React from 'react';
import { useCallback, useRef } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import {
	polygonCentroid,
	roundTo,
	toClosedGeoJsonPolygon,
	type FloorPlanValue,
	type FloorPlanZone,
} from './types';

export const DEFAULT_FLOOR_PLAN_ZONES: FloorPlanZone[] = [
	{
		id: 'bedroom',
		label: 'Bedroom',
		area: 12.8,
		unit: 'm²',
		points: [
			[16, 16],
			[164, 16],
			[164, 124],
			[16, 124],
		],
		center: [90, 96],
	},
	{
		id: 'bath',
		label: 'Bath',
		area: 4.6,
		unit: 'm²',
		points: [
			[164, 16],
			[254, 16],
			[254, 96],
			[164, 96],
		],
		center: [209, 58],
	},
	{
		id: 'office',
		label: 'Office',
		area: 10.4,
		unit: 'm²',
		points: [
			[254, 16],
			[384, 16],
			[384, 124],
			[254, 124],
		],
		center: [314, 72],
	},
	{
		id: 'living',
		label: 'Living',
		area: 19.7,
		unit: 'm²',
		points: [
			[16, 124],
			[254, 124],
			[254, 212],
			[16, 212],
		],
		center: [136, 168],
	},
	{
		id: 'kitchen',
		label: 'Kitchen',
		area: 8.9,
		unit: 'm²',
		points: [
			[254, 124],
			[384, 124],
			[384, 212],
			[254, 212],
		],
		center: [314, 166],
	},
];

export const DEFAULT_FLOOR_PLAN_VALUE: FloorPlanValue = {
	zoneId: 'office',
	point: { type: 'Point', coordinates: [314, 52] },
	polygon: toClosedGeoJsonPolygon(DEFAULT_FLOOR_PLAN_ZONES[2].points),
};

export interface FloorPlanFieldProps {
	value?: FloorPlanValue | null;
	defaultValue?: FloorPlanValue | null;
	onChange?: (value: FloorPlanValue) => void;
	zones?: FloorPlanZone[];
	viewBox?: string;
	allowPin?: boolean;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

function pointsToSvg(points: Array<[number, number]>): string {
	return points.map(([x, y]) => `${x},${y}`).join(' ');
}

function FloorPlanField({
	value: controlledValue,
	defaultValue = DEFAULT_FLOOR_PLAN_VALUE,
	onChange,
	zones = DEFAULT_FLOOR_PLAN_ZONES,
	viewBox = '0 0 400 228',
	allowPin = true,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Floor plan zone selector',
}: FloorPlanFieldProps) {
	const [rawValue, setValue] = useControllableState<FloorPlanValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_FLOOR_PLAN_VALUE,
		onChange,
	});
	const isExplicitlyUnset = controlledValue === null;
	const value: FloorPlanValue = isExplicitlyUnset
		? { zoneId: null }
		: (rawValue ?? DEFAULT_FLOOR_PLAN_VALUE);
	const svgRef = useRef<SVGSVGElement | null>(null);

	const isDefaultLayout = zones === DEFAULT_FLOOR_PLAN_ZONES;

	const selectZone = useCallback(
		(zone: FloorPlanZone, pinCoords?: [number, number]) => {
			if (disabled) return;
			const fallbackCenter = zone.center ?? polygonCentroid(zone.points);
			const nextPoint = allowPin
				? {
						type: 'Point' as const,
						coordinates: pinCoords
							? ([roundTo(pinCoords[0], 1), roundTo(pinCoords[1], 1)] as [number, number])
							: ([fallbackCenter[0], Math.max(24, fallbackCenter[1] - 18)] as [number, number]),
					}
				: undefined;
			setValue({
				zoneId: zone.id,
				...(nextPoint ? { point: nextPoint } : {}),
				polygon: toClosedGeoJsonPolygon(zone.points),
			});
		},
		[allowPin, disabled, setValue],
	);

	const handleZoneClick = useCallback(
		(zone: FloorPlanZone, event: React.MouseEvent<SVGPolygonElement>) => {
			if (disabled) return;
			if (allowPin && value.zoneId === zone.id && svgRef.current) {
				const rect = svgRef.current.getBoundingClientRect();
				if (rect.width > 0 && rect.height > 0) {
					const [vbX, vbY, vbW, vbH] = viewBox.split(/[\s,]+/).map(Number);
					const originX = Number.isFinite(vbX) ? vbX : 0;
					const originY = Number.isFinite(vbY) ? vbY : 0;
					const width = Number.isFinite(vbW) && vbW > 0 ? vbW : 400;
					const height = Number.isFinite(vbH) && vbH > 0 ? vbH : 228;
					const x = originX + ((event.clientX - rect.left) / rect.width) * width;
					const y = originY + ((event.clientY - rect.top) / rect.height) * height;
					selectZone(zone, [x, y]);
					return;
				}
			}
			selectZone(zone);
		},
		[allowPin, disabled, selectZone, value.zoneId, viewBox],
	);

	const activeZone = zones.find((z) => z.id === value.zoneId) ?? null;
	const pinCoords =
		allowPin && activeZone
			? (value.point?.coordinates ?? [
					(activeZone.center ?? polygonCentroid(activeZone.points))[0],
					Math.max(24, (activeZone.center ?? polygonCentroid(activeZone.points))[1] - 18),
				])
			: null;

	return (
		<div
			id={id}
			data-slot="floor-plan-field"
			data-unset={isExplicitlyUnset ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'relative w-full overflow-hidden rounded-lg border border-input bg-background p-2 transition-[border-color,box-shadow]',
				'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				'dark:bg-input/32',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={isExplicitlyUnset ? '' : JSON.stringify(value)} /> : null}
			<svg
				ref={svgRef}
				viewBox={viewBox}
				role="group"
				aria-label={ariaLabel}
				className="block h-auto w-full select-none"
			>
				{/* Base interior slab */}
				<rect
					x="16"
					y="16"
					width="368"
					height="196"
					className="fill-muted/35 dark:fill-muted/20"
				/>

				{/* Clickable room/zone polygons */}
				{zones.map((zone) => {
					const isSelected = value.zoneId === zone.id;
					const [cx, cy] = zone.center ?? polygonCentroid(zone.points);
					return (
						<g key={zone.id} data-zone-id={zone.id} data-selected={isSelected ? 'true' : 'false'}>
							<polygon
								points={pointsToSvg(zone.points)}
								role="button"
								tabIndex={disabled ? -1 : 0}
								aria-label={`${zone.label} (${zone.area} ${zone.unit ?? 'm²'})`}
								aria-pressed={isSelected}
								onClick={(event) => handleZoneClick(zone, event)}
								onKeyDown={(event) => {
									if (event.key === 'Enter' || event.key === ' ') {
										event.preventDefault();
										selectZone(zone);
									}
								}}
								className={cn(
									'cursor-pointer outline-none transition-colors',
									isSelected
										? 'fill-primary/18 stroke-primary dark:fill-primary/25'
										: 'fill-background/85 stroke-transparent hover:fill-primary/8 dark:fill-card/70 dark:hover:fill-primary/14',
								)}
								strokeWidth={isSelected ? 2.5 : 1}
							/>

							{/* Subtle architectural furniture glyphs for the default apartment layout */}
							{isDefaultLayout && zone.id === 'bedroom' ? (
								<g className="pointer-events-none stroke-muted-foreground/45" fill="none" strokeWidth="1.1">
									<rect x="50" y="23" width="66" height="54" rx="2" className="fill-background/60 dark:fill-card/50" />
									<rect x="55" y="27" width="24" height="14" rx="1.5" />
									<rect x="86" y="27" width="24" height="14" rx="1.5" />
									<line x1="50" y1="45" x2="116" y2="45" />
									<rect x="31" y="23" width="14" height="14" rx="1.5" />
									<rect x="121" y="23" width="14" height="14" rx="1.5" />
									<rect x="148" y="42" width="10" height="40" rx="1" />
									<circle cx="31" cy="103" r="8" />
								</g>
							) : null}

							{isDefaultLayout && zone.id === 'bath' ? (
								<g className="pointer-events-none stroke-muted-foreground/45" fill="none" strokeWidth="1.1">
									<rect x="171" y="22" width="16" height="22" rx="3" />
									<rect x="220" y="22" width="28" height="28" rx="2" />
									<line x1="220" y1="50" x2="248" y2="22" strokeDasharray="2 2" />
									<rect x="234" y="62" width="14" height="16" rx="2" />
								</g>
							) : null}

							{isDefaultLayout && zone.id === 'office' ? (
								<g className="pointer-events-none stroke-muted-foreground/45" fill="none" strokeWidth="1.1">
									<rect x="357" y="64" width="20" height="44" rx="1.5" />
									<path d="M353 78 C345 78 345 94 353 94" />
									<circle cx="364" cy="34" r="9" />
								</g>
							) : null}

							{isDefaultLayout && zone.id === 'living' ? (
								<g className="pointer-events-none stroke-muted-foreground/45" fill="none" strokeWidth="1.1">
									<rect x="44" y="131" width="66" height="20" rx="2" />
									<rect x="44" y="131" width="20" height="15" rx="1.5" />
									<rect x="67" y="131" width="20" height="15" rx="1.5" />
									<rect x="90" y="131" width="20" height="15" rx="1.5" />
									<circle cx="84" cy="176" r="11" />
									<rect x="30" y="176" width="18" height="18" rx="2" transform="rotate(-14 39 185)" />
									<rect x="180" y="153" width="42" height="26" rx="2" />
									<rect x="187" y="145" width="12" height="6" rx="1" />
									<rect x="203" y="145" width="12" height="6" rx="1" />
									<rect x="187" y="181" width="12" height="6" rx="1" />
									<rect x="203" y="181" width="12" height="6" rx="1" />
								</g>
							) : null}

							{isDefaultLayout && zone.id === 'kitchen' ? (
								<g className="pointer-events-none stroke-muted-foreground/45" fill="none" strokeWidth="1.1">
									<rect x="357" y="144" width="20" height="36" rx="1.5" />
									<circle cx="363" cy="153" r="3" />
									<circle cx="371" cy="153" r="3" />
									<circle cx="363" cy="164" r="3" />
									<circle cx="371" cy="164" r="3" />
									<rect x="328" y="188" width="28" height="16" rx="1.5" />
									<circle cx="342" cy="196" r="2.2" />
								</g>
							) : null}

							{/* Room label + area */}
							<g className="pointer-events-none">
								<text
									x={cx}
									y={cy + (isSelected && pinCoords ? 11 : -2)}
									textAnchor="middle"
									className={cn(
										'text-[11px] font-semibold',
										isSelected ? 'fill-foreground' : 'fill-foreground/90',
									)}
								>
									{zone.label}
								</text>
								<text
									x={cx}
									y={cy + (isSelected && pinCoords ? 24 : 11)}
									textAnchor="middle"
									className="fill-muted-foreground text-[9.5px] font-medium tabular-nums"
								>
									{zone.area} {zone.unit ?? 'm²'}
								</text>
							</g>
						</g>
					);
				})}

				{/* Architectural outer & interior walls */}
				{isDefaultLayout ? (
					<g className="pointer-events-none stroke-foreground/75 dark:stroke-foreground/60" fill="none" strokeLinecap="square">
						{/* Outer perimeter walls with doorway opening at bottom center */}
						<path d="M16 16 H384 V212 H242 M206 212 H16 V16" strokeWidth="5.5" />
						{/* Subtle window breaks */}
						<line x1="62" y1="16" x2="112" y2="16" className="stroke-background dark:stroke-card" strokeWidth="3" />
						<line x1="292" y1="16" x2="342" y2="16" className="stroke-background dark:stroke-card" strokeWidth="3" />
						<line x1="64" y1="212" x2="114" y2="212" className="stroke-background dark:stroke-card" strokeWidth="3" />
						{/* Interior partition walls */}
						<line x1="164" y1="16" x2="164" y2="96" strokeWidth="3.5" />
						<line x1="16" y1="124" x2="164" y2="124" strokeWidth="3.5" />
						<line x1="254" y1="16" x2="254" y2="96" strokeWidth="3.5" />
						<line x1="254" y1="124" x2="384" y2="124" strokeWidth="3.5" />
						<line x1="254" y1="124" x2="254" y2="150" strokeWidth="3.5" />
						<line x1="254" y1="184" x2="254" y2="212" strokeWidth="3.5" />
						{/* Door swing arcs */}
						<path d="M164 96 A26 26 0 0 1 190 122" strokeWidth="1.2" className="stroke-muted-foreground/60" />
						<path d="M254 96 A24 24 0 0 0 278 120" strokeWidth="1.2" className="stroke-muted-foreground/60" />
						<path d="M206 212 A32 32 0 0 1 238 180" strokeWidth="1.2" className="stroke-muted-foreground/60" />
					</g>
				) : (
					<g className="pointer-events-none stroke-foreground/60" fill="none" strokeWidth="2">
						{zones.map((zone) => (
							<polygon key={zone.id} points={pointsToSvg(zone.points)} />
						))}
					</g>
				)}

				{/* Active location pin */}
				{pinCoords ? (
					<g
						data-slot="floor-plan-pin"
						transform={`translate(${pinCoords[0]}, ${pinCoords[1]})`}
						className="pointer-events-none"
					>
						<path
							d="M0 0 C-7 -9 -11 -14 -11 -20 A11 11 0 1 1 11 -20 C11 -14 7 -9 0 0 Z"
							className="fill-primary stroke-background dark:stroke-card"
							strokeWidth="1.5"
						/>
						<circle cx="0" cy="-20" r="4" className="fill-primary-foreground" />
					</g>
				) : null}
			</svg>
		</div>
	);
}

export { FloorPlanField };
