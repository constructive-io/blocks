'use client';

import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Slider } from './slider';

export type RangeSliderValue = [number, number];

export interface RangeSliderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: RangeSliderValue;
	defaultValue?: RangeSliderValue;
	onChange?: (value: RangeSliderValue) => void;
	min?: number;
	max?: number;
	step?: number;
	prefix?: string;
	suffix?: string;
	showInputs?: boolean;
	disabled?: boolean;
}

function clampRange(next: RangeSliderValue, min: number, max: number): RangeSliderValue {
	const lo = Math.max(min, Math.min(max, next[0]));
	const hi = Math.max(lo, Math.min(max, next[1]));
	return [lo, hi];
}

export function RangeSlider({
	value,
	defaultValue,
	onChange,
	min = 0,
	max = 100,
	step = 1,
	prefix = '',
	suffix = '',
	showInputs = true,
	disabled = false,
	className,
	...props
}: RangeSliderProps) {
	const [range, setRange] = useControllableState<RangeSliderValue>({
		prop: value,
		defaultProp: defaultValue ?? [min, max],
		onChange,
	});

	const safeRange = clampRange(range, min, max);
	const [minDraft, setMinDraft] = React.useState(String(safeRange[0]));
	const [maxDraft, setMaxDraft] = React.useState(String(safeRange[1]));

	React.useEffect(() => {
		setMinDraft(String(safeRange[0]));
		setMaxDraft(String(safeRange[1]));
	}, [safeRange[0], safeRange[1]]);

	const commitMin = () => {
		const parsed = Number(minDraft);
		if (!Number.isFinite(parsed)) {
			setMinDraft(String(safeRange[0]));
			return;
		}
		const clampedMin = Math.max(min, Math.min(safeRange[1], parsed));
		if (clampedMin !== safeRange[0]) {
			setRange([clampedMin, safeRange[1]]);
		}
		setMinDraft(String(clampedMin));
	};

	const commitMax = () => {
		const parsed = Number(maxDraft);
		if (!Number.isFinite(parsed)) {
			setMaxDraft(String(safeRange[1]));
			return;
		}
		const clampedMax = Math.max(safeRange[0], Math.min(max, parsed));
		if (clampedMax !== safeRange[1]) {
			setRange([safeRange[0], clampedMax]);
		}
		setMaxDraft(String(clampedMax));
	};

	const handleSliderChange = (next: number | readonly number[]) => {
		if (Array.isArray(next) && next.length >= 2) {
			setRange(clampRange([Number(next[0]), Number(next[1])], min, max));
		}
	};

	const formatValue = (n: number) => `${prefix}${n}${suffix}`;

	return (
		<div
			data-slot="range-slider"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-3', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
				<span>{formatValue(min)}</span>
				<span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-semibold text-primary">
					{formatValue(safeRange[0])} – {formatValue(safeRange[1])}
				</span>
				<span>{formatValue(max)}</span>
			</div>

			<Slider
				aria-label="Range"
				value={safeRange}
				min={min}
				max={max}
				step={step}
				disabled={disabled}
				onValueChange={handleSliderChange}
			/>

			{showInputs && (
				<div className="grid grid-cols-2 gap-2.5">
					<label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 h-10 text-sm shadow-2xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 dark:bg-input/32">
						<span className="text-xs font-medium text-muted-foreground">Min</span>
						{prefix && <span className="text-muted-foreground">{prefix}</span>}
						<input
							type="number"
							aria-label="Minimum value"
							min={min}
							max={safeRange[1]}
							step={step}
							disabled={disabled}
							value={minDraft}
							onChange={(event) => setMinDraft(event.target.value)}
							onBlur={commitMin}
							onKeyDown={(event) => {
								if (event.key === 'Enter') commitMin();
							}}
							className="w-full min-w-0 bg-transparent text-right font-medium text-foreground tabular-nums outline-none disabled:pointer-events-none"
						/>
						{suffix && <span className="text-muted-foreground">{suffix}</span>}
					</label>

					<label className="flex items-center gap-2 rounded-lg border border-input bg-background px-3 h-10 text-sm shadow-2xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 dark:bg-input/32">
						<span className="text-xs font-medium text-muted-foreground">Max</span>
						{prefix && <span className="text-muted-foreground">{prefix}</span>}
						<input
							type="number"
							aria-label="Maximum value"
							min={safeRange[0]}
							max={max}
							step={step}
							disabled={disabled}
							value={maxDraft}
							onChange={(event) => setMaxDraft(event.target.value)}
							onBlur={commitMax}
							onKeyDown={(event) => {
								if (event.key === 'Enter') commitMax();
							}}
							className="w-full min-w-0 bg-transparent text-right font-medium text-foreground tabular-nums outline-none disabled:pointer-events-none"
						/>
						{suffix && <span className="text-muted-foreground">{suffix}</span>}
					</label>
				</div>
			)}
		</div>
	);
}
