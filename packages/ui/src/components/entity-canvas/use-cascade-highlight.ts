import { useMemo } from 'react';

import type { EntityHighlightState, EntityTreeItem } from './entity-canvas.types';

export interface CascadeSets {
	ancestors: Set<string>;
	descendants: Set<string>;
}

export function computeCascade(items: EntityTreeItem[], selectedId: string | null): CascadeSets {
	const ancestors = new Set<string>();
	const descendants = new Set<string>();
	if (!selectedId) return { ancestors, descendants };

	const parentById = new Map<string, string | null>();
	const childrenByParent = new Map<string, string[]>();
	for (const item of items) {
		parentById.set(item.id, item.parentId);
		if (item.parentId) {
			const bucket = childrenByParent.get(item.parentId);
			if (bucket) bucket.push(item.id);
			else childrenByParent.set(item.parentId, [item.id]);
		}
	}

	if (!parentById.has(selectedId)) return { ancestors, descendants };

	let cursor = parentById.get(selectedId) ?? null;
	while (cursor && !ancestors.has(cursor)) {
		ancestors.add(cursor);
		cursor = parentById.get(cursor) ?? null;
	}

	const queue = [...(childrenByParent.get(selectedId) ?? [])];
	while (queue.length > 0) {
		const current = queue.pop()!;
		if (descendants.has(current)) continue;
		descendants.add(current);
		queue.push(...(childrenByParent.get(current) ?? []));
	}

	return { ancestors, descendants };
}

export function getHighlightState(nodeId: string, selectedId: string | null): EntityHighlightState {
	return nodeId === selectedId ? 'selected' : 'default';
}

export function isEdgeHighlighted(
	source: string,
	target: string,
	selectedId: string | null,
	cascade: CascadeSets,
): boolean {
	if (!selectedId) return false;
	const inChain = (id: string) => id === selectedId || cascade.ancestors.has(id) || cascade.descendants.has(id);
	return inChain(source) && inChain(target);
}

export function useCascadeHighlight(items: EntityTreeItem[], selectedId: string | null): CascadeSets {
	return useMemo(() => computeCascade(items, selectedId), [items, selectedId]);
}

export function getAncestorPath(items: EntityTreeItem[], selectedId: string | null): EntityTreeItem[] {
	if (!selectedId) return [];
	const byId = new Map(items.map((item) => [item.id, item]));
	const path: EntityTreeItem[] = [];
	let cursor = byId.get(selectedId)?.parentId ?? null;
	const seen = new Set<string>();
	while (cursor && !seen.has(cursor)) {
		seen.add(cursor);
		const item = byId.get(cursor);
		if (!item) break;
		path.unshift(item);
		cursor = item.parentId;
	}
	return path;
}
