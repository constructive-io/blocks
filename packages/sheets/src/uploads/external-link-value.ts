import type { ColumnModel } from '@constructive-io/data';
import type { ExternalLink } from '@constructive-io/ui/storage';

/** The element a file column stores for an external link: the URL for a link column, else the file document. */
export function externalLinkElement(column: Pick<ColumnModel, 'value'>, link: ExternalLink): unknown {
	const kind = column.value.file?.kind;
	if (kind === 'attachment') return link.url;
	// A Vimeo or YouTube link shows as a poster; a link with no extension may well be an image.
	if (kind === 'image' && link.provider === 'external' && link.mime && !link.mime.startsWith('image/')) {
		throw new Error('This column takes images. Enter an image, Vimeo or YouTube link.');
	}
	return { url: link.url, provider: link.provider, ...(link.mime ? { mime: link.mime } : {}) };
}
