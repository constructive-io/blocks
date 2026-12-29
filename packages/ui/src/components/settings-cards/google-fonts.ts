import type { GoogleFontItem } from './types';

export interface ParsedGoogleFont {
	family: string;
	spec: string;
	stylesCount: number;
}

const GOOGLE_FONTS_HOSTS = new Set(['fonts.googleapis.com']);
const PLAIN_FAMILY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s-]{0,79}$/;

function decodeHtmlEntities(input: string): string {
	return input
		.replace(/&amp;/gi, '&')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;|&apos;/gi, "'");
}

function normalizeFamilyName(raw: string): string {
	return raw.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();
}

function encodeFamilyName(family: string): string {
	return encodeURIComponent(family).replace(/%20/g, '+');
}

const CSS2_AXIS_TAG_PATTERN = /^(?:[a-z]{2,4}|[A-Z]{4})$/;
const CSS2_NUMBER_PATTERN = /^-?\d+(?:\.\d+)?$/;

function isValidCss2AxisValue(axis: string, rawValue: string): boolean {
	const rangeParts = rawValue.split('..');
	if (rangeParts.length > 2) return false;

	const numbers: number[] = [];
	for (const part of rangeParts) {
		if (!CSS2_NUMBER_PATTERN.test(part)) return false;
		const parsed = Number(part);
		if (!Number.isFinite(parsed)) return false;
		numbers.push(parsed);
	}
	if (numbers.length === 2 && numbers[0] > numbers[1]) return false;

	if (axis === 'ital') {
		return numbers.every((n) => n === 0 || n === 1);
	}
	if (axis === 'wght') {
		return numbers.every((n) => n >= 1 && n <= 1000);
	}
	return true;
}

function validateCss2Axes(rawAxes: string): { tuplesCount: number } | null {
	const atIndex = rawAxes.indexOf('@');
	if (atIndex <= 0 || atIndex === rawAxes.length - 1) return null;
	if (rawAxes.indexOf('@', atIndex + 1) !== -1) return null;

	const axesPart = rawAxes.slice(0, atIndex).trim();
	const tuplesPart = rawAxes.slice(atIndex + 1).trim();
	if (!axesPart || !tuplesPart) return null;

	const axes = axesPart.split(',').map((axis) => axis.trim());
	const seenAxes = new Set<string>();
	for (const axis of axes) {
		if (!CSS2_AXIS_TAG_PATTERN.test(axis) || seenAxes.has(axis)) return null;
		seenAxes.add(axis);
	}

	const tuples = tuplesPart.split(';').map((entry) => entry.trim());
	if (tuples.length === 0 || tuples.some((entry) => !entry)) return null;

	for (const tuple of tuples) {
		const values = tuple.split(',').map((val) => val.trim());
		if (values.length !== axes.length) return null;
		for (let i = 0; i < axes.length; i += 1) {
			if (!isValidCss2AxisValue(axes[i], values[i])) return null;
		}
	}

	return { tuplesCount: tuples.length };
}

function parseCss2FamilyParam(param: string): ParsedGoogleFont | null {
	const colonIndex = param.indexOf(':');
	const rawFamily = colonIndex === -1 ? param : param.slice(0, colonIndex);
	const rawAxes = colonIndex === -1 ? '' : param.slice(colonIndex + 1).trim();
	const family = normalizeFamilyName(rawFamily);
	if (!family || !PLAIN_FAMILY_PATTERN.test(family)) return null;

	if (!rawAxes) {
		return {
			family,
			spec: encodeFamilyName(family),
			stylesCount: 1,
		};
	}

	const validated = validateCss2Axes(rawAxes);
	if (!validated) return null;

	return {
		family,
		spec: `${encodeFamilyName(family)}:${rawAxes}`,
		stylesCount: validated.tuplesCount,
	};
}

const CSS1_NAMED_WEIGHTS: Record<string, number> = {
	thin: 100,
	hairline: 100,
	extralight: 200,
	ultralight: 200,
	light: 300,
	regular: 400,
	normal: 400,
	book: 400,
	r: 400,
	medium: 500,
	semibold: 600,
	demibold: 600,
	bold: 700,
	b: 700,
	extrabold: 800,
	ultrabold: 800,
	black: 900,
	heavy: 900,
};

