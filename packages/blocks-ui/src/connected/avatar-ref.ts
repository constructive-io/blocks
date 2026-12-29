import type { StorageTransport } from '@constructive-io/data';

/** Where an avatar value points: a Storage API file, or a URL that is shown as it is. */
export type AvatarRef = { fileId: string } | { url: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DISPLAY_URL = /^(https?:\/\/|data:image\/|blob:|\/)/i;

/**
 * Read an avatar column: an image or upload projection (`{ id, key, … }`, also
 * as JSON text), a file id, or a URL. Null when it names nothing that can be shown.
 */
export function readAvatarRef(value: unknown): AvatarRef | null {
	if (Array.isArray(value)) return readAvatarRef(value[0]);
	if (value && typeof value === 'object') {
		const { id, url } = value as { id?: unknown; url?: unknown };
		if (typeof id === 'string' && UUID.test(id)) return { fileId: id };
		return typeof url === 'string' ? readAvatarRef(url) : null;
	}
	if (typeof value !== 'string') return null;
	const text = value.trim();
	if (UUID.test(text)) return { fileId: text };
	if (DISPLAY_URL.test(text)) return { url: text };
	if (!text.startsWith('{')) return null;
	try {
		return readAvatarRef(JSON.parse(text));
	} catch {
		return null;
	}
}

/** Display URLs by file id, as thumbnails when the transport can pick a rendered version. */
export async function resolveImageUrls(
	transport: StorageTransport,
	fileIds: readonly string[],
	width: number,
): Promise<Map<string, string>> {
	const ids = [...new Set(fileIds)];
	if (ids.length === 0) return new Map();
	if (transport.getImageUrls) return transport.getImageUrls(ids, { width });
	const entries = await Promise.all(ids.map(async (id) => [id, await transport.getDownloadUrl(id)] as const));
	return new Map(entries.flatMap(([id, url]) => (url ? [[id, url] as const] : [])));
}

export function toError(value: unknown): Error {
	return value instanceof Error ? value : new Error(String(value));
}
