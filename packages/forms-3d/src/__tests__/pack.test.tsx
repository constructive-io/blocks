import { defaultBlockRegistry, getFormBuilderPalette, MimeRenderer } from '@constructive-io/blocks-ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UINode } from 'blocks-schema';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createThreeDFormFieldRegistry, createThreeDMimeRegistry, SCENE_ASSET_FIELD_TYPE, sceneAssetFieldDefinition } from '..';

const triangle = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3';
const node: UINode = {
	type: SCENE_ASSET_FIELD_TYPE, key: 'scene', props: { label: 'Scene', name: 'scene', required: true }, children: [],
};
const mimeRegistry = createThreeDMimeRegistry();

afterEach(cleanup);

describe('3D scene field', () => {
	it('registers an empty, optional JSON asset and matches hinted columns in the palette', () => {
		const registry = createThreeDFormFieldRegistry();
		const validate = (value: unknown, required = true) => registry.validate(node, value, { node, values: {}, required });
		expect(sceneAssetFieldDefinition.defaultValue?.()).toBeNull();
		expect(validate(null, false)).toBeNull();
		expect(validate(null)).toMatch(/asset/i);
		expect(validate({ file: { id: 'asset-1', filename: 'world.GLB' } })).toBeNull();
		expect(validate({ url: '/terrain.png' })).toMatch(/format/i);
		expect(validate({ storageUri: 'storage://terrain', mimeType: 'image/png' })).toMatch(/format/i);
		expect(validate({ url: '/terrain.obj', cameraPose: { position: [0, 0, Infinity], target: [0, 0, 0] } })).toMatch(/camera/i);
		expect(validate({ file: { storageUri: 'storage://terrain' }, boundingBox: { min: [-1, 0, 0], max: [1, 2, 3] } })).toBeNull();
		expect(validate({ boundingBox: { min: [1, 0, 0], max: [0, 2, 3] } }, false)).toMatch(/bounding box/i);
		expect(registry.matchColumn({ pgType: 'jsonb', columnName: 'world_scene' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ pgType: 'jsonb', columnName: 'settings' })).toBeUndefined();
		expect(getFormBuilderPalette(registry).fields).toContainEqual(expect.objectContaining({ type: node.type, label: '3D Scene Asset' }));
		expect(sceneAssetFieldDefinition.toColumns?.(node)).toEqual([{
			name: 'scene', pgType: 'jsonb', nullable: false,
			meta: { subtype: '3d-scene-asset', acceptedMimeTypes: ['model/gltf-binary', 'model/gltf+json', 'model/obj', 'model/stl'] },
		}]);
	});

	it('matches a model object but leaves ordinary model strings to the default form fields', () => {
		const registry = createThreeDFormFieldRegistry();
		expect(registry.matchColumn({ columnName: 'model', jsonSchema: { type: 'object' } })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ columnName: 'model', jsonSchema: { type: 'string' } })).toBeUndefined();
		expect(registry.matchColumn({ columnName: 'model', pgType: 'text' })).toBeUndefined();
		expect(registry.matchColumn({ columnName: 'model', pgType: 'character varying(120)' })).toBeUndefined();
	});

	it('uses concrete column types ahead of the generated JSON schema type', () => {
		const registry = createThreeDFormFieldRegistry();
		const metadata = { columnName: 'scene_model', jsonSchema: { type: 'string' } };
		expect(registry.matchColumn({ ...metadata, pgType: 'jsonb' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ ...metadata, udtName: 'jsonb' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ ...metadata, subtype: 'upload' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ ...metadata, nodeType: 'attachment' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ ...metadata, pgType: 'text', jsonSchema: { type: 'object' } })).toBeUndefined();
	});

	it('does not auto-match a string-backed attachment or a property without a compatible type', () => {
		const registry = createThreeDFormFieldRegistry();
		expect(registry.matchColumn({ columnName: 'scene_model', pgType: 'attachment', gqlType: 'String' })).toBeUndefined();
		expect(registry.matchColumn({ columnName: 'scene_model', pgType: 'upload', gqlType: 'String!' })).toBeUndefined();
		expect(registry.matchColumn({ columnName: 'scene_model', pgType: 'attachment', gqlType: 'JSON' })?.definition.type).toBe(node.type);
		expect(registry.matchColumn({ columnName: 'scene_model' })).toBeUndefined();
	});

	it.each(['application/octet-stream', 'binary/octet-stream'])('uses the filename for Storage files served as %s', (mimeType) => {
		const registry = createThreeDFormFieldRegistry();
		const context = { node, values: {}, required: true };
		const file = { id: 'asset-1', filename: 'scene.glb', mimeType };
		expect(registry.validate(node, { file }, context)).toBeNull();
		expect(registry.validate(node, { filename: 'scene.glb', file: { id: 'file-1', mimeType } }, context)).toBeNull();
		expect(registry.validate(node, { mimeType, file: { id: 'file-1', url: '/scene.gltf' } }, context)).toBeNull();
		expect(registry.validate(node, { id: 'file-1', mimeType }, context)).toMatch(/format/i);
		expect(registry.validate(node, { file: { ...file, filename: 'scene.png' } }, context)).toMatch(/format/i);
	});

	it('blocks an empty required form, then submits the file and camera pose as JSON', async () => {
		const document = createDocument({ type: 'Form', key: 'form', props: { submitLabel: 'Save scene' }, children: [node] });
		const fieldRegistry = createThreeDFormFieldRegistry();
		const onSubmit = vi.fn();
		render(<DocumentRenderer document={document} fieldRegistry={fieldRegistry}
			registry={composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry())} onSubmit={onSubmit} />);
		const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Save scene' }));
		submit();
		expect(await screen.findByText('This field is required')).toBeDefined();
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.change(screen.getByRole('textbox', { name: 'Scene' }), { target: { value: '/terrain.png' } });
		submit();
		expect(await screen.findByText('Choose a GLB, glTF, OBJ, or STL asset format.')).toBeDefined();
		expect(onSubmit).not.toHaveBeenCalled();
		fireEvent.change(screen.getByRole('textbox', { name: 'Scene' }), { target: { value: '/terrain.obj' } });
		fireEvent.click(screen.getByRole('button', { name: 'Add camera pose' }));
		fireEvent.change(screen.getByRole('spinbutton', { name: 'Position X' }), { target: { value: '4' } });
		submit();
		await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
			scene: { url: '/terrain.obj', cameraPose: { position: [4, 0, 3], target: [0, 0, 0] } },
		}));
	});
});

