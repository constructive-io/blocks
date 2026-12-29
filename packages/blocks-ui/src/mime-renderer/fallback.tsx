import { textContent, usableImageVariants } from './media';
import type { MimeRendererContext } from './types';

export function MimeChip({ mimeType, filename, resolvedContent, children }: MimeRendererContext & { children?: React.ReactNode }) {
	const text = typeof resolvedContent === 'string' ? resolvedContent.trim().slice(0, 120) : '';
	return (
		<span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
			{children}
			<span className="truncate">{filename || text || mimeType}</span>
		</span>
	);
}

export function RawMimeFallback(context: MimeRendererContext) {
	const { content, resolvedContent, resolvedUrl, mimeType, filename, file, slot } = context;
	if (slot === 'cell') return <MimeChip {...context} />;

	const raw = content ?? resolvedContent;
	const text = typeof raw === 'string' ? raw : mimeType.startsWith('text/') ? textContent(raw) : undefined;
	const url = resolvedUrl ?? (mimeType.startsWith('image/') ? usableImageVariants(file?.variants)[0]?.url : undefined);

	return (
		<div className="min-w-0 space-y-2 rounded-md border border-border bg-background p-3 text-sm text-foreground">
			<div className="break-all font-medium">{filename || 'File preview'}</div>
			<div className="text-xs text-muted-foreground">
				{mimeType}{typeof file?.size === 'number' ? ` · ${file.size} B` : ''}
			</div>
			{text !== undefined && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-xs">{text.slice(0, 8192)}</pre>}
			{url && <a className="underline" href={url} download={filename || true} target="_blank" rel="noopener noreferrer">Download</a>}
		</div>
	);
}
