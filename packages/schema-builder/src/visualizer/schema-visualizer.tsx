'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	Background,
	BackgroundVariant,
	Panel,
	ReactFlow,
	ReactFlowProvider,
	useEdgesState,
	useNodesState,
	useReactFlow,
	type EdgeTypes,
	type NodeTypes,
	type ReactFlowInstance,
	type Node,
	type Edge,
	type Connection,
} from '@xyflow/react';

import { RiEyeLine, RiEyeOffLine } from '@remixicon/react';

import { FlowZoomPanel } from '@constructive-io/ui/flow-zoom-panel';
import { useCardStack } from '@constructive-io/ui/stack';
import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/use-schema-builder-selectors';
import { CARD_WIDTHS } from '@/blocks/schema/schema-builder-core/lib/stack/card-widths';
import { RelationshipCard } from '../relationships';
import { Button } from '@constructive-io/ui/button';
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from '@constructive-io/ui/tooltip';
import {
	type NodeConnections,
	type SchemaData,
	type SchemaEdge as SchemaEdgeType,
	type TableNode as TableNodeType,
} from '@/blocks/schema/schema-builder-core/lib/schema';
import { SchemaEdge } from './schema-edge';
import { TableNode } from './schema-table-node';
import { VisualizerProvider, useVisualizerContext } from './visualizer-context';
import { InspectorPanel } from './inspector-panel';
import {
	NodeContextMenu,
	EdgeContextMenu,
	PaneContextMenu,
	useContextMenuState,
} from './context-menus';
import { VisualizerToolbar } from './visualizer-toolbar';

export interface SchemaVisualizerProps {
	schema: SchemaData;
	/** Optional table name to focus and select on initial load (e.g. from URL query `?table=...`). */
	focusTableName?: string | null;
	/** Controlled toggle for showing system tables (CORE/MODULE) in the diagram. */
	showSystemTables?: boolean;
	/** Called when the user toggles system-table visibility. */
	onToggleSystemTables?: () => void;
}

/**
 * Toggle button for showing/hiding system tables (CORE/MODULE).
 */
function SystemTablesToggle({
	showSystemTables,
	onToggle,
}: {
	showSystemTables: boolean;
	onToggle: () => void;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					variant='outline'
					size='sm'
					className={`bg-card gap-2 shadow-none ${showSystemTables ? 'text-foreground' : 'text-muted-foreground'}`}
					onClick={onToggle}
					aria-pressed={showSystemTables}
				>
					{showSystemTables ? (
						<RiEyeLine className='size-4' aria-hidden='true' />
					) : (
						<RiEyeOffLine className='size-4' aria-hidden='true' />
					)}
					<span className='text-xs'>System tables in diagram</span>
				</Button>
			</TooltipTrigger>
			<TooltipContent side='bottom'>
				{showSystemTables ? 'Hide system tables (CORE/MODULE)' : 'Show system tables (CORE/MODULE)'}
			</TooltipContent>
		</Tooltip>
	);
}

/**
 * Pre-compute connection info for all nodes from edges.
 * This avoids each TableNode calling useEdges() which causes cascade re-renders.
 */
function buildConnectionsMap(edges: SchemaEdgeType[]): Map<string, NodeConnections> {
	const map = new Map<string, NodeConnections>();

	const getOrCreate = (nodeId: string): NodeConnections => {
		if (!map.has(nodeId)) {
			map.set(nodeId, { source: new Set(), target: new Set() });
		}
		return map.get(nodeId)!;
	};

	for (const edge of edges) {
		// Source node: this field is the origin of an outgoing edge
		if (edge.sourceHandle) {
			getOrCreate(edge.source).source.add(edge.sourceHandle);
		}
		// Target node: this field is the destination of an incoming edge
		if (edge.targetHandle) {
			getOrCreate(edge.target).target.add(edge.targetHandle);
		}
	}

	return map;
}

