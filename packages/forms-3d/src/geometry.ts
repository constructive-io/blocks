import { isVector3, type Bounds, type Vector3 } from './scene-value';

export type Triangle = [number, number, number];

export interface Geometry {
	vertices: Vector3[];
	triangles: Triangle[];
	vertexCount: number;
	triangleCount: number;
	meshCount: number;
	bounds?: Bounds;
}

const MAX_ITEMS = 500_000;
const MAX_BYTES = 24 * 1024 * 1024;
const decoder = new TextDecoder();

function checkSize(count: number, limit: number) {
	if (!Number.isSafeInteger(count) || count < 0 || count > limit) throw new Error('This asset is too large to preview.');
}

export async function loadAsset(url: URL, signal: AbortSignal): Promise<{ bytes: ArrayBuffer; url: URL }> {
	if (!['http:', 'https:', 'blob:'].includes(url.protocol) || url.username || url.password) {
		throw new Error('Use an HTTP, HTTPS, or blob URL to preview an asset.');
	}
	const response = await fetch(url, { credentials: 'omit', signal });
	if (!response.ok) throw new Error('Could not load the 3D asset.');
	const resolvedUrl = response.url ? new URL(response.url) : url;
	checkSize(Number(response.headers.get('content-length') ?? 0), MAX_BYTES);
	if (!response.body) {
		const buffer = await response.arrayBuffer();
		checkSize(buffer.byteLength, MAX_BYTES);
		return { bytes: buffer, url: resolvedUrl };
	}
	const reader = response.body.getReader();
	const parts: Uint8Array[] = [];
	let length = 0;
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) break;
			length += value.byteLength;
			checkSize(length, MAX_BYTES);
			parts.push(value);
		}
	} catch (error) {
		await reader.cancel().catch(() => undefined);
		throw error;
	} finally {
		reader.releaseLock();
	}
	const bytes = new Uint8Array(length);
	let offset = 0;
	for (const part of parts) {
		bytes.set(part, offset);
		offset += part.byteLength;
	}
	return { bytes: bytes.buffer, url: resolvedUrl };
}

function addBounds(bounds: Bounds | undefined, point: Vector3): Bounds {
	if (!bounds) return { min: [...point], max: [...point] };
	for (let axis = 0; axis < 3; axis++) {
		bounds.min[axis] = Math.min(bounds.min[axis], point[axis]);
		bounds.max[axis] = Math.max(bounds.max[axis], point[axis]);
	}
	return bounds;
}

function geometry(vertices: Vector3[], triangles: Triangle[]): Geometry {
	return {
		vertices, triangles, vertexCount: vertices.length, triangleCount: triangles.length,
		meshCount: 1, bounds: vertices.reduce<Bounds | undefined>(addBounds, undefined),
	};
}

function obj(text: string): Geometry {
	const vertices: Vector3[] = [];
	const triangles: Triangle[] = [];
	for (const line of text.split(/\r?\n/)) {
		const [tag, ...fields] = line.split('#', 1)[0].trim().split(/\s+/);
		if (tag === 'v') {
			const point = fields.slice(0, 3).map(Number);
			if (!isVector3(point)) throw new Error('Invalid OBJ vertex.');
			checkSize(vertices.push(point), MAX_ITEMS);
		} else if (tag === 'f') {
			const indices = fields.map((item) => {
				const index = Number(item.split('/', 1)[0]);
				if (!Number.isSafeInteger(index) || index === 0) throw new Error('Invalid OBJ face.');
				return index < 0 ? vertices.length + index : index - 1;
			});
			if (indices.length < 3) throw new Error('Invalid OBJ face.');
			for (let i = 1; i < indices.length - 1; i++) {
				checkSize(triangles.push([indices[0], indices[i], indices[i + 1]]), MAX_ITEMS);
			}
		}
	}
	if (!vertices.length) throw new Error('No OBJ vertices found.');
	if (triangles.some((face) => face.some((index) => index < 0 || index >= vertices.length))) {
		throw new Error('An OBJ face references a missing vertex.');
	}
	return geometry(vertices, triangles);
}

