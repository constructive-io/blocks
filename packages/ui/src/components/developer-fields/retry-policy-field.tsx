'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

export const RETRY_STRATEGIES = ['exponential', 'linear', 'fixed'] as const;
export type RetryStrategy = (typeof RETRY_STRATEGIES)[number];

export interface RetryPolicyValue {
	strategy: RetryStrategy;
	attempts: number;
	baseDelaySeconds: number;
}

export interface RetryPolicyFieldProps {
	value?: RetryPolicyValue;
	defaultValue?: RetryPolicyValue;
	onChange?: (value: RetryPolicyValue) => void;
	minAttempts?: number;
	maxAttempts?: number;
	showParameters?: boolean;
	disabled?: boolean;
	id?: string;
	className?: string;
}

const DEFAULT_POLICY: RetryPolicyValue = {
	strategy: 'exponential',
	attempts: 4,
	baseDelaySeconds: 1,
};

const STRATEGY_LABELS: Record<RetryStrategy, string> = {
	exponential: 'Exponential',
	linear: 'Linear',
	fixed: 'Fixed',
};

/** Compute retry delay sequence in seconds for a given retry policy. */
export function computeRetryDelays(policy: RetryPolicyValue): number[] {
	const count = Math.max(1, Math.min(8, Math.round(policy.attempts)));
	const base = Math.max(1, policy.baseDelaySeconds);
	return Array.from({ length: count }, (_, index) => {
		if (policy.strategy === 'fixed') return base;
		if (policy.strategy === 'linear') return base * (index + 1);
		return base * 2 ** index;
	});
}

function formatDelay(seconds: number): string {
	if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60}m`;
	return `${seconds}s`;
}

export function RetryPolicyField({
	value,
	defaultValue = DEFAULT_POLICY,
	onChange,
	minAttempts = 2,
	maxAttempts = 6,
	showParameters = false,
	disabled = false,
	id,
	className,
}: RetryPolicyFieldProps) {
	const [current, setCurrent] = useControllableState<RetryPolicyValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const delays = React.useMemo(() => computeRetryDelays(current), [current]);
	const maxDelay = Math.max(...delays, 1);

	return (
		<div
			id={id}
			data-slot="retry-policy-field"
			className={cn('grid gap-4', className)}
		>
			<div
				data-slot="retry-policy-timeline"
				className="relative grid pt-1"
				style={{ gridTemplateColumns: `repeat(${delays.length}, minmax(0, 1fr))` }}
			>
				{delays.length > 1 && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute top-[1.125rem] right-[12%] left-[12%] h-0.5 bg-border"
					/>
				)}

				{delays.map((delay, index) => {
					const ratio = delays.length === 1 ? 1 : delay / maxDelay;
					const sizePx = Math.round(11 + ratio * 13);
					const isPeak = index === delays.length - 1;

					return (
						<div key={`${index}-${delay}`} className="relative z-10 flex flex-col items-center gap-2.5">
							<div className="flex h-7 items-center justify-center">
								<span
									aria-hidden="true"
									style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
									className={cn(
										'rounded-full border-2 border-info transition-all duration-150',
										isPeak ? 'bg-info shadow-xs' : 'bg-background dark:bg-card',
									)}
								/>
							</div>

							<span className="inline-flex h-7 min-w-[2.25rem] items-center justify-center rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground shadow-2xs tabular-nums dark:bg-input/32">
								{formatDelay(delay)}
							</span>
						</div>
					);
				})}
			</div>

			<div className={cn('grid gap-2', showParameters && 'sm:grid-cols-[minmax(0,1fr)_auto_auto]')}>
				<Select
					value={current.strategy}
					onValueChange={(nextStrategy) =>
						setCurrent({ ...current, strategy: nextStrategy as RetryStrategy })
					}
					disabled={disabled}
				>
					<SelectTrigger aria-label="Retry backoff strategy" className="h-10 w-full rounded-lg">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{RETRY_STRATEGIES.map((strategy) => (
							<SelectItem key={strategy} value={strategy}>
								{STRATEGY_LABELS[strategy]}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				{showParameters && (
					<>
						<label className="flex h-10 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs text-muted-foreground shadow-2xs dark:bg-input/32">
							<span>Attempts</span>
							<input
								type="number"
								min={minAttempts}
								max={maxAttempts}
								aria-label="Retry attempts"
								value={current.attempts}
								disabled={disabled}
								onChange={(event) => {
									const next = Number(event.target.value);
									if (Number.isFinite(next)) {
										setCurrent({
											...current,
											attempts: Math.max(minAttempts, Math.min(maxAttempts, Math.round(next))),
										});
									}
								}}
								className="w-10 bg-transparent text-right font-mono text-xs text-foreground outline-none tabular-nums"
							/>
						</label>

						<label className="flex h-10 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs text-muted-foreground shadow-2xs dark:bg-input/32">
							<span>Base (s)</span>
							<input
								type="number"
								min={1}
								max={60}
								aria-label="Base delay seconds"
								value={current.baseDelaySeconds}
								disabled={disabled}
								onChange={(event) => {
									const next = Number(event.target.value);
									if (Number.isFinite(next)) {
										setCurrent({
											...current,
											baseDelaySeconds: Math.max(1, Math.min(60, Math.round(next))),
										});
									}
								}}
								className="w-10 bg-transparent text-right font-mono text-xs text-foreground outline-none tabular-nums"
							/>
						</label>
					</>
				)}
			</div>
		</div>
	);
}
