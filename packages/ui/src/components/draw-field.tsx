'use client';

import * as React from 'react';
import { Eraser, Pen, RotateCcw, Trash2 } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type DrawStrokeColor = 'ink' | 'muted' | 'accent' | 'danger' | 'success';
export type DrawTool = 'pen' | 'eraser';

export interface DrawStroke {
	id: string;
	points: Array<[number, number]>;
	path: string;
	color: DrawStrokeColor;
	width: number;
}

export interface DrawValue {
	version: 1;
	viewBox: { width: number; height: number };
	strokes: DrawStroke[];
	backgroundImageUrl?: string;
}

export interface DrawFieldProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	/** Structured SVG JSONB value (`null` when empty). */
	value?: DrawValue | null;
	defaultValue?: DrawValue | null;
	onChange?: (value: DrawValue | null) => void;
	/** Optional background image URL to annotate over. */
	backgroundImageUrl?: string;
	/** Available semantic stroke colors. */
	strokeColors?: readonly DrawStrokeColor[];
	/** Initial stroke width in SVG viewBox units. */
	strokeWidth?: number;
	/** Canvas height in pixels. */
	height?: number;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

const VIEWBOX_WIDTH = 640;
const VIEWBOX_HEIGHT = 320;

const DEFAULT_STROKE_COLORS: readonly DrawStrokeColor[] = ['ink', 'muted', 'accent', 'danger', 'success'];
const STROKE_WIDTH_PRESETS = [
	{ id: 'sm', label: 'Thin', value: 2 },
	{ id: 'md', label: 'Medium', value: 3.5 },
	{ id: 'lg', label: 'Bold', value: 6 },
] as const;

const STROKE_COLOR_META: Record<
	DrawStrokeColor,
	{ label: string; strokeClass: string; swatchClass: string }
> = {
	ink: {
		label: 'Ink',
		strokeClass: 'stroke-foreground',
		swatchClass: 'bg-foreground',
	},
	muted: {
		label: 'Muted',
		strokeClass: 'stroke-muted-foreground',
		swatchClass: 'bg-muted-foreground',
	},
	accent: {
		label: 'Graphite',
		strokeClass: 'stroke-zinc-500 dark:stroke-zinc-400',
		swatchClass: 'bg-zinc-500 dark:bg-zinc-400',
	},
	danger: {
		label: 'Red',
		strokeClass: 'stroke-red-600 dark:stroke-red-400',
		swatchClass: 'bg-red-600 dark:bg-red-400',
	},
	success: {
		label: 'Green',
		strokeClass: 'stroke-emerald-600 dark:stroke-emerald-400',
		swatchClass: 'bg-emerald-600 dark:bg-emerald-400',
	},
};

function roundCoord(n: number): number {
	return Math.round(n * 10) / 10;
}

function pointsToSvgPath(points: ReadonlyArray<[number, number]>): string {
	if (points.length === 0) return '';
	const [first, ...rest] = points;
	if (rest.length === 0) {
		return `M ${first[0]} ${first[1]} L ${roundCoord(first[0] + 0.1)} ${first[1]}`;
	}
	return `M ${first[0]} ${first[1]} ${rest.map(([x, y]) => `L ${x} ${y}`).join(' ')}`;
}

function buildDrawValue(strokes: DrawStroke[], backgroundImageUrl?: string): DrawValue | null {
	if (strokes.length === 0) return null;
	return {
		version: 1,
		viewBox: { width: VIEWBOX_WIDTH, height: VIEWBOX_HEIGHT },
		strokes,
		...(backgroundImageUrl ? { backgroundImageUrl } : {}),
	};
}

