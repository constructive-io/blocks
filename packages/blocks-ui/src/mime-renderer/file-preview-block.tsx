'use client';

import type { BlockProps } from 'blocks-renderer';
import { useMemo } from 'react';

import { MimeRenderer } from './mime-renderer';
import type { MimeFileRef, MimeRendererRegistry, MimeRenderSlot } from './types';

function asSlot(value: unknown): MimeRenderSlot | undefined {
	return value === 'cell' || value === 'card' || value === 'full' ? value : undefined;
}

function asRegistry(value: unknown): MimeRendererRegistry | undefined {
	if (!value || typeof value !== 'object' || !('resolve' in value) || typeof value.resolve !== 'function') return;
	return value as MimeRendererRegistry;
}

export function FilePreviewBlock({ props }: BlockProps) {
	const { content, file: source, filename, mimeType, mode, slot, url, variants, registry } = props;
	const file = useMemo<MimeFileRef | undefined>(() => {
		const ref = source && typeof source === 'object' && !Array.isArray(source) ? source as MimeFileRef : undefined;
		const sourceUrl = typeof url === 'string' ? url : typeof source === 'string' ? source : ref?.url;
		if (!ref && sourceUrl === undefined && !Array.isArray(variants)) return;
		return { ...ref, url: sourceUrl, variants: Array.isArray(variants) ? variants : ref?.variants };
	}, [source, url, variants]);
	if (props.hidden) return null;

	return (
		<MimeRenderer
			file={file}
			content={typeof content === 'string' || content instanceof ArrayBuffer || content instanceof Uint8Array ? content : undefined}
			mimeType={typeof mimeType === 'string' ? mimeType : undefined}
			filename={typeof filename === 'string' ? filename : undefined}
			slot={asSlot(slot) ?? asSlot(mode)}
			registry={asRegistry(registry)}
		/>
	);
}
