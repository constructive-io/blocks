import type { MimeRendererContext } from '@constructive-io/blocks-ui';
import { useEffect, useRef, useState } from 'react';

import { formatOf } from './formats';
import { loadAsset, parseGeometry, type Geometry } from './geometry';

type LoadResult = { geometry: Geometry } | { error: string };
const buttonClass = 'rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground';
const initial = { yaw: 0.55, pitch: 0.35, zoom: 1 };
const SAMPLE_FACES = 6000;

function formatTuple(values: number[]) {
	return values.map((value) => Number(value.toPrecision(5))).join(', ');
}

function SceneCanvas({ model, filename }: { model: Geometry; filename?: string }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const drag = useRef<{ x: number; y: number } | undefined>(undefined);
	const [camera, setCamera] = useState(initial);
	const [shaded, setShaded] = useState(false);
	const [available, setAvailable] = useState(typeof CanvasRenderingContext2D !== 'undefined');
	const orbit = (x: number, y: number) => setCamera((value) => ({
		...value, yaw: value.yaw + x, pitch: Math.min(1.55, Math.max(-1.55, value.pitch + y)),
	}));
	const zoom = (factor: number) => setCamera((value) => ({
		...value, zoom: Math.min(6, Math.max(0.25, value.zoom * factor)),
	}));

	useEffect(() => {
		const surface = canvas.current;
		if (!available || !surface || !model.bounds) return;
		const context = surface.getContext('2d');
		if (!context) {
			setAvailable(false);
			return;
		}
		const { min, max } = model.bounds;
		const center = max.map((value, index) => value / 2 + min[index] / 2);
		const halfExtent = Math.max(...max.map((value, index) => value / 2 - min[index] / 2)) || 1;
		const draw = () => {
			const { width, height } = surface.getBoundingClientRect();
			if (!width || !height) return;
			const ratio = Math.min(window.devicePixelRatio || 1, 2);
			surface.width = width * ratio;
			surface.height = height * ratio;
			context.scale(ratio, ratio);
			const scale = Math.min(width, height) * 0.25 * camera.zoom;
			const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
			const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
			const projected = new Map<number, [number, number, number]>();
			const project = (index: number) => {
				const existing = projected.get(index);
				if (existing) return existing;
				const [x, y, z] = model.vertices[index].map((value, axis) => (value - center[axis]) / halfExtent);
				const zx = -x * sy + z * cy;
				const depth = y * sp + zx * cp;
				const p = scale * 5 / (5 - depth);
				const point: [number, number, number] = [
					width / 2 + (x * cy + z * sy) * p,
					height / 2 - (y * cp - zx * sp) * p,
					depth,
				];
				projected.set(index, point);
				return point;
			};
			const color = getComputedStyle(surface).color;
			context.strokeStyle = color;
			context.fillStyle = color;
			const step = Math.max(1, Math.ceil(model.triangles.length / SAMPLE_FACES));
			const faces = [];
			for (let i = 0; i < model.triangles.length; i += step) {
				const [a, b, c] = model.triangles[i].map(project);
				faces.push({ a, b, c, depth: (a[2] + b[2] + c[2]) / 3 });
			}
			if (shaded) faces.sort((a, b) => a.depth - b.depth);
			for (const { a, b, c } of faces) {
				context.beginPath();
				context.moveTo(a[0], a[1]);
				context.lineTo(b[0], b[1]);
				context.lineTo(c[0], c[1]);
				context.closePath();
				if (shaded) {
					context.globalAlpha = 0.25 + 0.5 * (depthShade(a, b, c));
					context.fill();
				}
				context.globalAlpha = shaded ? 0.35 : 0.55;
				context.stroke();
			}
			context.globalAlpha = 0.85;
			if (faces.length === 0) {
				const pointStep = Math.max(1, Math.ceil(model.vertices.length / SAMPLE_FACES));
				for (let i = 0; i < model.vertices.length; i += pointStep) {
					const [x, y] = project(i);
					context.fillRect(x, y, 2, 2);
				}
			}
		};
		draw();
		const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(draw);
		resize?.observe(surface);
		const theme = new MutationObserver(draw);
		theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
		const scheme = window.matchMedia?.('(prefers-color-scheme: dark)');
		scheme?.addEventListener('change', draw);
		return () => {
			resize?.disconnect();
			theme.disconnect();
			scheme?.removeEventListener('change', draw);
		};
	}, [model, camera, available, shaded]);

	if (!available) return <p className="text-xs text-muted-foreground">Interactive preview unavailable in this browser. Asset details are shown below.</p>;
	return (
		<div className="space-y-2">
			<div className="relative aspect-[16/10]">
			<canvas ref={canvas} tabIndex={0} aria-label={filename ? `3D view of ${filename}` : '3D scene view'}
				className="absolute inset-0 block h-full w-full touch-none rounded-md border border-border bg-muted text-foreground focus-visible:outline-2 focus-visible:outline-ring"
				onPointerDown={(event) => {
					if (event.button !== 0 || !event.isPrimary) return;
					event.currentTarget.setPointerCapture(event.pointerId);
					drag.current = { x: event.clientX, y: event.clientY };
				}}
				onPointerMove={(event) => {
					if (!drag.current || !event.isPrimary) return;
					orbit((event.clientX - drag.current.x) * 0.012, (event.clientY - drag.current.y) * 0.012);
					drag.current = { x: event.clientX, y: event.clientY };
				}}
				onLostPointerCapture={() => { drag.current = undefined; }}
				onKeyDown={(event) => {
					switch (event.key) {
						case 'ArrowLeft': orbit(-0.15, 0); break;
						case 'ArrowRight': orbit(0.15, 0); break;
						case 'ArrowUp': orbit(0, -0.15); break;
						case 'ArrowDown': orbit(0, 0.15); break;
						case '+': zoom(1.25); break;
						case '-': zoom(0.8); break;
						default: return;
					}
					event.preventDefault();
				}}
			/>
			</div>
			<p className="text-xs text-muted-foreground">Drag or use the arrow keys to orbit.</p>
			<div className="flex flex-wrap gap-2">
				<button className={buttonClass} type="button" onClick={() => zoom(1.25)}>Zoom in</button>
				<button className={buttonClass} type="button" onClick={() => zoom(0.8)}>Zoom out</button>
				<button className={buttonClass} type="button" onClick={() => setCamera(initial)}>Reset camera</button>
				<button className={buttonClass} type="button" aria-pressed={shaded} onClick={() => setShaded(!shaded)}>Shaded</button>
			</div>
		</div>
	);
}

