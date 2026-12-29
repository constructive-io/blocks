'use client';

import { useCallback } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { clamp, type Dimensions3DValue, type DimensionUnit } from './types';

export const DEFAULT_DIMENSIONS_3D_VALUE: Dimensions3DValue = {
	length: 40,
	width: 30,
	height: 20,
	unit: 'cm',
};

export interface Dimensions3DFieldProps {
	value?: Dimensions3DValue | null;
	defaultValue?: Dimensions3DValue | null;
	onChange?: (value: Dimensions3DValue) => void;
	unit?: DimensionUnit;
	min?: number;
	max?: number;
	step?: number;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const ISO_COS = Math.cos(Math.PI / 6); // ~0.866
const ISO_SIN = Math.sin(Math.PI / 6); // 0.5

function Dimensions3DField({
	value: controlledValue,
	defaultValue = DEFAULT_DIMENSIONS_3D_VALUE,
	onChange,
	unit: unitProp,
	min = 1,
	max = 999,
	step = 1,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = '3D dimensions',
}: Dimensions3DFieldProps) {
	const [rawValue, setValue] = useControllableState<Dimensions3DValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_DIMENSIONS_3D_VALUE,
		onChange,
	});
	const value = rawValue ?? DEFAULT_DIMENSIONS_3D_VALUE;
	const activeUnit = unitProp ?? value.unit ?? 'cm';

	const updateDim = useCallback(
		(axis: 'length' | 'width' | 'height', nextVal: number) => {
			if (disabled || !Number.isFinite(nextVal)) return;
			setValue({
				...value,
				unit: activeUnit,
				[axis]: Math.round(clamp(nextVal, min, max) * 10) / 10,
			});
		},
		[activeUnit, disabled, max, min, setValue, value],
	);

	// Normalize visual scale so the isometric box stays well-proportioned inside the viewBox
	const maxDim = Math.max(value.length, value.width, value.height, 1);
	const baseScale = 104 / maxDim;
	const L = clamp(value.length * baseScale, 32, 118);
	const W = clamp(value.width * baseScale, 28, 98);
	const H = clamp(value.height * baseScale, 22, 74);

	// Isometric projection with bottom-front vertex at (ox, oy)
	const ox = 188;
	const oy = 148;

	const p = (x: number, y: number, z: number): [number, number] => [
		ox + (x - y) * ISO_COS,
		oy - (x + y) * ISO_SIN - z,
	];

	// 8 corners of box (x = length right-up, y = width left-up, z = height up)
	const b0 = p(0, 0, 0); // front-bottom
	const bL = p(L, 0, 0); // right-bottom
	const bW = p(0, W, 0); // left-bottom
	const t0 = p(0, 0, H); // front-top
	const tL = p(L, 0, H); // right-top
	const tW = p(0, W, H); // left-top
	const tLW = p(L, W, H); // back-top

	const poly = (pts: Array<[number, number]>) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

	// Tape strip across the top face center along length
	const tape1 = p(0, W * 0.43, H);
	const tape2 = p(L, W * 0.43, H);
	const tape3 = p(L, W * 0.57, H);
	const tape4 = p(0, W * 0.57, H);

	// Dimension callout offsets
	const hOffX = bW[0] - 16;
	const wMid: [number, number] = [(bW[0] + b0[0]) / 2 - 12, (bW[1] + b0[1]) / 2 + 18];
	const lMid: [number, number] = [(b0[0] + bL[0]) / 2 + 16, (b0[1] + bL[1]) / 2 + 18];

	const fields: Array<{ key: 'length' | 'width' | 'height'; label: string }> = [
		{ key: 'length', label: 'Length' },
		{ key: 'width', label: 'Width' },
		{ key: 'height', label: 'Height' },
	];

	return (
		<div
			id={id}
			data-slot="dimensions-3d-field"
			data-unset={controlledValue === null ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			aria-label={ariaLabel}
			className={cn(
				'flex w-full flex-col gap-2.5 rounded-lg border border-input bg-background p-3 transition-[border-color,box-shadow]',
				'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				'dark:bg-input/32',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? (
				<input
					type="hidden"
					name={name}
					value={controlledValue === null ? '' : JSON.stringify({ ...value, unit: activeUnit })}
				/>
			) : null}

			{/* Proportional isometric box drawing */}
			<svg viewBox="0 0 360 176" className="block h-auto w-full select-none" aria-hidden="true">
				{/* Top face */}
				<polygon
					data-slot="dimensions-box-top"
					points={poly([t0, tL, tLW, tW])}
					className="fill-muted/55 stroke-foreground/75 dark:fill-muted/40 dark:stroke-foreground/65"
					strokeWidth="1.4"
					strokeLinejoin="round"
				/>
				{/* Left (width) face */}
				<polygon
					data-slot="dimensions-box-left"
					points={poly([bW, b0, t0, tW])}
					className="fill-muted/85 stroke-foreground/75 dark:fill-muted/65 dark:stroke-foreground/65"
					strokeWidth="1.4"
					strokeLinejoin="round"
				/>
				{/* Right (length) face */}
				<polygon
					data-slot="dimensions-box-right"
					points={poly([b0, bL, tL, t0])}
					className="fill-card stroke-foreground/75 dark:fill-card/90 dark:stroke-foreground/65"
					strokeWidth="1.4"
					strokeLinejoin="round"
				/>

				{/* Packing tape strip */}
				<polygon
					points={poly([tape1, tape2, tape3, tape4])}
					className="fill-muted-foreground/20 stroke-foreground/45"
					strokeWidth="1"
				/>

				{/* Height dimension line (left) */}
				<g className="stroke-primary" strokeWidth="1.4">
					<line x1={hOffX} y1={tW[1]} x2={hOffX} y2={bW[1]} />
					<line x1={hOffX - 4} y1={tW[1]} x2={hOffX + 4} y2={tW[1]} />
					<line x1={hOffX - 4} y1={bW[1]} x2={hOffX + 4} y2={bW[1]} />
				</g>
				<text
					x={hOffX - 7}
					y={(tW[1] + bW[1]) / 2 + 4}
					textAnchor="end"
					className="fill-primary text-[11px] font-semibold tabular-nums"
				>
					{value.height} {activeUnit}
				</text>

				{/* Width dimension line (bottom-left) */}
				<g className="stroke-primary" strokeWidth="1.4">
					<line x1={bW[0] - 4} y1={bW[1] + 9} x2={b0[0] - 4} y2={b0[1] + 9} />
					<line x1={bW[0] - 7} y1={bW[1] + 6} x2={bW[0] - 1} y2={bW[1] + 12} />
					<line x1={b0[0] - 7} y1={b0[1] + 6} x2={b0[0] - 1} y2={b0[1] + 12} />
				</g>
				<text
					x={wMid[0]}
					y={wMid[1]}
					textAnchor="end"
					className="fill-primary text-[11px] font-semibold tabular-nums"
				>
					{value.width} {activeUnit}
				</text>

				{/* Length dimension line (bottom-right) */}
				<g className="stroke-primary" strokeWidth="1.4">
					<line x1={b0[0] + 4} y1={b0[1] + 9} x2={bL[0] + 4} y2={bL[1] + 9} />
					<line x1={b0[0] + 1} y1={b0[1] + 12} x2={b0[0] + 7} y2={b0[1] + 6} />
					<line x1={bL[0] + 1} y1={bL[1] + 12} x2={bL[0] + 7} y2={bL[1] + 6} />
				</g>
				<text
					x={lMid[0]}
					y={lMid[1]}
					textAnchor="start"
					className="fill-primary text-[11px] font-semibold tabular-nums"
				>
					{value.length} {activeUnit}
				</text>
			</svg>

			{/* Synchronized length × width × height inputs */}
			<div className="flex items-center gap-1.5">
				{fields.map(({ key, label }, index) => (
					<div key={key} className="flex min-w-0 flex-1 items-center gap-1.5">
						{index > 0 ? (
							<span className="shrink-0 text-xs font-medium text-muted-foreground" aria-hidden="true">
								×
							</span>
						) : null}
						<div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-input bg-background px-2 shadow-2xs dark:bg-card">
							<input
								type="number"
								aria-label={`${label} (${activeUnit})`}
								value={value[key]}
								min={min}
								max={max}
								step={step}
								disabled={disabled}
								onChange={(event) => {
									const parsed = Number(event.target.value);
									if (Number.isFinite(parsed)) updateDim(key, parsed);
								}}
								className="h-8 w-full min-w-0 appearance-none bg-transparent text-xs font-medium text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
							/>
							<span className="pointer-events-none mr-1 shrink-0 text-[11px] text-muted-foreground">
								{activeUnit}
							</span>
							<div className="flex shrink-0 flex-col">
								<button
									type="button"
									tabIndex={-1}
									disabled={disabled}
									aria-label={`Increase ${label}`}
									onClick={() => updateDim(key, value[key] + step)}
									className="flex h-3.5 w-3.5 items-center justify-center text-muted-foreground hover:text-foreground"
								>
									<svg viewBox="0 0 10 6" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
										<path d="M1.5 4.5L5 1.5l3.5 3" />
									</svg>
								</button>
								<button
									type="button"
									tabIndex={-1}
									disabled={disabled}
									aria-label={`Decrease ${label}`}
									onClick={() => updateDim(key, value[key] - step)}
									className="flex h-3.5 w-3.5 items-center justify-center text-muted-foreground hover:text-foreground"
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

export { Dimensions3DField };
