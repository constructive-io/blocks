import {
	completeFormTheme,
	DEFAULT_FORM_THEME_PRESETS,
	findFormThemePreset,
	FORM_THEME_BINDING_PARTS,
	FORM_THEME_CONTENT_TOKENS,
	FORM_THEME_FONT_FAMILIES,
	FORM_THEME_FONT_SCALES,
	FORM_THEME_HEADER_COVER_TONES,
	FORM_THEME_HEADER_LAYOUTS,
	FORM_THEME_HEADING_WEIGHTS,
	FORM_THEME_INPUT_STYLES,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	FORM_THEME_STYLE_PRESETS,
	FORM_THEME_STYLE_TOKENS,
	FORM_THEME_SURFACES,
	HEX_COLOR_PATTERN,
	isSafeThemeLogoUrl,
	type FormTheme,
	type FormThemeFontFamily,
	type FormThemeFontScale,
	type FormThemeHeaderCoverTone,
	type FormThemeHeaderLayout,
	type FormThemeHeadingWeight,
	type FormThemeInputStyle,
	type FormThemeMode,
	type FormThemeNeutral,
	type FormThemePreset,
	type FormThemeRadius,
	type FormThemeStylePreset,
	type FormThemeSurface,
} from 'blocks-schema';

export {
	completeFormTheme,
	DEFAULT_FORM_THEME_PRESETS,
	findFormThemePreset,
	FORM_THEME_BINDING_PARTS,
	FORM_THEME_CONTENT_TOKENS,
	FORM_THEME_FONT_FAMILIES,
	FORM_THEME_FONT_SCALES,
	FORM_THEME_HEADER_COVER_TONES,
	FORM_THEME_HEADER_LAYOUTS,
	FORM_THEME_HEADING_WEIGHTS,
	FORM_THEME_INPUT_STYLES,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	FORM_THEME_STYLE_PRESETS,
	FORM_THEME_STYLE_TOKENS,
	FORM_THEME_SURFACES,
	HEX_COLOR_PATTERN,
	isSafeThemeLogoUrl,
	type FormTheme,
	type FormThemeFontFamily,
	type FormThemeFontScale,
	type FormThemeHeaderCoverTone,
	type FormThemeHeaderLayout,
	type FormThemeHeadingWeight,
	type FormThemeInputStyle,
	type FormThemeMode,
	type FormThemeNeutral,
	type FormThemePreset,
	type FormThemeRadius,
	type FormThemeStylePreset,
	type FormThemeSurface,
};

export interface NeutralPalette {
	canvas: string;
	surface: string;
	tinted: string;
	inputBg: string;
	border: string;
	strongBorder: string;
	heading: string;
	text: string;
	muted: string;
}

export const NEUTRAL_PALETTES: Record<FormThemeNeutral, { light: NeutralPalette; dark: NeutralPalette }> = {
	zinc: {
		light: {
			canvas: '#F4F4F5',
			surface: '#FFFFFF',
			tinted: '#F4F4F5',
			inputBg: '#F4F4F5',
			border: '#E4E4E7',
			strongBorder: '#D4D4D8',
			heading: '#09090B',
			text: '#27272A',
			muted: '#71717A',
		},
		dark: {
			canvas: '#09090B',
			surface: '#18181B',
			tinted: '#27272A',
			inputBg: '#27272A',
			border: '#3F3F46',
			strongBorder: '#52525B',
			heading: '#FAFAFA',
			text: '#E4E4E7',
			muted: '#A1A1AA',
		},
	},
	slate: {
		light: {
			canvas: '#F1F5F9',
			surface: '#FFFFFF',
			tinted: '#F1F5F9',
			inputBg: '#F1F5F9',
			border: '#CBD5E1',
			strongBorder: '#94A3B8',
			heading: '#0F172A',
			text: '#334155',
			muted: '#64748B',
		},
		dark: {
			canvas: '#020617',
			surface: '#0F172A',
			tinted: '#1E293B',
			inputBg: '#1E293B',
			border: '#334155',
			strongBorder: '#475569',
			heading: '#F8FAFC',
			text: '#E2E8F0',
			muted: '#94A3B8',
		},
	},
	stone: {
		light: {
			canvas: '#F5F5F4',
			surface: '#FAFAF9',
			tinted: '#F5F5F4',
			inputBg: '#E7E5E4',
			border: '#D6D3D1',
			strongBorder: '#A8A29E',
			heading: '#1C1917',
			text: '#44403C',
			muted: '#78716C',
		},
		dark: {
			canvas: '#0C0A09',
			surface: '#1C1917',
			tinted: '#292524',
			inputBg: '#292524',
			border: '#44403C',
			strongBorder: '#57534E',
			heading: '#FAFAF9',
			text: '#E7E5E4',
			muted: '#A8A29E',
		},
	},
};

export const RADIUS_SIZES: Record<FormThemeRadius, string> = {
	none: '0rem',
	sm: '0.25rem',
	md: '0.5rem',
	lg: '0.75rem',
};

export const FONT_FAMILY_STACKS: Record<FormThemeFontFamily, string> = {
	sans: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
	serif: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
	mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
	rounded: 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, ui-sans-serif, system-ui, sans-serif',
};

export const FONT_SCALE_TOKENS: Record<
	FormThemeFontScale,
	{ heading: string; subtitle: string; body: string; label: string }
> = {
	sm: { heading: '0.9375rem', subtitle: '0.75rem', body: '0.75rem', label: '0.6875rem' },
	md: { heading: '1.0625rem', subtitle: '0.8125rem', body: '0.8125rem', label: '0.75rem' },
	lg: { heading: '1.25rem', subtitle: '0.875rem', body: '0.875rem', label: '0.8125rem' },
};

export const HEADING_WEIGHT_VALUES: Record<FormThemeHeadingWeight, number> = {
	normal: 400,
	medium: 500,
	semibold: 600,
	bold: 700,
};

function parseHexRgb(hex: string): [number, number, number] | null {
	const clean = hex.trim().replace(/^#/, '');
	if (clean.length === 3) {
		const r = Number.parseInt(clean[0]! + clean[0]!, 16);
		const g = Number.parseInt(clean[1]! + clean[1]!, 16);
		const b = Number.parseInt(clean[2]! + clean[2]!, 16);
		return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
	}
	if (clean.length === 6) {
		const r = Number.parseInt(clean.slice(0, 2), 16);
		const g = Number.parseInt(clean.slice(2, 4), 16);
		const b = Number.parseInt(clean.slice(4, 6), 16);
		return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
	}
	return null;
}

function relativeLuminance(hex: string): number {
	const rgb = parseHexRgb(hex);
	if (!rgb) return 0.2;
	const [r, g, b] = rgb.map((channel) => {
		const c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Returns high-contrast ink (`#FFFFFF` or `#09090B`) for a hex background. */
export function resolveContrastInk(hex: string): string {
	return relativeLuminance(hex) > 0.42 ? '#09090B' : '#FFFFFF';
}

/**
 * Resolves primary button background and foreground for a given surface tone.
 * Keeps near-black primaries legible on dark surfaces and near-white primaries
 * legible on light surfaces.
 */
export function resolveButtonColors(primary: string, darkSurface: boolean): { bg: string; fg: string } {
	const lum = relativeLuminance(primary);
	if (darkSurface && lum < 0.06) {
		return { bg: '#FAFAFA', fg: '#09090B' };
	}
	if (!darkSurface && lum > 0.88) {
		return { bg: '#18181B', fg: '#FFFFFF' };
	}
	return { bg: primary, fg: resolveContrastInk(primary) };
}
