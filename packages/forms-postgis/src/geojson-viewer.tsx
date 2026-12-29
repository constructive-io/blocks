'use client';

import type { MimeRendererContext } from '@constructive-io/blocks-ui';
import { useMemo } from 'react';

import { CoordinatePreview, geometryBounds } from './coordinate-preview';
import { readGeoJson } from './geojson-content';

export default function GeoJsonViewer({ content, resolvedContent, slot }: MimeRendererContext) {
	const data = resolvedContent ?? content;
	const preview = useMemo(() => readGeoJson(data), [data]);
	const bounds = useMemo(() => preview.state === 'ready' ? geometryBounds(preview.geometries) : undefined, [preview]);
	if (preview.state !== 'ready') {
		return (
			<p className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
				{preview.state === 'invalid' ? 'Invalid GeoJSON' : 'No GeoJSON content available.'}
			</p>
		);
	}
	return (
		<div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
			<div className="space-y-1 px-3 py-2">
				<p className="text-sm font-medium">{preview.summary}</p>
				{bounds && <p className="break-all font-mono text-xs text-muted-foreground">Bounds: {bounds.map((value) => Number(value.toPrecision(7))).join(', ')}</p>}
			</div>
			{bounds
				? <CoordinatePreview bounds={bounds} geometries={preview.geometries} label="GeoJSON coordinate preview" />
				: <p className="bg-muted/40 px-3 py-4 text-sm text-muted-foreground">No coordinates to preview.</p>}
			{slot === 'full' && (
				<details className="border-t border-border px-3 py-2" open>
					<summary className="cursor-pointer text-sm font-medium">GeoJSON source</summary>
					<pre className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(preview.source, null, 2)}</pre>
				</details>
			)}
		</div>
	);
}