function depthShade(a: number[], b: number[], c: number[]) {
	const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
	const bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
	const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
	return Math.abs(normal[2]) / (Math.hypot(...normal) || 1);
}

function SceneViewer({ content, resolvedContent, resolvedUrl, file, mimeType, filename, slot }: MimeRendererContext) {
	const input = resolvedContent ?? content;
	const source = resolvedUrl ?? file?.url;
	const format = formatOf(mimeType, filename, file?.filename, source, file?.storageUri);
	const [state, setState] = useState<{ input: typeof input; source: typeof source; format: typeof format; result: LoadResult }>();
	const result = state?.input === input && state?.source === source && state?.format === format ? state?.result : undefined;

	useEffect(() => {
		if (!format || (input == null && !source)) return;
		const controller = new AbortController();
		const { signal } = controller;
		void (async () => {
			try {
				const url = source ? new URL(source, document.baseURI) : undefined;
				const asset = input == null && url ? await loadAsset(url, signal) : { bytes: input ?? '', url };
				if (signal.aborted) return;
				const geometry = await parseGeometry(format, asset.bytes, asset.url, signal);
				if (!signal.aborted) setState({ input, source, format, result: { geometry } });
			} catch (error) {
				if (!signal.aborted) setState({ input, source, format,
					result: { error: error instanceof SyntaxError ? 'Invalid glTF JSON.' : error instanceof Error ? error.message : 'Could not open the asset.' },
				});
			}
		})();
		return () => controller.abort();
	}, [input, source, format]);

	const geometry = result && 'geometry' in result ? result.geometry : undefined;
	return (
		<section aria-label="3D asset preview" className={`min-w-0 space-y-3 rounded-lg border border-border bg-card text-card-foreground ${slot === 'card' ? 'max-w-[440px] p-3' : 'p-4 sm:p-5'}`}>
			<div className="flex min-w-0 flex-wrap items-center gap-2">
				<span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-foreground">{format?.toUpperCase() ?? '3D'}</span>
				{filename && <span className="min-w-0 break-all text-sm font-medium">{filename}</span>}
			</div>
			{!format ? <p className="text-sm text-muted-foreground">No supported 3D format found.</p>
				: input == null && !source ? <p className="text-sm text-muted-foreground">
					{file?.storageUri || file?.id ? 'Resolve the Storage file to preview this asset.' : 'No 3D content was provided.'}
				</p>
				: !result ? <p role="status" className="text-sm text-muted-foreground">Loading 3D asset…</p>
				: 'error' in result ? <p role="alert" className="text-sm text-destructive">{result.error}</p>
				: result.geometry.vertices.length ? <SceneCanvas model={result.geometry} filename={filename} />
				: <p className="text-xs text-muted-foreground">No previewable geometry. Asset details are shown below.</p>}
			{geometry && (
				<dl className="grid gap-1 text-xs text-muted-foreground">
					<div><dt className="sr-only">Geometry</dt><dd>{geometry.vertexCount} vertices · {geometry.triangleCount} {geometry.triangleCount === 1 ? 'triangle' : 'triangles'}</dd></div>
					<div><dt className="sr-only">Meshes</dt><dd>{geometry.meshCount} {geometry.meshCount === 1 ? 'mesh' : 'meshes'}</dd></div>
					{geometry.bounds && <div><dt className="inline font-medium">Bounds: </dt><dd className="inline">
						[{formatTuple(geometry.bounds.min)}] to [{formatTuple(geometry.bounds.max)}]
					</dd></div>}
				</dl>
			)}
		</section>
	);
}

export function ThreeDCardViewer(props: MimeRendererContext) {
	return <SceneViewer {...props} slot="card" />;
}

export function ThreeDFullViewer(props: MimeRendererContext) {
	return <SceneViewer {...props} slot="full" />;
}
