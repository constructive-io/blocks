'use client';

import type { MimeRendererContext } from '@constructive-io/blocks-ui';
import { LatexMimeSource } from './mime-source';
import { FormulaPreview } from './preview';

export default function LatexMimeCard(context: MimeRendererContext) {
	return (
		<section aria-label="LaTeX card" className="w-full min-w-0 max-w-[440px] space-y-2 rounded-md border border-border bg-background p-3">
			<h3 className="truncate text-sm font-medium text-foreground">{context.filename ?? 'LaTeX'}</h3>
			<LatexMimeSource {...context}>
				{(source) => <FormulaPreview formula={{ source }} />}
			</LatexMimeSource>
		</section>
	);
}
