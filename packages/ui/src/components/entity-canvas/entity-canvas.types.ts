import type { Edge, Node } from '@xyflow/react';

export interface EntityTreeItem {
	id: string;
	parentId: string | null;
	title: string;
	subtitle?: string | null;
	badgeCount?: number | null;
	badgeLabel?: string;
	canAddChild?: boolean;
	ghost?: boolean;
	depth?: number;
}

export type EntityHighlightState = 'default' | 'selected';

export interface EntityNodeData extends Record<string, unknown> {
	id: string;
	parentId: string | null;
	title: string;
	subtitle?: string | null;
	badgeCount?: number | null;
	badgeLabel?: string;
	canAddChild: boolean;
	ghost: boolean;
	depth: number;
	highlight: EntityHighlightState;
}

export type EntityCanvasNode = Node<EntityNodeData, 'entityNode'>;

export interface EntityEdgeData extends Record<string, unknown> {
	highlighted: boolean;
}

export type EntityCanvasEdge = Edge<EntityEdgeData, 'entityEdge'>;