function parseCss1Variant(token: string): { ital: 0 | 1; weight: number } | null {
	const cleaned = token.trim().toLowerCase();
	if (!cleaned) return null;
	if (cleaned === 'italic' || cleaned === 'i') return { ital: 1, weight: 400 };
	if (cleaned === 'bi') return { ital: 1, weight: 700 };

	const namedWeight = CSS1_NAMED_WEIGHTS[cleaned];
	if (namedWeight !== undefined) return { ital: 0, weight: namedWeight };

	for (const suffix of ['italic', 'i']) {
		if (cleaned.endsWith(suffix)) {
			const base = cleaned.slice(0, -suffix.length);
			const italicWeight = CSS1_NAMED_WEIGHTS[base];
			if (italicWeight !== undefined) return { ital: 1, weight: italicWeight };
		}
	}

	const match = /^(\d{3})(i|italic)?$/.exec(cleaned);
	if (!match) return null;
	const weight = Number(match[1]);
	if (!Number.isFinite(weight) || weight < 100 || weight > 1000) return null;
	return { ital: match[2] ? 1 : 0, weight };
}

function parseCss1FamilyParam(param: string): ParsedGoogleFont[] {
	const results: ParsedGoogleFont[] = [];
	for (const segment of param.split('|')) {
		const trimmed = segment.trim();
		if (!trimmed) continue;
		const colonIndex = trimmed.indexOf(':');
		const rawFamily = colonIndex === -1 ? trimmed : trimmed.slice(0, colonIndex);
		const rawVariants = colonIndex === -1 ? '' : trimmed.slice(colonIndex + 1).trim();
		const family = normalizeFamilyName(rawFamily);
		if (!family || !PLAIN_FAMILY_PATTERN.test(family)) continue;

		if (!rawVariants) {
			results.push({
				family,
				spec: encodeFamilyName(family),
				stylesCount: 1,
			});
			continue;
		}

		const variantTokens = rawVariants.split(',').map((token) => token.trim()).filter(Boolean);
		const parsedVariants = variantTokens
			.map(parseCss1Variant)
			.filter((entry): entry is { ital: 0 | 1; weight: number } => entry !== null);

		if (parsedVariants.length === 0) {
			results.push({
				family,
				spec: encodeFamilyName(family),
				stylesCount: Math.max(1, variantTokens.length),
			});
			continue;
		}

		// Deduplicate and sort tuples in Google Fonts CSS2 required order (ital ASC, weight ASC).
		const seen = new Set<string>();
		const unique = parsedVariants
			.filter((entry) => {
				const key = `${entry.ital},${entry.weight}`;
				if (seen.has(key)) return false;
				seen.add(key);
				return true;
			})
			.sort((a, b) => (a.ital - b.ital) || (a.weight - b.weight));

		const hasItalic = unique.some((entry) => entry.ital === 1);
		const axisSpec = hasItalic
			? `ital,wght@${unique.map((entry) => `${entry.ital},${entry.weight}`).join(';')}`
			: `wght@${unique.map((entry) => String(entry.weight)).join(';')}`;

		results.push({
			family,
			spec: `${encodeFamilyName(family)}:${axisSpec}`,
			stylesCount: unique.length,
		});
	}
	return results;
}

function parseGoogleFontsUrl(rawUrl: string): ParsedGoogleFont[] {
	const normalized = rawUrl.trim().startsWith('//') ? `https:${rawUrl.trim()}` : rawUrl.trim();
	let url: URL;
	try {
		url = new URL(normalized);
	} catch {
		return [];
	}

	if (!GOOGLE_FONTS_HOSTS.has(url.hostname.toLowerCase())) {
		return [];
	}

	const pathname = url.pathname.replace(/\/+$/, '');
	const isCss2 = pathname === '/css2';
	const isCss1 = pathname === '/css';
	if (!isCss2 && !isCss1) return [];

	const familyParams = url.searchParams.getAll('family');
	if (familyParams.length === 0) return [];

	const parsed: ParsedGoogleFont[] = [];
	for (const param of familyParams) {
		if (isCss2) {
			const item = parseCss2FamilyParam(param);
			if (item) parsed.push(item);
		} else {
			parsed.push(...parseCss1FamilyParam(param));
		}
	}
	return parsed;
}

