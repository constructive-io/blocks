'use client';

import * as React from 'react';

import { MediaPreview } from './media-preview';
import { useObjectUrl, type ResolveObjectUrl } from './object-grid';
import type { StorageObject } from './types';
import { formatDateTime, humanizeBytes, objectDisplayName, shortMimeLabel } from './utils';

/** The chosen file's picture and facts, beside the list. */
export function ObjectInspector({ object, resolveUrl }: { object: StorageObject; resolveUrl?: ResolveObjectUrl }) {
	const url = useObjectUrl(object, resolveUrl);
	const [size, setSize] = React.useState<{ id: string; label: string } | null>(null);
	const name = objectDisplayName(object);
	const facts = [
		['Type', shortMimeLabel(object.mimeType)],
		['Size', object.sizeLabel ?? humanizeBytes(object.size)],
		['Dimensions', size?.id === object.id ? size.label : null],
		['Added', formatDateTime(object.createdAt)],
		['Modified', object.updatedAt ? formatDateTime(object.updatedAt) : null],
	].filter((fact): fact is [string, string] => Boolean(fact[1]));
	return (
		<div className="flex items-start gap-3 @min-[38rem]/picker:flex-col @min-[38rem]/picker:items-stretch">
			<MediaPreview
				key={object.id}
				mimeType={object.mimeType}
				url={url}
				playable={object.mimeType.startsWith('video/')}
				title={name}
				onDimensions={(width, height) => {
					if (width && height) setSize({ id: object.id, label: `${width} × ${height}` });
				}}
				className="aspect-[4/3] w-28 shrink-0 rounded-lg @min-[38rem]/picker:w-full"
			/>
			<div className="flex min-w-0 flex-1 flex-col gap-3">
				<p className="text-sm font-medium break-all">{name}</p>
				<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
					{facts.map(([term, value]) => (
						<React.Fragment key={term}>
							<dt className="text-muted-foreground">{term}</dt>
							<dd className="text-right tabular-nums" suppressHydrationWarning>{value}</dd>
						</React.Fragment>
					))}
				</dl>
			</div>
		</div>
	);
}
