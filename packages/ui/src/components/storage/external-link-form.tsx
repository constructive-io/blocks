'use client';

import * as React from 'react';

import { Badge } from '../badge';
import { Button } from '../button';
import { Input } from '../input';
import { parseExternalLink, type ExternalLink } from './external-link';
import { MediaPreview } from './media-preview';

const PROVIDER_LABEL: Record<ExternalLink['provider'], string> = { vimeo: 'Vimeo', youtube: 'YouTube', external: 'Link' };

export interface ExternalLinkFormProps {
	onSubmit: (link: ExternalLink) => void;
	disabled?: boolean;
}

/** Paste a Vimeo, YouTube or direct file URL, see what it is, and use it. */
export function ExternalLinkForm({ onSubmit, disabled = false }: ExternalLinkFormProps) {
	const [text, setText] = React.useState('');
	const link = React.useMemo(() => parseExternalLink(text), [text]);
	const inputId = React.useId();
	const submit = () => {
		if (link && !disabled) onSubmit(link);
	};
	return (
		// Not a <form>: hosts render this inside their own forms.
		<div data-slot="external-link-form" className="flex flex-col gap-2">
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
					placeholder="https://vimeo.com/…, YouTube, or a file URL"
					aria-label="External link URL"
					className="h-8 min-w-0 flex-1 text-xs"
				/>
				<Button type="button" size="sm" className="h-8" disabled={!link || disabled} onClick={submit}>
					Use link
				</Button>
			</div>
			{link ? (
				<div className="flex items-start gap-3">
					<MediaPreview mimeType={link.mime} url={link.url} playable={link.provider !== 'external'} className="aspect-video w-44 shrink-0 rounded-lg" />
					<div className="flex min-w-0 flex-col items-start gap-1">
						<Badge variant="secondary">{PROVIDER_LABEL[link.provider]}</Badge>
						<span className="w-full truncate text-xs text-muted-foreground" title={link.url}>
							{link.videoId ? `Video ${link.videoId}` : link.url}
						</span>
					</div>
				</div>
			) : text.trim() ? (
				<p className="text-xs text-destructive">Enter a full http(s) address.</p>
			) : null}
		</div>
	);
}