function extractCandidateUrls(snippet: string): string[] {
	const urls: string[] = [];
	const decoded = decodeHtmlEntities(snippet);

	// 1. href="..." or href='...' inside <link> tags
	const hrefRegex = /href\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
	for (const match of decoded.matchAll(hrefRegex)) {
		const candidate = match[1] ?? match[2];
		if (candidate) urls.push(candidate.trim());
	}

	// 2. @import url(...) or @import "..."
	const importUrlRegex = /@import\s+(?:url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)|"([^"]+)"|'([^']+)')/gi;
	for (const match of decoded.matchAll(importUrlRegex)) {
		const candidate = match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5];
		if (candidate) urls.push(candidate.trim());
	}

	// 3. Bare Google Fonts URLs
	if (urls.length === 0) {
		const bareUrlRegex = /(?:https?:)?\/\/fonts\.googleapis\.com\/css2?\?[^\s"'<>)]+/gi;
		for (const match of decoded.matchAll(bareUrlRegex)) {
			if (match[0]) urls.push(match[0].trim());
		}
	}

	return urls;
}

function extractStaticWeightTuples(spec: string): { ital: 0 | 1; weight: number }[] | null {
	const colonIndex = spec.indexOf(':');
	if (colonIndex === -1) {
		return [{ ital: 0, weight: 400 }];
	}
	const rawAxes = spec.slice(colonIndex + 1).trim();
	const atIndex = rawAxes.indexOf('@');
	if (atIndex === -1) return null;
	const axes = rawAxes.slice(0, atIndex).trim();
	const tuplesPart = rawAxes.slice(atIndex + 1).trim();
	if (!tuplesPart || tuplesPart.includes('..')) return null;

	if (axes === 'wght') {
		const tuples: { ital: 0 | 1; weight: number }[] = [];
		for (const entry of tuplesPart.split(';')) {
			const weight = Number(entry.trim());
			if (!Number.isInteger(weight) || weight < 1 || weight > 1000) return null;
			tuples.push({ ital: 0, weight });
		}
		return tuples;
	}

	if (axes === 'ital,wght') {
		const tuples: { ital: 0 | 1; weight: number }[] = [];
		for (const entry of tuplesPart.split(';')) {
			const parts = entry.split(',').map((part) => part.trim());
			if (parts.length !== 2) return null;
			const ital = Number(parts[0]);
			const weight = Number(parts[1]);
			if ((ital !== 0 && ital !== 1) || !Number.isInteger(weight) || weight < 1 || weight > 1000) return null;
			tuples.push({ ital: ital as 0 | 1, weight });
		}
		return tuples;
	}

	return null;
}

function mergeFontSpec(
	family: string,
	current: Pick<ParsedGoogleFont, 'spec' | 'stylesCount'>,
	next: Pick<ParsedGoogleFont, 'spec' | 'stylesCount'>,
): Pick<ParsedGoogleFont, 'spec' | 'stylesCount'> {
	if (current.spec === next.spec) {
		return { spec: current.spec, stylesCount: Math.max(current.stylesCount, next.stylesCount) };
	}

	const currentTuples = extractStaticWeightTuples(current.spec);
	const nextTuples = extractStaticWeightTuples(next.spec);
	if (currentTuples && nextTuples) {
		const seen = new Set<string>();
		const merged = [...currentTuples, ...nextTuples]
			.filter((entry) => {
				const key = `${entry.ital},${entry.weight}`;
				if (seen.has(key)) return false;
				seen.add(key);
				return true;
			})
			.sort((a, b) => (a.ital - b.ital) || (a.weight - b.weight));

		if (
			merged.length === 1 &&
			merged[0].ital === 0 &&
			merged[0].weight === 400 &&
			!current.spec.includes(':') &&
			!next.spec.includes(':')
		) {
			return { spec: encodeFamilyName(family), stylesCount: 1 };
		}

		const hasItalic = merged.some((entry) => entry.ital === 1);
		const axisSpec = hasItalic
			? `ital,wght@${merged.map((entry) => `${entry.ital},${entry.weight}`).join(';')}`
			: `wght@${merged.map((entry) => String(entry.weight)).join(';')}`;

		return {
			spec: `${encodeFamilyName(family)}:${axisSpec}`,
			stylesCount: merged.length,
		};
	}

	if (next.stylesCount >= current.stylesCount || (next.spec.includes(':') && !current.spec.includes(':'))) {
		return { spec: next.spec, stylesCount: next.stylesCount };
	}
	return { spec: current.spec, stylesCount: current.stylesCount };
}

function dedupeParsedFonts(fonts: readonly ParsedGoogleFont[]): ParsedGoogleFont[] {
	const byKey = new Map<string, ParsedGoogleFont>();
	for (const font of fonts) {
		const key = font.family.toLowerCase();
		const existing = byKey.get(key);
		if (!existing) {
			byKey.set(key, font);
		} else {
			const merged = mergeFontSpec(existing.family, existing, font);
			byKey.set(key, {
				family: existing.family,
				spec: merged.spec,
				stylesCount: merged.stylesCount,
			});
		}
	}
	return Array.from(byKey.values());
}

