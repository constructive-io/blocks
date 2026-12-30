'use client';

import { Field } from '@constructive-io/ui';
import { useBlockField, type BlockProps, type BlockRegistry } from 'blocks-renderer';
import { useId } from 'react';

import { TipTapMarkdownEditor, type MarkdownEditorVariant, type TipTapMarkdownEditorProps } from './markdown-editor';
import { StorageMarkdownRenderer } from './markdown-renderer';
import type {
	MarkdownImageMetadataMap,
	MarkdownImageResolver,
} from './storage-image';

export interface MarkdownFormRegistryOptions {
	/** Default editor variant when a node does not specify `props.variant`. */
	defaultVariant?: MarkdownEditorVariant;
	/** Default visibility of the Markdown source toggle button. */
	showSourceToggle?: boolean;
	/** Enable image insertion and `storage://<file-id>` rendering. */
	allowImages?: boolean;
	/** Direct Storage upload handler for editor image insertion. */
	onUploadImage?: TipTapMarkdownEditorProps['onUploadImage'];
	/** FilePickerDrawer / file picker handler for editor image insertion. */
	onChooseImage?: TipTapMarkdownEditorProps['onChooseImage'];
	/** Injectable Storage resolver for `storage://<file-id>` image references. */
	resolveImage?: MarkdownImageResolver;
	/** Companion file/image metadata map (keyed by `fileId` or `storage://<file-id>`). */
	imageMetadata?: MarkdownImageMetadataMap;
	/** Default `sizes` attribute for adaptive `<img>` rendering. */
	imageSizes?: string;
}

function textValue(value: unknown): string {
	if (value === undefined || value === null) return '';
	return typeof value === 'string' ? value : String(value);
}

function readImageMetadata(value: unknown): MarkdownImageMetadataMap | undefined {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
	return value as MarkdownImageMetadataMap;
}

function mergeMetadata(
	base: MarkdownImageMetadataMap | undefined,
	override: MarkdownImageMetadataMap | undefined,
): MarkdownImageMetadataMap | undefined {
	if (!base) return override;
	if (!override) return base;
	return { ...base, ...override };
}

function createMarkdownEditorBlock(options: MarkdownFormRegistryOptions = {}) {
	return function TipTapMarkdownEditorBlock({ props }: BlockProps) {
		const name = typeof props.name === 'string' ? props.name : undefined;
		const { value, error: fieldError, setValue, mode } = useBlockField(name);
		const id = useId();

		if (props.hidden) return null;

		const error =
			fieldError ?? (typeof props.error === 'string' && props.error.length > 0 ? props.error : undefined);
		const label = typeof props.label === 'string' ? props.label : name ?? '';
		const variant: MarkdownEditorVariant =
			props.variant === 'compact' || props.variant === 'full'
				? props.variant
				: options.defaultVariant ?? 'full';
		const minHeight =
			typeof props.minHeight === 'number' && Number.isFinite(props.minHeight) ? props.minHeight : undefined;
		const showSourceToggle =
			typeof props.showSourceToggle === 'boolean' ? props.showSourceToggle : options.showSourceToggle;
		const allowImages =
			typeof props.allowImages === 'boolean' ? props.allowImages : options.allowImages;
		const imageMetadata = mergeMetadata(options.imageMetadata, readImageMetadata(props.imageMetadata));
		const imageSizes =
			typeof props.imageSizes === 'string' && props.imageSizes.length > 0 ? props.imageSizes : options.imageSizes;

		return (
			<Field
				label={label}
				htmlFor={id}
				required={Boolean(props.required)}
				{...(typeof props.description === 'string' ? { description: props.description } : {})}
				{...(error ? { error } : {})}
				{...(typeof props.className === 'string' ? { className: props.className } : {})}
			>
				<TipTapMarkdownEditor
					id={id}
					name={name}
					variant={variant}
					value={textValue(value)}
					onChange={(next) => setValue(next)}
					disabled={Boolean(props.disabled) || mode === 'edit'}
					readOnly={Boolean(props.readOnly)}
					aria-label={label || undefined}
					aria-invalid={Boolean(error) || undefined}
					{...(typeof props.placeholder === 'string' ? { placeholder: props.placeholder } : {})}
					{...(minHeight !== undefined ? { minHeight } : {})}
					{...(showSourceToggle !== undefined ? { showSourceToggle } : {})}
					{...(allowImages !== undefined ? { allowImages } : {})}
					{...(options.onUploadImage ? { onUploadImage: options.onUploadImage } : {})}
					{...(options.onChooseImage ? { onChooseImage: options.onChooseImage } : {})}
					{...(options.resolveImage ? { resolveImage: options.resolveImage } : {})}
					{...(imageMetadata ? { imageMetadata } : {})}
					{...(imageSizes ? { imageSizes } : {})}
				/>
			</Field>
		);
	};
}

function createStorageMarkdownBlock(options: MarkdownFormRegistryOptions = {}) {
	return function StorageMarkdownBlock({ props }: BlockProps) {
		if (props.hidden) return null;
		const content =
			typeof props.content === 'string'
				? props.content
				: typeof props.text === 'string'
					? props.text
					: typeof props.markdown === 'string'
						? props.markdown
						: '';
		const imageMetadata = mergeMetadata(options.imageMetadata, readImageMetadata(props.imageMetadata));
		const imageSizes =
			typeof props.imageSizes === 'string' && props.imageSizes.length > 0 ? props.imageSizes : options.imageSizes;

		return (
			<StorageMarkdownRenderer
				content={content}
				{...(options.resolveImage ? { resolveImage: options.resolveImage } : {})}
				{...(imageMetadata ? { imageMetadata } : {})}
				{...(imageSizes ? { imageSizes } : {})}
				{...(typeof props.className === 'string' ? { className: props.className } : {})}
			/>
		);
	};
}

/**
 * Schema block component for `MarkdownEditor` and `RichTextEditor` nodes,
 * backed by TipTap with clean Markdown string I/O and `storage://<file-id>` images.
 */
export const TipTapMarkdownEditorBlock = createMarkdownEditorBlock();

/**
 * Schema block component for `Markdown` display nodes with portable
 * `storage://<file-id>` image resolution and adaptive `srcset` rendering.
 */
export const StorageMarkdownBlock = createStorageMarkdownBlock();

/**
 * Create a `blocks-renderer` registry plugin overriding `Markdown`, `MarkdownEditor`,
 * and `RichTextEditor` with custom defaults and Storage image resolution/upload handlers.
 */
export function createMarkdownFormRegistry(options: MarkdownFormRegistryOptions = {}): BlockRegistry {
	const EditorBlock = createMarkdownEditorBlock(options);
	const DisplayBlock = createStorageMarkdownBlock(options);
	return {
		Markdown: DisplayBlock,
		MarkdownEditor: EditorBlock,
		RichTextEditor: EditorBlock,
	};
}

/**
 * Drop-in `blocks-renderer` registry plugin that upgrades `Markdown`, `MarkdownEditor`,
 * and `RichTextEditor` nodes to TipTap WYSIWYG + Storage-backed adaptive image rendering:
 *
 * ```tsx
 * import { composeRegistry } from 'blocks-renderer';
 * import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
 * import { markdownFormRegistry } from '@constructive-forms/markdown';
 *
 * const registry = composeRegistry(defaultBlockRegistry, markdownFormRegistry);
 * ```
 */
export const markdownFormRegistry: BlockRegistry = {
	Markdown: StorageMarkdownBlock,
	MarkdownEditor: TipTapMarkdownEditorBlock,
	RichTextEditor: TipTapMarkdownEditorBlock,
};
