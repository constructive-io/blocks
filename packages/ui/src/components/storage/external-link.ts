/**
 * External links (Vimeo, YouTube, or any direct http(s) file URL) that a file
 * field can hold instead of a stored object. Pure helpers, no I/O.
 */

export type ExternalLinkProvider = 'vimeo' | 'youtube' | 'external';
export type ExternalLinkMode = 'any' | 'video';

export interface ExternalLink {
	url: string;
	provider: ExternalLinkProvider;
	/** Vimeo or YouTube video id. */
	videoId?: string;
	/** `video/vimeo`, `video/youtube`, or the type the path's extension names. */
	mime?: string;
}

const EXTENSION_MIME: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	gif: 'image/gif',
	webp: 'image/webp',
	avif: 'image/avif',
	svg: 'image/svg+xml',
	mp4: 'video/mp4',
	m4v: 'video/mp4',
	webm: 'video/webm',
	mov: 'video/quicktime',
	ogv: 'video/ogg',
	mp3: 'audio/mpeg',
	wav: 'audio/wav',
	pdf: 'application/pdf',
	doc: 'application/msword',
	docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	xls: 'application/vnd.ms-excel',
	xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	ppt: 'application/vnd.ms-powerpoint',
	pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
	csv: 'text/csv',
	txt: 'text/plain',
};

const YOUTUBE_ID = /^[\w-]{11}$/;

function youtubeId(url: URL, host: string): string | null {
	const [first, second] = url.pathname.split('/').filter(Boolean);
	const id = host === 'youtu.be'
		? first
		: host === 'youtube.com' || host === 'youtube-nocookie.com'
			? first === 'watch' ? url.searchParams.get('v') : ['shorts', 'embed', 'live', 'v'].includes(first ?? '') ? second : null
			: null;
	return id && YOUTUBE_ID.test(id) ? id : null;
}

function vimeoId(url: URL, host: string): string | null {
	if (host === 'vimeopro.com') {
		const match = url.pathname.match(/^\/[^/]+\/[^/]+\/video\/(\d+)(?:\/|$)/);
		return match?.[1] ?? null;
	}
	if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return null;
	const match = url.pathname.match(
		/^\/(?:video\/|manage\/videos\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/|showcase\/[^/]+\/video\/|album\/[^/]+\/video\/|ondemand\/[^/]+\/)?(\d+)(?:\/|$)/,
	);
	return match?.[1] ?? null;
}

/** True for Vimeo, Vimeo Pro, YouTube, or direct video file URLs. */
export function isVideoExternalLink(link: ExternalLink): boolean {
	return link.provider === 'vimeo' || link.provider === 'youtube' || Boolean(link.mime?.startsWith('video/'));
}

/** Null unless the text is an absolute http(s) URL, which is what the file column domains accept. */
export function parseExternalLink(input: string): ExternalLink | null {
	const text = input.trim();
	if (!/^https?:\/\/\S+$/i.test(text)) return null;
	let url: URL;
	try {
		url = new URL(text);
	} catch {
		return null;
	}
	// The domain check is case-sensitive about the scheme.
	const href = text.replace(/^https?/i, (scheme) => scheme.toLowerCase());
	const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
	const youtube = youtubeId(url, host);
	if (youtube) return { url: href, provider: 'youtube', videoId: youtube, mime: 'video/youtube' };
	const vimeo = vimeoId(url, host);
	if (vimeo) return { url: href, provider: 'vimeo', videoId: vimeo, mime: 'video/vimeo' };
	const extension = url.pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase();
	const mime = extension ? EXTENSION_MIME[extension] : undefined;
	return { url: href, provider: 'external', ...(mime ? { mime } : {}) };
}

/** The player page to frame for a Vimeo or YouTube link. */
export function externalEmbedUrl(link: ExternalLink): string | null {
	if (link.provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${link.videoId}`;
	if (link.provider === 'vimeo') {
		const url = new URL(link.url);
		// An unlisted video plays only with its hash, given as `?h=` or a trailing segment.
		const hash = url.searchParams.get('h') ?? url.pathname.match(/\/\d+\/([0-9a-f]+)\/?$/i)?.[1];
		return `https://player.vimeo.com/video/${link.videoId}${hash ? `?h=${encodeURIComponent(hash)}` : ''}`;
	}
	return null;
}

/** A still image for the link: YouTube publishes one per video id, Vimeo needs an API call. */
export function externalPosterUrl(link: ExternalLink): string | null {
	return link.provider === 'youtube' ? `https://i.ytimg.com/vi/${link.videoId}/hqdefault.jpg` : null;
}
