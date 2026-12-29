'use client';

import { pageContext } from '@constructive-io/data/page-context';
import { CheckIcon, MoreHorizontalIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { focusRingClass } from '../workspace-kit/primitives';
import { MediaPreview } from './media-preview';
import type { StorageObject } from './types';
import { fileCategory, humanizeBytes, objectDisplayName, shortMimeLabel } from './utils';

export type ResolveObjectUrl = (object: StorageObject) => Promise<string | null>;

/**
 * Visual layout for the File Picker's grid view:
 * - `'overlay'`: 2-column full-bleed photo grid with bottom dark scrim filename, check badge, and `...` mark.
 * - `'captioned'`: 3-column grid with filename and type/size caption below each tile.
 * - `'masonry'`: mixed-aspect bento/masonry photo grid with full-bleed tiles.
 */
export type FilePickerGridVariant = 'overlay' | 'captioned' | 'masonry';

/** The object's own download URL, else the one the host resolves for images and videos. */
export function useObjectUrl(object: StorageObject | null, resolveUrl?: ResolveObjectUrl): string | null {
	const [resolved, setResolved] = React.useState<{ id: string; url: string | null } | null>(null);
	const category = object ? fileCategory(object.mimeType) : null;
	const needed = object && !object.downloadUrl && (category === 'image' || category === 'video') ? object : null;
	const id = needed?.id;
	const latest = React.useRef(needed);
	latest.current = needed;
	React.useEffect(() => {
		if (!id || !resolveUrl) return;
		let active = true;
		Promise.resolve(resolveUrl(latest.current!)).then(
			(url) => active && setResolved({ id, url }),
			// A preview that cannot be signed keeps its type glyph.
			() => active && setResolved({ id, url: null }),
		);
		return () => {
			active = false;
		};
	}, [id, needed?.status, needed?.updatedAt, resolveUrl]);
	return object?.downloadUrl ?? (resolved && resolved.id === object?.id ? resolved.url : null);
}

interface ObjectGridProps {
	objects: StorageObject[];
	selectedIds: string[];
	onToggle: (object: StorageObject) => void;
	onObjectDragStart?: (object: StorageObject, event: React.DragEvent<HTMLElement>) => void;
	resolveUrl?: ResolveObjectUrl;
	variant?: FilePickerGridVariant;
	isLoading?: boolean;
	emptyLabel: string;
}

const MASONRY_PATTERN = [
	'col-span-7 h-32',
	'col-span-5 h-32',
	'col-span-7 h-28',
	'col-span-5 h-28',
	'col-span-4 h-28',
	'col-span-4 h-28',
	'col-span-4 h-28',
	'col-span-6 h-36',
	'col-span-6 h-36',
] as const;

function SelectedBadge({ darkSurface = false }: { darkSurface?: boolean }) {
	return (
		<span
			className={cn(
				'absolute top-2 right-2 flex size-5 items-center justify-center rounded-full shadow-sm',
				darkSurface ? 'bg-black/80 text-white ring-1 ring-white/25' : 'bg-foreground text-background',
			)}
		>
			<CheckIcon className="size-3" aria-hidden="true" />
		</span>
	);
}

function Tile({ object, index, selected, variant, onToggle, onObjectDragStart, resolveUrl }: {
	object: StorageObject;
	index: number;
	selected: boolean;
	variant: FilePickerGridVariant;
} & Pick<ObjectGridProps, 'onToggle' | 'onObjectDragStart' | 'resolveUrl'>) {
	const name = objectDisplayName(object);
	const url = useObjectUrl(object, resolveUrl);
	const isImage = fileCategory(object.mimeType) === 'image';
	const record = object.id
		? pageContext.record({
				id: object.id,
				label: name,
				state: selected ? ['selected'] : [],
				extra: { kind: object.kind === 'folder' ? 'folder' : 'file' },
			})
		: {};

	if (variant === 'overlay') {
		return (
			<li {...record}>
				<button
					type="button"
					aria-label={`Select ${name}`}
					aria-pressed={selected}
					draggable={onObjectDragStart ? true : undefined}
					onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
					onClick={() => onToggle(object)}
					className={cn(
						'group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-xl border border-border/60 bg-muted text-left shadow-2xs transition-[border-color,box-shadow,transform] hover:border-foreground/25 hover:shadow-sm',
						selected && 'border-foreground ring-2 ring-foreground/25 hover:border-foreground',
						focusRingClass,
					)}
				>
					<MediaPreview mimeType={object.mimeType} url={url} className="size-full" />
					<span
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
					/>
					<span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-2.5 py-2">
						<span className="truncate text-xs font-medium text-white drop-shadow-xs" title={name}>
							{name}
						</span>
						<MoreHorizontalIcon
							aria-hidden="true"
							className={cn(
								'size-3.5 shrink-0 text-white/90 transition-opacity',
								selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
							)}
						/>
					</span>
					{selected ? <SelectedBadge darkSurface /> : null}
				</button>
			</li>
		);
	}

	if (variant === 'masonry') {
		const slotClass = MASONRY_PATTERN[index % MASONRY_PATTERN.length]!;
		return (
			<li {...record} className={slotClass}>
				<button
					type="button"
					aria-label={`Select ${name}`}
					aria-pressed={selected}
					draggable={onObjectDragStart ? true : undefined}
					onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
					onClick={() => onToggle(object)}
					className={cn(
						'group relative block size-full cursor-pointer overflow-hidden rounded-xl border border-border/60 bg-muted text-left shadow-2xs transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-sm',
						selected && 'border-foreground ring-2 ring-foreground/25 hover:border-foreground',
						focusRingClass,
					)}
				>
					<MediaPreview mimeType={object.mimeType} url={url} className="size-full" />
					<span
						aria-hidden="true"
						className={cn(
							'pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 via-black/30 to-transparent transition-opacity',
							selected || !isImage ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
						)}
					/>
					<span
						className={cn(
							'absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-2.5 py-1.5 transition-opacity',
							selected || !isImage ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
						)}
					>
						<span className="truncate text-xs font-medium text-white drop-shadow-xs" title={name}>
							{name}
						</span>
						<MoreHorizontalIcon aria-hidden="true" className="size-3.5 shrink-0 text-white/90" />
					</span>
					{selected ? <SelectedBadge darkSurface /> : null}
				</button>
			</li>
		);
	}

	// Default: `'captioned'` (3-column grid with filename + type/size caption below)
	return (
		<li {...record}>
			<button
				type="button"
				aria-label={`Select ${name}`}
				aria-pressed={selected}
				draggable={onObjectDragStart ? true : undefined}
				onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
				onClick={() => onToggle(object)}
				className={cn(
					'group relative flex w-full cursor-pointer flex-col gap-1.5 rounded-xl text-left transition-opacity',
					focusRingClass,
				)}
			>
				<span
					className={cn(
						'relative block aspect-[4/3] w-full overflow-hidden rounded-xl border border-border/60 bg-muted shadow-2xs transition-[border-color,box-shadow] group-hover:border-foreground/25 group-hover:shadow-sm',
						selected && 'border-foreground ring-2 ring-foreground/25 group-hover:border-foreground',
					)}
				>
					<MediaPreview mimeType={object.mimeType} url={url} className="size-full" />
					{selected ? <SelectedBadge darkSurface /> : null}
				</span>
				<span className="flex w-full min-w-0 flex-col gap-0.5 px-0.5">
					<span className="truncate text-xs font-medium text-foreground" title={name}>{name}</span>
					<span className="truncate text-[0.6875rem] text-muted-foreground tabular-nums">
						{shortMimeLabel(object.mimeType)} · {object.sizeLabel ?? humanizeBytes(object.size)}
					</span>
				</span>
			</button>
		</li>
	);
}

const GRID_CLASS: Record<FilePickerGridVariant, string> = {
	overlay: 'grid grid-cols-1 gap-2.5 @min-[20rem]/picker:grid-cols-2',
	captioned: 'grid grid-cols-2 gap-3 @min-[26rem]/picker:grid-cols-3',
	masonry: 'grid grid-cols-12 gap-2.5',
};

/** Thumbnail tiles for the picker's grid view. */
export function ObjectGrid({ objects, selectedIds, variant = 'captioned', isLoading, emptyLabel, ...tile }: ObjectGridProps) {
	const gridClass = GRID_CLASS[variant];
	if (isLoading) {
		return (
			<div className={cn(gridClass, 'motion-safe:animate-pulse')} aria-busy="true" aria-label="Loading files">
				{Array.from({ length: 6 }, (_, index) => (
					<div
						key={index}
						className={cn(
							'rounded-xl bg-muted',
							variant === 'masonry' ? MASONRY_PATTERN[index % MASONRY_PATTERN.length] : 'aspect-[4/3]',
						)}
					/>
				))}
			</div>
		);
	}
	if (objects.length === 0) {
		return (
			<p {...pageContext.collection({ entity: 'storage-object', count: 0 })} className="py-10 text-center text-xs text-muted-foreground">
				{emptyLabel}
			</p>
		);
	}
	return (
		<ul {...pageContext.collection({ entity: 'storage-object', count: objects.length })} className={gridClass} data-grid-variant={variant} aria-label="Files">
			{objects.map((object, index) => (
				<Tile
					key={object.id}
					object={object}
					index={index}
					variant={variant}
					selected={selectedIds.includes(object.id)}
					{...tile}
				/>
			))}
		</ul>
	);
}
