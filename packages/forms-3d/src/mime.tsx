import { createMimeRendererRegistry, defineMimeRenderer, type MimeRendererContext } from '@constructive-io/blocks-ui';
import { lazy } from 'react';

import { formatOf, THREE_D_EXTENSIONS, THREE_D_MIME_TYPES } from './formats';

const CardViewer = lazy(() => import('./mime-viewer').then(({ ThreeDCardViewer }) => ({ default: ThreeDCardViewer })));
const FullViewer = lazy(() => import('./mime-viewer').then(({ ThreeDFullViewer }) => ({ default: ThreeDFullViewer })));

function SceneAssetCell({ filename, mimeType, file }: MimeRendererContext) {
	const format = formatOf(mimeType, filename, file?.url, file?.storageUri)?.toUpperCase() ?? '3D';
	const size = file?.size;
	return (
		<span className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
			<span className="font-semibold text-foreground">{format}</span>
			{filename && <span className="truncate" title={filename}>{filename}</span>}
			{size !== undefined && Number.isFinite(size) && size >= 0 && (
				<span className="shrink-0">{size < 1000 ? `${size} B` : `${(size / 1000).toFixed(1)} KB`}</span>
			)}
		</span>
	);
}

export const threeDMimeRenderer = defineMimeRenderer({
	id: 'constructive-3d',
	mimeTypes: [...THREE_D_MIME_TYPES],
	extensions: [...THREE_D_EXTENSIONS],
	match: ({ file }) => Boolean(formatOf(undefined, file?.url, file?.storageUri)),
	capabilities: { view: true, edit: false },
	cell: SceneAssetCell,
	card: CardViewer,
	full: FullViewer,
});

export function createThreeDMimeRegistry() {
	return createMimeRendererRegistry([threeDMimeRenderer]);
}