function distanceToSegment(
	point: [number, number],
	start: [number, number],
	end: [number, number],
): number {
	const [px, py] = point;
	const [ax, ay] = start;
	const [bx, by] = end;
	const dx = bx - ax;
	const dy = by - ay;
	const lengthSq = dx * dx + dy * dy;
	if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
	const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
	return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distanceToStroke(point: [number, number], stroke: DrawStroke): number {
	const { points } = stroke;
	if (points.length === 0) return Number.POSITIVE_INFINITY;
	if (points.length === 1) {
		return Math.hypot(point[0] - points[0][0], point[1] - points[0][1]);
	}
	let minDist = Number.POSITIVE_INFINITY;
	for (let i = 0; i < points.length - 1; i++) {
		const dist = distanceToSegment(point, points[i], points[i + 1]);
		if (dist < minDist) minDist = dist;
	}
	return minDist;
}

export function DrawField({
	value,
	defaultValue = null,
	onChange,
	backgroundImageUrl,
	strokeColors = DEFAULT_STROKE_COLORS,
	strokeWidth = 3.5,
	height = 220,
	placeholder = 'Draw or annotate here',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: DrawFieldProps) {
	const [drawing, setDrawing] = useControllableState<DrawValue | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const availableColors = strokeColors.length > 0 ? strokeColors : DEFAULT_STROKE_COLORS;
	const [tool, setTool] = React.useState<DrawTool>('pen');
	const [activeColor, setActiveColor] = React.useState<DrawStrokeColor>(availableColors[0]);
	const [activeWidth, setActiveWidth] = React.useState<number>(strokeWidth);
	const [draftStroke, setDraftStroke] = React.useState<DrawStroke | null>(null);

	const svgRef = React.useRef<SVGSVGElement | null>(null);
	const isPointerDownRef = React.useRef(false);
	const strokeCounterRef = React.useRef(0);

	const strokes = drawing?.strokes ?? [];
	const resolvedBg = backgroundImageUrl ?? drawing?.backgroundImageUrl;
	const locked = disabled || readOnly;

	const getSvgPoint = (event: React.PointerEvent<SVGSVGElement>): [number, number] => {
		const svg = svgRef.current;
		if (!svg) return [0, 0];
		const rect = svg.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return [0, 0];
		const x = roundCoord(((event.clientX - rect.left) / rect.width) * VIEWBOX_WIDTH);
		const y = roundCoord(((event.clientY - rect.top) / rect.height) * VIEWBOX_HEIGHT);
		return [
			Math.max(0, Math.min(VIEWBOX_WIDTH, x)),
			Math.max(0, Math.min(VIEWBOX_HEIGHT, y)),
		];
	};

	const eraseNearPoint = (pt: [number, number]) => {
		if (strokes.length === 0) return;
		const hitRadius = Math.max(14, activeWidth * 3);
		const remaining = strokes.filter((s) => distanceToStroke(pt, s) > hitRadius);
		if (remaining.length !== strokes.length) {
			setDrawing(buildDrawValue(remaining, resolvedBg));
		}
	};

	const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
		if (locked) return;
		event.preventDefault();
		event.currentTarget.setPointerCapture?.(event.pointerId);
		isPointerDownRef.current = true;
		const pt = getSvgPoint(event);

		if (tool === 'eraser') {
			eraseNearPoint(pt);
			return;
		}

		strokeCounterRef.current += 1;
		const nextDraft: DrawStroke = {
			id: `stroke-${Date.now()}-${strokeCounterRef.current}`,
			points: [pt],
			path: pointsToSvgPath([pt]),
			color: activeColor,
			width: activeWidth,
		};
		setDraftStroke(nextDraft);
	};

	const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
		if (locked || !isPointerDownRef.current) return;
		const pt = getSvgPoint(event);

		if (tool === 'eraser') {
			eraseNearPoint(pt);
			return;
		}

		setDraftStroke((prev) => {
			if (!prev) return prev;
			const last = prev.points[prev.points.length - 1];
			if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 1.2) {
				return prev;
			}
			const nextPoints: Array<[number, number]> = [...prev.points, pt];
			return {
				...prev,
				points: nextPoints,
				path: pointsToSvgPath(nextPoints),
			};
		});
	};

	const finishStroke = () => {
		if (!isPointerDownRef.current) return;
		isPointerDownRef.current = false;
		if (draftStroke) {
			const nextStrokes = [...strokes, draftStroke];
			setDraftStroke(null);
			setDrawing(buildDrawValue(nextStrokes, resolvedBg));
		}
	};

	const handleUndo = () => {
		if (locked || strokes.length === 0) return;
		const nextStrokes = strokes.slice(0, -1);
		setDrawing(buildDrawValue(nextStrokes, resolvedBg));
	};

	const handleClear = () => {
		if (locked || (strokes.length === 0 && !draftStroke)) return;
		setDraftStroke(null);
		setDrawing(null);
	};

	const renderedStrokes = draftStroke ? [...strokes, draftStroke] : strokes;
	const hasStrokes = renderedStrokes.length > 0;

	return (
		<div
			data-slot="draw-field"
			data-tool={tool}
			data-disabled={disabled ? '' : undefined}
			aria-invalid={invalid || undefined}
			className={cn(
				'w-full overflow-hidden rounded-lg border border-border bg-background dark:bg-card/40',
				invalid && 'border-destructive/80',
				disabled && 'opacity-64',
				className,
			)}
			{...props}
		>
			{/* Toolbar */}
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-2.5 py-2 dark:bg-muted/15">
				<div className="flex flex-wrap items-center gap-1.5">
					{/* Pen / Eraser */}
					<div
						role="group"
						aria-label="Drawing tool"
						className="inline-flex items-center rounded-md border border-border bg-background p-0.5 dark:bg-card/60"
					>
						<button
							type="button"
							aria-label="Pen"
							aria-pressed={tool === 'pen'}
							disabled={locked}
							onClick={() => setTool('pen')}
							className={cn(
								'inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition-colors',
								tool === 'pen'
									? 'bg-foreground text-background'
									: 'text-muted-foreground hover:text-foreground',
								locked && 'cursor-not-allowed',
							)}
						>
							<Pen aria-hidden="true" className="size-3.5" />
							<span>Pen</span>
						</button>
						<button
							type="button"
							aria-label="Eraser"
							aria-pressed={tool === 'eraser'}
							disabled={locked}
							onClick={() => setTool('eraser')}
							className={cn(
								'inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-medium transition-colors',
								tool === 'eraser'
									? 'bg-foreground text-background'
									: 'text-muted-foreground hover:text-foreground',
								locked && 'cursor-not-allowed',
							)}
						>
							<Eraser aria-hidden="true" className="size-3.5" />
							<span>Eraser</span>
						</button>
					</div>

					{/* Semantic stroke colors */}
					<div role="group" aria-label="Stroke color" className="flex items-center gap-1 px-1">
						{availableColors.map((colorId) => {
							const meta = STROKE_COLOR_META[colorId];
							const isSelected = activeColor === colorId && tool === 'pen';
							return (
								<button
									key={colorId}
									type="button"
									aria-label={`${meta.label} stroke`}
									aria-pressed={isSelected}
									disabled={locked}
									onClick={() => {
										setActiveColor(colorId);
										setTool('pen');
									}}
									className={cn(
										'inline-flex size-6 items-center justify-center rounded-full border transition-all',
										isSelected
											? 'border-foreground ring-2 ring-ring/40'
											: 'border-border hover:border-foreground/50',
										locked && 'cursor-not-allowed',
									)}
								>
									<span className={cn('size-3 rounded-full', meta.swatchClass)} />
								</button>
							);
						})}
					</div>

					{/* Stroke width presets */}
					<div role="group" aria-label="Stroke width" className="hidden items-center gap-0.5 sm:flex">
						{STROKE_WIDTH_PRESETS.map((preset) => {
							const isSelected = activeWidth === preset.value;
							return (
								<button
									key={preset.id}
									type="button"
									aria-label={`${preset.label} stroke`}
									aria-pressed={isSelected}
									disabled={locked}
									onClick={() => {
										setActiveWidth(preset.value);
										setTool('pen');
									}}
									className={cn(
										'inline-flex size-7 items-center justify-center rounded-md border text-xs transition-colors',
										isSelected
											? 'border-foreground bg-foreground/10 text-foreground'
											: 'border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground',
										locked && 'cursor-not-allowed',
									)}
								>
									<span
										className="rounded-full bg-current"
										style={{
											width: `${Math.min(10, preset.value * 2)}px`,
											height: `${Math.min(10, preset.value * 2)}px`,
										}}
									/>
								</button>
							);
						})}
					</div>
				</div>

				{/* Undo / Clear */}
				<div className="flex items-center gap-1">
					<button
						type="button"
						aria-label="Undo stroke"
						disabled={locked || strokes.length === 0}
						onClick={handleUndo}
						className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-45 dark:bg-card/60"
					>
						<RotateCcw aria-hidden="true" className="size-3.5" />
						<span className="hidden sm:inline">Undo</span>
					</button>
					<button
						type="button"
						aria-label="Clear drawing"
						disabled={locked || !hasStrokes}
						onClick={handleClear}
						className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-45 dark:bg-card/60"
					>
						<Trash2 aria-hidden="true" className="size-3.5" />
						<span className="hidden sm:inline">Clear</span>
					</button>
				</div>
			</div>

			{/* Drawing Canvas */}
			<div
				className="relative w-full select-none bg-muted/15 dark:bg-background/40"
				style={{ height: `${height}px` }}
			>
				<svg
					ref={svgRef}
					viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
					preserveAspectRatio="none"
					role="img"
					aria-label={placeholder}
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={finishStroke}
					onPointerCancel={finishStroke}
					onPointerLeave={finishStroke}
					className={cn(
						'h-full w-full touch-none',
						locked ? 'cursor-default' : tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair',
					)}
				>
					{resolvedBg && (
						<image
							href={resolvedBg}
							x={0}
							y={0}
							width={VIEWBOX_WIDTH}
							height={VIEWBOX_HEIGHT}
							preserveAspectRatio="xMidYMid meet"
						/>
					)}
					{renderedStrokes.map((stroke) => {
						const meta = STROKE_COLOR_META[stroke.color] ?? STROKE_COLOR_META.ink;
						return (
							<path
								key={stroke.id}
								d={stroke.path}
								fill="none"
								strokeWidth={stroke.width}
								strokeLinecap="round"
								strokeLinejoin="round"
								className={meta.strokeClass}
							/>
						);
					})}
				</svg>

				{!hasStrokes && !resolvedBg && (
					<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
						<span className="text-sm text-muted-foreground/80">{placeholder}</span>
					</div>
				)}
			</div>
		</div>
	);
}
