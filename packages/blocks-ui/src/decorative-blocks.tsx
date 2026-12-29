'use client';

/**
 * Decorative / Content & Structure form blocks: non-input nodes that never
 * read or write form state (`FormTitle`, `StaticText`, `StaticImage`,
 * `StaticVideo`, `FormDivider`, `FormSpacer`).
 */

import {
	FormDivider,
	FormSpacer,
	FormTitle,
	StaticImage,
	StaticText,
	StaticVideo,
	type FormSpacerSize,
	type FormTitleAlign,
	type FormTitleSize,
	type StaticImageVariant,
	type StaticMediaAspectRatio,
	type StaticTextTone,
	type StaticTextVariant,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';
import type { UINodeProps } from 'blocks-schema';

function text(props: UINodeProps, ...keys: string[]): string | undefined {
	for (const key of keys) {
		const value = props[key];
		if (typeof value === 'string') return value;
	}
	return undefined;
}

const TITLE_SIZES = new Set<FormTitleSize>(['sm', 'md', 'lg']);
const TITLE_ALIGNS = new Set<FormTitleAlign>(['left', 'center']);
const TEXT_TONES = new Set<StaticTextTone>(['neutral', 'info', 'warning', 'success']);
const TEXT_VARIANTS = new Set<StaticTextVariant>(['plain', 'callout']);
const ASPECT_RATIOS = new Set<StaticMediaAspectRatio>(['auto', '16:9', '4:3', '1:1']);
const IMAGE_VARIANTS = new Set<StaticImageVariant>(['default', 'rounded', 'framed']);
const SPACER_SIZES = new Set<FormSpacerSize>(['sm', 'md', 'lg']);

export function FormTitleBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const title = text(props, 'title', 'label', 'text') ?? '';
	const subtitle = text(props, 'subtitle', 'description');
	const rawSize = typeof props.size === 'string' ? (props.size as FormTitleSize) : undefined;
	const size = rawSize && TITLE_SIZES.has(rawSize) ? rawSize : 'md';
	const rawAlign = typeof props.align === 'string' ? (props.align as FormTitleAlign) : undefined;
	const align = rawAlign && TITLE_ALIGNS.has(rawAlign) ? rawAlign : 'left';

	return <FormTitle title={title} subtitle={subtitle} size={size} align={align} />;
}

export function StaticTextBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const content = text(props, 'content', 'text', 'body', 'description') ?? '';
	const title = text(props, 'title', 'label');
	const rawTone = typeof props.tone === 'string' ? (props.tone as StaticTextTone) : undefined;
	const tone = rawTone && TEXT_TONES.has(rawTone) ? rawTone : 'neutral';
	const rawVariant = typeof props.variant === 'string' ? (props.variant as StaticTextVariant) : undefined;
	const variant = rawVariant && TEXT_VARIANTS.has(rawVariant) ? rawVariant : undefined;

	return <StaticText content={content} title={title} tone={tone} variant={variant} />;
}

export function StaticImageBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const src = text(props, 'src', 'url', 'imageUrl');
	const alt = text(props, 'alt', 'label', 'title') ?? '';
	const caption = text(props, 'caption', 'description');
	const rawRatio = typeof props.aspectRatio === 'string' ? (props.aspectRatio as StaticMediaAspectRatio) : undefined;
	const aspectRatio = rawRatio && ASPECT_RATIOS.has(rawRatio) ? rawRatio : 'auto';
	const rawVariant = typeof props.variant === 'string' ? (props.variant as StaticImageVariant) : undefined;
	const variant = rawVariant && IMAGE_VARIANTS.has(rawVariant) ? rawVariant : 'rounded';

	return (
		<StaticImage
			src={src}
			alt={alt}
			caption={caption}
			aspectRatio={aspectRatio}
			variant={variant}
		/>
	);
}

export function StaticVideoBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const src = text(props, 'src', 'url', 'videoUrl');
	const poster = text(props, 'poster', 'posterUrl');
	const caption = text(props, 'caption', 'description');
	const title = text(props, 'title', 'label');
	const controls = typeof props.controls === 'boolean' ? props.controls : true;
	const rawRatio = typeof props.aspectRatio === 'string' ? (props.aspectRatio as StaticMediaAspectRatio) : undefined;
	const aspectRatio = rawRatio && ASPECT_RATIOS.has(rawRatio) ? rawRatio : '16:9';

	return (
		<StaticVideo
			src={src}
			poster={poster}
			caption={caption}
			title={title}
			controls={controls}
			aspectRatio={aspectRatio}
		/>
	);
}

export function FormDividerBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const label = text(props, 'label', 'text', 'title');
	return <FormDivider label={label} />;
}

export function FormSpacerBlock({ props }: BlockProps) {
	if (props.hidden) return null;

	const rawSize = typeof props.size === 'string' ? (props.size as FormSpacerSize) : undefined;
	const size = rawSize && SPACER_SIZES.has(rawSize) ? rawSize : 'md';
	return <FormSpacer size={size} />;
}
