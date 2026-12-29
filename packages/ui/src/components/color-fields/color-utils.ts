/** Hue is 0-360; saturation, brightness, and alpha are 0-1. */
export interface HsvaColor {
	h: number;
	s: number;
	v: number;
	a: number;
}

export const COLOR_FORMATS = ['hex', 'rgb', 'hsl'] as const;
export type ColorFormat = (typeof COLOR_FORMATS)[number];

export function clamp(value: number, min = 0, max = 1): number {
	return Math.min(max, Math.max(min, value));
}

export function hsvToRgb({ h, s, v }: Pick<HsvaColor, 'h' | 's' | 'v'>): [number, number, number] {
	const channel = (n: number) => {
		const k = (n + h / 60) % 6;
		return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
	};
	return [channel(5), channel(3), channel(1)];
}

/** Greys have no hue of their own, so `fallbackHue` keeps the hue slider where it was. */
export function rgbToHsv(r: number, g: number, b: number, fallbackHue = 0): Pick<HsvaColor, 'h' | 's' | 'v'> {
	const max = Math.max(r, g, b);
	const delta = max - Math.min(r, g, b);
	let h = fallbackHue;
	if (delta > 0) {
		if (max === r) h = 60 * (((g - b) / delta + 6) % 6);
		else if (max === g) h = 60 * ((b - r) / delta + 2);
		else h = 60 * ((r - g) / delta + 4);
	}
	return { h, s: max === 0 ? 0 : delta / max, v: max / 255 };
}

export function hsvToHsl({ h, s, v }: Pick<HsvaColor, 'h' | 's' | 'v'>): [number, number, number] {
	const l = v * (1 - s / 2);
	const range = Math.min(l, 1 - l);
	return [h, range === 0 ? 0 : (v - l) / range, l];
}

export function hslToHsv(h: number, s: number, l: number): Pick<HsvaColor, 'h' | 's' | 'v'> {
	const v = l + s * Math.min(l, 1 - l);
	return { h, s: v === 0 ? 0 : 2 * (1 - l / v), v };
}

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTION_PATTERN =
	/^(rgb|hsl)a?\(\s*([+-]?[\d.]+(?:%|deg)?)[\s,]+([+-]?[\d.]+%?)[\s,]+([+-]?[\d.]+%?)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i;

function readNumber(text: string): number {
	return Number(text.replace(/%|deg/i, ''));
}

/** An `rgb()` channel as 0-255. Each channel may be a number or a percentage. */
function readRgbChannel(text: string): number {
	return clamp(text.endsWith('%') ? (readNumber(text) * 255) / 100 : readNumber(text), 0, 255);
}

/** Reads hex (3, 4, 6, or 8 digits), `rgb()`, and `hsl()`; anything else is `null`. */
export function parseHsva(input: string | null | undefined): HsvaColor | null {
	const text = input?.trim() ?? '';

	const hexDigits = HEX_PATTERN.exec(text)?.[1];
	if (hexDigits) {
		const full = hexDigits.length <= 4 ? [...hexDigits].map((digit) => digit + digit).join('') : hexDigits;
		const byte = (index: number) => Number.parseInt(full.slice(index * 2, index * 2 + 2), 16);
		return { ...rgbToHsv(byte(0), byte(1), byte(2)), a: full.length === 8 ? byte(3) / 255 : 1 };
	}

	const match = FUNCTION_PATTERN.exec(text);
	if (!match) return null;
	const channels = [match[2]!, match[3]!, match[4]!] as const;
	const alpha = match[5] === undefined ? 1 : Number(match[5]) / (match[6] ? 100 : 1);
	const [first, second, third] = channels.map(readNumber) as [number, number, number];
	if (![first, second, third, alpha].every(Number.isFinite)) return null;

	const base =
		match[1]!.toLowerCase() === 'rgb'
			? rgbToHsv(readRgbChannel(channels[0]), readRgbChannel(channels[1]), readRgbChannel(channels[2]))
			: hslToHsv(((first % 360) + 360) % 360, clamp(second / 100), clamp(third / 100));
	return { ...base, a: clamp(alpha) };
}

/** `#RRGGBB`, or `#RRGGBBAA` once the color is translucent. */
export function toHex(color: HsvaColor): string {
	const bytes: number[] = hsvToRgb(color);
	const alpha = Math.round(clamp(color.a) * 255);
	if (alpha < 255) bytes.push(alpha);
	return `#${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** One decimal is enough for the text to parse back to the same hex. */
function tenths(value: number): number {
	return Math.round(value * 10) / 10;
}

export function formatColor(color: HsvaColor, format: ColorFormat): string {
	if (format === 'hex') return toHex(color);
	const alpha = color.a < 1 ? ` / ${tenths(color.a * 100)}%` : '';
	if (format === 'rgb') return `rgb(${hsvToRgb(color).join(' ')}${alpha})`;
	const [h, s, l] = hsvToHsl(color);
	return `hsl(${tenths(h) % 360} ${tenths(s * 100)}% ${tenths(l * 100)}%${alpha})`;
}

/** Red, green, and blue are 0-255; alpha is 0-1. */
export interface RgbChannels {
	r: number;
	g: number;
	b: number;
	a: number;
}

/** Splits any readable color into channels; `null` when it is not one. */
export function toRgbChannels(color: string): RgbChannels | null {
	const parsed = parseHsva(color);
	if (!parsed) return null;
	const [r, g, b] = hsvToRgb(parsed);
	return { r, g, b, a: Math.round(parsed.a * 1000) / 1000 };
}

/** Joins channels into hex. A color needs all three of red, green, and blue; alpha defaults to 1. */
export function fromRgbChannels({ r, g, b, a }: { [channel in keyof RgbChannels]?: unknown }): string {
	const channels = [r, g, b].map((channel) => (channel === null || channel === undefined || channel === '' ? Number.NaN : Number(channel)));
	if (!channels.every(Number.isFinite)) return '';
	const [red, green, blue] = channels.map((channel) => clamp(channel, 0, 255)) as [number, number, number];
	const alpha = a === null || a === undefined || a === '' ? 1 : Number(a);
	return toHex({ ...rgbToHsv(red, green, blue), a: Number.isFinite(alpha) ? clamp(alpha) : 1 });
}
