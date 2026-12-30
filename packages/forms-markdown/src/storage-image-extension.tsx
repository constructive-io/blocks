'use client';

import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { createContext, useContext } from 'react';

import { AdaptiveMarkdownImage } from './adaptive-image';
import {
	parseStorageImageUri,
	type MarkdownImageMetadataMap,
	type MarkdownImageResolver,
	type MarkdownResolvedImage,
} from './storage-image';

export interface StorageImageContextValue {
	resolveImage?: MarkdownImageResolver;
	imageMetadata?: MarkdownImageMetadataMap;
	localPreviews?: ReadonlyMap<string, MarkdownResolvedImage>;
	imageSizes?: string;
}

export const StorageImageContext = createContext<StorageImageContextValue>({});

declare module '@tiptap/core' {
	interface Commands<ReturnType> {
		storageImage: {
			setStorageImage: (attrs: { src: string; alt?: string; title?: string }) => ReturnType;
		};
	}
}

function escapeMarkdownAlt(value: string): string {
	return value.replace(/([\\[\]])/g, '\\$1');
}

function escapeMarkdownTitle(value: string): string {
	return value.replace(/([\\"])/g, '\\$1');
}

function StorageImageNodeView({ node, selected }: NodeViewProps) {
	const { resolveImage, imageMetadata, localPreviews, imageSizes } = useContext(StorageImageContext);
	const src = typeof node.attrs.src === 'string' ? node.attrs.src : '';
	const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : '';
	const title = typeof node.attrs.title === 'string' && node.attrs.title ? node.attrs.title : undefined;

	return (
		<NodeViewWrapper data-drag-handle="" className="my-2">
			<AdaptiveMarkdownImage
				src={src}
				alt={alt}
				title={title}
				resolveImage={resolveImage}
				imageMetadata={imageMetadata}
				localPreviews={localPreviews}
				sizes={imageSizes}
				selected={selected}
			/>
		</NodeViewWrapper>
	);
}

/**
 * Image node extension that preserves portable `storage://<file-id>` URIs in
 * Markdown round-trips while rendering adaptive `srcset` previews in WYSIWYG.
 */
export const StorageImageExtension = Node.create({
	name: 'image',
	group: 'block',
	atom: true,
	draggable: true,

	addAttributes() {
		return {
			src: {
				default: null,
				parseHTML: (element) => element.getAttribute('data-storage-src') ?? element.getAttribute('src'),
			},
			alt: {
				default: null,
			},
			title: {
				default: null,
			},
		};
	},

	parseHTML() {
		return [{ tag: 'img[src]' }, { tag: 'img[data-storage-src]' }];
	},

	renderHTML({ HTMLAttributes }) {
		const attrs = { ...HTMLAttributes };
		if (typeof attrs.src === 'string' && parseStorageImageUri(attrs.src)) {
			attrs['data-storage-src'] = attrs.src;
			delete attrs.src;
		}
		return ['img', mergeAttributes(attrs)];
	},

	addCommands() {
		return {
			setStorageImage:
				(attrs) =>
				({ commands }) =>
					commands.insertContent({
						type: this.name,
						attrs,
					}),
		};
	},

	addNodeView() {
		return ReactNodeViewRenderer(StorageImageNodeView);
	},

	markdownTokenName: 'image',

	parseMarkdown(token, helpers) {
		return helpers.createNode('image', {
			src: token.href ?? '',
			alt: token.text ?? null,
			title: token.title ?? null,
		});
	},

	renderMarkdown(node) {
		const src = typeof node.attrs?.src === 'string' ? node.attrs.src : '';
		const alt = typeof node.attrs?.alt === 'string' ? escapeMarkdownAlt(node.attrs.alt) : '';
		const title = typeof node.attrs?.title === 'string' && node.attrs.title ? escapeMarkdownTitle(node.attrs.title) : '';
		return title ? `![${alt}](${src} "${title}")` : `![${alt}](${src})`;
	},
});
