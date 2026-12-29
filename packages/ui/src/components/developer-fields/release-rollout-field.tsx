'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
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

export function ReleaseRolloutField({
	value,
	defaultValue = DEFAULT_ROLLOUT,
	onChange,
	columns = 10,
	rows = 4,
	step = 5,
	disabled = false,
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
	const activeDots = Math.round((clampedPct / 100) * totalDots);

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

	return (
		<div
			id={id}
			role="group"
			data-slot="release-rollout-field"
			className={cn('grid gap-4', className)}
		>
			<div
				data-slot="release-rollout-grid"
				role="img"
				aria-label={`${clampedPct}% rollout coverage (${activeDots} of ${totalDots} nodes)`}
				className="grid gap-2"
				style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
			>
				{Array.from({ length: totalDots }, (_, index) => {
					const active = index < activeDots;
					return (
						<button
							key={index}
							type="button"
							tabIndex={-1}
							disabled={disabled}
							aria-label={`Set rollout to ${Math.round(((index + 1) / totalDots) * 100)}%`}
							onClick={() => setPercentage(((index + 1) / totalDots) * 100)}
							className={cn(
								'mx-auto size-3.5 rounded-full transition-colors duration-150 outline-none',
								active
									? 'bg-info shadow-[0_0_0_1px_color-mix(in_oklab,var(--info)_35%,transparent)]'
									: 'bg-muted-foreground/22 dark:bg-muted-foreground/28',
								!disabled && 'cursor-pointer hover:scale-110',
							)}
						/>
					);
				})}
			</div>

			<div className="flex items-center gap-3">
				<button
					type="button"
					disabled={disabled}
					onClick={cycleStrategy}
					aria-label={`Rollout strategy: ${STRATEGY_LABEL[current.strategy]}. Click to switch`}
					className={cn(
						'inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-medium text-foreground shadow-2xs outline-none transition-colors',
						'hover:not-disabled:border-foreground/25 hover:not-disabled:bg-accent/50',
						'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
						'disabled:cursor-not-allowed disabled:opacity-64',
						'dark:bg-input/32',
					)}
				>
					{STRATEGY_LABEL[current.strategy]}
				</button>

				<div className="min-w-0 flex-1 px-0.5">
					<Slider
						aria-label="Rollout percentage"
						min={0}
						max={100}
						step={step}
						value={[clampedPct]}
						disabled={disabled}
						onValueChange={(nextValue) => {
							const numeric = Array.isArray(nextValue) ? nextValue[0] : nextValue;
							if (typeof numeric === 'number') {
								setPercentage(numeric);
							}
						}}
						className="[&_[data-slot=slider-indicator]]:bg-info [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-info"
					/>
				</div>

				<div
					data-slot="release-rollout-percentage"
					className={cn(
						'inline-flex h-10 min-w-[3.75rem] shrink-0 items-center justify-center rounded-lg border border-input bg-background px-2.5 font-mono text-xs font-medium text-foreground shadow-2xs tabular-nums',
						'dark:bg-input/32',
					)}
				>
					{clampedPct}%
				</div>
			</div>
		</div>
	);
}