describe('3D MIME previews', () => {
	it.each([
		['model/gltf-binary', 'glb'], ['model/gltf+json', 'gltf'], ['model/obj', 'obj'], ['model/stl', 'stl'],
	])('resolves %s and .%s by name without registering an editor', (mimeType, ext) => {
		expect(mimeRegistry.resolve({ mimeType })?.id).toBe('constructive-3d');
		expect(mimeRegistry.resolve({ filename: `scene.${ext.toUpperCase()}` })?.id).toBe('constructive-3d');
		expect(mimeRegistry.resolve({ mimeType }, { requireEdit: true })).toBeUndefined();
	});

	it('renders only metadata in cells without loading a Storage file', () => {
		const fetchContent = vi.fn();
		const { container } = render(<MimeRenderer registry={mimeRegistry} slot="cell"
			file={{ storageUri: 'storage://terrain', filename: 'terrain.obj', size: 1900 }} fetchContent={fetchContent} />);
		expect(screen.getByText('terrain.obj')).toBeDefined();
		expect(screen.getByText('OBJ')).toBeDefined();
		expect(screen.getByText('1.9 KB')).toBeDefined();
		expect(container.querySelector('canvas')).toBeNull();
		expect(fetchContent).not.toHaveBeenCalled();
	});

	it('summarizes inline geometry in a card without a graphics context', async () => {
		const { container } = render(<MimeRenderer registry={mimeRegistry} slot="card" mimeType="model/obj" content={triangle} />);
		expect(await screen.findByText('3 vertices · 1 triangle')).toBeDefined();
		expect(screen.getByText(/interactive preview unavailable/i)).toBeDefined();
		expect(container.querySelector('canvas')).toBeNull();
	});

	it('loads Storage content in the full slot and distinguishes empty and invalid files', async () => {
		const file = { storageUri: 'storage://terrain', filename: 'terrain.obj' };
		const fetchContent = vi.fn(() => triangle);
		const { rerender } = render(<MimeRenderer registry={mimeRegistry} file={file} fetchContent={fetchContent} />);
		expect(await screen.findByText('3 vertices · 1 triangle')).toBeDefined();
		expect(fetchContent).toHaveBeenCalledWith(file);
		rerender(<MimeRenderer registry={mimeRegistry} file={file} />);
		expect(await screen.findByText(/resolve the storage file/i)).toBeDefined();
		rerender(<MimeRenderer registry={mimeRegistry} mimeType="model/obj" content="invalid" />);
		expect((await screen.findByRole('alert')).textContent).toContain('No OBJ vertices');
	});

	it('loads relative glTF buffers from the redirected asset directory', async () => {
		const source = 'https://storage.example/files/scene.gltf';
		const redirected = 'https://storage.example/models/scene.gltf';
		const asset = new Response(JSON.stringify({
			asset: { version: '2.0' },
			meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
			accessors: [{ bufferView: 0, componentType: 5126, type: 'VEC3', count: 3 }],
			bufferViews: [{ buffer: 0, byteLength: 36 }],
			buffers: [{ uri: 'vertices.bin', byteLength: 36 }],
		}));
		Object.defineProperty(asset, 'url', { value: redirected });
		const positions = new ArrayBuffer(36);
		const view = new DataView(positions);
		[0, 0, 0, 2, 0, 0, 0, 3, 0].forEach((coordinate, index) => view.setFloat32(index * 4, coordinate, true));
		const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
			if (String(url) === source) return asset;
			if (String(url) === 'https://storage.example/models/vertices.bin') return new Response(positions);
			return new Response(null, { status: 404 });
		});
		try {
			render(<MimeRenderer registry={mimeRegistry} file={{ url: source, filename: 'scene.gltf' }} />);
			expect(await screen.findByText('[0, 0, 0] to [2, 3, 0]')).toBeDefined();
		} finally {
			fetch.mockRestore();
		}
	});

	it('reads inline glTF and binary GLB mesh metadata and ASCII STL geometry', async () => {
		const gltf = JSON.stringify({ asset: { version: '2.0' }, meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
			accessors: [{ componentType: 5126, type: 'VEC3', count: 3, min: [0, 0, 0], max: [1, 1, 0] }] });
		const json = new TextEncoder().encode(gltf.padEnd(Math.ceil(gltf.length / 4) * 4));
		const glb = new ArrayBuffer(20 + json.length);
		const header = new DataView(glb);
		[0x46546c67, 2, glb.byteLength, json.length, 0x4e4f534a].forEach((word, index) => header.setUint32(index * 4, word, true));
		new Uint8Array(glb, 20).set(json);
		const { rerender } = render(<MimeRenderer registry={mimeRegistry} mimeType="model/gltf+json" content={gltf} />);
		expect(await screen.findByText('3 vertices · 1 triangle')).toBeDefined();
		rerender(<MimeRenderer registry={mimeRegistry} mimeType="model/gltf-binary" content={glb} />);
		expect(await screen.findByText('GLB')).toBeDefined();
		expect(await screen.findByText('3 vertices · 1 triangle')).toBeDefined();
		rerender(<MimeRenderer registry={mimeRegistry} mimeType="model/stl"
			content={'solid model\n facet normal 0 0 1\n outer loop\n vertex 0 0 0\n vertex 1 0 0\n vertex 0 1 0\n endloop\n endfacet\nendsolid model'} />);
		expect(await screen.findByText('STL')).toBeDefined();
		expect(await screen.findByText('3 vertices · 1 triangle')).toBeDefined();
	});
});
