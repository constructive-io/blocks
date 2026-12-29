'use client';

import { createMimeRendererRegistry, defineMimeRenderer, type MimeRendererContext } from '@constructive-io/blocks-ui';
import { FileCode2 } from 'lucide-react';
import { lazy } from 'react';

function LatexCell({ filename, resolvedContent, content }: MimeRendererContext) {
	const inline = resolvedContent ?? content;
	const text = filename || (typeof inline === 'string' && inline.trim().slice(0, 80)) || 'LaTeX';

	return (
		<span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-border bg-muted px-2 py-1 text-xs text-foreground">
			<FileCode2 aria-hidden="true" className="size-3.5 shrink-0" />
			<span className="truncate">{text}</span>
		</span>
	);
}

export const latexMimeRenderer = defineMimeRenderer({
	id: 'latex',
	mimeTypes: ['application/x-tex', 'text/x-tex'],
	extensions: ['tex', 'latex'],
	capabilities: { view: true, edit: true },
	cell: LatexCell,
	card: lazy(() => import('./mime-card')),
	full: lazy(() => import('./mime-full')),
});

export function createLatexMimeRegistry() {
	return createMimeRendererRegistry([latexMimeRenderer]);
}