function SchemaVisualizerInner({
	schema,
	focusTableName = null,
	showSystemTables: controlledShowSystemTables,
	onToggleSystemTables,
}: SchemaVisualizerProps) {
	const reactFlowWrapper = useRef<HTMLDivElement>(null);
	const { fitView } = useReactFlow();
	const reactFlowInstance = useRef<ReactFlowInstance<TableNodeType, SchemaEdgeType> | null>(null);
	const initialFocusHandled = useRef(false);
	const [internalShowSystemTables, setInternalShowSystemTables] = useState(false);

	// Selection context
	const { selectNode, selectEdge, clearSelection, selectedTable, selectedRelationship } = useVisualizerContext();

	// Context menu state
	const contextMenu = useContextMenuState();

	// Pre-compute connections map from edges (memoized)
	const connectionsMap = useMemo(() => buildConnectionsMap(schema.edges), [schema.edges]);

	// Inject pre-computed connections into each node's data
	const nodesWithConnections = useMemo<TableNodeType[]>(
		() =>
			schema.nodes.map((node) => ({
				...node,
				data: {
					...node.data,
					connections: connectionsMap.get(node.id) ?? { source: new Set(), target: new Set() },
				},
			})),
		[schema.nodes, connectionsMap],
	);

	const [nodes, setNodes, onNodesChange] = useNodesState<TableNodeType>(nodesWithConnections);
	const [edges, setEdges, onEdgesChange] = useEdgesState<SchemaEdgeType>(schema.edges);

	// Stable identifiers for change detection
	const schemaName = schema.name;
	const nodesHash = useMemo(() => schema.nodes.map((n) => n.id).join(','), [schema.nodes]);
	const edgesHash = useMemo(() => schema.edges.map((e) => e.id).join(','), [schema.edges]);

	// Find the node ID for the focused table (by name/label)
	const focusNodeId = useMemo(() => {
		if (!focusTableName) return null;
		const node = schema.nodes.find(
			(n) => n.data.label.toLowerCase() === focusTableName.toLowerCase(),
		);
		return node?.id ?? null;
	}, [focusTableName, schema.nodes]);

	useEffect(() => {
		setNodes(nodesWithConnections);
		setEdges(schema.edges);
		// Fit view after nodes and edges are updated
		if (reactFlowInstance.current) {
			requestAnimationFrame(() => {
				reactFlowInstance.current?.fitView({ padding: 0.2 });
			});
		}
	}, [edgesHash, nodesHash, nodesWithConnections, schema.edges, schemaName, setEdges, setNodes]);

	const onInit = useCallback(
		(instance: ReactFlowInstance<TableNodeType, SchemaEdgeType>) => {
			reactFlowInstance.current = instance;

			// On initial mount, center on the focused table if specified in URL
			if (focusNodeId && !initialFocusHandled.current) {
				initialFocusHandled.current = true;
				// Small delay to ensure nodes are rendered
				requestAnimationFrame(() => {
					instance.fitView({
						nodes: [{ id: focusNodeId }],
						padding: 0.5,
						maxZoom: 1,
						duration: 300,
					});
				});
			}
		},
		[focusNodeId],
	);

	// Memoize node and edge types to prevent unnecessary re-renders
	const nodeTypes: NodeTypes = useMemo(
		() => ({
			tableNode: TableNode as NodeTypes[string],
		}),
		[],
	);

	const edgeTypes: EdgeTypes = useMemo(
		() => ({
			custom: SchemaEdge,
		}),
		[],
	);

	const onFitView = useCallback(() => {
		try {
			fitView({ padding: 0.2 });
		} catch (error) {
			console.warn('Failed to fit view:', error);
		}
	}, [fitView]);

	// Selection handlers
	const onNodeClick = useCallback(
		(_event: React.MouseEvent, node: Node) => {
			selectNode(node.id);
		},
		[selectNode],
	);

	const onEdgeClick = useCallback(
		(_event: React.MouseEvent, edge: Edge) => {
			selectEdge(edge.id);
		},
		[selectEdge],
	);

	const onPaneClick = useCallback(() => {
		clearSelection();
	}, [clearSelection]);

	// Context menu handlers
	const onNodeContextMenu = useCallback(
		(event: React.MouseEvent, node: Node) => {
			event.preventDefault();
			selectNode(node.id);
			contextMenu.openNodeMenu(node.id, event.clientX, event.clientY);
		},
		[selectNode, contextMenu],
	);

	const onEdgeContextMenu = useCallback(
		(event: React.MouseEvent, edge: Edge) => {
			event.preventDefault();
			selectEdge(edge.id);
			contextMenu.openEdgeMenu(edge.id, event.clientX, event.clientY);
		},
		[selectEdge, contextMenu],
	);

	const onPaneContextMenu = useCallback(
		(event: React.MouseEvent | MouseEvent) => {
			event.preventDefault();
			contextMenu.openPaneMenu(event.clientX, event.clientY);
		},
		[contextMenu],
	);

	const showSystemTables = controlledShowSystemTables ?? internalShowSystemTables;
	const toggleShowSystemTables = useCallback(() => {
		if (onToggleSystemTables) {
			onToggleSystemTables();
		} else {
			setInternalShowSystemTables((prev) => !prev);
		}
	}, [onToggleSystemTables]);

	// Connection state for creating relationships
	const [isConnecting, setIsConnecting] = useState(false);

	// Stack for relationship creation
	const stack = useCardStack();

	const onConnectStart = useCallback(() => {
		setIsConnecting(true);
	}, []);

	const onConnectEnd = useCallback(() => {
		setIsConnecting(false);
	}, []);

	const onConnect = useCallback(
		(connection: Connection) => {
			if (!connection.source || !connection.target) {
				return;
			}

			// Open the relationship creation card with prefilled source and target tables
			stack.push({
				id: `create-relationship-${connection.source}-${connection.target}`,
				title: 'Create relationship',
				Component: RelationshipCard,
				props: {
					editingRelationship: null,
					prefilledSourceTableId: connection.source,
					prefilledTargetTableId: connection.target,
				},
				width: CARD_WIDTHS.medium,
			});

			setIsConnecting(false);
		},
		[stack],
	);

	return (
		<div className='flex h-full' ref={reactFlowWrapper}>
			<div className='relative min-w-0 flex-1'>
				<ReactFlow
					// Stable key: only remount on schema switch, not on node/edge count changes
					key={schema.name}
					nodes={nodes}
					edges={edges}
					onNodesChange={onNodesChange}
					onEdgesChange={onEdgesChange}
					onInit={onInit}
					onNodeClick={onNodeClick}
					onEdgeClick={onEdgeClick}
					onPaneClick={onPaneClick}
					onNodeContextMenu={onNodeContextMenu}
					onEdgeContextMenu={onEdgeContextMenu}
					onPaneContextMenu={onPaneContextMenu}
					onConnect={onConnect}
					onConnectStart={onConnectStart}
					onConnectEnd={onConnectEnd}
					nodeTypes={nodeTypes}
					edgeTypes={edgeTypes}
					fitView
					minZoom={0.1}
					maxZoom={1.5}
					defaultEdgeOptions={{
						type: 'custom',
						className: 'opacity-50',
					}}
					// Performance optimizations
					nodesDraggable
					nodesConnectable
					elementsSelectable
					selectNodesOnDrag={false}
					panOnDrag
					zoomOnScroll
					preventScrolling
					style={
						{
							'--xy-background-pattern-dots-color-default': 'var(--color-border)',
							'--xy-edge-stroke-width-default': 2,
							'--xy-edge-stroke-default': 'var(--color-primary)',
							'--xy-edge-stroke-selected-default': 'var(--color-foreground)',
							'--xy-connectionline-stroke-default': 'var(--color-primary)',
							'--xy-attribution-background-color-default': 'transparent',
						} as React.CSSProperties
					}
					attributionPosition='bottom-left'
				>
					<Background variant={BackgroundVariant.Dots} gap={20} size={2} />

					{/* Toolbar - top left */}
					<Panel position='top-left'>
						<VisualizerToolbar onFitView={onFitView} />
					</Panel>

					{/* Filter toggle - top right */}
					<Panel position='top-right' className='flex items-center gap-2'>
						<SystemTablesToggle showSystemTables={showSystemTables} onToggle={toggleShowSystemTables} />
					</Panel>

					{/* Zoom controls - bottom right */}
					<FlowZoomPanel />
				</ReactFlow>
			</div>

			{/* Inspector panel - shows on selection */}
			<InspectorPanel />

			{/* Context menus */}
			{contextMenu.type === 'node' && (
				<NodeContextMenu
					table={selectedTable}
					position={contextMenu.position}
					onClose={contextMenu.closeMenu}
				/>
			)}
			{contextMenu.type === 'edge' && (
				<EdgeContextMenu
					relationship={selectedRelationship}
					position={contextMenu.position}
					onClose={contextMenu.closeMenu}
				/>
			)}
			{contextMenu.type === 'pane' && (
				<PaneContextMenu
					position={contextMenu.position}
					onClose={contextMenu.closeMenu}
					onFitView={onFitView}
					showSystemTables={showSystemTables}
					onToggleSystemTables={toggleShowSystemTables}
				/>
			)}
		</div>
	);
}

export function SchemaVisualizer({
	schema,
	focusTableName,
	showSystemTables,
	onToggleSystemTables,
}: SchemaVisualizerProps) {
	// Get the full database schema for inspector panel
	const { currentSchema } = useSchemaBuilderSelectors();

	// Prepare dbSchema for the context
	const dbSchema = useMemo(() => {
		if (!currentSchema) return null;
		return {
			tables: currentSchema.tables,
			relationships: currentSchema.relationships ?? [],
		};
	}, [currentSchema]);

	return (
		<ReactFlowProvider>
			<VisualizerProvider schema={schema} dbSchema={dbSchema}>
				<TooltipProvider>
					<SchemaVisualizerInner
						schema={schema}
						focusTableName={focusTableName}
						showSystemTables={showSystemTables}
						onToggleSystemTables={onToggleSystemTables}
					/>
				</TooltipProvider>
			</VisualizerProvider>
		</ReactFlowProvider>
	);
}

export default SchemaVisualizer;
