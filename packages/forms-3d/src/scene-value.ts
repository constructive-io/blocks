import type { MimeFileRef } from '@constructive-io/blocks-ui';

export type Vector3 = [number, number, number];
export type Bounds = { min: Vector3; max: Vector3 };
export type CameraPose = { position: Vector3; target: Vector3; fov?: number };
export type SceneAsset = MimeFileRef & { file?: MimeFileRef; cameraPose?: CameraPose; boundingBox?: Bounds };
export type SceneAssetValue = SceneAsset | null;

export function isVector3(value: unknown): value is Vector3 {
	return Array.isArray(value) && value.length === 3 && [0, 1, 2].every((index) => Number.isFinite(value[index]));
}
