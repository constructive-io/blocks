'use client';

import { ImageOff, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
	buildAdaptiveImageProps,
	formatStorageImageUri,
	normalizeResolvedImage,
	parseStorageImageUri,
	resolveCompanionImage,
	safeImageUrl,
	type MarkdownImageMetadataMap,
	type MarkdownImageResolver,
	type MarkdownResolvedImage,
} from './storage-image';

export interface AdaptiveMarkdownImageProps {
	/** Portable `storage://<file-id>` URI or standard image URL. */
	src: string;
	alt?: string;
	title?: string;
	resolveImage?: MarkdownImageResolver;
	imageMetadata?: MarkdownImageMetadataMap;
	/** Immediate local overrides (e.g. local blob preview for freshly uploaded files). */
	localPreviews?: ReadonlyMap<string, MarkdownResolvedImage>;
	/** Default `sizes` attribute when adaptive `srcset` variants are available. */
	sizes?: string;
	/** Optional highlight ring when selected inside the WYSIWYG editor. */
	selected?: boolean;
	className?: string;
}

function cx(...parts: Array<string | false | null | undefined>): string {
	return parts.filter(Boolean).join(' ');
}

export function AdaptiveMarkdownImage({
	src,
	alt = '',
	title,
	resolveImage,
	imageMetadata,
	localPreviews,
	sizes,
	selected = false,
	className,
}: AdaptiveMarkdownImageProps) {
	const fileId = useMemo(() => parseStorageImageUri(src), [src]);

	const syncResolved = useMemo<MarkdownResolvedImage | null>(() => {
		if (!fileId) {
			const safe = safeImageUrl(src);
			return safe ? { src: safe } : null;
		}
		const local = localPreviews?.get(fileId);
		if (local) return normalizeResolvedImage(local);
		return resolveCompanionImage(fileId, imageMetadata);
	}, [fileId, src, localPreviews, imageMetadata]);

	const [asyncState, setAsyncState] = useState<{
		fileId: string | null;
		status: 'idle' | 'loading' | 'resolved' | 'error';
		resolved: MarkdownResolvedImage | null;
	}>({ fileId: null, status: 'idle', resolved: null });

	const [failedKey, setFailedKey] = useState<string | null>(null);

	const hasVariants = Boolean(syncResolved?.variants && syncResolved.variants.length > 0);

	useEffect(() => {
		if (!fileId || hasVariants || !resolveImage) {
			setAsyncState({ fileId: null, status: 'idle', resolved: null });
			return;
		}

		const controller = new AbortController();
		let cancelled = false;

		const run = () => {
			try {
				const result = resolveImage(fileId, { signal: controller.signal });
				if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
					setAsyncState({ fileId, status: 'loading', resolved: null });
					Promise.resolve(result).then(
						(value) => {
							if (cancelled) return;
							const normalized = normalizeResolvedImage(value);
							setAsyncState({
								fileId,
								status: normalized ? 'resolved' : 'error',
								resolved: normalized,
							});
						},
						() => {
							if (cancelled) return;
							setAsyncState({ fileId, status: 'error', resolved: null });
						},
					);
				} else {
					const normalized = normalizeResolvedImage(result as MarkdownResolvedImage | string | null);
					setAsyncState({
						fileId,
						status: normalized ? 'resolved' : 'error',
						resolved: normalized,
					});
				}
			} catch {
				setAsyncState({ fileId, status: 'error', resolved: null });
			}
		};

		run();

		return () => {
			cancelled = true;
			controller.abort();
		};
	}, [fileId, hasVariants, resolveImage]);

	const asyncResolved = asyncState.fileId === fileId ? asyncState.resolved : null;
	const activeResolved =
		asyncResolved && (!syncResolved || (asyncResolved.variants && asyncResolved.variants.length > 0))
			? asyncResolved
			: (syncResolved ?? asyncResolved);
	const isLoading = Boolean(fileId && !syncResolved && asyncState.fileId === fileId && asyncState.status === 'loading');

	const imgProps = useMemo(
		() => (activeResolved ? buildAdaptiveImageProps(activeResolved, { defaultSizes: sizes }) : null),
		[activeResolved, sizes],
	);

	const renderKey = imgProps ? `${imgProps.src}|${imgProps.srcSet ?? ''}` : null;
	const hasLoadError = Boolean(renderKey && failedKey === renderKey);

	const displayAlt = alt || activeResolved?.alt || activeResolved?.filename || (fileId ? `Storage image ${fileId}` : 'Image');
	const storageUri = fileId ? formatStorageImageUri(fileId) : null;

	if (isLoading) {
		return (
			<figure
				data-slot="markdown-storage-image"
				data-state="loading"
				data-storage-uri={storageUri ?? undefined}
				className={cx(
					'my-3 flex items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3.5 py-4 text-xs text-muted-foreground',
					selected && 'ring-2 ring-ring',
					className,
				)}
			>
				<Loader2 className="h-4 w-4 shrink-0 animate-spin" />
				<span className="truncate">Loading {displayAlt}…</span>
			</figure>
		);
	}

	if (!imgProps || hasLoadError) {
		return (
			<figure
				data-slot="markdown-storage-image"
				data-state="fallback"
				data-storage-uri={storageUri ?? undefined}
				className={cx(
					'my-3 flex items-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-3.5 py-3 text-xs text-muted-foreground',
					selected && 'ring-2 ring-ring',
					className,
				)}
			>
				<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
					<ImageOff className="h-4 w-4" />
				</span>
				<span className="min-w-0 flex-1">
					<span className="block truncate font-medium text-foreground">{displayAlt}</span>
					<span className="block truncate font-mono text-[11px] text-muted-foreground">
						{storageUri ?? 'Image unavailable'}
					</span>
				</span>
			</figure>
		);
	}

	return (
		<figure
			data-slot="markdown-storage-image"
			data-state="loaded"
			data-storage-uri={storageUri ?? undefined}
			data-adaptive={imgProps.srcSet ? 'true' : 'false'}
			className={cx('my-3 space-y-1.5', className)}
		>
			<div
				className={cx(
					'overflow-hidden rounded-lg border border-border bg-muted/20',
					selected && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
				)}
			>
				<img
					src={imgProps.src}
					srcSet={imgProps.srcSet}
					sizes={imgProps.sizes}
					width={imgProps.width}
					height={imgProps.height}
					alt={displayAlt}
					title={title}
					loading="lazy"
					decoding="async"
					onError={() => setFailedKey(renderKey)}
					className="block max-h-[28rem] w-full object-contain"
				/>
			</div>
			{title && <figcaption className="text-xs text-muted-foreground">{title}</figcaption>}
		</figure>
	);
}
