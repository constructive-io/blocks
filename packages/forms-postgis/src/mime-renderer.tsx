'use client';

import { createMimeRendererRegistry, type MimeRendererContext, type MimeRendererDefinition } from '@constructive-io/blocks-ui';
import { lazy, useMemo } from 'react';

import { readGeoJson } from './geojson-content';

const GeoJsonViewer = lazy(() => import('./geojson-viewer'));

function GeoJsonCell({ content, resolvedContent }: MimeRendererContext) {
	const data = resolvedContent ?? content;
	const preview = useMemo(() => readGeoJson(data), [data]);
	const label = preview.state === 'ready' ? preview.summary : preview.state === 'invalid' ? 'Invalid GeoJSON' : 'GeoJSON';
	return <span className="truncate rounded-md border border-border bg-muted px-2 py-0.5 text-xs" title={label}>{label}</span>;
}

export const geoJsonMimeRenderer: MimeRendererDefinition = {
	id: 'postgis-geojson',
	mimeTypes: ['application/geo+json', 'application/vnd.geo+json'],
	extensions: ['geojson'],
	capabilities: { view: true, edit: false },
	cell: GeoJsonCell,
	card: GeoJsonViewer,
	full: GeoJsonViewer,
};

export const postgisMimeRendererRegistry = createMimeRendererRegistry([geoJsonMimeRenderer]);
