'use client';

import { useCallback, useRef } from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import type { AnchorPointValue } from './types';

export const ANCHOR_POINTS: readonly AnchorPointValue[] = [
	'top-left',
	'top-center',
	'top-right',
	'middle-left',
	'center',
	'middle-right',
	'bottom-left',
	'bottom-center',
	'bottom-right',
] as const;

export const DEFAULT_ANCHOR_POINT_VALUE: AnchorPointValue = 'top-right';

export interface AnchorPointFieldProps {
	value?: AnchorPointValue | null;
	defaultValue?: AnchorPointValue | null;
	onChange?: (value: AnchorPointValue) => void;
	disabled?: boolean;
	className?: string;
	id?: string;
	name?: string;
	'aria-label'?: string;
}

const ANCHOR_LABELS: Record<AnchorPointValue, string> = {
	'top-left': 'Top left',
	'top-center': 'Top center',
	'top-right': 'Top right',
	'middle-left': 'Middle left',
	center: 'Center',
	'middle-right': 'Middle right',
	'bottom-left': 'Bottom left',
	'bottom-center': 'Bottom center',
	'bottom-right': 'Bottom right',
};

const COL_X = [60, 180, 300] as const;
const ROW_Y = [40, 96, 152] as const;

function AnchorPointField({
	value: controlledValue,
	defaultValue = DEFAULT_ANCHOR_POINT_VALUE,
	onChange,
	disabled = false,
	className,
	id,
	name,
	'aria-label': ariaLabel = 'Anchor point alignment',
}: AnchorPointFieldProps) {
	const [rawValue, setValue] = useControllableState<AnchorPointValue>({
		prop: controlledValue ?? undefined,
		defaultProp: defaultValue ?? DEFAULT_ANCHOR_POINT_VALUE,
		onChange,
	});
	const isExplicitlyUnset = controlledValue === null;
	const value: AnchorPointValue | null = isExplicitlyUnset
		? null
		: (rawValue ?? DEFAULT_ANCHOR_POINT_VALUE);
	const activeIndex = value ? ANCHOR_POINTS.indexOf(value) : -1;
	const activeRow = activeIndex >= 0 ? Math.floor(activeIndex / 3) : 0;
	const activeCol = activeIndex >= 0 ? activeIndex % 3 : 0;

	const nodeRefs = useRef<Partial<Record<AnchorPointValue, SVGGElement | null>>>({});

	const selectByGrid = useCallback(
		(row: number, col: number, moveFocus = false) => {
			if (disabled) return;
			const r = Math.min(2, Math.max(0, row));
			const c = Math.min(2, Math.max(0, col));
			const nextPoint = ANCHOR_POINTS[r * 3 + c];
			setValue(nextPoint);
			if (moveFocus) {
				nodeRefs.current[nextPoint]?.focus();
			}
		},
		[disabled, setValue],
	);

	// Position the live preview square tucked cleanly next to the active anchor
	const ax = COL_X[activeCol];
	const ay = ROW_Y[activeRow];
	const boxOffsetX = activeCol === 2 ? -42 : activeCol === 0 ? 18 : 18;
	const boxOffsetY = activeRow === 2 ? -36 : 12;
	const boxX = ax + boxOffsetX;
	const boxY = ay + boxOffsetY;

	return (
		<div
			id={id}
			data-slot="anchor-point-field"
			data-unset={isExplicitlyUnset ? 'true' : undefined}
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'relative flex w-full flex-col items-center gap-2 rounded-lg border border-input bg-background p-3 transition-[border-color,box-shadow]',
				'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				'dark:bg-input/32',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={value ?? ''} /> : null}

			<div
				role="radiogroup"
				aria-label={ariaLabel}
				className="relative w-full max-w-[22rem]"
			>
				<svg viewBox="0 0 360 192" className="block h-auto w-full select-none">
					{/* Inner alignment frame */}
					<rect
						x="24"
						y="10"
						width="312"
						height="172"
						rx="10"
						className="fill-muted/20 stroke-border dark:fill-card/50"
						strokeWidth="1.5"
					/>

					{/* Dashed alignment guide and live preview badge square when an anchor is selected */}
					{value ? (
						<>
							<line
								x1={ax}
								y1={ay + (activeRow === 2 ? -10 : 10)}
								x2={ax}
								y2={ay + (activeRow === 2 ? -34 : 34)}
								strokeDasharray="4 4"
								strokeWidth="1.4"
								className="pointer-events-none stroke-primary/50"
							/>
							<rect
								data-slot="anchor-point-preview"
								x={boxX}
								y={boxY}
								width="24"
								height="24"
								rx="3"
								className="pointer-events-none fill-primary/20 stroke-primary"
								strokeWidth="1.8"
							/>
						</>
					) : null}

					{/* 9 interactive anchor nodes */}
					{ANCHOR_POINTS.map((point, index) => {
						const row = Math.floor(index / 3);
						const col = index % 3;
						const cx = COL_X[col];
						const cy = ROW_Y[row];
						const isSelected = value === point;
						const isTabStop = value ? isSelected : index === 0;

						return (
							<g
								key={point}
								ref={(el) => {
									nodeRefs.current[point] = el;
								}}
								data-slot="anchor-point-node"
								data-anchor={point}
								data-selected={isSelected ? 'true' : 'false'}
								role="radio"
								aria-checked={isSelected}
								aria-label={ANCHOR_LABELS[point]}
								tabIndex={disabled ? -1 : isTabStop ? 0 : -1}
								onClick={() => selectByGrid(row, col)}
								onKeyDown={(event) => {
									if (disabled) return;
									if (event.key === 'ArrowRight') {
										event.preventDefault();
										selectByGrid(row, col + 1, true);
									} else if (event.key === 'ArrowLeft') {
										event.preventDefault();
										selectByGrid(row, col - 1, true);
									} else if (event.key === 'ArrowDown') {
										event.preventDefault();
										selectByGrid(row + 1, col, true);
									} else if (event.key === 'ArrowUp') {
										event.preventDefault();
										selectByGrid(row - 1, col, true);
									} else if (event.key === 'Enter' || event.key === ' ') {
										event.preventDefault();
										selectByGrid(row, col);
									}
								}}
								className="cursor-pointer outline-none"
							>
								{/* Generous hit target */}
								<circle cx={cx} cy={cy} r="20" fill="transparent" />
								{isSelected ? (
									<>
										<circle
											cx={cx}
											cy={cy}
											r="9"
											className="fill-background stroke-primary dark:fill-card"
											strokeWidth="1.8"
										/>
										<circle cx={cx} cy={cy} r="5.5" className="fill-primary" />
									</>
								) : (
									<circle
										cx={cx}
										cy={cy}
										r="7"
										className="fill-background stroke-muted-foreground/65 transition-colors hover:stroke-primary dark:fill-card"
										strokeWidth="1.8"
									/>
								)}
							</g>
						);
					})}
				</svg>
			</div>

			<span
				data-slot="anchor-point-badge"
				className="inline-flex items-center rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground"
			>
				{value ?? 'unset'}
			</span>
		</div>
	);
}

export { AnchorPointField };
