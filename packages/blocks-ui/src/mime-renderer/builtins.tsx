'use client';

import { useState } from 'react';

import { MimeChip, RawMimeFallback } from './fallback';
import { textContent, usableImageVariants } from './media';
import { createMimeRendererRegistry, defineMimeRenderer } from './registry';
import type { MimeRendererContext } from './types';

function TextPreview({ slot, text }: { slot: MimeRendererContext['slot']; text: string }) {
	return (
		<pre className={`overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted p-3 font-mono text-sm text-foreground ${slot === 'card' ? 'max-h-60' : 'max-h-[75vh]'}`}>
			{text}
		</pre>
	);
}

function TextViewer(context: MimeRendererContext) {
	const { slot, readOnly, onChange, resolvedContent, filename } = context;
	const text = textContent(resolvedContent);
	if (slot === 'full' && onChange && !readOnly) {
		return (
			<textarea
				aria-label={filename || 'File content'}
				className="min-h-48 w-full rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground"
				value={text ?? ''}
				onChange={(event) => onChange(event.currentTarget.value)}
			/>
		);
	}
	return text === undefined ? <RawMimeFallback {...context} /> : <TextPreview slot={slot} text={text} />;
}

function JsonViewer(context: MimeRendererContext) {
	const text = textContent(context.resolvedContent);
	if (text === undefined) return <RawMimeFallback {...context} />;
	try {
		return <TextPreview slot={context.slot} text={JSON.stringify(JSON.parse(text), null, 2)} />;
	} catch {
		return <TextPreview slot={context.slot} text={text} />;
	}
}

function JsonChip(context: MimeRendererContext) {
	return <MimeChip {...context} filename={context.filename || 'JSON'} />;
}

function ImageViewer(context: MimeRendererContext) {
	const { file, filename, resolvedUrl, slot } = context;
	const variants = usableImageVariants(file?.variants);
	const thumb = variants[0]?.url;
	const src = slot === 'cell' ? (thumb ?? resolvedUrl) : (resolvedUrl ?? thumb);
	const srcSet = slot !== 'cell' ? variants.flatMap(({ url, width }) =>
		typeof width === 'number' && Number.isInteger(width) && width > 0 ? [`${url} ${width}w`] : [],
	).join(', ') : undefined;
	const [failed, setFailed] = useState<{ src: string; srcSet?: string }>();
	if (!src || (failed?.src === src && failed.srcSet === srcSet)) return <RawMimeFallback {...context} />;

	const thumbnail = slot === 'cell';
	const image = (
		<img
			src={src}
			srcSet={srcSet || undefined}
			sizes={srcSet ? (slot === 'card' ? '(max-width: 440px) 100vw, 440px' : '100vw') : undefined}
			alt={thumbnail ? '' : (filename || 'Image preview')}
			loading="lazy"
			decoding="async"
			className={thumbnail ? 'size-5 shrink-0 rounded object-cover' : 'max-h-[75vh] max-w-full rounded-md border border-border object-contain'}
			onError={() => setFailed({ src, srcSet })}
		/>
	);
	return thumbnail ? <MimeChip {...context}>{image}</MimeChip> : image;
}

export const defaultMimeRendererRegistry = createMimeRendererRegistry([
	defineMimeRenderer({
		id: 'text',
		mimeTypes: ['text/plain'],
		extensions: ['txt'],
		capabilities: { view: true, edit: true },
		cell: MimeChip,
		viewer: TextViewer,
	}),
	defineMimeRenderer({
		id: 'json',
		mimeTypes: ['application/json'],
		extensions: ['json'],
		capabilities: { view: true },
		cell: JsonChip,
		viewer: JsonViewer,
	}),
	defineMimeRenderer({
		id: 'image',
		mimeTypes: ['image/*'],
		capabilities: { view: true },
		cell: ImageViewer,
		viewer: ImageViewer,
	}),
]);
