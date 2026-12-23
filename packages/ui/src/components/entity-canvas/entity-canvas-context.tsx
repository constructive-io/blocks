'use client';

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import type { EntityTreeItem } from './entity-canvas.types';
import { useCascadeHighlight, type CascadeSets } from './use-cascade-highlight';

interface EntityCanvasContextValue {
	items: EntityTreeItem[];
	selectedId: string | null;
	cascade: CascadeSets;
	selectNode: (nodeId: string) => void;
	clearSelection: () => void;
	onAddChild?: (parentId: string) => void;
}

const EntityCanvasContext = createContext<EntityCanvasContextValue | null>(null);

export function useEntityCanvasContext(): EntityCanvasContextValue {
	const context = useContext(EntityCanvasContext);
	if (!context) throw new Error('useEntityCanvasContext must be used within an EntityCanvasProvider');
	return context;
}

interface EntityCanvasProviderProps {
	items: EntityTreeItem[];
	selectedId: string | null;
	onSelectionChange: (nodeId: string | null) => void;
	onAddChild?: (parentId: string) => void;
	children: ReactNode;
}

export function EntityCanvasProvider({
	items,
	selectedId,
	onSelectionChange,
	onAddChild,
	children,
}: EntityCanvasProviderProps) {
	const cascade = useCascadeHighlight(items, selectedId);

	const selectNode = useCallback((nodeId: string) => onSelectionChange(nodeId), [onSelectionChange]);
	const clearSelection = useCallback(() => onSelectionChange(null), [onSelectionChange]);

	const value = useMemo(
		() => ({ items, selectedId, cascade, selectNode, clearSelection, onAddChild }),
		[items, selectedId, cascade, selectNode, clearSelection, onAddChild],
	);

	return <EntityCanvasContext.Provider value={value}>{children}</EntityCanvasContext.Provider>;
}
