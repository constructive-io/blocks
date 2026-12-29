'use client';

import { Field } from '@constructive-io/ui';
import { useBlockField, type BlockProps, type BlockRegistry } from 'blocks-renderer';
import { useId } from 'react';

import { TipTapMarkdownEditor, type MarkdownEditorVariant } from './markdown-editor';

export interface MarkdownFormRegistryOptions {
	/** Default editor variant when a node does not specify `props.variant`. */
	defaultVariant?: MarkdownEditorVariant;
	/** Default visibility of the Markdown source toggle button. */
	showSourceToggle?: boolean;
}

function textValue(value: unknown): string {
	if (value === undefined || value === null) return '';
	return typeof value === 'string' ? value : String(value);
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
				/>
			</Field>
		);
	};
}

/**
 * Schema block component for `MarkdownEditor` and `RichTextEditor` nodes,
 * backed by TipTap with clean Markdown string I/O.
 */
export const TipTapMarkdownEditorBlock = createMarkdownEditorBlock();

/**
 * Create a `blocks-renderer` registry plugin overriding `MarkdownEditor` and
 * `RichTextEditor` with custom defaults.
 */
export function createMarkdownFormRegistry(options: MarkdownFormRegistryOptions = {}): BlockRegistry {
	const EditorBlock = createMarkdownEditorBlock(options);
	return {
		MarkdownEditor: EditorBlock,
		RichTextEditor: EditorBlock,
	};
}

/**
 * Drop-in `blocks-renderer` registry plugin that upgrades `MarkdownEditor` and
 * `RichTextEditor` nodes to TipTap WYSIWYG markdown editors:
 *
 * ```tsx
 * import { composeRegistry } from 'blocks-renderer';
 * import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
 * import { markdownFormRegistry } from '@constructive-io/forms-markdown';
 *
 * const registry = composeRegistry(defaultBlockRegistry, markdownFormRegistry);
 * ```
 */
export const markdownFormRegistry: BlockRegistry = {
	MarkdownEditor: TipTapMarkdownEditorBlock,
	RichTextEditor: TipTapMarkdownEditorBlock,
};
