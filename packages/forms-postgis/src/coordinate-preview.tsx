import { Fragment, type MouseEvent, type ReactNode } from 'react';

import { isEmptyCoordinates, positionsOf, type GeoJSONGeometry, type Position } from './geometry';

export type Bounds = [minX: number, minY: number, maxX: number, maxY: number];

export function geometryBounds(geometries: GeoJSONGeometry[]): Bounds | undefined {
	let bounds: Bounds | undefined;
	for (const geometry of geometries) {
		for (const [x, y] of positionsOf(geometry)) {
			if (!bounds) bounds = [x, y, x, y];
			else {
				bounds[0] = Math.min(bounds[0], x);
				bounds[1] = Math.min(bounds[1], y);
				bounds[2] = Math.max(bounds[2], x);
				bounds[3] = Math.max(bounds[3], y);
			}
		}
	}
	return bounds;
}

const width = 400;
const height = 200;
const world: Bounds = [-180, -90, 180, 90];

function fittedFrame(bounds: Bounds): Bounds {
	const [minX, minY, maxX, maxY] = bounds;
	const centerX = minX / 2 + maxX / 2;
	const centerY = minY / 2 + maxY / 2;
	const halfWidth = 1.1 * Math.max((maxX - minX) / 2, maxY - minY, 1e-9);
	const halfHeight = halfWidth / 2;
	return [centerX - halfWidth, centerY - halfHeight, centerX + halfWidth, centerY + halfHeight];
}

interface CoordinatePreviewProps {
	geometries: GeoJSONGeometry[];
	bounds?: Bounds;
	fixedWorld?: boolean;
	label: string;
	onPick?: (coordinates: Position) => void;
}

export function CoordinatePreview({ geometries, bounds, fixedWorld, label, onPick }: CoordinatePreviewProps) {
	const [left, bottom, right, top] = fixedWorld || !bounds ? world : fittedFrame(bounds);
	const project = ([x, y]: Position): [number, number] => [
		((x / 2 - left / 2) / (right / 2 - left / 2)) * width,
		((top / 2 - y / 2) / (top / 2 - bottom / 2)) * height,
	];
	const path = (points: Position[]) => points.map((point, i) => `${i ? 'L' : 'M'}${project(point).join(' ')}`).join(' ');
	const drawPoint = (point: Position, key?: number) => {
		const [x, y] = project(point);
		return <circle key={key} cx={x} cy={y} r={4} className="fill-current stroke-background" strokeWidth={1.5} />;
	};
	const drawLine = (line: Position[], key?: number) => <path key={key} d={path(line)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />;
	const drawPolygon = (polygon: Position[][], key?: number) => (
		<path key={key} d={polygon.map((ring) => `${path(ring)} Z`).join(' ')} fill="currentColor" fillOpacity={0.2} fillRule="evenodd" stroke="currentColor" strokeWidth={1.5} />
	);
	function draw(geometry: GeoJSONGeometry): ReactNode {
		switch (geometry.type) {
			case 'Point': return isEmptyCoordinates(geometry.coordinates) ? null : drawPoint(geometry.coordinates);
			case 'MultiPoint': return geometry.coordinates.map(drawPoint);
			case 'LineString': return drawLine(geometry.coordinates);
			case 'MultiLineString': return geometry.coordinates.map(drawLine);
			case 'Polygon': return drawPolygon(geometry.coordinates);
			case 'MultiPolygon': return geometry.coordinates.map(drawPolygon);
			case 'GeometryCollection':
				return geometry.geometries.map((item, i) => <Fragment key={i}>{draw(item)}</Fragment>);
		}
	}
	function pick(event: MouseEvent<SVGSVGElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		if (!onPick || !rect.width || !rect.height) return;
		const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
		const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
		onPick([Number((left + x * (right - left)).toFixed(6)), Number((top - y * (top - bottom)).toFixed(6))]);
	}

	return (
		<svg
			aria-label={label}
			className={`aspect-2/1 w-full bg-muted/40 text-primary${onPick ? ' cursor-crosshair' : ''}`}
			onClick={onPick && pick}
			preserveAspectRatio="none"
			role="img"
			viewBox={`0 0 ${width} ${height}`}
		>
			<path d="M50 0V200 M100 0V200 M150 0V200 M200 0V200 M250 0V200 M300 0V200 M350 0V200 M0 50H400 M0 100H400 M0 150H400" className="stroke-border" fill="none" />
			{geometries.map((geometry, i) => <Fragment key={i}>{draw(geometry)}</Fragment>)}
		</svg>
	);
}
