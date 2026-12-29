'use client';

import { Component, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';

import { defaultMimeRendererRegistry } from './builtins';
import { RawMimeFallback } from './fallback';
import { safeMediaUrl, usableImageVariants } from './media';
import { normalizeMimeType } from './registry';
import type { MimeContent, MimeFileRef, MimeRenderSlot, MimeRendererContext, MimeRendererRegistry } from './types';

export interface MimeRendererProps {
	registry?: MimeRendererRegistry;
	slot?: MimeRenderSlot;
	mode?: MimeRenderSlot;
	content?: MimeContent;
	file?: MimeFileRef;
	mimeType?: string;
	filename?: string;
	resolveUrl?: (file: MimeFileRef) => Promise<string> | string;
	fetchContent?: (file: MimeFileRef) => Promise<string | ArrayBuffer> | string | ArrayBuffer;
	readOnly?: boolean;
	onChange?: (next: string) => void;
	fallback?: ReactNode;
	className?: string;
}

type ResourceRequest<T> = (signal: AbortSignal) => Promise<T> | T;

function useResource<T>(request: ResourceRequest<T> | undefined) {
	const [settled, setSettled] = useState<{ request: ResourceRequest<T>; value?: T; failed?: boolean }>();
	useEffect(() => {
		if (!request) return;
		const controller = new AbortController();
		Promise.resolve().then(() => {
			if (!controller.signal.aborted) return request(controller.signal);
		}).then(
			(value) => { if (!controller.signal.aborted) setSettled({ request, value }); },
			() => { if (!controller.signal.aborted) setSettled({ request, failed: true }); },
		);
		return () => controller.abort();
	}, [request]);
	return request === undefined ? undefined : settled?.request === request ? settled : undefined;
}

function useInlineImageUrl(content: MimeContent | undefined, mimeType: string) {
	const [entry, setEntry] = useState<{ content: MimeContent; mimeType: string; url: string }>();
	useEffect(() => {
		if (content == null || typeof URL.createObjectURL !== 'function') return;
		const part = content instanceof Uint8Array ? new Uint8Array(content) : content;
		const url = URL.createObjectURL(new Blob([part], { type: mimeType }));
		setEntry({ content, mimeType, url });
		return () => URL.revokeObjectURL(url);
	}, [content, mimeType]);
	return entry && entry.content === content && entry.mimeType === mimeType ? entry.url : undefined;
}

interface ViewerBoundaryProps {
	children: ReactNode;
	fallback: ReactNode;
	reset: readonly unknown[];
}

class ViewerBoundary extends Component<ViewerBoundaryProps, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	componentDidUpdate(previous: ViewerBoundaryProps) {
		if (this.state.failed && this.props.reset.some((value, index) => !Object.is(value, previous.reset[index]))) {
			this.setState({ failed: false });
		}
	}

	render() {
		return this.state.failed ? this.props.fallback : this.props.children;
	}
}

function LoadingPreview() {
	return <div role="status" className="rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground">Loading preview…</div>;
}

export function MimeRenderer({
	registry = defaultMimeRendererRegistry,
	slot: explicitSlot,
	mode,
	content,
	file,
	mimeType: explicitMimeType,
	filename: explicitFilename,
	resolveUrl,
	fetchContent,
	readOnly,
	onChange,
	fallback,
	className,
}: MimeRendererProps) {
	const slot = explicitSlot ?? mode ?? 'full';
	const filename = explicitFilename ?? file?.filename;
	const detectedMime = normalizeMimeType(explicitMimeType ?? file?.mimeType);
	const mimeType = detectedMime ?? 'application/octet-stream';
	const meta = { mimeType: detectedMime, filename, size: file?.size, file, inline: content != null };
	const wantEdit = slot !== 'cell' && Boolean(onChange) && !readOnly;
	const viewDefinition = registry.resolve(meta);
	const editDefinition = wantEdit ? registry.resolve(meta, { requireEdit: true }) : undefined;
	const pickViewer = (def: typeof viewDefinition) => slot === 'cell'
		? def?.cell : (slot === 'card' ? def?.card : def?.full) ?? def?.viewer;
	const editor = pickViewer(editDefinition);
	const Viewer = editor ?? pickViewer(viewDefinition) ?? (
		slot === 'cell' && mimeType.startsWith('image/') ? defaultMimeRendererRegistry.get('image')?.cell : undefined
	);
	const image = mimeType.startsWith('image/');
	const directUrl = safeMediaUrl(file?.url);
	const imageVariant = image ? usableImageVariants(file?.variants)[0]?.url : undefined;
	const urlRequest = useMemo<ResourceRequest<string> | undefined>(() =>
		file && resolveUrl && (slot !== 'cell' || (image && !imageVariant)) ? () => resolveUrl(file) : undefined,
	[file, resolveUrl, slot, image, imageVariant]);
	const urlResource = useResource(urlRequest);
	const resolvedFileUrl = safeMediaUrl(urlResource?.value) ?? directUrl;

	const builtinText = [defaultMimeRendererRegistry.get('text')?.viewer, defaultMimeRendererRegistry.get('json')?.viewer]
		.some((viewer) => viewer && viewer === Viewer);
	const contentRequest = useMemo<ResourceRequest<string | ArrayBuffer> | undefined>(() => {
		if (!file || !Viewer || content != null || slot === 'cell') return;
		if (fetchContent) return () => fetchContent(file);
		if (builtinText && resolvedFileUrl) {
			return async (signal) => {
				const response = await fetch(resolvedFileUrl, { credentials: 'omit', signal });
				if (!response.ok) throw new Error('Unable to load file content');
				return response.text();
			};
		}
	}, [file, Viewer, content, slot, fetchContent, builtinText, resolvedFileUrl]);
	const contentResource = useResource(contentRequest);
	const resolvedContent = content ?? contentResource?.value ?? content;
	const inlineImageUrl = useInlineImageUrl(image && !resolvedFileUrl && !imageVariant ? resolvedContent : undefined, mimeType);
	const resolvedUrl = resolvedFileUrl ?? inlineImageUrl;

	const context: MimeRendererContext = {
		slot, mode: slot, file, content, resolvedUrl, resolvedContent, mimeType, filename,
		readOnly: readOnly || (wantEdit && !editor),
		onChange: editor ? onChange : undefined,
	};
	const raw = fallback ?? <RawMimeFallback {...context} />;
	const loading = slot !== 'cell' && (Boolean(contentRequest && !contentResource)
		|| Boolean(urlRequest && !urlResource && !resolvedUrl && !imageVariant && resolvedContent == null));
	const wrapper = slot === 'cell' ? 'inline-flex max-w-full'
		: slot === 'card' ? 'w-full min-w-0 max-w-[440px]' : 'w-full min-w-0';

	return (
		<div className={className ? `${wrapper} ${className}` : wrapper}>
			{loading ? <LoadingPreview /> : !Viewer || contentResource?.failed ? raw : (
				<ViewerBoundary fallback={raw} reset={[Viewer, slot, file, resolvedUrl, resolvedContent, mimeType, filename]}>
					<Suspense fallback={slot === 'cell' ? raw : <LoadingPreview />}>
						<Viewer {...context} />
					</Suspense>
				</ViewerBoundary>
			)}
		</div>
	);
}
