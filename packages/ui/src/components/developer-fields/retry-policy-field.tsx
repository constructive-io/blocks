'use client';

import * as React from 'react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { StepIndicator, type StepIndicatorItem } from '../field-primitives';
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
	readOnly?: boolean;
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
	readOnly = false,
	id,
	className,
}: RetryPolicyFieldProps) {
	const [current, setCurrent] = useControllableState<RetryPolicyValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [activeStepIndex, setActiveStepIndex] = React.useState<number | null>(null);

	const delays = React.useMemo(() => computeRetryDelays(current), [current]);
	const resolvedActiveIndex =
		activeStepIndex !== null && activeStepIndex < delays.length
			? activeStepIndex
			: delays.length - 1;

	const steps = React.useMemo<StepIndicatorItem[]>(
		() =>
			delays.map((delay, index) => {
				const isActive = index === resolvedActiveIndex;
				const labelText = formatDelay(delay);
				return {
					id: `${index}-${delay}`,
					active: isActive,
					ariaLabel: `Retry attempt ${index + 1}: ${labelText}`,
					label: (
						<span
							data-slot="retry-policy-delay"
							data-active={isActive ? 'true' : 'false'}
							className={cn(
								'inline-flex h-7 min-w-[2.5rem] items-center justify-center rounded-md border px-2 font-mono text-xs leading-none tabular-nums transition-colors',
								isActive
									? 'border-[color-mix(in_oklab,var(--info)_32%,var(--card))] bg-info/10 font-medium text-info-foreground dark:border-[color-mix(in_oklab,var(--info)_40%,var(--card))] dark:bg-info/16'
									: 'border-border bg-muted/45 text-foreground dark:bg-input/32',
							)}
						>
							{labelText}
						</span>
					),
				};
			}),
		[delays, resolvedActiveIndex],
	);

	return (
		<div
			data-slot="retry-policy-field"
			className={cn('grid gap-4', className)}
		>
			<div data-slot="retry-policy-timeline" className="pt-0.5">
				<StepIndicator
					steps={steps}
					nodeSize={16}
					disabled={disabled || readOnly}
					onSelectStep={(index) => setActiveStepIndex(index)}
				/>
			</div>

			<div className={cn('grid gap-2', showParameters && 'sm:grid-cols-[minmax(0,1fr)_auto_auto]')}>
				<Select
					value={current.strategy}
					onValueChange={(nextStrategy) =>
						setCurrent({ ...current, strategy: nextStrategy as RetryStrategy })
					}
					disabled={disabled || readOnly}
				>
					<SelectTrigger
						id={id}
						size="lg"
						aria-label="Retry backoff strategy"
						className="h-11 min-h-11 w-full rounded-lg"
					>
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
						<label className="flex h-11 items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs text-muted-foreground shadow-2xs dark:bg-input/32">
							<span className="leading-none">Attempts</span>
							<input
								type="number"
								min={minAttempts}
								max={maxAttempts}
								aria-label="Retry attempts"
								value={current.attempts}
								disabled={disabled}
								readOnly={readOnly}
								onChange={(event) => {
									const next = Number(event.target.value);
									if (Number.isFinite(next)) {
										setCurrent({
											...current,
											attempts: Math.max(minAttempts, Math.min(maxAttempts, Math.round(next))),
										});
									}
								}}
								className="w-10 bg-transparent text-right font-mono text-xs leading-none text-foreground outline-none tabular-nums"
							/>
						</label>

						<label className="flex h-11 items-center gap-2 rounded-lg border border-input bg-background px-3 text-xs text-muted-foreground shadow-2xs dark:bg-input/32">
							<span className="leading-none">Base (s)</span>
							<input
								type="number"
								min={1}
								max={60}
								aria-label="Base delay seconds"
								value={current.baseDelaySeconds}
								disabled={disabled}
								readOnly={readOnly}
								onChange={(event) => {
									const next = Number(event.target.value);
									if (Number.isFinite(next)) {
										setCurrent({
											...current,
											baseDelaySeconds: Math.max(1, Math.min(60, Math.round(next))),
										});
									}
								}}
								className="w-10 bg-transparent text-right font-mono text-xs leading-none text-foreground outline-none tabular-nums"
							/>
						</label>
					</>
				)}
			</div>
		</div>
	);
}
