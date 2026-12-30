'use client';

import {
	ColorThemePickerField,
	DEFAULT_FORM_THEME_PRESETS,
	FORM_THEME_FONT_FAMILIES,
	FORM_THEME_FONT_SCALES,
	FORM_THEME_HEADER_COVER_TONES,
	FORM_THEME_HEADER_LAYOUTS,
	FORM_THEME_HEADING_WEIGHTS,
	FORM_THEME_INPUT_STYLES,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	FORM_THEME_SURFACES,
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

/** Keeps the semantic tokens this version knows, so stray or raw CSS keys cannot break the picker. */
function readTheme(value: unknown): Partial<FormTheme> | null {
	if (value === null || typeof value !== 'object') return null;
	const raw = value as Record<string, unknown>;
	const result: Partial<FormTheme> = {
		preset: nonEmpty(raw.preset) ?? null,
		mode: oneOf(raw.mode, FORM_THEME_MODES),
		surface: oneOf(raw.surface, FORM_THEME_SURFACES),
		inputStyle: oneOf(raw.inputStyle, FORM_THEME_INPUT_STYLES),
		primary: nonEmpty(raw.primary),
		accent: nonEmpty(raw.accent),
		neutral: oneOf(raw.neutral, FORM_THEME_NEUTRALS),
		radius: oneOf(raw.radius, FORM_THEME_RADII),
		fontFamily: oneOf(raw.fontFamily, FORM_THEME_FONT_FAMILIES),
		fontScale: oneOf(raw.fontScale, FORM_THEME_FONT_SCALES),
		headingWeight: oneOf(raw.headingWeight, FORM_THEME_HEADING_WEIGHTS),
		headerLayout: oneOf(raw.headerLayout, FORM_THEME_HEADER_LAYOUTS),
		headerCoverTone: oneOf(raw.headerCoverTone, FORM_THEME_HEADER_COVER_TONES),
	};
	const headerTitle = nonEmpty(raw.headerTitle);
	const headerSubtitle = nonEmpty(raw.headerSubtitle);
	const headerLogoUrl = nonEmpty(raw.headerLogoUrl);
	if (headerTitle) result.headerTitle = headerTitle;
	if (headerSubtitle) result.headerSubtitle = headerSubtitle;
	if (headerLogoUrl) result.headerLogoUrl = headerLogoUrl;
	return result;
}

function readPresets(value: unknown): FormThemePreset[] {
	if (!Array.isArray(value)) return [];
	const fallback = DEFAULT_FORM_THEME_PRESETS[0]!;
	return value.flatMap((entry) => {
		const theme = readTheme(entry);
		const { id, label, description } = (entry ?? {}) as Record<string, unknown>;
		if (!theme || typeof id !== 'string' || !id) return [];
		const primary = theme.primary;
		const accent = theme.accent ?? primary;
		if (!primary || !accent) return [];
		return [
			{
				id,
				label: nonEmpty(label) ?? id,
				...(nonEmpty(description) ? { description: nonEmpty(description) } : {}),
				mode: theme.mode ?? fallback.mode,
				surface: theme.surface ?? fallback.surface,
				inputStyle: theme.inputStyle ?? fallback.inputStyle,
				primary,
				accent,
				neutral: theme.neutral ?? fallback.neutral,
				radius: theme.radius ?? fallback.radius,
				fontFamily: theme.fontFamily ?? fallback.fontFamily,
				fontScale: theme.fontScale ?? fallback.fontScale,
				headingWeight: theme.headingWeight ?? fallback.headingWeight,
				headerLayout: theme.headerLayout ?? fallback.headerLayout,
				headerCoverTone: theme.headerCoverTone ?? fallback.headerCoverTone,
			},
		];
	});
}

export function ColorThemePickerFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const presets = readPresets(props.presets);
	const boundTokens =
		props.fieldBindings && typeof props.fieldBindings === 'object'
			? (Object.keys(props.fieldBindings) as (keyof FormTheme)[])
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ColorThemePickerField
				id={field.id}
				value={readTheme(field.value)}
				onChange={(next) => field.setValue(next)}
				customizable={props.customizable !== false}
				showPreview={props.showPreview !== false}
				boundTokens={boundTokens && boundTokens.length > 0 ? boundTokens : undefined}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(presets.length > 0 ? { presets } : {})}
			/>
		</FieldShell>
	);
}
