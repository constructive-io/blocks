'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { CompoundInputGroup, DotMatrix } from '../field-primitives';
import { Slider } from '../slider';

export const ROLLOUT_STRATEGIES = ['canary', 'linear', 'all-at-once'] as const;
export type RolloutStrategy = (typeof ROLLOUT_STRATEGIES)[number];

export interface ReleaseRolloutValue {
	percentage: number;
	strategy: RolloutStrategy;
}

export interface ReleaseRolloutFieldProps {
	value?: ReleaseRolloutValue;
	defaultValue?: ReleaseRolloutValue;
	onChange?: (value: ReleaseRolloutValue) => void;
	columns?: number;
	rows?: number;
	step?: number;
	disabled?: boolean;
	readOnly?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_ROLLOUT: ReleaseRolloutValue = {
	percentage: 0,
	strategy: 'canary',
};

const STRATEGY_LABEL: Record<RolloutStrategy, string> = {
	canary: 'Canary',
	linear: 'Linear',
	'all-at-once': 'All at once',
};

/**
 * Compute active dot count using nearest-integer rounding with exact 0% and 100% bounds.
 */
function computeActiveDots(percentage: number, totalDots: number): number {
	if (percentage <= 0) return 0;
	if (percentage >= 100) return totalDots;
	return Math.round((percentage / 100) * totalDots);
}

export function ReleaseRolloutField({
	value,
	defaultValue = DEFAULT_ROLLOUT,
	onChange,
	columns = 10,
	rows = 4,
	step = 5,
	disabled = false,
	readOnly = false,
	id,
	className,
}: ReleaseRolloutFieldProps) {
	const [current, setCurrent] = useControllableState<ReleaseRolloutValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const totalDots = Math.max(1, columns * rows);
	const clampedPct = Math.max(0, Math.min(100, Math.round(current.percentage)));
	const activeDots = computeActiveDots(clampedPct, totalDots);
	const [draftPct, setDraftPct] = React.useState<string | null>(null);

	const setPercentage = (nextPct: number) => {
		const clamped = Math.max(0, Math.min(100, Math.round(nextPct)));
		const strategy =
			clamped < 100 && current.strategy === 'all-at-once' ? 'canary' : current.strategy;
		setCurrent({ strategy, percentage: clamped });
	};

	const cycleStrategy = () => {
		const idx = ROLLOUT_STRATEGIES.indexOf(current.strategy);
		const nextStrategy = ROLLOUT_STRATEGIES[(idx + 1) % ROLLOUT_STRATEGIES.length]!;
		const nextPct = nextStrategy === 'all-at-once' ? 100 : current.percentage;
		setCurrent({ strategy: nextStrategy, percentage: nextPct });
	};

	const commitDraftPct = (raw: string) => {
		setDraftPct(null);
		const trimmed = raw.trim();
		if (trimmed === '') return;
		const parsed = Number(trimmed);
		if (Number.isFinite(parsed)) {
			setPercentage(parsed);
		}
	};

	return (
		<div
			id={id}
			role="group"
			data-slot="release-rollout-field"
			className={cn('grid gap-3.5', className)}
		>
			<div data-slot="release-rollout-grid">
				<DotMatrix
					columns={columns}
					rows={rows}
					activeCount={activeDots}
					dotSize={12}
					disabled={disabled || readOnly}
					ariaLabel={`${clampedPct}% rollout coverage (${activeDots} of ${totalDots} nodes)`}
					onDotClick={
						readOnly
							? undefined
							: (index, total) => setPercentage(((index + 1) / total) * 100)
					}
					getDotAriaLabel={(index, total) =>
						`Set rollout to ${Math.round(((index + 1) / total) * 100)}%`
					}
				/>
			</div>

			<div data-slot="release-rollout-controls" className="flex items-center gap-2.5">
				<button
					type="button"
					disabled={disabled || readOnly}
					onClick={cycleStrategy}
					aria-label={`Rollout strategy: ${STRATEGY_LABEL[current.strategy]}. Click to switch`}
					className={cn(
						'inline-flex h-11 min-w-[5.25rem] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-medium leading-none text-foreground shadow-2xs outline-none transition-colors',
						'hover:not-disabled:border-foreground/25 hover:not-disabled:bg-accent/50',
						'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:shadow-none',
						'disabled:cursor-not-allowed disabled:opacity-64 disabled:shadow-none',
						'dark:bg-input/32',
					)}
				>
					{STRATEGY_LABEL[current.strategy]}
				</button>

				<div className="flex h-11 min-w-0 flex-1 items-center px-1">
					<Slider
						aria-label="Rollout percentage"
						min={0}
						max={100}
						step={step}
						value={[clampedPct]}
						disabled={disabled || readOnly}
						onValueChange={(nextValue) => {
							const numeric = Array.isArray(nextValue) ? nextValue[0] : nextValue;
							if (typeof numeric === 'number') {
								setDraftPct(null);
								setPercentage(numeric);
							}
						}}
						className="[&_[data-slot=slider-indicator]]:bg-info [&_[data-slot=slider-thumb]]:aspect-square [&_[data-slot=slider-thumb]]:size-4.5 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-info [&_[data-slot=slider-thumb]]:bg-background"
					/>
				</div>

				<CompoundInputGroup
					data-slot="release-rollout-percentage"
					size="md"
					disabled={disabled}
					className="w-[4.25rem] shrink-0 items-center"
				>
					<input
						type="text"
						inputMode="numeric"
						aria-label="Rollout percentage value"
						value={draftPct ?? String(clampedPct)}
						disabled={disabled}
						readOnly={readOnly}
						onFocus={(event) => {
							setDraftPct(String(clampedPct));
							event.currentTarget.select();
						}}
						onChange={(event) => {
							const digits = event.target.value.replace(/[^\d]/g, '').slice(0, 3);
							setDraftPct(digits);
							if (digits !== '') {
								const parsed = Number(digits);
								if (Number.isFinite(parsed)) {
									setPercentage(parsed);
								}
							}
						}}
						onBlur={(event) => commitDraftPct(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								commitDraftPct(event.currentTarget.value);
								event.currentTarget.blur();
							}
						}}
						className="h-full w-full min-w-0 bg-transparent pl-2 pr-0.5 text-right font-mono text-xs font-medium leading-none text-foreground tabular-nums outline-none"
					/>
					<span
						aria-hidden="true"
						className="pr-2.5 font-mono text-xs leading-none text-muted-foreground select-none"
					>
						%
					</span>
				</CompoundInputGroup>
			</div>
		</div>
	);
}