function stl(content: string | Uint8Array): Geometry {
	const vertices: Vector3[] = [];
	const triangles: Triangle[] = [];
	const data = typeof content === 'string' ? undefined : view(content);
	const count = data && data.byteLength >= 84 ? data.getUint32(80, true) : 0;
	if (data && data.byteLength === 84 + 50 * count) {
		checkSize(count * 3, MAX_ITEMS);
		for (let f = 0; f < count; f++) {
			for (let v = 0; v < 3; v++) {
				const start = 96 + f * 50 + v * 12;
				const point: Vector3 = [data.getFloat32(start, true), data.getFloat32(start + 4, true), data.getFloat32(start + 8, true)];
				if (!isVector3(point)) throw new Error('Invalid STL vertex.');
				vertices.push(point);
			}
		}
	} else {
		const text = typeof content === 'string' ? content : decoder.decode(content);
		for (const match of text.matchAll(/^\s*vertex\s+(\S+)\s+(\S+)\s+(\S+)\s*$/gim)) {
			const point = match.slice(1).map(Number);
			if (!isVector3(point)) throw new Error('Invalid STL vertex.');
			checkSize(vertices.push(point), MAX_ITEMS);
		}
	}
	if (!vertices.length || vertices.length % 3) throw new Error('No complete STL triangles found.');
	for (let i = 0; i < vertices.length; i += 3) triangles.push([i, i + 1, i + 2]);
	return geometry(vertices, triangles);
}

interface Accessor {
	bufferView?: number;
	byteOffset?: number;
	componentType: number;
	count: number;
	type: string;
	min?: number[];
	max?: number[];
	sparse?: unknown;
	normalized?: boolean;
}

interface Node {
	mesh?: number;
	children?: number[];
	matrix?: number[];
	translation?: number[];
	rotation?: number[];
	scale?: number[];
}

interface Gltf {
	asset?: { version?: string };
	meshes?: Array<{ primitives: Array<{ attributes: Record<string, number>; indices?: number; mode?: number }> }>;
	buffers?: Array<{ uri?: string }>;
	bufferViews?: Array<{ buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }>;
	accessors?: Accessor[];
	nodes?: Node[];
	scene?: number;
	scenes?: Array<{ nodes?: number[] }>;
}

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function nodeMatrix(node: Node): number[] {
	if (node.matrix?.length === 16 && node.matrix.every(Number.isFinite)) return node.matrix;
	const [tx, ty, tz] = node.translation ?? [0, 0, 0];
	const [sx, sy, sz] = node.scale ?? [1, 1, 1];
	const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
	return [
		sx * (1 - 2 * (y * y + z * z)), sx * 2 * (x * y + z * w), sx * 2 * (x * z - y * w), 0,
		sy * 2 * (x * y - z * w), sy * (1 - 2 * (x * x + z * z)), sy * 2 * (y * z + x * w), 0,
		sz * 2 * (x * z + y * w), sz * 2 * (y * z - x * w), sz * (1 - 2 * (x * x + y * y)), 0,
		tx, ty, tz, 1,
	];
}

function multiply(a: number[], b: number[]) {
	return identity.map((_, index) => {
		const row = index % 4;
		const col = index - row;
		return a[row] * b[col] + a[row + 4] * b[col + 1] + a[row + 8] * b[col + 2] + a[row + 12] * b[col + 3];
	});
}

function transform(m: number[], [x, y, z]: Vector3): Vector3 {
	return [0, 1, 2].map((row) => m[row] * x + m[row + 4] * y + m[row + 8] * z + m[row + 12]) as Vector3;
}

