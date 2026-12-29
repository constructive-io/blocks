'use client';

import { PlayIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { externalEmbedUrl, externalPosterUrl, parseExternalLink } from './external-link';
import { FileTypeIcon } from './file-type-icon';
import { fileCategory } from './utils';

export interface MediaPreviewProps {
	mimeType: string | null | undefined;
	/** A URL the browser can show, when there is one. */
	url: string | null | undefined;
	/** Show the player (video controls, Vimeo/YouTube frame) instead of a still. */
	playable?: boolean;
	/** Reports the media's pixel size once it loads. */
	onDimensions?: (width: number, height: number) => void;
	title?: string;
	/** A smaller play mark, for row-height thumbnails. */
	compact?: boolean;
	className?: string;
}

/** A file's picture: image, video still with a play mark, or the type's glyph. */
export function MediaPreview({ mimeType, url, playable = false, onDimensions, title, compact = false, className }: MediaPreviewProps) {
	const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
	const link = url ? parseExternalLink(url) : null;
	const hosted = link && link.provider !== 'external' ? link : null;
	const category = hosted ? 'video' : fileCategory(mimeType);
	const source = url && url !== failedUrl ? url : null;
	const fail = () => setFailedUrl(url ?? null);
	const media = 'size-full object-cover';

	const playMark = category === 'video' && !playable;
	let content: React.ReactNode = null;
	if (hosted && playable) {
		content = (
			<iframe
				src={externalEmbedUrl(hosted)!}
				title={title ?? 'Video player'}
				className="size-full border-0"
				allow="fullscreen; picture-in-picture"
				allowFullScreen
			/>
		);
	} else if (hosted) {
		const poster = externalPosterUrl(hosted);
		content = poster ? <img src={poster} alt="" loading="lazy" className={media} /> : null;
	} else if (category === 'image' && source) {
		content = (
			<img
				src={source}
				alt=""
				loading="lazy"
				decoding="async"
				onError={fail}
				onLoad={(event) => onDimensions?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
				className={media}
			/>
		);
	} else if (category === 'video' && source) {
		content = (
			<video
				src={source}
				muted
				playsInline
				preload="metadata"
				controls={playable}
				onError={fail}
				onLoadedMetadata={(event) => onDimensions?.(event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
				className={media}
			/>
		);
	}

	const isPdf = mimeType?.toLowerCase() === 'application/pdf';
	return (
		<div data-slot="media-preview" className={cn('relative flex items-center justify-center overflow-hidden bg-muted', className)}>
			{content ?? (playMark ? null : (
				<FileTypeIcon
					mimeType={hosted ? 'video/mp4' : mimeType}
					className={cn(
						isPdf ? 'text-red-500 dark:text-red-400' : 'opacity-70',
						compact ? 'size-3.5' : 'size-7',
					)}
				/>
			))}
			{playMark ? (
				<span data-slot="media-play" className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<span className={cn('flex items-center justify-center rounded-full bg-black/60 text-white shadow-md', compact ? 'size-4' : 'size-9')}>
						<PlayIcon className={cn('translate-x-px fill-current', compact ? 'size-2' : 'size-4')} aria-hidden="true" />
					</span>
				</span>
			) : null}
		</div>
	);
}
