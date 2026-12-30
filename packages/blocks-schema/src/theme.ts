/**
 * Canonical semantic theme tokens for Constructive UI documents and forms.
 *
 * Every field is a named token (never raw CSS, inline styles, or class names)
 * so hosts render themes consistently across light/dark modes and platforms.
 */

export const FORM_THEME_STYLE_PRESETS = [
	'classic',
	'borderless',
	'muted',
	'outline',
	'raised',
	'soft',
	'monochrome',
] as const;
export type FormThemeStylePreset = (typeof FORM_THEME_STYLE_PRESETS)[number];

export const FORM_THEME_MODES = ['light', 'dark', 'system'] as const;
export type FormThemeMode = (typeof FORM_THEME_MODES)[number];

export const FORM_THEME_SURFACES = ['card', 'plain', 'tinted', 'outlined', 'elevated'] as const;
export type FormThemeSurface = (typeof FORM_THEME_SURFACES)[number];

export const FORM_THEME_INPUT_STYLES = ['outline', 'filled', 'underline'] as const;
export type FormThemeInputStyle = (typeof FORM_THEME_INPUT_STYLES)[number];

export const FORM_THEME_NEUTRALS = ['zinc', 'slate', 'stone'] as const;
export type FormThemeNeutral = (typeof FORM_THEME_NEUTRALS)[number];

export const FORM_THEME_RADII = ['none', 'sm', 'md', 'lg'] as const;
export type FormThemeRadius = (typeof FORM_THEME_RADII)[number];

export const FORM_THEME_FONT_FAMILIES = ['sans', 'serif', 'mono', 'rounded'] as const;
export type FormThemeFontFamily = (typeof FORM_THEME_FONT_FAMILIES)[number];

export const FORM_THEME_FONT_SCALES = ['sm', 'md', 'lg'] as const;
export type FormThemeFontScale = (typeof FORM_THEME_FONT_SCALES)[number];

export const FORM_THEME_HEADING_WEIGHTS = ['normal', 'medium', 'semibold', 'bold'] as const;
export type FormThemeHeadingWeight = (typeof FORM_THEME_HEADING_WEIGHTS)[number];

export const FORM_THEME_HEADER_LAYOUTS = ['left', 'center', 'banner', 'none'] as const;
export type FormThemeHeaderLayout = (typeof FORM_THEME_HEADER_LAYOUTS)[number];

export const FORM_THEME_HEADER_COVER_TONES = ['none', 'subtle', 'primary', 'accent'] as const;
export type FormThemeHeaderCoverTone = (typeof FORM_THEME_HEADER_COVER_TONES)[number];

export const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** A theme as named semantic tokens. The host decides how each token renders. */
export interface FormTheme {
	/** The preset id it matches, or `null` once a visual token is overridden. */
	preset: string | null;
	mode: FormThemeMode;
	/** Container surface treatment. */
	surface: FormThemeSurface;
	/** Input field chrome treatment. */
	inputStyle: FormThemeInputStyle;
	/** Hex color for main actions. */
	primary: string;
	/** Hex color for highlights and secondary accents. */
	accent: string;
	/** Grey family for surfaces, borders, and text. */
	neutral: FormThemeNeutral;
	/** Corner radius scale. */
	radius: FormThemeRadius;
	/** Semantic font stack family. */
	fontFamily: FormThemeFontFamily;
	/** Relative typography scale. */
	fontScale: FormThemeFontScale;
	/** Heading weight token. */
	headingWeight: FormThemeHeadingWeight;
	/** Header alignment and layout style. */
	headerLayout: FormThemeHeaderLayout;
	/** Header cover strip tone. */
	headerCoverTone: FormThemeHeaderCoverTone;
	/** Optional header title; omitted when unset. */
	headerTitle?: string;
	/** Optional header subtitle; omitted when unset. */
	headerSubtitle?: string;
	/** Optional header logo URL (`https://`, `http://`, or `/` path); omitted when unset. */
	headerLogoUrl?: string;
}

export interface FormThemePreset
	extends Omit<FormTheme, 'preset' | 'headerTitle' | 'headerSubtitle' | 'headerLogoUrl'> {
	id: string;
	label: string;
	description?: string;
}

