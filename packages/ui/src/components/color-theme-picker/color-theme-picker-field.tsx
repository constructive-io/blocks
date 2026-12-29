'use client';

import * as React from 'react';
import { Check } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { ColorPickerField } from '../color-fields/color-picker-field';
import { SegmentedControl } from '../form-fields';
import {
	completeFormTheme,
	DEFAULT_FORM_THEME_PRESETS,
	findFormThemePreset,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	NEUTRAL_PALETTES,
	RADIUS_SIZES,
	type FormTheme,
	type FormThemePreset,
} from './form-theme';

export interface ColorThemePickerFieldProps {
	id?: string;
	/** `null` means no theme was chosen. Missing tokens are allowed. */
	value?: Partial<FormTheme> | null;
	defaultValue?: Partial<FormTheme> | null;
	onChange?: (value: FormTheme) => void;
	presets?: readonly FormThemePreset[];
	/** Shows the color, neutral, radius, and mode controls under the presets. */
	customizable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

const LABELS: Record<string, string> = {
	light: 'Light',
	dark: 'Dark',
	system: 'System',
	zinc: 'Zinc',
	slate: 'Slate',
	stone: 'Stone',
	none: 'None',
	sm: 'Small',
	md: 'Medium',
	lg: 'Large',
};

function toOptions(values: readonly string[]) {
	return values.map((value) => ({ value, label: LABELS[value] ?? value }));
}

/** A small form drawn in the preset's own colors. `system` follows the page's theme. */
function ThemePreview({ preset }: { preset: FormThemePreset }) {
	const palettes = NEUTRAL_PALETTES[preset.neutral];
	const light = preset.mode === 'dark' ? palettes.dark : palettes.light;
	const dark = preset.mode === 'light' ? palettes.light : palettes.dark;
	const radius = RADIUS_SIZES[preset.radius];
	const style = {
		'--light-surface': light.surface,
		'--light-border': light.border,
		'--light-text': light.text,
		'--dark-surface': dark.surface,
		'--dark-border': dark.border,
		'--dark-text': dark.text,
		borderRadius: radius,
	} as React.CSSProperties;
	const border = 'border border-(--light-border) dark:border-(--dark-border)';
	const text = 'bg-(--light-text) dark:bg-(--dark-text)';

	return (
		<span
			aria-hidden="true"
			style={style}
			className={cn('flex h-20 w-full flex-col justify-between bg-(--light-surface) p-2.5 dark:bg-(--dark-surface)', border)}
		>
			<span className="flex items-center justify-between">
				<span className={cn('h-1.5 w-10 rounded-full', text)} />
				<span className="size-2.5 rounded-full" style={{ background: preset.accent }} />
			</span>
			<span className={cn('h-4 w-full', border)} style={{ borderRadius: `calc(${radius} * 0.6)` }} />
			<span className="h-4 w-12" style={{ background: preset.primary, borderRadius: `calc(${radius} * 0.6)` }} />
		</span>
	);
}

interface ControlProps {
	label: string;
	htmlFor?: string;
	/** Reserves room for options with longer labels. */
	wide?: boolean;
	children: React.ReactNode;
}

function Control({ label, htmlFor, wide, children }: ControlProps) {
	const labelId = React.useId();
	const labelClass = 'text-xs font-medium text-muted-foreground';
	return (
		<div role="group" aria-labelledby={labelId} className={cn('flex min-w-0 flex-1 flex-col gap-1', wide ? 'basis-72' : 'basis-48')}>
			{htmlFor ? (
				<label id={labelId} htmlFor={htmlFor} className={labelClass}>
					{label}
				</label>
			) : (
				<span id={labelId} className={labelClass}>
					{label}
				</span>
			)}
			{children}
		</div>
	);
}

/** Pick a preset, then adjust any token. The value is always a complete set of tokens. */
export function ColorThemePickerField({
	id,
	value: valueProp,
	defaultValue = null,
	onChange,
	presets = DEFAULT_FORM_THEME_PRESETS,
	customizable = true,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: ColorThemePickerFieldProps) {
	const [value, setValue] = useControllableState<Partial<FormTheme> | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange: (next) => next && onChange?.(next as FormTheme),
	});
	const primaryId = React.useId();
	const accentId = React.useId();
	const inert = disabled || readOnly;
	const selected = findFormThemePreset(value, presets);
	const base = presets[0] ?? DEFAULT_FORM_THEME_PRESETS[0]!;

