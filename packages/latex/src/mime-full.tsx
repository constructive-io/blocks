'use client';

import type { MimeRendererContext } from '@constructive-io/blocks-ui';
import { useState } from 'react';

import { LatexMimeSource } from './mime-source';
import { FormulaPreview } from './preview';

function LatexViewer({ source, onChange }: { source: string; onChange?: (source: string) => void }) {
	const [draft, setDraft] = useState<{ source: string; value: string }>();
	const current = onChange && draft?.source === source ? draft.value : source;

	return (
		<div className="grid min-w-0 gap-3">
			{onChange && (
				<label className="grid gap-1 text-sm font-medium text-foreground">
					LaTeX source
					<textarea
						className="min-h-40 w-full resize-y rounded-md border border-border bg-muted p-3 font-mono text-sm font-normal text-foreground"
						value={current}
						onChange={(event) => {
							const next = event.currentTarget.value;
							setDraft({ source, value: next });
							onChange(next);
						}}
					/>
				</label>
			)}
			<FormulaPreview formula={{ source: current }} />
		</div>
	);
}

export default function LatexMimeFull(context: MimeRendererContext) {
	return (
		<section aria-label="LaTeX viewer" className="w-full min-w-0 space-y-3 rounded-md border border-border bg-background p-4">
			<h3 className="truncate text-sm font-medium text-foreground">{context.filename ?? 'LaTeX'}</h3>
			<LatexMimeSource {...context}>
				{(source) => <LatexViewer source={source} onChange={context.readOnly ? undefined : context.onChange} />}
			</LatexMimeSource>
		</section>
	);
}
