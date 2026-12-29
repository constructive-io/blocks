'use client';

import * as React from 'react';

import { Badge } from '../badge';
import { Button } from '../button';
import { Input } from '../input';
import { isVideoExternalLink, parseExternalLink, type ExternalLink, type ExternalLinkMode } from './external-link';
import { MediaPreview } from './media-preview';

const PROVIDER_LABEL: Record<ExternalLink['provider'], string> = { vimeo: 'Vimeo', youtube: 'YouTube', external: 'Link' };

export interface ExternalLinkFormProps {
	onSubmit: (link: ExternalLink) => void;
	disabled?: boolean;
	/** `'video'` pre-focuses the form on Vimeo, Vimeo Pro, YouTube, and direct video URLs. Default: `'any'`. */
	mode?: ExternalLinkMode;
}

/** Paste a Vimeo, YouTube or direct file URL, see what it is, and use it. */
export function ExternalLinkForm({ onSubmit, disabled = false, mode = 'any' }: ExternalLinkFormProps) {
	const [text, setText] = React.useState('');
	const link = React.useMemo(() => parseExternalLink(text), [text]);
	const isVideoMode = mode === 'video';
	const validLink = link && (!isVideoMode || isVideoExternalLink(link)) ? link : null;
	const inputId = React.useId();
	const submit = () => {
		if (validLink && !disabled) onSubmit(validLink);
	};
	return (
		// Not a <form>: hosts render this inside their own forms.
		<div data-slot="external-link-form" data-mode={mode} className="flex flex-col gap-2">
			<div className="flex items-center gap-2">
				<Input
					id={inputId}
					type="url"
					autoFocus
					value={text}
					onChange={(event) => setText(event.target.value)}
					onKeyDown={(event) => {
						if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return;
						event.preventDefault();
						submit();
					}}
					placeholder={isVideoMode ? 'https://vimeo.com/…, Vimeo Pro, YouTube, or video URL' : 'https://vimeo.com/…, YouTube, or a file URL'}
					aria-label={isVideoMode ? 'Video link URL' : 'External link URL'}
					className="h-8 min-w-0 flex-1 text-xs"
				/>
				<Button
					type="button"
					size="sm"
					className="h-8 border-foreground bg-foreground text-background hover:border-foreground/90 hover:bg-foreground/90 disabled:border-border disabled:bg-muted disabled:text-muted-foreground"
					disabled={!validLink || disabled}
					onClick={submit}
				>
					{isVideoMode ? 'Add video' : 'Use link'}
				</Button>
			</div>
			{validLink ? (
				<div className="flex items-start gap-3">
					<MediaPreview mimeType={validLink.mime} url={validLink.url} playable className="aspect-video w-44 shrink-0 rounded-lg" />
					<div className="flex min-w-0 flex-col items-start gap-1">
						<Badge variant="secondary">{PROVIDER_LABEL[validLink.provider]}</Badge>
						<span className="w-full truncate text-xs text-muted-foreground" title={validLink.url}>
							{validLink.videoId ? `Video ${validLink.videoId}` : validLink.url}
						</span>
					</div>
				</div>
			) : link && isVideoMode ? (
				<p className="text-xs text-destructive">Enter a Vimeo, Vimeo Pro, YouTube, or direct video URL.</p>
			) : text.trim() ? (
				<p className="text-xs text-destructive">Enter a full http(s) address.</p>
			) : isVideoMode ? (
				<p className="text-xs text-muted-foreground">Supports Vimeo, Vimeo Pro, YouTube, and direct MP4, WebM, or MOV links.</p>
			) : null}
		</div>
	);
}