	const override = (tokens: Partial<FormTheme>) => {
		const next = { ...completeFormTheme(value, base), ...tokens };
		setValue({ ...next, preset: findFormThemePreset(next, presets)?.id ?? null });
	};

	const select = ({ id: preset, mode, primary, accent, neutral, radius }: FormThemePreset) =>
		setValue({ preset, mode, primary, accent, neutral, radius });

	// One tab stop; arrow keys move between the cards and select, as in any radio group.
	const focusable = selected ?? presets[0];
	const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		if (!step || inert) return;
		const cards = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
		const index = cards.indexOf(event.target as HTMLButtonElement);
		if (index < 0) return;
		event.preventDefault();
		const next = (index + step + cards.length) % cards.length;
		cards[next]?.focus();
		select(presets[next]!);
	};

	return (
		<div
			data-slot="color-theme-picker-field"
			className={cn(
				'flex w-full min-w-0 flex-col gap-4 rounded-lg border border-input bg-background p-3 shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 dark:border-destructive/80',
				readOnly && !disabled && 'bg-muted/55 dark:bg-muted/30',
				disabled && 'opacity-64',
				className,
			)}
		>
			<div
				id={id}
				role="radiogroup"
				aria-label="Theme preset"
				aria-invalid={invalid || undefined}
				onKeyDown={onKeyDown}
				className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2"
			>
				{presets.map((preset) => {
					const active = preset === selected;
					return (
						<button
							key={preset.id}
							type="button"
							role="radio"
							aria-checked={active}
							aria-label={preset.label}
							tabIndex={preset === focusable ? 0 : -1}
							disabled={inert}
							onClick={() => select(preset)}
							className={cn(
								'flex min-w-0 flex-col gap-2 rounded-xl border p-2 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed',
								active ? 'border-foreground bg-accent/60' : 'border-border not-disabled:hover:border-foreground/30',
							)}
						>
							<ThemePreview preset={preset} />
							<span className="flex h-4 items-center justify-between gap-2 px-0.5 text-xs font-medium text-foreground">
								<span className="truncate">{preset.label}</span>
								{active && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
							</span>
						</button>
					);
				})}
			</div>

			{customizable && (
				<div className="flex flex-wrap gap-3 border-t border-border/70 pt-3">
					<Control label="Primary" htmlFor={primaryId}>
						<ColorPickerField
							id={primaryId}
							value={value?.primary ?? ''}
							onChange={(primary) => override({ primary })}
							clearable={false}
							disabled={disabled}
							readOnly={readOnly}
						/>
					</Control>
					<Control label="Accent" htmlFor={accentId}>
						<ColorPickerField
							id={accentId}
							value={value?.accent ?? ''}
							onChange={(accent) => override({ accent })}
							clearable={false}
							disabled={disabled}
							readOnly={readOnly}
						/>
					</Control>
					<Control label="Neutral">
						<SegmentedControl
							value={value?.neutral ?? ''}
							onChange={(neutral) => override({ neutral: neutral as FormTheme['neutral'] })}
							options={toOptions(FORM_THEME_NEUTRALS)}
							disabled={disabled}
							readOnly={readOnly}
						/>
					</Control>
					<Control label="Radius" wide>
						<SegmentedControl
							value={value?.radius ?? ''}
							onChange={(radius) => override({ radius: radius as FormTheme['radius'] })}
							options={toOptions(FORM_THEME_RADII)}
							disabled={disabled}
							readOnly={readOnly}
						/>
					</Control>
					<Control label="Mode">
						<SegmentedControl
							value={value?.mode ?? ''}
							onChange={(mode) => override({ mode: mode as FormTheme['mode'] })}
							options={toOptions(FORM_THEME_MODES)}
							disabled={disabled}
							readOnly={readOnly}
						/>
					</Control>
				</div>
			)}
		</div>
	);
}
