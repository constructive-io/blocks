'use client';

import { CheckIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { focusRingClass } from '../workspace-kit/primitives';
import { MediaPreview } from './media-preview';
import type { StorageObject } from './types';
import { fileCategory, humanizeBytes, objectDisplayName, shortMimeLabel } from './utils';

export type ResolveObjectUrl = (object: StorageObject) => Promise<string | null>;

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
	isLoading?: boolean;
	emptyLabel: string;
}

function Tile({ object, selected, onToggle, onObjectDragStart, resolveUrl }: {
	object: StorageObject;
	selected: boolean;
} & Pick<ObjectGridProps, 'onToggle' | 'onObjectDragStart' | 'resolveUrl'>) {
	const name = objectDisplayName(object);
	const url = useObjectUrl(object, resolveUrl);
	return (
		<li>
			<button
				type="button"
				aria-label={`Select ${name}`}
				aria-pressed={selected}
				draggable={onObjectDragStart ? true : undefined}
				onDragStart={onObjectDragStart ? (event) => onObjectDragStart(object, event) : undefined}
				onClick={() => onToggle(object)}
				className={cn(
					'group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-lg border bg-card text-left shadow-2xs transition-[border-color,box-shadow] hover:border-foreground/25 hover:shadow-sm',
					selected && 'border-primary ring-2 ring-primary/40 hover:border-primary',
					focusRingClass,
				)}
			>
				<MediaPreview mimeType={object.mimeType} url={url} className="aspect-[4/3] w-full" />
				<span className="flex w-full min-w-0 flex-col gap-0.5 px-2 py-1.5">
					<span className="truncate text-xs font-medium" title={name}>{name}</span>
					<span className="truncate text-[0.6875rem] text-muted-foreground tabular-nums">
						{shortMimeLabel(object.mimeType)} · {object.sizeLabel ?? humanizeBytes(object.size)}
					</span>
				</span>
				{selected ? (
					<span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
						<CheckIcon className="size-3" aria-hidden="true" />
					</span>
				) : null}
			</button>
		</li>
	);
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2.5';

/** Thumbnail tiles for the picker's grid view. */
export function ObjectGrid({ objects, selectedIds, isLoading, emptyLabel, ...tile }: ObjectGridProps) {
	if (isLoading) {
		return (
			<div className={cn(GRID, 'motion-safe:animate-pulse')} aria-busy="true" aria-label="Loading files">
				{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-square rounded-lg bg-muted" />)}
			</div>
		);
	}
	if (objects.length === 0) return <p className="py-10 text-center text-xs text-muted-foreground">{emptyLabel}</p>;
	return (
		<ul className={GRID} aria-label="Files">
			{objects.map((object) => (
				<Tile key={object.id} object={object} selected={selectedIds.includes(object.id)} {...tile} />
			))}
		</ul>
	);
}
