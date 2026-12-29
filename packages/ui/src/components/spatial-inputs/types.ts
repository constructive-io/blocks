export interface GeoJsonPoint {
	type: 'Point';
	coordinates: [number, number];
}

export interface GeoJsonPolygon {
	type: 'Polygon';
	coordinates: Array<Array<[number, number]>>;
}

export interface GeoJsonLineString {
	type: 'LineString';
	coordinates: Array<[number, number]>;
}

export interface GeoJsonLineStringZ {
	type: 'LineString';
	coordinates: Array<[number, number, number]>;
}

export interface FloorPlanZone {
	id: string;
	label: string;
	area: number;
	unit?: string;
	points: Array<[number, number]>;
	center?: [number, number];
}

export interface FloorPlanValue {
	zoneId: string | null;
	point?: GeoJsonPoint;
	polygon?: GeoJsonPolygon;
}

export interface RouteWaypoint {
	id: string;
	x: number;
	y: number;
	label?: string;
}

export interface RouteValue extends GeoJsonLineString {
	waypoints?: RouteWaypoint[];
}

export interface Rotation3DValue {
	x: number;
	y: number;
	z: number;
}

export interface LightDirectionValue {
	angle: number;
	elevation: number;
}

export type AnchorPointValue =
	| 'top-left'
	| 'top-center'
	| 'top-right'
	| 'middle-left'
	| 'center'
	| 'middle-right'
	| 'bottom-left'
	| 'bottom-center'
	| 'bottom-right';

export type DimensionUnit = 'cm' | 'mm' | 'in' | 'm';

export interface Dimensions3DValue {
	length: number;
	width: number;
	height: number;
	unit: DimensionUnit;
}

export interface CameraAngleValue {
	fov: number;
	heading?: number;
}

export interface ElevationSample {
	distance: number;
	elevation: number;
}

export interface ElevationProfileValue {
	distance: number;
	elevation: number;
	profile?: GeoJsonLineStringZ;
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 1): number {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
}

export function polygonCentroid(points: Array<[number, number]>): [number, number] {
	if (points.length === 0) return [0, 0];
	let sx = 0;
	let sy = 0;
	for (const [x, y] of points) {
		sx += x;
		sy += y;
	}
	return [roundTo(sx / points.length, 1), roundTo(sy / points.length, 1)];
}

export function toClosedGeoJsonPolygon(points: Array<[number, number]>): GeoJsonPolygon {
	if (points.length === 0) {
		return { type: 'Polygon', coordinates: [[]] };
	}
	const first = points[0];
	const last = points[points.length - 1];
	const closed: Array<[number, number]> =
		first[0] === last[0] && first[1] === last[1]
			? points.map(([x, y]): [number, number] => [roundTo(x, 1), roundTo(y, 1)])
			: [
					...points.map(([x, y]): [number, number] => [roundTo(x, 1), roundTo(y, 1)]),
					[roundTo(first[0], 1), roundTo(first[1], 1)],
				];
	return { type: 'Polygon', coordinates: [closed] };
}
