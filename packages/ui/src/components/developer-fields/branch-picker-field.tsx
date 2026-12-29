'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { SelectionRow } from '../field-primitives';
import { Radio, RadioGroup } from '../radio-group';

export type BranchTone = 'info' | 'violet' | 'warning' | 'success';

export interface BranchOption {
	name: string;
	sha: string;
	tone?: BranchTone;
}

export interface BranchPickerFieldProps {
	value?: string;
	defaultValue?: string;
	onChange?: (branch: string) => void;
	branches?: readonly BranchOption[];
	disabled?: boolean;
	readOnly?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_BRANCHES: BranchOption[] = [];

const TONE_BADGE: Record<BranchTone, string> = {
	info: 'border-[color-mix(in_oklab,var(--info)_26%,var(--card))] bg-info/12 text-info-foreground dark:border-[color-mix(in_oklab,var(--info)_34%,var(--card))] dark:bg-info/18',
	violet:
		'border-[color-mix(in_oklab,#8b5cf6_26%,var(--card))] bg-violet-500/12 text-violet-700 dark:border-[color-mix(in_oklab,#a78bfa_34%,var(--card))] dark:bg-violet-400/18 dark:text-violet-300',
	warning:
		'border-[color-mix(in_oklab,var(--warning)_28%,var(--card))] bg-warning/14 text-warning-foreground dark:border-[color-mix(in_oklab,var(--warning)_36%,var(--card))] dark:bg-warning/18',
	success:
		'border-[color-mix(in_oklab,var(--success)_28%,var(--card))] bg-success/12 text-success-foreground dark:border-[color-mix(in_oklab,var(--success)_36%,var(--card))] dark:bg-success/18',
};

const TONE_STROKE: Record<BranchTone, string> = {
	info: 'var(--info)',
	violet: '#8b5cf6',
	warning: 'var(--warning)',
	success: 'var(--success)',
};

const DEFAULT_TONES: BranchTone[] = ['info', 'violet', 'warning', 'success'];
const ROW_HEIGHT = 44;
const TRUNK_X = 10;
const BRANCH_X = 24;
const NODE_RADIUS = 5;

export function BranchPickerField({
	value,
	defaultValue = '',
	onChange,
	branches = DEFAULT_BRANCHES,
	disabled = false,
	readOnly = false,
	id,
	className,
}: BranchPickerFieldProps) {
	const [selected, setSelected] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const rowsRef = React.useRef<HTMLDivElement | null>(null);
	const [measured, setMeasured] = React.useState<{ height: number; centers: number[] } | null>(null);

	React.useLayoutEffect(() => {
		const container = rowsRef.current;
		if (!container || branches.length === 0) return;

		const measure = () => {
			const rowEls = container.querySelectorAll<HTMLElement>('[data-slot="branch-graph-row"]');
			const layoutHeight = container.offsetHeight;
			if (rowEls.length !== branches.length || layoutHeight === 0) return;
			const centers = Array.from(rowEls, (el) => el.offsetTop + el.offsetHeight / 2);
			setMeasured((prev) => {
				if (
					prev &&
					Math.abs(prev.height - layoutHeight) < 0.25 &&
					prev.centers.length === centers.length &&
					prev.centers.every((c, idx) => Math.abs(c - centers[idx]!) < 0.25)
				) {
					return prev;
				}
				return { height: layoutHeight, centers };
			});
		};

		measure();

		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(container);
		return () => observer.disconnect();
	}, [branches]);

	if (branches.length === 0) {
		return (
			<div
				id={id}
				data-slot="branch-picker-field"
				className={cn(
					'flex h-11 items-center rounded-lg border border-dashed border-border px-3.5 text-xs text-muted-foreground',
					className,
				)}
			>
				No branches available
			</div>
		);
	}

	const fallbackHeight = Math.max(branches.length * ROW_HEIGHT, ROW_HEIGHT);
	const svgHeight = measured?.height ?? fallbackHeight;
	const centers =
		measured?.centers.length === branches.length
			? measured.centers
			: branches.map((_, index) => index * ROW_HEIGHT + ROW_HEIGHT / 2);

	const firstCy = centers[0] ?? ROW_HEIGHT / 2;
	const forkPoints = centers.map((cy, index) => {
		if (index === 0) return firstCy;
		const prevCy = centers[index - 1] ?? firstCy;
		const span = Math.max(12, cy - prevCy);
		return Math.max(firstCy, cy - span * 0.65);
	});
	const lastForkY = forkPoints.length > 1 ? Math.max(...forkPoints.slice(1)) : firstCy;

	return (
		<div
			data-slot="branch-picker-field"
			className={cn(
				'grid grid-cols-[minmax(0,1fr)_auto_minmax(7.25rem,auto)] items-stretch gap-3',
				className,
			)}
		>
			<div className="flex min-w-0 items-stretch gap-2">
				<svg
					aria-hidden="true"
					data-slot="branch-picker-graph"
					width={34}
					height={svgHeight}
					viewBox={`0 0 34 ${svgHeight}`}
					className="shrink-0 overflow-visible"
				>
					{/* Main vertical trunk terminates at the last branch fork — no dangling overshoot */}
					{branches.length > 1 && lastForkY > firstCy && (
						<line
							data-slot="branch-graph-trunk"
							x1={TRUNK_X}
							y1={firstCy}
							x2={TRUNK_X}
							y2={lastForkY}
							stroke={TONE_STROKE[branches[0]?.tone ?? 'info']}
							strokeWidth={2}
							strokeLinecap="round"
						/>
					)}

					{/* Smooth Bezier branch forks drawn beneath nodes */}
					{branches.map((branch, index) => {
						if (index === 0) return null;
						const tone = branch.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length]!;
						const stroke = TONE_STROKE[tone];
						const cy = centers[index]!;
						const yStart = forkPoints[index]!;
						const dy = cy - yStart;

						return (
							<path
								key={`edge-${branch.name}`}
								data-slot="branch-graph-edge"
								d={`M ${TRUNK_X} ${yStart} C ${TRUNK_X} ${yStart + dy * 0.65}, ${BRANCH_X} ${cy - dy * 0.65}, ${BRANCH_X} ${cy}`}
								fill="none"
								stroke={stroke}
								strokeWidth={2}
								strokeLinecap="round"
							/>
						);
					})}

					{/* Nodes drawn on top with uniform radius so selection never shifts geometry */}
					{branches.map((branch, index) => {
						const tone = branch.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length]!;
						const stroke = TONE_STROKE[tone];
						const cy = centers[index]!;
						const cx = index === 0 ? TRUNK_X : BRANCH_X;
						const isSelected = branch.name === selected;

						return (
							<g key={`node-${branch.name}`} data-slot="branch-graph-node" data-selected={isSelected ? 'true' : 'false'}>
								<circle
									cx={cx}
									cy={cy}
									r={NODE_RADIUS}
									fill={isSelected ? stroke : 'var(--card)'}
									stroke={stroke}
									strokeWidth={2}
								/>
								{isSelected && (
									<circle
										cx={cx}
										cy={cy}
										r={2}
										fill="var(--card)"
									/>
								)}
							</g>
						);
					})}
				</svg>

