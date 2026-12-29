'use client';

import type { MimeContent, MimeRendererContext } from '@constructive-io/blocks-ui';
import { useEffect, useState, type ReactNode } from 'react';

function asText(content: MimeContent | undefined) {
	if (typeof content === 'string') return content;
	return content ? new TextDecoder().decode(content) : undefined;
}

export function LatexMimeSource({
	content, resolvedContent, resolvedUrl, file, children,
}: MimeRendererContext & { children: (source: string) => ReactNode }) {
	const inline = resolvedContent ?? content;
	const url = inline == null ? resolvedUrl : undefined;
	const [result, setResult] = useState<{ url: string; source?: string }>();

	useEffect(() => {
		if (!url) return;
		const controller = new AbortController();
		async function load(sourceUrl: string) {
			try {
				const response = await fetch(sourceUrl, { credentials: 'omit', signal: controller.signal });
				if (!response.ok) throw new Error('Could not load LaTeX content.');
				const source = await response.text();
				if (!controller.signal.aborted) setResult({ url: sourceUrl, source });
			} catch {
				if (!controller.signal.aborted) setResult({ url: sourceUrl });
			}
		}
		void load(url);
		return () => controller.abort();
	}, [url]);

	const text = asText(inline);
	if (text !== undefined) return children(text);
	if (url && result?.url !== url) return <p role="status" className="text-sm text-muted-foreground">Loading LaTeX content…</p>;
	if (result?.url === url && result?.source !== undefined) return children(result.source);
	if (file || url) return <p role="alert" className="text-sm text-muted-foreground">Could not load LaTeX content.</p>;
	return children('');
}
