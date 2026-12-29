export const FORM_THEME_MODES = ['light', 'dark', 'system'] as const;
export type FormThemeMode = (typeof FORM_THEME_MODES)[number];

export const FORM_THEME_NEUTRALS = ['zinc', 'slate', 'stone'] as const;
export type FormThemeNeutral = (typeof FORM_THEME_NEUTRALS)[number];

export const FORM_THEME_RADII = ['none', 'sm', 'md', 'lg'] as const;
export type FormThemeRadius = (typeof FORM_THEME_RADII)[number];

/** A theme as named tokens. The host decides what CSS each token becomes. */
export interface FormTheme {
	/** The preset it matches, or `null` once a token was changed by hand. */
	preset: string | null;
	mode: FormThemeMode;
	/** Hex color for main actions. */
	primary: string;
	/** Hex color for highlights. */
	accent: string;
	/** Grey family for surfaces, borders, and text. */
	neutral: FormThemeNeutral;
	radius: FormThemeRadius;
}

export interface FormThemePreset extends Omit<FormTheme, 'preset'> {
	id: string;
	label: string;
}

export const DEFAULT_FORM_THEME_PRESETS: readonly FormThemePreset[] = [
	{ id: 'default', label: 'Default', mode: 'system', primary: '#2563EB', accent: '#8B5CF6', neutral: 'zinc', radius: 'md' },
	{ id: 'ocean', label: 'Ocean', mode: 'system', primary: '#0284C7', accent: '#14B8A6', neutral: 'slate', radius: 'lg' },
	{ id: 'forest', label: 'Forest', mode: 'system', primary: '#15803D', accent: '#CA8A04', neutral: 'stone', radius: 'sm' },
	{ id: 'sunset', label: 'Sunset', mode: 'system', primary: '#EA580C', accent: '#DB2777', neutral: 'stone', radius: 'lg' },
	{ id: 'rose', label: 'Rose', mode: 'light', primary: '#E11D48', accent: '#F59E0B', neutral: 'zinc', radius: 'none' },
	{ id: 'midnight', label: 'Midnight', mode: 'dark', primary: '#6366F1', accent: '#22D3EE', neutral: 'slate', radius: 'md' },
];

export interface NeutralPalette {
	surface: string;
	border: string;
	text: string;
}

export const NEUTRAL_PALETTES: Record<FormThemeNeutral, { light: NeutralPalette; dark: NeutralPalette }> = {
	zinc: {
		light: { surface: '#FFFFFF', border: '#E4E4E7', text: '#A1A1AA' },
		dark: { surface: '#18181B', border: '#3F3F46', text: '#71717A' },
	},
	slate: {
		light: { surface: '#F8FAFC', border: '#CBD5E1', text: '#94A3B8' },
		dark: { surface: '#0F172A', border: '#334155', text: '#64748B' },
	},
	stone: {
		light: { surface: '#FAFAF9', border: '#D6D3D1', text: '#A8A29E' },
		dark: { surface: '#1C1917', border: '#44403C', text: '#78716C' },
	},
};

export const RADIUS_SIZES: Record<FormThemeRadius, string> = {
	none: '0rem',
	sm: '0.25rem',
	md: '0.5rem',
	lg: '0.75rem',
};

const TOKENS = ['mode', 'primary', 'accent', 'neutral', 'radius'] as const;

function sameToken(left: string, right: string): boolean {
	return left.toLowerCase() === right.toLowerCase();
}

/** The preset a stored theme matches. Tokens that are not stored are not compared. */
export function findFormThemePreset(
	theme: Partial<FormTheme> | null | undefined,
	presets: readonly FormThemePreset[],
): FormThemePreset | undefined {
	const stored = TOKENS.flatMap((token) => (theme?.[token] ? [[token, theme[token]] as const] : []));
	if (stored.length === 0) return undefined;
	return presets.find((preset) => stored.every(([token, value]) => sameToken(preset[token], value)));
}

/** Fills the gaps in a partly stored theme from a preset. */
export function completeFormTheme(theme: Partial<FormTheme> | null | undefined, base: FormThemePreset): FormTheme {
	const { mode, primary, accent, neutral, radius } = base;
	const stored = Object.fromEntries(Object.entries(theme ?? {}).filter(([, value]) => value));
	return { preset: null, mode, primary, accent, neutral, radius, ...stored };
}
