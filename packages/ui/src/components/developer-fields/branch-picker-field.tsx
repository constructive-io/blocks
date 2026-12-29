'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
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
	id?: string;
	className?: string;
}

const DEFAULT_BRANCHES: BranchOption[] = [];

const TONE_BADGE: Record<BranchTone, string> = {
	info: 'bg-info/14 text-info-foreground dark:bg-info/20',
	violet: 'bg-violet-500/14 text-violet-700 dark:bg-violet-400/20 dark:text-violet-300',
	warning: 'bg-warning/16 text-warning-foreground dark:bg-warning/20',
	success: 'bg-success/14 text-success-foreground dark:bg-success/20',
};

const TONE_STROKE: Record<BranchTone, string> = {
	info: 'var(--info)',
	violet: '#8b5cf6',
	warning: 'var(--warning)',
	success: 'var(--success)',
};

const DEFAULT_TONES: BranchTone[] = ['info', 'violet', 'warning', 'success'];

export function BranchPickerField({
	value,
	defaultValue = '',
	onChange,
	branches = DEFAULT_BRANCHES,
	disabled = false,
	id,
	className,
}: BranchPickerFieldProps) {
	const [selected, setSelected] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	if (branches.length === 0) {
		return (
			<div
				id={id}
				data-slot="branch-picker-field"
				className={cn(
					'flex h-10 items-center rounded-lg border border-dashed border-border px-3 text-xs text-muted-foreground',
					className,
				)}
			>
				No branches available
			</div>
		);
	}

	const rowHeight = 40;
	const svgHeight = Math.max(branches.length * rowHeight, rowHeight);

	return (
		<div
			data-slot="branch-picker-field"
			className={cn('grid grid-cols-[minmax(0,1fr)_auto_minmax(7.5rem,auto)] items-stretch gap-3', className)}
		>
			<div className="flex items-stretch gap-2.5">
				<svg
					aria-hidden="true"
					width={34}
					height={svgHeight}
					viewBox={`0 0 34 ${svgHeight}`}
					className="shrink-0 overflow-visible"
				>
					{branches.length > 1 && (
						<line
							x1={10}
							y1={rowHeight / 2}
							x2={10}
							y2={svgHeight - rowHeight / 2}
							stroke={TONE_STROKE[branches[0]?.tone ?? 'info']}
							strokeWidth={2}
							strokeLinecap="round"
						/>
					)}

					{branches.map((branch, index) => {
						const tone = branch.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length]!;
						const stroke = TONE_STROKE[tone];
						const cy = index * rowHeight + rowHeight / 2;
						const cx = index === 0 ? 10 : 24;
						const isSelected = branch.name === selected;

						return (
							<g key={branch.name}>
								{index > 0 && (
									<path
										d={`M 10 ${Math.max(rowHeight / 2, cy - rowHeight * 0.65)} C 10 ${cy - 4}, 24 ${cy - rowHeight * 0.35}, 24 ${cy}`}
										fill="none"
										stroke={stroke}
										strokeWidth={2}
										strokeLinecap="round"
									/>
								)}
								<circle
									cx={cx}
									cy={cy}
									r={isSelected ? 5 : 4.5}
									fill={isSelected ? stroke : 'var(--background)'}
									stroke={stroke}
									strokeWidth={2}
								/>
							</g>
						);
					})}
				</svg>

				<div className="grid min-w-0 flex-1">
					{branches.map((branch, index) => {
						const tone = branch.tone ?? DEFAULT_TONES[index % DEFAULT_TONES.length]!;
						const isSelected = branch.name === selected;
						return (
							<button
								key={branch.name}
								type="button"
								disabled={disabled}
								onClick={() => setSelected(branch.name)}
								className={cn(
									'flex h-10 min-w-0 items-center justify-between gap-2 rounded-lg px-1.5 text-left outline-none transition-colors',
									'hover:not-disabled:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring/50',
									'disabled:cursor-not-allowed disabled:opacity-64',
									isSelected && 'bg-accent/40',
								)}
							>
								<span
									className={cn(
										'inline-flex h-6 max-w-full items-center truncate rounded-md px-2 text-xs font-medium',
										TONE_BADGE[tone],
									)}
								>
									{branch.name}
								</span>
								<span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
									{branch.sha}
								</span>
							</button>
						);
					})}
				</div>
			</div>

			<div aria-hidden="true" className="my-1 w-px bg-border" />

			<RadioGroup
				id={id}
				value={selected}
				onValueChange={(nextValue) => setSelected(String(nextValue))}
				disabled={disabled}
				aria-label="Select branch"
				className="gap-0"
			>
				{branches.map((branch) => (
					<label
						key={branch.name}
						className={cn(
							'flex h-10 cursor-pointer items-center gap-2.5 text-sm text-foreground select-none',
							disabled && 'cursor-not-allowed opacity-64',
						)}
					>
						<Radio
							value={branch.name}
							className="[&_[data-slot=radio-indicator]]:data-checked:bg-info"
						/>
						<span className="truncate">{branch.name}</span>
					</label>
				))}
			</RadioGroup>
		</div>
	);
}