/**
 * Parse a Google Fonts snippet into structured font family entries.
 * Supports:
 * - CSS2 `<link href="https://fonts.googleapis.com/css2?family=...">` (including multi-link embed blocks)
 * - Legacy CSS1 `<link href="http://fonts.googleapis.com/css?family=...">`
 * - CSS `@import url(...)` rules (with or without `<style>`)
 * - Bare Google Fonts URLs
 * - Plain font family names (comma or newline separated)
 */
export function parseGoogleFontsSnippet(snippet: string): ParsedGoogleFont[] {
	const trimmed = snippet.trim();
	if (!trimmed) return [];

	const candidateUrls = extractCandidateUrls(trimmed);
	if (candidateUrls.length > 0) {
		const fromUrls: ParsedGoogleFont[] = [];
		for (const url of candidateUrls) {
			fromUrls.push(...parseGoogleFontsUrl(url));
		}
		return dedupeParsedFonts(fromUrls);
	}

	// Reject non-Google-Fonts HTML, CSS rules, or URLs instead of treating them as plain family names.
	if (/[<>={};/@]/.test(trimmed) || /https?:/i.test(trimmed)) {
		return [];
	}

	const plainFonts: ParsedGoogleFont[] = [];
	for (const segment of trimmed.split(/[,\n]+/)) {
		const family = normalizeFamilyName(segment.replace(/^["']|["']$/g, ''));
		if (!family || !PLAIN_FAMILY_PATTERN.test(family)) continue;
		plainFonts.push({
			family,
			spec: encodeFamilyName(family),
			stylesCount: 1,
		});
	}

	return dedupeParsedFonts(plainFonts);
}

/**
 * Merge newly parsed Google Fonts into an existing list, preserving existing
 * fonts and their enabled states while avoiding case-insensitive duplicates.
 */
export function mergeGoogleFonts(
	existing: readonly GoogleFontItem[],
	incoming: readonly ParsedGoogleFont[],
	defaultEnabled = true,
): GoogleFontItem[] {
	const result = existing.map((item) => ({ ...item }));
	const indexByKey = new Map<string, number>();
	result.forEach((item, index) => {
		indexByKey.set(item.family.toLowerCase(), index);
	});

	for (const next of dedupeParsedFonts(incoming)) {
		const key = next.family.toLowerCase();
		const existingIndex = indexByKey.get(key);
		if (existingIndex === undefined) {
			indexByKey.set(key, result.length);
			result.push({
				family: next.family,
				spec: next.spec,
				stylesCount: next.stylesCount,
				enabled: defaultEnabled,
			});
		} else {
			const current = result[existingIndex];
			const merged = mergeFontSpec(current.family, current, next);
			result[existingIndex] = {
				...current,
				spec: merged.spec,
				stylesCount: merged.stylesCount,
			};
		}
	}

	return result;
}

/**
 * Build a Google Fonts CSS2 stylesheet URL for the provided font specs.
 */
export function buildGoogleFontsStylesheetUrl(fonts: readonly Pick<GoogleFontItem, 'spec'>[]): string | null {
	const specs = fonts.map((font) => font.spec.trim()).filter(Boolean);
	if (specs.length === 0) return null;
	return `https://fonts.googleapis.com/css2?${specs.map((spec) => `family=${spec}`).join('&')}&display=swap`;
}

/**
 * Inject, update, or remove a managed Google Fonts `<link rel="stylesheet">`
 * element in `document.head`.
 */
export function syncGoogleFontsStylesheetLink(
	linkKey: string,
	href: string | null,
	doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): HTMLLinkElement | null {
	if (!doc?.head) return null;
	const selector = `link[data-constructive-google-fonts="${linkKey}"]`;
	const existing = doc.head.querySelector<HTMLLinkElement>(selector);

	if (!href) {
		existing?.remove();
		return null;
	}

	if (existing) {
		if (existing.getAttribute('href') !== href) {
			existing.setAttribute('href', href);
		}
		return existing;
	}

	const link = doc.createElement('link');
	link.rel = 'stylesheet';
	link.href = href;
	link.setAttribute('data-constructive-google-fonts', linkKey);
	doc.head.appendChild(link);
	return link;
}
