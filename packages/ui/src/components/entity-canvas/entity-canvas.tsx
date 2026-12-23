'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
	Background,
	BackgroundVariant,
	ReactFlow,
	ReactFlowProvider,
	useEdgesState,
	useNodesState,
	useReactFlow,
	useUpdateNodeInternals,
	type EdgeTypes,
	type Node,
	type NodeTypes,
} from '@xyflow/react';


import { FlowZoomPanel } from '../flow-zoom-panel';
import { TooltipProvider } from '../tooltip';

import { cn } from '../../lib/utils';

import { EntityCanvasProvider, useEntityCanvasContext } from './entity-canvas-context';
import type { EntityCanvasEdge, EntityCanvasNode, EntityTreeItem } from './entity-canvas.types';
import { EntityEdge } from './entity-edge';
import { EntityNode } from './entity-node';
import { computeLayout } from './layout';

const FIT_VIEW_OPTIONS = { padding: 0.16 } as const;

const CANVAS_STYLE = {
	'--xy-background-pattern-dots-color-default': 'var(--color-border)',
	'--xy-attribution-background-color-default': 'transparent',
} as React.CSSProperties;

interface EntityCanvasInnerProps {
	className?: string;
	variant: 'full' | 'mini';
}

function EntityCanvasInner({ className, variant }: EntityCanvasInnerProps) {
	const { items, selectedId, cascade, selectNode, clearSelection } = useEntityCanvasContext();

	const layout = useMemo(() => computeLayout(items, { selectedId, cascade }), [items, selectedId, cascade]);

	const [nodes, setNodes, onNodesChange] = useNodesState<EntityCanvasNode>([]);
	const [edges, setEdges, onEdgesChange] = useEdgesState<EntityCanvasEdge>([]);

	const nodeTypes: NodeTypes = useMemo(() => ({ entityNode: EntityNode }), []);
	const edgeTypes: EdgeTypes = useMemo(() => ({ entityEdge: EntityEdge }), []);

	const { fitView } = useReactFlow();
	const updateNodeInternals = useUpdateNodeInternals();
	const fitViewRef = useRef(fitView);
	fitViewRef.current = fitView;
	const itemIdsRef = useRef<string[]>([]);
	itemIdsRef.current = items.map((item) => item.id);

	// Re-fit only when the tree shape changes — not on selection (which would yank the viewport).
	const shapeHash = useMemo(() => items.map((item) => `${item.id}:${item.parentId ?? ''}`).join(','), [items]);

	useEffect(() => {
		setNodes(layout.nodes);
		setEdges(layout.edges);
	}, [layout, setNodes, setEdges]);

	useEffect(() => {
		const raf = requestAnimationFrame(() => {
			fitViewRef.current(FIT_VIEW_OPTIONS);
			// Handle positions can be measured against a mid-layout viewport, which leaves
			// edges unrendered (xyflow#3198); a re-measure after fit makes them recompute.
			updateNodeInternals(itemIdsRef.current);
		});
		return () => cancelAnimationFrame(raf);
	}, [shapeHash, updateNodeInternals]);

	const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => selectNode(node.id), [selectNode]);
	const onPaneClick = useCallback(() => clearSelection(), [clearSelection]);

	const isMini = variant === 'mini';

	return (
		<div className={cn('relative h-full min-w-0 flex-1', className)}>
			<ReactFlow
				nodes={nodes}
				edges={edges}
				onNodesChange={onNodesChange}
				onEdgesChange={onEdgesChange}
				onNodeClick={onNodeClick}
				onPaneClick={isMini ? undefined : onPaneClick}
				nodeTypes={nodeTypes}
				edgeTypes={edgeTypes}
				fitView
				fitViewOptions={FIT_VIEW_OPTIONS}
				minZoom={isMini ? 0.1 : 0.2}
				maxZoom={isMini ? 1 : 1.5}
				proOptions={{ hideAttribution: true }}
				nodesDraggable={false}
				nodesConnectable={false}
				elementsSelectable={!isMini}
				selectNodesOnDrag={false}
				panOnDrag={!isMini}
				zoomOnScroll={!isMini}
				zoomOnPinch={!isMini}
				zoomOnDoubleClick={!isMini}
				preventScrolling={!isMini}
				style={CANVAS_STYLE}
			>
				<Background variant={BackgroundVariant.Dots} gap={20} size={2} />
				{!isMini && <FlowZoomPanel fitViewOptions={FIT_VIEW_OPTIONS} />}
			</ReactFlow>
		</div>
	);
}

export interface EntityCanvasProps {
	items: EntityTreeItem[];
	selectedId: string | null;
	onSelectionChange: (nodeId: string | null) => void;
	onAddChild?: (parentId: string) => void;
	className?: string;
	variant?: 'full' | 'mini';
}

export function EntityCanvas({
	items,
	selectedId,
	onSelectionChange,
	onAddChild,
	className,
	variant = 'full',
}: EntityCanvasProps) {
	return (
		<ReactFlowProvider>
			<EntityCanvasProvider
				items={items}
				selectedId={selectedId}
				onSelectionChange={onSelectionChange}
				onAddChild={onAddChild}
			>
				<TooltipProvider delay={200}>
					<EntityCanvasInner className={className} variant={variant} />
				</TooltipProvider>
			</EntityCanvasProvider>
		</ReactFlowProvider>
	);
}
