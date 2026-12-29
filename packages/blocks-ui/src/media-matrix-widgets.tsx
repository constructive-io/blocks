'use client';

/**
 * Generic form field widget blocks: `MatrixField`, `DrawField`,
 * `VideoUploadField`, and `AudioUploadField`.
 */

import {
	AudioUploadField,
	DrawField,
	MatrixField,
	VideoUploadField,
	type AudioUploadValue,
	type DrawStrokeColor,
	type DrawValue,
	type MatrixMode,
	type MatrixOption,
	type MatrixValue,
	type VideoUploadValue,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, useNodeField } from './field';

function readMatrixOptions(raw: unknown): MatrixOption[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.map((entry): MatrixOption | null => {
			if (typeof entry === 'string') return { id: entry, label: entry };
			if (entry && typeof entry === 'object') {
				const rec = entry as Record<string, unknown>;
				const id = String(rec.id ?? rec.value ?? '');
				if (!id) return null;
				const label = String(rec.label ?? id);
				return {
					id,
					label,
					...(typeof rec.description === 'string' ? { description: rec.description } : {}),
				};
			}
			return null;
		})
		.filter((item): item is MatrixOption => item !== null);
}

const VALID_STROKE_COLORS = new Set<DrawStrokeColor>(['ink', 'muted', 'accent', 'danger', 'success']);

function readStrokeColors(raw: unknown): DrawStrokeColor[] | undefined {
	if (!Array.isArray(raw)) return undefined;
	const colors = raw.filter(
		(item): item is DrawStrokeColor => typeof item === 'string' && VALID_STROKE_COLORS.has(item as DrawStrokeColor),
	);
	return colors.length > 0 ? colors : undefined;
}

export function MatrixFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const rows = readMatrixOptions(props.rows);
	const columns = readMatrixOptions(props.columns);
	const mode: MatrixMode = props.mode === 'multiple' ? 'multiple' : 'single';
	const value: MatrixValue =
		field.value && typeof field.value === 'object' && !Array.isArray(field.value)
			? (field.value as MatrixValue)
			: {};

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<MatrixField
				id={field.id}
				rows={rows}
				columns={columns}
				mode={mode}
				value={value}
				onChange={(next) => field.setValue(Object.keys(next).length > 0 ? next : null)}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function DrawFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const value: DrawValue | null =
		field.value && typeof field.value === 'object' && 'strokes' in (field.value as Record<string, unknown>)
			? (field.value as DrawValue)
			: null;
	const backgroundImageUrl =
		typeof props.backgroundImageUrl === 'string' ? props.backgroundImageUrl : undefined;
	const strokeColors = readStrokeColors(props.strokeColors);
	const strokeWidth = typeof props.strokeWidth === 'number' ? props.strokeWidth : undefined;
	const height = typeof props.height === 'number' ? props.height : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<DrawField
				id={field.id}
				value={value}
				onChange={(next) => field.setValue(next)}
				backgroundImageUrl={backgroundImageUrl}
				strokeColors={strokeColors}
				strokeWidth={strokeWidth}
				height={height}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function VideoUploadFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const value: VideoUploadValue | null =
		field.value && typeof field.value === 'object' && 'name' in (field.value as Record<string, unknown>)
			? (field.value as VideoUploadValue)
			: null;
	const accept = typeof props.accept === 'string' ? props.accept : undefined;
	const maxSizeBytes = typeof props.maxSizeBytes === 'number' ? props.maxSizeBytes : undefined;
	const allowExternalLink = typeof props.allowExternalLink === 'boolean' ? props.allowExternalLink : true;
	const onUpload =
		typeof props.onUpload === 'function'
			? (props.onUpload as (file: File) => Promise<string | VideoUploadValue>)
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<VideoUploadField
				id={field.id}
				name={field.name}
				value={value}
				onChange={(next) => field.setValue(next)}
				onUpload={onUpload}
				allowExternalLink={allowExternalLink}
				accept={accept}
				maxSizeBytes={maxSizeBytes}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function AudioUploadFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const value: AudioUploadValue | null =
		field.value && typeof field.value === 'object' && 'name' in (field.value as Record<string, unknown>)
			? (field.value as AudioUploadValue)
			: null;
	const accept = typeof props.accept === 'string' ? props.accept : undefined;
	const maxSizeBytes = typeof props.maxSizeBytes === 'number' ? props.maxSizeBytes : undefined;
	const allowRecord = typeof props.allowRecord === 'boolean' ? props.allowRecord : true;
	const allowExternalLink = typeof props.allowExternalLink === 'boolean' ? props.allowExternalLink : true;
	const onUpload =
		typeof props.onUpload === 'function'
			? (props.onUpload as (file: File) => Promise<string | AudioUploadValue>)
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AudioUploadField
				id={field.id}
				name={field.name}
				value={value}
				onChange={(next) => field.setValue(next)}
				onUpload={onUpload}
				allowRecord={allowRecord}
				allowExternalLink={allowExternalLink}
				accept={accept}
				maxSizeBytes={maxSizeBytes}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}
