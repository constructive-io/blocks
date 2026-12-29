import type { MimeContent, MimeFileVariant } from './types';

export function safeMediaUrl(value: string | undefined): string | undefined {
	if (typeof value !== 'string' || !value.trim()) return undefined;
	try {
		const protocol = new URL(value, 'https://preview.invalid').protocol;
		if (protocol === 'http:' || protocol === 'https:' || protocol === 'blob:') return value.trim();
	} catch {
		return undefined;
	}
}

export function textContent(content: MimeContent | undefined): string | undefined {
	if (typeof content === 'string') return content;
	if (content != null) return new TextDecoder().decode(content);
}

export function usableImageVariants(variants: MimeFileVariant[] | undefined): MimeFileVariant[] {
	return (Array.isArray(variants) ? variants : []).flatMap((variant) => {
		const url = safeMediaUrl(variant?.url);
		if (!url || (variant.mimeType && !variant.mimeType.toLowerCase().startsWith('image/'))) return [];
		return [{ ...variant, url }];
	}).sort((a, b) => (a.width || Infinity) - (b.width || Infinity));
}
