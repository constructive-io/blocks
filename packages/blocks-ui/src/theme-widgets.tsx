'use client';

import {
	ColorThemePickerField,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	type FormTheme,
	type FormThemePreset,
} from '@constructive-io/ui/color-theme-picker';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, useNodeField } from './field';

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
	return allowed.find((entry) => entry === value);
}

function nonEmpty(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

/** Keeps the tokens this version knows, so a stray stored value cannot break the picker. */
function readTheme(value: unknown): Partial<FormTheme> | null {
	if (value === null || typeof value !== 'object') return null;
	const { preset, mode, primary, accent, neutral, radius } = value as Record<string, unknown>;
	return {
		preset: nonEmpty(preset) ?? null,
		mode: oneOf(mode, FORM_THEME_MODES),
		primary: nonEmpty(primary),
		accent: nonEmpty(accent),
		neutral: oneOf(neutral, FORM_THEME_NEUTRALS),
		radius: oneOf(radius, FORM_THEME_RADII),
	};
}

function readPresets(value: unknown): FormThemePreset[] {
	if (!Array.isArray(value)) return [];
	return value.flatMap((entry) => {
		const theme = readTheme(entry);
		const { id, label } = (entry ?? {}) as Record<string, unknown>;
		if (!theme || typeof id !== 'string') return [];
		const { mode = 'system', primary, accent = primary, neutral = 'zinc', radius = 'md' } = theme;
		if (!primary || !accent) return [];
		return [{ id, label: nonEmpty(label) ?? id, mode, primary, accent, neutral, radius }];
	});
}

export function ColorThemePickerFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const presets = readPresets(props.presets);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ColorThemePickerField
				id={field.id}
				value={readTheme(field.value)}
				onChange={(next) => field.setValue(next)}
				customizable={props.customizable !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(presets.length > 0 ? { presets } : {})}
			/>
		</FieldShell>
	);
}
