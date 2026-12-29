import { MimeRenderer, type MimeRendererProps } from '@constructive-io/blocks-ui';
import { Field } from '@constructive-io/ui';
import { createReactFormFieldRegistry, defineReactFormField, useBlockField, type BlockProps, type ReactFormFieldPlugin } from 'blocks-renderer';
import { defineFormField } from 'blocks-schema';
import { useId, useMemo, useState } from 'react';

import { extensionOf, formatOf, THREE_D_EXTENSIONS, THREE_D_MIME_TYPES } from './formats';
import { createThreeDMimeRegistry } from './mime';
import { isVector3, type SceneAsset, type SceneAssetValue, type Vector3 } from './scene-value';

export const SCENE_ASSET_FIELD_TYPE = '3d:SceneAssetField';
const formatError = 'Choose a GLB, glTF, OBJ, or STL asset format.';
const refKeys = ['id', 'url', 'storageUri'] as const;
const fileKeys = [...refKeys, 'filename', 'mimeType'] as const;
const supportedColumnTypes = ['jsonb', 'json', 'upload', 'attachment'];

function object(value: unknown): value is Record<string, unknown> {
	return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function hasRef(value: unknown) {
	return object(value) && refKeys.some((key) => typeof value[key] === 'string' && value[key].trim());
}

function validFile(value: Record<string, unknown>) {
	const file = value.file;
	if (file !== undefined && !object(file)) return false;
	if (fileKeys.some((key) =>
		(value[key] !== undefined && typeof value[key] !== 'string') ||
		(file?.[key] !== undefined && typeof file[key] !== 'string'))) return false;
	const mimeType = value.mimeType ?? file?.mimeType;
	const mime = typeof mimeType === 'string' ? mimeType.split(';', 1)[0].trim().toLowerCase() : '';
	const genericBinary = mime === 'application/octet-stream' || mime === 'binary/octet-stream';
	if (mime && !genericBinary && !THREE_D_MIME_TYPES.some((type) => type === mime)) return false;
	const filename = [value.filename ?? file?.filename, file?.url ?? value.url, file?.storageUri ?? value.storageUri].find((candidate): candidate is string =>
		typeof candidate === 'string' && extensionOf(candidate) !== undefined);
	return filename ? THREE_D_EXTENSIONS.some((ext) => ext === extensionOf(filename)) : !genericBinary;
}

export const sceneAssetFieldDefinition = defineFormField<Record<string, unknown>, SceneAssetValue>({
	type: SCENE_ASSET_FIELD_TYPE,
	category: 'field',
	defaultValue: () => null,
	supportedColumnTypes,
	match: ({ columnName, pgType, udtName, gqlType, subtype, nodeType, format, isArray, jsonSchema }) => {
		if (isArray || /^string!?$/i.test(gqlType?.trim() ?? '')) return false;
		const supportedColumn = [pgType, udtName, subtype, nodeType].some((type) =>
			type && supportedColumnTypes.includes(type.trim().toLowerCase().replace(/^.*\./, '')));
		if (!supportedColumn) {
			if (pgType?.trim() || udtName?.trim() || /^(?:id|int|float|boolean)!?$/i.test(gqlType?.trim() ?? '')) return false;
			const schemaTypes = Array.isArray(jsonSchema?.type) ? jsonSchema.type : [jsonSchema?.type];
			if (!schemaTypes.includes('object') || schemaTypes.some((type) => type !== 'null' && type !== 'object')) return false;
		}
		return [columnName, subtype, nodeType, format, jsonSchema?.format].some((hint) =>
			typeof hint === 'string' && /(?:^|[^a-z0-9])(?:3d|scene|spatial|model)(?:$|[^a-z0-9])/i.test(hint.replace(/([a-z])([A-Z])/g, '$1 $2')));
	},
	toColumns: ({ props }) => props.name ? [{
		name: props.name, pgType: 'jsonb', nullable: !props.required,
		meta: { subtype: '3d-scene-asset', acceptedMimeTypes: THREE_D_MIME_TYPES },
	}] : [],
	validate(value, _props, { required }) {
		if (value == null) return required ? 'Choose a 3D asset.' : null;
		if (!object(value)) return 'Enter a 3D asset reference.';
		if (!validFile(value)) return formatError;
		if (required && !hasRef(value) && !hasRef(value.file)) return 'Choose a 3D asset.';
		if (value.cameraPose !== undefined) {
			const pose = value.cameraPose;
			if (!object(pose) || !isVector3(pose.position) || !isVector3(pose.target) ||
				(pose.fov !== undefined && (typeof pose.fov !== 'number' || !Number.isFinite(pose.fov) || pose.fov <= 0 || pose.fov >= 180))) {
				return 'Enter finite camera coordinates and a field of view between 0 and 180 degrees.';
			}
		}
		if (value.boundingBox !== undefined) {
			const box = value.boundingBox;
			const min = object(box) ? box.min : undefined;
			const max = object(box) ? box.max : undefined;
			if (!isVector3(min) || !isVector3(max) || min.some((coordinate, axis) => coordinate > max[axis])) {
				return 'Enter a finite bounding box with minimum coordinates no greater than maximum coordinates.';
			}
		}
		return null;
	},
});

const inputs = [
	{ key: 'url', label: 'File URL' },
	{ key: 'storageUri', label: 'Storage URI' },
	{ key: 'id', label: 'Storage file ID' },
	{ key: 'filename', label: 'Filename' },
	{ key: 'mimeType', label: 'MIME type' },
] as const;
const inputClass = 'h-9 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm text-foreground';
const buttonClass = 'rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground disabled:opacity-50';
const mimeRegistry = createThreeDMimeRegistry();

export type ThreeDFormFieldOptions = Pick<MimeRendererProps, 'resolveUrl' | 'fetchContent'>;

function VectorInput({ label, value, onChange }: { label: string; value: Vector3; onChange: (value: Vector3) => void }) {
	return (
		<div className="grid grid-cols-3 gap-2">
			{(['X', 'Y', 'Z'] as const).map((axis, index) => (
				<label className="grid min-w-0 gap-1 text-xs text-muted-foreground" key={axis}>
					{`${label} ${axis}`}
					<input type="number" step="any" className={inputClass} value={value[index]}
						onChange={({ currentTarget }) => {
							const next: Vector3 = [...value];
							next[index] = Number.isFinite(currentTarget.valueAsNumber) ? currentTarget.valueAsNumber : 0;
							onChange(next);
						}} />
				</label>
			))}
		</div>
	);
}

function formField(options: ThreeDFormFieldOptions) {
	return function SceneAssetField({ props }: BlockProps) {
		const { value, error, setValue, mode } = useBlockField(props.name, props.fieldBindings);
		const id = useId();
		const [showPreview, setShowPreview] = useState(false);
		const scene = (object(value) ? value : {}) as SceneAsset;
		const { file, cameraPose, boundingBox } = scene;
		const ref = file ?? scene;
		const { url = scene.url, storageUri = scene.storageUri, id: fileId = scene.id, size, variants } = ref;
		const mimeType = scene.mimeType ?? ref.mimeType;
		const filename = scene.filename ?? ref.filename;
		const previewFile = useMemo(() => ({ url, storageUri, id: fileId, mimeType, filename, size, variants }),
			[url, storageUri, fileId, mimeType, filename, size, variants]);
		const previewFormat = formatOf(mimeType, filename, url, storageUri);
		if (props.hidden) return null;

		const commit = (next: SceneAsset) => setValue(Object.values(next).some((item) => item !== undefined) ? next : null);
		return (
			<Field label={props.label ?? props.name ?? '3D Scene Asset'} htmlFor={id} description={props.description}
				required={Boolean(props.required)} error={error ?? props.error} errorId={`${id}-error`}
				className={typeof props.className === 'string' ? props.className : undefined}>
				<div className="space-y-3">
					<fieldset className="min-w-0 space-y-3" disabled={Boolean(props.disabled || props.readOnly || mode === 'edit')}>
						<div className="grid gap-2 sm:grid-cols-2">
							{inputs.map(({ key, label }, index) => {
								const editNested = file && ((key === 'mimeType' || key === 'filename') ? scene[key] === undefined : scene[key] === undefined || file[key] !== undefined);
								const current = editNested ? file[key] : scene[key];
								return (
								<label key={key} className="grid min-w-0 gap-1 text-xs text-muted-foreground">
									{label}
									<input id={index === 0 ? id : undefined} aria-label={index === 0 ? props.label ?? props.name ?? '3D Scene Asset' : undefined}
										aria-describedby={error || props.error ? `${id}-error` : undefined}
										aria-invalid={Boolean(error ?? props.error) || undefined} className={inputClass}
										value={typeof current === 'string' ? current : ''}
										onChange={({ currentTarget }) => {
											const next = currentTarget.value || undefined;
											setShowPreview(false);
											commit(editNested ? { ...scene, file: { ...file, [key]: next } } : { ...scene, [key]: next });
										}} />
								</label>
								);
							})}
						</div>
						<div className="space-y-2">
							<button className={buttonClass} type="button" onClick={() => commit({ ...scene,
								cameraPose: cameraPose ? undefined : { position: [3, 0, 3], target: [0, 0, 0] },
							})}>{cameraPose ? 'Remove camera pose' : 'Add camera pose'}</button>
							{cameraPose && <>
								<VectorInput label="Position" value={isVector3(cameraPose.position) ? cameraPose.position : [0, 0, 0]}
									onChange={(position) => commit({ ...scene, cameraPose: { ...cameraPose, position } })} />
								<VectorInput label="Target" value={isVector3(cameraPose.target) ? cameraPose.target : [0, 0, 0]}
									onChange={(target) => commit({ ...scene, cameraPose: { ...cameraPose, target } })} />
								<label className="grid gap-1 text-xs text-muted-foreground">
									Field of view (degrees)
									<input type="number" step="any" className={inputClass} value={cameraPose.fov ?? ''}
										onChange={({ currentTarget }) => commit({ ...scene, cameraPose: { ...cameraPose, fov:
											Number.isFinite(currentTarget.valueAsNumber) ? currentTarget.valueAsNumber : undefined } })} />
								</label>
							</>}
						</div>
						<div className="space-y-2">
							<button className={buttonClass} type="button" onClick={() => commit({ ...scene,
								boundingBox: boundingBox ? undefined : { min: [-1, -1, -1], max: [1, 1, 1] },
							})}>{boundingBox ? 'Remove bounding box' : 'Add bounding box'}</button>
							{boundingBox && <>
								<VectorInput label="Minimum" value={isVector3(boundingBox.min) ? boundingBox.min : [0, 0, 0]}
									onChange={(min) => commit({ ...scene, boundingBox: { ...boundingBox, min } })} />
								<VectorInput label="Maximum" value={isVector3(boundingBox.max) ? boundingBox.max : [0, 0, 0]}
									onChange={(max) => commit({ ...scene, boundingBox: { ...boundingBox, max } })} />
							</>}
						</div>
					</fieldset>
					{hasRef(previewFile) && <button className={buttonClass} type="button" onClick={() => setShowPreview(!showPreview)}>
						{showPreview ? 'Hide preview' : 'Preview asset'}
					</button>}
					{showPreview && hasRef(previewFile) && (previewFormat
						? <MimeRenderer file={previewFile} slot="card" registry={mimeRegistry} {...options} />
						: <p role="status" className="text-sm text-muted-foreground">Set a supported filename or MIME type to preview this asset.</p>)}
				</div>
			</Field>
		);
	};
}

function CubeIcon({ size = 16, className }: { size?: number; className?: string }) {
	return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24"
		fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
		<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 18v-9m-8-4.5 8 4.5 8-4.5" />
	</svg>;
}

export const sceneAssetField = defineReactFormField({
	...sceneAssetFieldDefinition,
	component: formField({}),
	palette: {
		label: '3D Scene Asset',
		description: 'Store a 3D model or scene with optional camera pose and bounds.',
		icon: CubeIcon,
		category: 'field',
		keywords: ['3d', 'scene', 'spatial', 'model', 'gltf', 'glb', 'obj', 'stl'],
	},
});

export const threeDFormFieldPlugin = {
	name: '@constructive-io/forms-3d',
	fields: [sceneAssetField],
} satisfies ReactFormFieldPlugin;

export function createThreeDFormFieldRegistry(options?: ThreeDFormFieldOptions) {
	return createReactFormFieldRegistry([options ? { ...sceneAssetField, component: formField(options) } : threeDFormFieldPlugin]);
}
