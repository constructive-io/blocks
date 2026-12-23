import type { CascadeSets } from './use-cascade-highlight';
import { getHighlightState, isEdgeHighlighted } from './use-cascade-highlight';
import type { EntityCanvasEdge, EntityCanvasNode, EntityTreeItem } from './entity-canvas.types';

export const NODE_WIDTH = 250;
export const NODE_HEIGHT = 64;
export const RANK_SEP = 76;
export const NODE_SEP = 30;

const ROOT_KEY = '__root__';

export interface LayoutOptions {
	selectedId?: string | null;
	cascade?: CascadeSets;
}

export interface LayoutResult {
	nodes: EntityCanvasNode[];
	edges: EntityCanvasEdge[];
}

const EMPTY_CASCADE: CascadeSets = { ancestors: new Set(), descendants: new Set() };

export function computeLayout(items: EntityTreeItem[], options: LayoutOptions = {}): LayoutResult {
	const { selectedId = null, cascade = EMPTY_CASCADE } = options;

	const itemById = new Map<string, EntityTreeItem>();
	const childrenByParent = new Map<string, string[]>();
	const childCount = new Map<string, number>();
	for (const item of items) {
		itemById.set(item.id, item);
	}
	for (const item of items) {
		const parent = item.parentId && itemById.has(item.parentId) ? item.parentId : ROOT_KEY;
		if (parent !== ROOT_KEY) {
			childCount.set(parent, (childCount.get(parent) ?? 0) + 1);
		}
		const bucket = childrenByParent.get(parent);
		if (bucket) bucket.push(item.id);
		else childrenByParent.set(parent, [item.id]);
	}

	for (const children of childrenByParent.values()) {
		children.sort((a, b) => {
			const titleA = itemById.get(a)?.title.toLowerCase() ?? '';
			const titleB = itemById.get(b)?.title.toLowerCase() ?? '';
			return titleA.localeCompare(titleB);
		});
	}

	const widthCache = new Map<string, number>();
	const subtreeWidth = (nodeId: string): number => {
		const cached = widthCache.get(nodeId);
		if (cached !== undefined) return cached;
		// Seed before recursing so a cyclic parent link can't spin forever.
		widthCache.set(nodeId, NODE_WIDTH);
		const children = childrenByParent.get(nodeId);
		if (!children || children.length === 0) return NODE_WIDTH;
		const totalChildWidth = children.reduce((sum, child) => sum + subtreeWidth(child), 0);
		const width = Math.max(NODE_WIDTH, totalChildWidth + (children.length - 1) * NODE_SEP);
		widthCache.set(nodeId, width);
		return width;
	};

	const positions = new Map<string, { x: number; y: number }>();
	const depths = new Map<string, number>();

	const positionSubtree = (nodeId: string, centerX: number, depth: number) => {
		if (positions.has(nodeId)) return;
		positions.set(nodeId, { x: centerX, y: depth * (NODE_HEIGHT + RANK_SEP) });
		depths.set(nodeId, depth);

		const children = childrenByParent.get(nodeId);
		if (!children || children.length === 0) return;

		const totalWidth = children.reduce((sum, child) => sum + subtreeWidth(child), 0) + (children.length - 1) * NODE_SEP;
		let cursorX = centerX - totalWidth / 2;
		for (const childId of children) {
			const childWidth = subtreeWidth(childId);
			positionSubtree(childId, cursorX + childWidth / 2, depth + 1);
			cursorX += childWidth + NODE_SEP;
		}
	};

	const roots = childrenByParent.get(ROOT_KEY) ?? [];
	const rootsTotalWidth =
		roots.reduce((sum, root) => sum + subtreeWidth(root), 0) + Math.max(0, roots.length - 1) * NODE_SEP;
	let rootCursorX = -rootsTotalWidth / 2;
	for (const rootId of roots) {
		const width = subtreeWidth(rootId);
		positionSubtree(rootId, rootCursorX + width / 2, 0);
		rootCursorX += width + NODE_SEP;
	}

	const nodes: EntityCanvasNode[] = items
		.filter((item) => positions.has(item.id))
		.map((item) => {
			const position = positions.get(item.id)!;
			return {
				id: item.id,
				type: 'entityNode' as const,
				width: NODE_WIDTH,
				height: NODE_HEIGHT,
				position: { x: position.x - NODE_WIDTH / 2, y: position.y },
				data: {
					id: item.id,
					parentId: item.parentId,
					title: item.title,
					subtitle: item.subtitle,
					badgeCount: item.badgeCount,
					badgeLabel: item.badgeLabel,
					canAddChild: item.canAddChild ?? false,
					ghost: item.ghost ?? false,
					depth: item.depth ?? depths.get(item.id) ?? 0,
					highlight: getHighlightState(item.id, selectedId),
				},
			};
		});

	const edges: EntityCanvasEdge[] = items
		.filter((item) => item.parentId && itemById.has(item.parentId) && positions.has(item.id))
		.map((item) => ({
			id: `edge-${item.parentId}-${item.id}`,
			source: item.parentId!,
			target: item.id,
			type: 'entityEdge' as const,
			data: { highlighted: isEdgeHighlighted(item.parentId!, item.id, selectedId, cascade) },
		}));

	return { nodes, edges };
}

export function getChildCount(items: EntityTreeItem[], nodeId: string): number {
	return items.filter((item) => item.parentId === nodeId).length;
}
