/** Theme-safe palette tokens. Same names and tints as the Sheets `BadgeTone` pills. */
export const COLOR_TONES = ['neutral', 'blue', 'green', 'amber', 'red', 'purple', 'pink', 'teal'] as const;
export type ColorTone = (typeof COLOR_TONES)[number];

export interface ColorToneStyle {
	label: string;
	pill: string;
	dot: string;
}

export const COLOR_TONE_STYLES: Record<ColorTone, ColorToneStyle> = {
	neutral: { label: 'Neutral', pill: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
	blue: {
		label: 'Blue',
		pill: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
		dot: 'bg-blue-500 dark:bg-blue-400',
	},
	green: {
		label: 'Green',
		pill: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
		dot: 'bg-emerald-500 dark:bg-emerald-400',
	},
	amber: {
		label: 'Amber',
		pill: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
		dot: 'bg-amber-500 dark:bg-amber-400',
	},
	red: {
		label: 'Red',
		pill: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
		dot: 'bg-rose-500 dark:bg-rose-400',
	},
	purple: {
		label: 'Purple',
		pill: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
		dot: 'bg-violet-500 dark:bg-violet-400',
	},
	pink: {
		label: 'Pink',
		pill: 'bg-pink-50 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300',
		dot: 'bg-pink-500 dark:bg-pink-400',
	},
	teal: {
		label: 'Teal',
		pill: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
		dot: 'bg-teal-500 dark:bg-teal-400',
	},
};

export function isColorTone(value: unknown): value is ColorTone {
	return typeof value === 'string' && (COLOR_TONES as readonly string[]).includes(value);
}
