import type { ComponentType, LazyExoticComponent } from 'react';

export type MimeRenderSlot = 'cell' | 'card' | 'full';

export interface MimeFileVariant {
	url: string;
	width?: number;
	height?: number;
	mimeType?: string;
	size?: number;
	label?: string;
}

export interface MimeFileRef {
	id?: string;
	url?: string;
	storageUri?: string;
	mimeType?: string;
	filename?: string;
	size?: number;
	variants?: MimeFileVariant[];
}

export interface MimeFileMeta {
	mimeType?: string;
	filename?: string;
	extension?: string;
	size?: number;
	file?: MimeFileRef;
	inline?: boolean;
}

export interface MimeRendererCapabilities {
	view: boolean;
	edit?: boolean;
}

export type MimeContent = string | ArrayBuffer | Uint8Array | null;

export interface MimeRendererContext {
	slot: MimeRenderSlot;
	mode: MimeRenderSlot;
	file?: MimeFileRef;
	content?: MimeContent;
	resolvedUrl?: string;
	resolvedContent?: MimeContent;
	mimeType: string;
	filename?: string;
	readOnly?: boolean;
	onChange?: (next: string) => void;
}

type MimeViewer = ComponentType<MimeRendererContext> | LazyExoticComponent<ComponentType<MimeRendererContext>>;

export interface MimeRendererDefinition {
	id: string;
	mimeTypes: string[];
	extensions?: string[];
	match?: (meta: MimeFileMeta) => boolean;
	priority?: number;
	capabilities: MimeRendererCapabilities;
	cell?: ComponentType<MimeRendererContext>;
	card?: MimeViewer;
	full?: MimeViewer;
	viewer?: MimeViewer;
}

export interface MimeRendererRegistry {
	register(def: MimeRendererDefinition): void;
	resolve(meta: MimeFileMeta, options?: { requireEdit?: boolean }): MimeRendererDefinition | undefined;
	list(): MimeRendererDefinition[];
	get(id: string): MimeRendererDefinition | undefined;
}
