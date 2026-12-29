'use client';

import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface TimeZoneWindow {
	id: string;
	label: string;
	abbreviation: string;
	/** Start hour on the shared timeline (0–24). */
	startHour: number;
	/** End hour on the shared timeline (0–24). */
	endHour: number;
}

export interface TimeZoneOverlapProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: TimeZoneWindow[];
	defaultValue?: TimeZoneWindow[];
	onChange?: (value: TimeZoneWindow[]) => void;
	/** Leftmost visible hour (default: 6). */
	minHour?: number;
	/** Rightmost visible hour (default: 21). */
	maxHour?: number;
	/** Snap step in hours (default: 0.5). */
	step?: number;
	disabled?: boolean;
}

const DEFAULT_ZONES: TimeZoneWindow[] = [];

function formatHourLabel(hour: number): string {
	const whole = Math.floor(hour) % 24;
	const mins = Math.round((hour - Math.floor(hour)) * 60);
	const period = whole >= 12 ? 'PM' : 'AM';
	const h12 = whole % 12 === 0 ? 12 : whole % 12;
	return mins === 0 ? `${h12} ${period}` : `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function computeTimeZoneOverlap(zones: readonly TimeZoneWindow[]): { startHour: number; endHour: number } | null {
	if (zones.length === 0) return null;
	const startHour = Math.max(...zones.map((z) => z.startHour));
	const endHour = Math.min(...zones.map((z) => z.endHour));
	return endHour > startHour ? { startHour, endHour } : null;
}

export function TimeZoneOverlap({
	value,
	defaultValue = DEFAULT_ZONES,
	onChange,
	minHour = 6,
	maxHour = 21,
	step = 0.5,
	disabled = false,
	className,
	...props
}: TimeZoneOverlapProps) {
	const [zones, setZones] = useControllableState<TimeZoneWindow[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const span = Math.max(1, maxHour - minHour);
	const toPercent = (hour: number) => Math.max(0, Math.min(100, ((hour - minHour) / span) * 100));

	const ticks = React.useMemo(() => {
		const list: number[] = [];
		const tickStep = span <= 12 ? 2 : 3;
		for (let h = minHour; h <= maxHour; h += tickStep) {
			list.push(h);
		}
		return list;
	}, [minHour, maxHour, span]);

	const overlap = React.useMemo(() => computeTimeZoneOverlap(zones), [zones]);

	const updateZoneEdge = React.useCallback(
		(zoneId: string, edge: 'startHour' | 'endHour', nextHour: number) => {
			const snapped = Math.round(nextHour / step) * step;
			setZones(
				zones.map((zone) => {
					if (zone.id !== zoneId) return zone;
					if (edge === 'startHour') {
						const clamped = Math.max(minHour, Math.min(zone.endHour - step, snapped));
						return { ...zone, startHour: clamped };
					}
					const clamped = Math.min(maxHour, Math.max(zone.startHour + step, snapped));
					return { ...zone, endHour: clamped };
				}),
			);
		},
		[zones, setZones, minHour, maxHour, step],
	);

	const startDrag = (
		event: React.PointerEvent<HTMLButtonElement>,
		trackEl: HTMLDivElement | null,
		zoneId: string,
		edge: 'startHour' | 'endHour',
	) => {
		if (disabled || !trackEl) return;
		event.preventDefault();
		const target = event.currentTarget;
		target.setPointerCapture?.(event.pointerId);

		const handleMove = (moveEvent: PointerEvent) => {
			const rect = trackEl.getBoundingClientRect();
			if (rect.width <= 0) return;
			const ratio = Math.max(0, Math.min(1, (moveEvent.clientX - rect.left) / rect.width));
			updateZoneEdge(zoneId, edge, minHour + ratio * span);
		};

		const handleUp = () => {
			window.removeEventListener('pointermove', handleMove);
			window.removeEventListener('pointerup', handleUp);
			window.removeEventListener('pointercancel', handleUp);
		};

		window.addEventListener('pointermove', handleMove);
		window.addEventListener('pointerup', handleUp);
		window.addEventListener('pointercancel', handleUp);
	};

	const trackRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

	return (
		<div
			data-slot="time-zone-overlap"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2.5', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="flex items-center gap-3">
				<div className="w-14 shrink-0" />
				<div className="relative h-5 flex-1">
					{ticks.map((tick) => (
						<span
							key={tick}
							style={{ left: `${toPercent(tick)}%` }}
							className="absolute -translate-x-1/2 text-[0.6875rem] font-medium whitespace-nowrap text-muted-foreground tabular-nums"
						>
							{formatHourLabel(tick)}
						</span>
					))}
				</div>
			</div>

			<div className="relative flex flex-col gap-2">
				{overlap && (
					<div className="pointer-events-none absolute inset-y-0 start-[4.25rem] end-0">
						<div
							data-slot="time-zone-overlap-band"
							style={{
								left: `${toPercent(overlap.startHour)}%`,
								width: `${toPercent(overlap.endHour) - toPercent(overlap.startHour)}%`,
							}}
							className="absolute inset-y-0 rounded-md border-x border-primary/35 bg-primary/12"
						/>
					</div>
				)}

				{zones.map((zone) => {
					const leftPct = toPercent(zone.startHour);
					const rightPct = toPercent(zone.endHour);
					return (
						<div key={zone.id} className="relative flex items-center gap-3">
							<div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-muted/60 px-2 py-1.5 leading-tight">
								<span className="text-xs font-semibold text-foreground">{zone.label}</span>
								<span className="text-[0.6875rem] text-muted-foreground">{zone.abbreviation}</span>
							</div>

							<div
								ref={(el) => {
									trackRefs.current[zone.id] = el;
								}}
								className="relative flex h-10 flex-1 items-center"
							>
								{ticks.map((tick) => (
									<span
										key={tick}
										aria-hidden="true"
										style={{ left: `${toPercent(tick)}%` }}
										className="pointer-events-none absolute inset-y-0 w-px bg-border/60"
									/>
								))}
								<div className="relative h-2 w-full rounded-full bg-muted">
									<div
										style={{ left: `${leftPct}%`, width: `${Math.max(0, rightPct - leftPct)}%` }}
										className="absolute inset-y-0 rounded-full bg-primary"
									/>
									<button
										type="button"
										role="slider"
										aria-label={`${zone.label} start time`}
										aria-valuemin={minHour}
										aria-valuemax={zone.endHour - step}
										aria-valuenow={zone.startHour}
										aria-valuetext={formatHourLabel(zone.startHour)}
										disabled={disabled}
										style={{ left: `${leftPct}%` }}
										onPointerDown={(event) => startDrag(event, trackRefs.current[zone.id], zone.id, 'startHour')}
										onKeyDown={(event) => {
											if (event.key === 'ArrowLeft') {
												event.preventDefault();
												updateZoneEdge(zone.id, 'startHour', zone.startHour - step);
											} else if (event.key === 'ArrowRight') {
												event.preventDefault();
												updateZoneEdge(zone.id, 'startHour', zone.startHour + step);
											}
										}}
										className={cn(
											'absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background shadow-xs outline-none transition-transform',
											'cursor-ew-resize hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none',
										)}
									/>
									<button
										type="button"
										role="slider"
										aria-label={`${zone.label} end time`}
										aria-valuemin={zone.startHour + step}
										aria-valuemax={maxHour}
										aria-valuenow={zone.endHour}
										aria-valuetext={formatHourLabel(zone.endHour)}
										disabled={disabled}
										style={{ left: `${rightPct}%` }}
										onPointerDown={(event) => startDrag(event, trackRefs.current[zone.id], zone.id, 'endHour')}
										onKeyDown={(event) => {
											if (event.key === 'ArrowLeft') {
												event.preventDefault();
												updateZoneEdge(zone.id, 'endHour', zone.endHour - step);
											} else if (event.key === 'ArrowRight') {
												event.preventDefault();
												updateZoneEdge(zone.id, 'endHour', zone.endHour + step);
											}
										}}
										className={cn(
											'absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background shadow-xs outline-none transition-transform',
											'cursor-ew-resize hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none',
										)}
									/>
								</div>
							</div>
						</div>
					);
				})}
			</div>

			<div className="flex items-center justify-center gap-2 pt-0.5">
				{overlap ? (
					<>
						<span className="inline-flex items-center rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
							{formatHourLabel(overlap.startHour)}
						</span>
						<span className="inline-flex items-center rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
							{formatHourLabel(overlap.endHour)}
						</span>
					</>
				) : (
					<span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
						No overlapping hours
					</span>
				)}
			</div>
		</div>
	);
}