function view(bytes: Uint8Array) {
	return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function glb(bytes: Uint8Array): { json: string; binary?: Uint8Array } {
	const header = view(bytes);
	if (bytes.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
		header.getUint32(8, true) !== bytes.byteLength || header.getUint32(16, true) !== 0x4e4f534a) {
		throw new Error('Invalid glTF 2.0 binary header.');
	}
	const jsonEnd = 20 + header.getUint32(12, true);
	if (jsonEnd > bytes.byteLength) throw new Error('Incomplete GLB JSON chunk.');
	const binaryEnd = jsonEnd + 8 <= bytes.byteLength && header.getUint32(jsonEnd + 4, true) === 0x004e4942
		? jsonEnd + 8 + header.getUint32(jsonEnd, true) : undefined;
	if (binaryEnd !== undefined && binaryEnd > bytes.byteLength) throw new Error('Incomplete GLB binary chunk.');
	return { json: decoder.decode(bytes.subarray(20, jsonEnd)), binary: binaryEnd === undefined ? undefined : bytes.subarray(jsonEnd + 8, binaryEnd) };
}

async function gltf(json: string, binary: Uint8Array | undefined, url: URL | undefined, signal: AbortSignal): Promise<Geometry> {
	const asset = JSON.parse(json) as Gltf | null;
	if (asset?.asset?.version !== '2.0') throw new Error('Expected a glTF 2.0 asset.');
	const meshes = asset.meshes ?? [];
	const nodes = asset.nodes ?? [];
	const result: Geometry = { vertices: [], triangles: [], vertexCount: 0, triangleCount: 0, meshCount: 0 };
	const buffers = new Map<number, Uint8Array | undefined>();
	let totalBytes = binary?.byteLength ?? 0;

	async function readAccessor(accessor: Accessor | undefined) {
		const slice = accessor?.bufferView === undefined ? undefined : asset?.bufferViews?.[accessor.bufferView];
		if (!accessor || !slice || accessor.sparse || accessor.normalized) return;
		if (!buffers.has(slice.buffer)) {
			const uri = asset?.buffers?.[slice.buffer]?.uri;
			let buffer: Uint8Array | undefined;
			if (!uri && slice.buffer === 0) buffer = binary;
			else if (uri?.startsWith('data:') && /^data:[^,]*;base64,/.test(uri)) {
				const decoded = atob(uri.slice(uri.indexOf(',') + 1));
				buffer = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
			} else if (uri && url) {
				const relative = new URL(uri, url);
				if (relative.origin === url.origin && ['http:', 'https:'].includes(relative.protocol)) {
					buffer = new Uint8Array((await loadAsset(relative, signal)).bytes);
				}
			}
			if (buffer && buffer !== binary) {
				totalBytes += buffer.byteLength;
				checkSize(totalBytes, MAX_BYTES);
			}
			buffers.set(slice.buffer, buffer);
		}
		const buffer = buffers.get(slice.buffer);
		if (!buffer) return;
		const width = ({ 5121: 1, 5123: 2, 5125: 4, 5126: 4 } as Record<number, number>)[accessor.componentType];
		if (!width) return;
		const size = width * (accessor.type === 'VEC3' ? 3 : 1);
		const stride = slice.byteStride ?? size;
		const start = slice.byteOffset ?? 0;
		const offset = accessor.byteOffset ?? 0;
		if (![stride, start, offset, slice.byteLength].every(Number.isSafeInteger) || start < 0 || offset < 0 || stride < size ||
			start + slice.byteLength > buffer.byteLength ||
			offset + (accessor.count ? (accessor.count - 1) * stride + size : 0) > slice.byteLength) {
			throw new Error('Invalid glTF buffer view.');
		}
		const data = view(buffer);
		return (index: number, component = 0) => {
			const address = start + offset + index * stride + component * width;
			if (accessor.componentType === 5126) return data.getFloat32(address, true);
			if (width === 4) return data.getUint32(address, true);
			if (width === 2) return data.getUint16(address, true);
			return data.getUint8(address);
		};
	}

	async function addMesh(meshIndex: number, matrix: number[]) {
		const mesh = meshes[meshIndex];
		if (!mesh) throw new Error('A glTF node references a missing mesh.');
		result.meshCount++;
		for (const primitive of mesh.primitives) {
			const position = asset?.accessors?.[primitive.attributes.POSITION];
			if (!position || position.type !== 'VEC3') continue;
			const index = primitive.indices === undefined ? undefined : asset?.accessors?.[primitive.indices];
			const indexCount = index?.count ?? position.count;
			const mode = primitive.mode ?? 4;
			checkSize(indexCount, MAX_ITEMS * 3);
			result.vertexCount += position.count;
			checkSize(result.vertexCount, MAX_ITEMS);
			const triangleCount = mode === 4 ? Math.floor(indexCount / 3) : mode === 5 || mode === 6 ? Math.max(0, indexCount - 2) : 0;
			result.triangleCount += triangleCount;
			checkSize(result.triangleCount, MAX_ITEMS);
			const coordinates = position.componentType === 5126 ? await readAccessor(position) : undefined;
			if (!coordinates) {
				const { min, max } = position;
				if (isVector3(min) && isVector3(max)) {
					for (let i = 0; i < 8; i++) {
						const point = transform(matrix, [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]);
						if (isVector3(point)) result.bounds = addBounds(result.bounds, point);
					}
				}
				continue;
			}
			const start = result.vertices.length;
			for (let v = 0; v < position.count; v++) {
				const point = transform(matrix, [coordinates(v), coordinates(v, 1), coordinates(v, 2)]);
				if (!isVector3(point)) throw new Error('Invalid glTF vertex.');
				result.vertices.push(point);
				result.bounds = addBounds(result.bounds, point);
			}
			const indexed = index?.type === 'SCALAR' && [5121, 5123, 5125].includes(index.componentType) ? await readAccessor(index) : undefined;
			if (primitive.indices !== undefined && !indexed) continue;
			const at = indexed ?? ((i: number) => i);
			for (let f = 0; f < triangleCount; f++) {
				const indices = mode === 4 ? [3 * f, 3 * f + 1, 3 * f + 2] :
					mode === 6 ? [0, f + 1, f + 2] : [f + (f % 2), f + 1 - (f % 2), f + 2];
				const face = indices.map((item) => at(item));
				if (face.some((item) => item >= position.count)) throw new Error('A glTF triangle references a missing vertex.');
				result.triangles.push(face.map((item) => item + start) as Triangle);
			}
		}
	}

	const seen = new Set<number>();
	async function visit(index: number, parent: number[]) {
		const node = nodes[index];
		if (!node || seen.has(index)) throw new Error('Invalid glTF scene tree.');
		seen.add(index);
		const matrix = multiply(parent, nodeMatrix(node));
		if (node.mesh !== undefined) await addMesh(node.mesh, matrix);
		for (const child of node.children ?? []) await visit(child, matrix);
	}
	if (nodes.length) {
		const children = new Set(nodes.flatMap((node) => node.children ?? []));
		const roots = asset.scenes?.[asset.scene ?? 0]?.nodes ?? nodes.flatMap((_, index) => children.has(index) ? [] : [index]);
		for (const root of roots) await visit(root, identity);
	} else {
		for (const [index] of meshes.entries()) await addMesh(index, identity);
	}
	return result;
}

export async function parseGeometry(format: string, content: string | ArrayBuffer | Uint8Array, url: URL | undefined, signal: AbortSignal) {
	checkSize(typeof content === 'string' ? content.length : content.byteLength, MAX_BYTES);
	const bytes = typeof content === 'string' ? undefined : content instanceof Uint8Array ? content : new Uint8Array(content);
	if (format === 'stl') return stl(bytes ?? content as string);
	if (format === 'glb') {
		if (!bytes) throw new Error('GLB previews require binary file content.');
		const { json, binary } = glb(bytes);
		return gltf(json, binary, url, signal);
	}
	const string = bytes ? decoder.decode(bytes) : content as string;
	return format === 'obj' ? obj(string) : gltf(string, undefined, url, signal);
}
