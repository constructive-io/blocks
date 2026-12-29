import type { MimeContent } from '@constructive-io/blocks-ui';

import { isGeoJSONGeometry, isRecord, positionsOf, type GeoJSONGeometry } from './geometry';

type GeoJsonPreview =
	| { state: 'missing' }
	| { state: 'invalid' }
	| { state: 'ready'; source: unknown; summary: string; geometries: GeoJSONGeometry[] };

function featureGeometry(feature: unknown): GeoJSONGeometry | null | undefined {
	if (!isRecord(feature) || feature.type !== 'Feature' ||
		(feature.properties !== null && !isRecord(feature.properties))) return;
	if (feature.geometry === null || isGeoJSONGeometry(feature.geometry)) return feature.geometry;
}

function countLabel(count: number, unit: string) {
	return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function positionCount(geometry: GeoJSONGeometry): string {
	let count = 0;
	for (const _position of positionsOf(geometry)) count++;
	return countLabel(count, 'position');
}

export function readGeoJson(content?: MimeContent): GeoJsonPreview {
	if (content == null) return { state: 'missing' };
	try {
		const text = typeof content === 'string' ? content : new TextDecoder('utf-8', { fatal: true }).decode(content);
		if (!text.trim()) return { state: 'missing' };
		const source: unknown = JSON.parse(text);
		if (isGeoJSONGeometry(source)) {
			return { state: 'ready', source, geometries: [source], summary: `${source.type} · ${positionCount(source)}` };
		}
		if (isRecord(source) && source.type === 'FeatureCollection' && Array.isArray(source.features)) {
			const geometries: GeoJSONGeometry[] = [];
			for (const feature of source.features) {
				const geometry = featureGeometry(feature);
				if (geometry === undefined) return { state: 'invalid' };
				if (geometry) geometries.push(geometry);
			}
			return { state: 'ready', source, geometries, summary: `FeatureCollection · ${countLabel(source.features.length, 'feature')}` };
		}
		const geometry = featureGeometry(source);
		if (geometry !== undefined) {
			return {
				state: 'ready', source, geometries: geometry ? [geometry] : [],
				summary: geometry ? `Feature · ${geometry.type} · ${positionCount(geometry)}` : 'Feature · No geometry',
			};
		}
	} catch {
		return { state: 'invalid' };
	}
	return { state: 'invalid' };
}
