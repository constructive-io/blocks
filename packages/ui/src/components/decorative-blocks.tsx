'use client';

import * as React from 'react';
import { AlertTriangle, CheckCircle2, Film, Image as ImageIcon, Info } from 'lucide-react';

import { cn } from '../lib/utils';

// ---------------------------------------------------------------------------
// FormTitle
// ---------------------------------------------------------------------------

export type FormTitleSize = 'sm' | 'md' | 'lg';
export type FormTitleAlign = 'left' | 'center';

export interface FormTitleProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
	title: string;
	subtitle?: string;
	size?: FormTitleSize;
	align?: FormTitleAlign;
}

const TITLE_SIZE_CLASS: Record<FormTitleSize, string> = {
	sm: 'text-base font-semibold tracking-tight',
	md: 'text-xl font-semibold tracking-tight',
	lg: 'text-2xl font-bold tracking-tight',
};

const SUBTITLE_SIZE_CLASS: Record<FormTitleSize, string> = {
	sm: 'text-xs',
	md: 'text-sm',
	lg: 'text-sm',
};

export function FormTitle({
	title,
	subtitle,
	size = 'md',
	align = 'left',
	className,
	...props
}: FormTitleProps) {
	const HeadingTag = size === 'lg' ? 'h1' : size === 'md' ? 'h2' : 'h3';

	return (
		<div
			data-slot="form-title"
			data-size={size}
			data-align={align}
			className={cn(
				'flex flex-col gap-1',
				align === 'center' ? 'items-center text-center' : 'items-start text-left',
				className,
			)}
			{...props}
		>
			<HeadingTag className={cn('text-foreground leading-snug', TITLE_SIZE_CLASS[size])}>
				{title}
			</HeadingTag>
			{subtitle && (
				<p className={cn('text-muted-foreground leading-relaxed', SUBTITLE_SIZE_CLASS[size])}>
					{subtitle}
				</p>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// StaticText
// ---------------------------------------------------------------------------

export type StaticTextTone = 'neutral' | 'info' | 'warning' | 'success';
export type StaticTextVariant = 'plain' | 'callout';

export interface StaticTextProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
	content?: string;
	title?: string;
	tone?: StaticTextTone;
	variant?: StaticTextVariant;
}

const CALLOUT_TONE_CLASS: Record<StaticTextTone, string> = {
	neutral: 'border-border bg-muted/40 text-foreground dark:bg-card/50',
	info: 'border-border bg-muted/55 text-foreground dark:bg-card/65',
	warning:
		'border-amber-500/30 bg-amber-500/8 text-foreground dark:border-amber-400/30 dark:bg-amber-400/10',
	success:
		'border-emerald-500/30 bg-emerald-500/8 text-foreground dark:border-emerald-400/30 dark:bg-emerald-400/10',
};

const CALLOUT_ICON_CLASS: Record<StaticTextTone, string> = {
	neutral: 'text-muted-foreground',
	info: 'text-foreground',
	warning: 'text-amber-600 dark:text-amber-400',
	success: 'text-emerald-600 dark:text-emerald-400',
};

function StaticTextIcon({ tone }: { tone: StaticTextTone }) {
	const iconClass = cn('mt-0.5 size-4 shrink-0', CALLOUT_ICON_CLASS[tone]);
	switch (tone) {
		case 'warning':
			return <AlertTriangle aria-hidden="true" className={iconClass} />;
		case 'success':
			return <CheckCircle2 aria-hidden="true" className={iconClass} />;
		case 'info':
			return <Info aria-hidden="true" className={iconClass} />;
		default:
			return null;
	}
}

export function StaticText({
	content,
	title,
	tone = 'neutral',
	variant,
	children,
	className,
	...props
}: StaticTextProps) {
	const resolvedVariant: StaticTextVariant = variant ?? (tone === 'neutral' && !title ? 'plain' : 'callout');

	if (resolvedVariant === 'plain') {
		return (
			<div
				data-slot="static-text"
				data-tone={tone}
				data-variant="plain"
				className={cn('text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap', className)}
				{...props}
			>
				{content ?? children}
			</div>
		);
	}

	return (
		<div
			data-slot="static-text"
			data-tone={tone}
			data-variant="callout"
			role={tone === 'warning' ? 'alert' : 'note'}
			className={cn(
				'flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed',
				CALLOUT_TONE_CLASS[tone],
				className,
			)}
			{...props}
		>
			<StaticTextIcon tone={tone} />
			<div className="min-w-0 flex-1 space-y-0.5">
				{title && <p className="font-medium text-foreground">{title}</p>}
				{(content || children) && (
					<div className="text-muted-foreground whitespace-pre-wrap">{content ?? children}</div>
				)}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// StaticImage
// ---------------------------------------------------------------------------

export type StaticMediaAspectRatio = 'auto' | '16:9' | '4:3' | '1:1';
export type StaticImageVariant = 'default' | 'rounded' | 'framed';

export interface StaticImageProps extends React.HTMLAttributes<HTMLElement> {
	src?: string;
	alt: string;
	caption?: string;
	aspectRatio?: StaticMediaAspectRatio;
	variant?: StaticImageVariant;
}

const ASPECT_RATIO_CLASS: Record<StaticMediaAspectRatio, string> = {
	auto: '',
	'16:9': 'aspect-video',
	'4:3': 'aspect-[4/3]',
	'1:1': 'aspect-square',
};

export function StaticImage({
	src,
	alt,
	caption,
	aspectRatio = 'auto',
	variant = 'rounded',
	className,
	...props
}: StaticImageProps) {
	const [loadError, setLoadError] = React.useState(false);

	React.useEffect(() => {
		setLoadError(false);
	}, [src]);

	const showImage = Boolean(src && !loadError);
	const ratioClass = ASPECT_RATIO_CLASS[aspectRatio];

	const inner = (
		<div
			className={cn(
				'relative w-full overflow-hidden bg-muted/35 dark:bg-card/40',
				variant === 'rounded' && 'rounded-lg border border-border/80',
				variant === 'framed' && 'rounded-md',
				ratioClass,
				!showImage && 'flex min-h-[9rem] flex-col items-center justify-center gap-2 border border-dashed border-border px-4 py-6 text-center text-muted-foreground',
			)}
		>
			{showImage ? (
				<img
					src={src}
					alt={alt}
					onError={() => setLoadError(true)}
					className={cn(
						'block w-full',
						aspectRatio === 'auto' ? 'h-auto object-contain' : 'h-full object-cover',
					)}
				/>
			) : (
				<>
					<ImageIcon aria-hidden="true" className="size-6 text-muted-foreground/80" />
					<span className="text-xs font-medium text-muted-foreground">{alt || 'Image'}</span>
				</>
			)}
		</div>
	);

	return (
		<figure
			data-slot="static-image"
			data-variant={variant}
			data-aspect-ratio={aspectRatio}
			className={cn('w-full', className)}
			{...props}
		>
			{variant === 'framed' ? (
				<div className="rounded-xl border border-border bg-background p-2 shadow-xs dark:bg-card/50">
					{inner}
				</div>
			) : (
				inner
			)}
			{caption && (
				<figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption>
			)}
		</figure>
	);
}

// ---------------------------------------------------------------------------
// StaticVideo
// ---------------------------------------------------------------------------

export interface StaticVideoProps extends React.HTMLAttributes<HTMLElement> {
	src?: string;
	poster?: string;
	caption?: string;
	title?: string;
	controls?: boolean;
	aspectRatio?: StaticMediaAspectRatio;
}

export function StaticVideo({
	src,
	poster,
	caption,
	title,
	controls = true,
	aspectRatio = '16:9',
	className,
	...props
}: StaticVideoProps) {
	const ratioClass = ASPECT_RATIO_CLASS[aspectRatio];

	return (
		<figure
			data-slot="static-video"
			data-aspect-ratio={aspectRatio}
			className={cn('w-full', className)}
			{...props}
		>
			<div
				className={cn(
					'relative w-full overflow-hidden rounded-lg border border-border bg-muted/35 dark:bg-card/40',
					ratioClass,
					!src && 'flex min-h-[10rem] flex-col items-center justify-center gap-2 border-dashed px-4 py-6 text-center text-muted-foreground',
				)}
			>
				{src ? (
					<video
						src={src}
						poster={poster}
						controls={controls}
						playsInline
						preload="metadata"
						aria-label={title ?? caption ?? 'Video'}
						className={cn(
							'block w-full bg-black',
							aspectRatio === 'auto' ? 'h-auto' : 'h-full object-contain',
						)}
					/>
				) : (
					<>
						<Film aria-hidden="true" className="size-6 text-muted-foreground/80" />
						<span className="text-xs font-medium text-muted-foreground">
							{title ?? caption ?? 'Video player'}
						</span>
					</>
				)}
			</div>
			{caption && (
				<figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption>
			)}
		</figure>
	);
}

// ---------------------------------------------------------------------------
// FormDivider
// ---------------------------------------------------------------------------

export interface FormDividerProps extends React.HTMLAttributes<HTMLDivElement> {
	label?: string;
}

export function FormDivider({ label, className, ...props }: FormDividerProps) {
	return (
		<div
			data-slot="form-divider"
			role="separator"
			aria-orientation="horizontal"
			aria-label={label}
			className={cn('flex w-full items-center gap-3 py-1', className)}
			{...props}
		>
			<span aria-hidden="true" className="h-px flex-1 bg-border" />
			{label && (
				<>
					<span className="shrink-0 text-xs font-medium uppercase tracking-wider text-muted-foreground">
						{label}
					</span>
					<span aria-hidden="true" className="h-px flex-1 bg-border" />
				</>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// FormSpacer
// ---------------------------------------------------------------------------

export type FormSpacerSize = 'sm' | 'md' | 'lg';

export interface FormSpacerProps extends React.HTMLAttributes<HTMLDivElement> {
	size?: FormSpacerSize;
}

const SPACER_SIZE_CLASS: Record<FormSpacerSize, string> = {
	sm: 'h-3',
	md: 'h-6',
	lg: 'h-10',
};

export function FormSpacer({ size = 'md', className, ...props }: FormSpacerProps) {
	return (
		<div
			data-slot="form-spacer"
			data-size={size}
			aria-hidden="true"
			className={cn('w-full shrink-0', SPACER_SIZE_CLASS[size], className)}
			{...props}
		/>
	);
}