				<div ref={rowsRef} className="relative grid min-w-0 flex-1 self-start">
					{branches.map((branch, index) => {
						const tone = branch.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length]!;
						const isSelected = branch.name === selected;
						return (
							<SelectionRow
								key={branch.name}
								data-slot="branch-graph-row"
								selected={isSelected}
								disabled={disabled}
								className="h-11"
							>
								<button
									type="button"
									disabled={disabled || readOnly}
									aria-pressed={isSelected}
									onClick={() => setSelected(branch.name)}
									className={cn(
										'flex h-full w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left outline-none',
										'focus-visible:ring-2 focus-visible:ring-ring/40',
										'disabled:cursor-not-allowed',
									)}
								>
									<span
										className={cn(
											'inline-flex h-6 max-w-full items-center truncate rounded-md border px-2 text-xs font-medium leading-none',
											TONE_BADGE[tone],
										)}
									>
										{branch.name}
									</span>
									<span className="shrink-0 font-mono text-xs leading-none text-muted-foreground tabular-nums">
										{branch.sha}
									</span>
								</button>
							</SelectionRow>
						);
					})}
				</div>
			</div>

			<div aria-hidden="true" className="my-1.5 w-px bg-border" />

			<RadioGroup
				id={id}
				value={selected}
				onValueChange={(nextValue) => {
					if (!readOnly) setSelected(String(nextValue));
				}}
				disabled={disabled || readOnly}
				aria-label="Select branch"
				className="gap-0"
			>
				{branches.map((branch) => {
					const isSelected = branch.name === selected;
					return (
						<label
							key={branch.name}
							data-slot="branch-radio-row"
							className={cn(
								'flex h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-foreground select-none transition-colors',
								!disabled && !readOnly && 'hover:bg-accent/55',
								isSelected && 'font-medium',
								(disabled || readOnly) && 'cursor-not-allowed opacity-64',
							)}
						>
							<Radio
								value={branch.name}
								className="size-4.5 sm:size-4.5 [&_[data-slot=radio-control]]:size-4.5 [&_[data-slot=radio-control]]:sm:size-4.5 [&_[data-slot=radio-indicator]]:size-4.5 [&_[data-slot=radio-indicator]]:sm:size-4.5 [&_[data-slot=radio-indicator]]:before:size-2 [&_[data-slot=radio-indicator]]:sm:before:size-2 [&_[data-slot=radio-indicator]]:data-checked:bg-info"
							/>
							<span className="truncate leading-none">{branch.name}</span>
						</label>
					);
				})}
			</RadioGroup>
		</div>
	);
}
