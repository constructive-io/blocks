import { defineFormField, getFieldBindings, type UINodeProps } from 'blocks-schema';

import { DEFAULT_SRID, GEOMETRY_KINDS, isRecord, parseGeometryValue, parseSrid, positionsOf, type GeometryKind } from './geometry';

export const POSTGIS_GEOMETRY_PICKER_TYPE = 'postgis:GeometryPicker';

export interface GeometryPickerConfig {
	srid: number;
	geometryType: GeometryKind | 'Geometry';
	columnKind: 'geometry' | 'geography';
}

function geometryType(type: unknown): GeometryPickerConfig['geometryType'] {
	if (typeof type !== 'string') return 'Geometry';
	return GEOMETRY_KINDS.find((kind) => kind.toLowerCase() === type.toLowerCase()) ?? 'Geometry';
}

export function parseGeometryPickerConfig(props: UINodeProps): GeometryPickerConfig {
	return {
		srid: parseSrid(props.srid) ?? DEFAULT_SRID,
		geometryType: geometryType(props.geometryType),
		columnKind: props.columnKind === 'geography' ? 'geography' : 'geometry',
	};
}

export function checkWgs84(config: GeometryPickerConfig, bound: boolean): boolean {
	return bound || config.srid === DEFAULT_SRID || config.columnKind === 'geography';
}

function rangeError(lng: number, lat: number): string | null {
	if (Math.abs(lat) > 90) return 'Latitude must be between −90 and 90.';
	if (Math.abs(lng) > 180) return 'Longitude must be between −180 and 180.';
	return null;
}

export const postgisGeometryPickerField = defineFormField<GeometryPickerConfig>({
	type: POSTGIS_GEOMETRY_PICKER_TYPE,
	category: 'field',
	supportedColumnTypes: ['geometry', 'geography', 'geojson', 'point'],
	parseConfig: parseGeometryPickerConfig,
	match(meta) {
		const types = [meta.pgType, meta.udtName, meta.gqlType, meta.subtype, meta.nodeType];
		if (meta.isArray || meta.jsonSchema?.type === 'array' ||
			types.some((type) => /(?:^_|\._|\[|\barray!?$)/i.test(type?.trim() ?? ''))) return false;
		for (const type of [meta.pgType, meta.udtName]) {
			const match = /^(?:\w+\.)?(geometry|geography)(?:\s*\(\s*([a-z]+?)\s*(?:,\s*(\d+)\s*)?\))?$/i.exec(type?.trim() ?? '');
			if (match) {
				const [, kind, shape, srid] = match;
				const columnKind = kind.toLowerCase();
				return {
					matched: true,
					priority: 10,
					props: {
						columnKind,
						geometryType: geometryType((shape ?? meta.subtype)?.trim().replace(/\s*(?:ZM|Z|M)$/i, '')),
						srid: parseSrid(srid) ?? (columnKind === 'geography' ? DEFAULT_SRID : 0),
					},
				};
			}
		}
		return false;
	},
	validate(value, props, ctx) {
		const config = parseGeometryPickerConfig(props);
		const requiredError = ctx.required ? 'A geometry is required.' : null;
		if (value == null || (typeof value === 'string' && value.trim() === '')) return requiredError;
		if (getFieldBindings(props)) {
			const { lat, lng } = isRecord(value) ? value : {};
			if (isRecord(value) && lat == null && lng == null) return requiredError;
			if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
				return 'Enter both a latitude and a longitude.';
			}
			if (config.geometryType !== 'Point' && config.geometryType !== 'Geometry') return `Expected a ${config.geometryType} geometry.`;
			return rangeError(lng, lat);
		}
		const geometry = parseGeometryValue(value)?.geojson;
		if (!geometry) return 'Enter a valid GeoJSON geometry.';
		if (config.geometryType !== 'Geometry' && geometry.type !== config.geometryType) {
			return `Expected a ${config.geometryType} geometry.`;
		}
		let hasPositions = false;
		for (const [x, y] of positionsOf(geometry)) {
			hasPositions = true;
			const error = checkWgs84(config, false) ? rangeError(x, y) : null;
			if (error) return error;
		}
		return hasPositions ? null : requiredError;
	},
	toColumns(node) {
		const { props } = node;
		const nullable = props.required !== true;
		const bindings = getFieldBindings(props);
		if (bindings) {
			const optional = Array.isArray(props.optionalParts) ? props.optionalParts : [];
			return Object.entries(bindings).map(([part, name]) => ({
				name, pgType: 'double precision', nullable: nullable || optional.includes(part),
			}));
		}
		if (typeof props.name !== 'string') return [];
		const { columnKind, geometryType, srid } = parseGeometryPickerConfig(props);
		return [{ name: props.name, pgType: `${columnKind}(${geometryType},${srid})`, nullable }];
	},
});