export const DEFAULT_FORM_THEME_PRESETS: readonly FormThemePreset[] = [
	{
		id: 'classic',
		label: 'Classic',
		description: 'Bordered card with outlined inputs',
		mode: 'system',
		surface: 'card',
		inputStyle: 'outline',
		primary: '#2563EB',
		accent: '#6366F1',
		neutral: 'zinc',
		radius: 'md',
		fontFamily: 'sans',
		fontScale: 'md',
		headingWeight: 'semibold',
		headerLayout: 'left',
		headerCoverTone: 'none',
	},
	{
		id: 'borderless',
		label: 'Borderless',
		description: 'Flush canvas with underline fields',
		mode: 'system',
		surface: 'plain',
		inputStyle: 'underline',
		primary: '#18181B',
		accent: '#52525B',
		neutral: 'zinc',
		radius: 'none',
		fontFamily: 'sans',
		fontScale: 'md',
		headingWeight: 'medium',
		headerLayout: 'left',
		headerCoverTone: 'none',
	},
	{
		id: 'muted',
		label: 'Muted',
		description: 'Soft tinted surface and filled fields',
		mode: 'system',
		surface: 'tinted',
		inputStyle: 'filled',
		primary: '#475569',
		accent: '#0EA5E9',
		neutral: 'stone',
		radius: 'md',
		fontFamily: 'sans',
		fontScale: 'md',
		headingWeight: 'medium',
		headerLayout: 'left',
		headerCoverTone: 'subtle',
	},
	{
		id: 'outline',
		label: 'Outline',
		description: 'Crisp hairline borders and mono type',
		mode: 'system',
		surface: 'outlined',
		inputStyle: 'outline',
		primary: '#0284C7',
		accent: '#14B8A6',
		neutral: 'slate',
		radius: 'sm',
		fontFamily: 'mono',
		fontScale: 'sm',
		headingWeight: 'semibold',
		headerLayout: 'left',
		headerCoverTone: 'none',
	},
	{
		id: 'raised',
		label: 'Raised',
		description: 'Elevated card with banner header',
		mode: 'system',
		surface: 'elevated',
		inputStyle: 'outline',
		primary: '#4F46E5',
		accent: '#06B6D4',
		neutral: 'zinc',
		radius: 'lg',
		fontFamily: 'sans',
		fontScale: 'md',
		headingWeight: 'semibold',
		headerLayout: 'banner',
		headerCoverTone: 'primary',
	},
	{
		id: 'soft',
		label: 'Soft',
		description: 'Rounded controls on warm tinted card',
		mode: 'system',
		surface: 'tinted',
		inputStyle: 'filled',
		primary: '#EA580C',
		accent: '#DB2777',
		neutral: 'stone',
		radius: 'lg',
		fontFamily: 'rounded',
		fontScale: 'md',
		headingWeight: 'semibold',
		headerLayout: 'center',
		headerCoverTone: 'subtle',
	},
	{
		id: 'monochrome',
		label: 'Monochrome',
		description: 'High-contrast ink and editorial serif',
		mode: 'system',
		surface: 'outlined',
		inputStyle: 'outline',
		primary: '#18181B',
		accent: '#71717A',
		neutral: 'zinc',
		radius: 'sm',
		fontFamily: 'serif',
		fontScale: 'md',
		headingWeight: 'bold',
		headerLayout: 'center',
		headerCoverTone: 'none',
	},
];

export const FORM_THEME_STYLE_TOKENS = [
	'mode',
	'surface',
	'inputStyle',
	'primary',
	'accent',
	'neutral',
	'radius',
	'fontFamily',
	'fontScale',
	'headingWeight',
	'headerLayout',
	'headerCoverTone',
] as const;

export const FORM_THEME_CONTENT_TOKENS = ['headerTitle', 'headerSubtitle', 'headerLogoUrl'] as const;

export const FORM_THEME_BINDING_PARTS = [
	'preset',
	...FORM_THEME_STYLE_TOKENS,
	...FORM_THEME_CONTENT_TOKENS,
] as const;

function sameToken(left: string, right: string): boolean {
	return left.toLowerCase() === right.toLowerCase();
}

const SAFE_HTTP_URL_PATTERN = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

/** Validates that a logo URL uses a safe http(s) or root-relative path. */
export function isSafeThemeLogoUrl(url: string): boolean {
	const trimmed = url.trim();
	if (!trimmed) return false;
	if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !/\s/.test(trimmed)) return true;
	return SAFE_HTTP_URL_PATTERN.test(trimmed);
}

/**
 * The preset a stored theme matches.
 * Compares only the visual style tokens present on `theme` so partial
 * `fieldBindings` and custom header text do not break preset matching.
 */
export function findFormThemePreset(
	theme: Partial<FormTheme> | null | undefined,
	presets: readonly FormThemePreset[] = DEFAULT_FORM_THEME_PRESETS,
): FormThemePreset | undefined {
	const stored = FORM_THEME_STYLE_TOKENS.flatMap((token) =>
		theme?.[token] ? [[token, theme[token]] as const] : [],
	);
	if (stored.length === 0) return undefined;
	const matches = (preset: FormThemePreset) =>
		stored.every(([token, value]) => sameToken(preset[token], value));
	if (theme?.preset) {
		const preferred = presets.find((preset) => preset.id === theme.preset && matches(preset));
		if (preferred) return preferred;
	}
	return presets.find(matches);
}

/** Fills missing visual tokens in a partial theme from a base preset, omitting empty header text. */
export function completeFormTheme(
	theme: Partial<FormTheme> | null | undefined,
	base?: FormThemePreset,
): FormTheme {
	const fallback =
		base ??
		findFormThemePreset(theme, DEFAULT_FORM_THEME_PRESETS) ??
		(theme?.preset ? DEFAULT_FORM_THEME_PRESETS.find((preset) => preset.id === theme.preset) : undefined) ??
		DEFAULT_FORM_THEME_PRESETS[0]!;
	const result: FormTheme = {
		preset: null,
		mode: theme?.mode ?? fallback.mode,
		surface: theme?.surface ?? fallback.surface,
		inputStyle: theme?.inputStyle ?? fallback.inputStyle,
		primary: theme?.primary || fallback.primary,
		accent: theme?.accent || fallback.accent,
		neutral: theme?.neutral ?? fallback.neutral,
		radius: theme?.radius ?? fallback.radius,
		fontFamily: theme?.fontFamily ?? fallback.fontFamily,
		fontScale: theme?.fontScale ?? fallback.fontScale,
		headingWeight: theme?.headingWeight ?? fallback.headingWeight,
		headerLayout: theme?.headerLayout ?? fallback.headerLayout,
		headerCoverTone: theme?.headerCoverTone ?? fallback.headerCoverTone,
	};
	if (theme?.headerTitle) result.headerTitle = theme.headerTitle;
	if (theme?.headerSubtitle) result.headerSubtitle = theme.headerSubtitle;
	if (theme?.headerLogoUrl) result.headerLogoUrl = theme.headerLogoUrl;
	return result;
}
