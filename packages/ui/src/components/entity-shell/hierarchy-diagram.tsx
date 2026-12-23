'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppWindow, Layers } from 'lucide-react';

import { cn } from '../../lib/utils';
import { CanvasWire, NodeIconTile, NodeShell, type WirePoint } from '../workspace-kit/canvas';
import { focusRingClass } from '../workspace-kit/primitives';

export interface HierarchyDiagramNode {
	id: string;
	label: string;
	sublabel?: string;
	onSelect?: () => void;
}

export interface HierarchyDiagramProps {
	chain: HierarchyDiagramNode[];
	rootGhostLabel?: string;
	current: { label: string; sublabel?: string };
	currentDepth?: number;
	childNodes: HierarchyDiagramNode[];
	emptyHint?: string;
}

/** The org chart's compact metrics: 184px cards (a 44px header inside 8px of shell chrome), 12px apart, ranks 56px apart. */
const NODE_WIDTH = 184;
const NODE_HEIGHT = 52;
const NODE_GAP = 12;
const RANK_GAP = 56;
const PAD = 20;

type PlacedNode = HierarchyDiagramNode & { x: number; y: number; kind: 'ghost' | 'chain' | 'current' | 'child' };

/**
 * An entity type's place in its hierarchy (ancestors above, children below), drawn in the
 * org chart's language: double-framed node cards, soft vertical wires with anchor dots, on a
 * dotted canvas card. Static, and scaled down to fit when the children row is wider than the
 * space, so it reads in a narrow stack card as well as an inspector.
 */
export function HierarchyDiagram({ chain, rootGhostLabel, current, childNodes, emptyHint }: HierarchyDiagramProps) {
	const { nodes, wires, width, height } = useMemo(() => {
		const ranks: Omit<PlacedNode, 'x' | 'y'>[][] = [];
		if (chain.length === 0 && rootGhostLabel) ranks.push([{ id: '__app__', label: rootGhostLabel, kind: 'ghost' }]);
		for (const node of chain) ranks.push([{ ...node, kind: 'chain' }]);
		ranks.push([{ id: '__current__', label: current.label, sublabel: current.sublabel, kind: 'current' }]);
		if (childNodes.length) ranks.push(childNodes.map((node) => ({ ...node, kind: 'child' as const })));

		const rowWidth = (count: number) => count * NODE_WIDTH + (count - 1) * NODE_GAP;
		const widest = Math.max(...ranks.map((rank) => rowWidth(rank.length)));
		const placed: PlacedNode[][] = ranks.map((rank, rankIndex) => {
			const left = (widest - rowWidth(rank.length)) / 2;
			return rank.map((node, index) => ({ ...node, x: left + index * (NODE_WIDTH + NODE_GAP), y: rankIndex * (NODE_HEIGHT + RANK_GAP) }));
		});

		// Every rank above the last holds one node (the chain narrows to one per rank), so each rank hangs off it.
		const lines = placed.slice(1).flatMap((rank, index) => {
			const parent = placed[index][0];
			const start: WirePoint = [parent.x + NODE_WIDTH / 2, parent.y + NODE_HEIGHT];
			return rank.map((node, childIndex) => ({
				id: `${parent.id}->${node.id}`,
				start,
				end: [node.x + NODE_WIDTH / 2, node.y] as WirePoint,
				startDot: childIndex === 0,
			}));
		});
		return { nodes: placed.flat(), wires: lines, width: widest, height: ranks.length * NODE_HEIGHT + (ranks.length - 1) * RANK_GAP };
	}, [chain, rootGhostLabel, current.label, current.sublabel, childNodes]);

	// Fit the drawing to the card's width; never enlarge it.
	const frameRef = useRef<HTMLDivElement>(null);
	const [available, setAvailable] = useState<number | null>(null);
	useLayoutEffect(() => {
		const frame = frameRef.current;
		if (!frame) return;
		const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
		observer.observe(frame);
		return () => observer.disconnect();
	}, []);
	const scale = available ? Math.min(1, (available - PAD * 2) / width) : 1;

	return (
		<div className='bg-card shadow-card overflow-hidden rounded-xl'>
			<div
				ref={frameRef}
				className='relative flex justify-center'
				style={{
					height: height * scale + PAD * 2,
					paddingTop: PAD,
					backgroundImage: 'radial-gradient(circle, color-mix(in oklab, var(--foreground) 13%, transparent) 1px, transparent 1.2px)',
					backgroundSize: '16px 16px',
				}}
			>
				<div className='relative shrink-0 origin-top' style={{ width, height, transform: scale < 1 ? `scale(${scale})` : undefined }}>
					<svg aria-hidden='true' className='pointer-events-none absolute inset-0 overflow-visible' width={width} height={height}>
						{wires.map(({ id, ...wire }) => (
							<CanvasWire key={id} {...wire} axis='vertical' />
						))}
					</svg>
					{nodes.map((node) => (
						<DiagramNode key={node.id} node={node} />
					))}
				</div>
			</div>
			{childNodes.length === 0 && emptyHint ? (
				<p className='text-muted-foreground border-t px-4 py-2 text-center text-xs'>{emptyHint}</p>
			) : null}
		</div>
	);
}

function DiagramNode({ node }: { node: PlacedNode }) {
	const ghost = node.kind === 'ghost';
	const card = (
		<NodeShell
			selected={node.kind === 'current'}
			className={cn('h-full', ghost && 'border-dashed bg-transparent opacity-70')}
			cardClassName={cn('min-h-0 flex-1', ghost && 'bg-transparent shadow-none')}
			innerClassName='flex items-center gap-2 pr-2 pl-2'
		>
			<NodeIconTile icon={ghost ? AppWindow : Layers} />
			<span className='min-w-0 flex-1'>
				<span className='text-foreground block truncate text-xs font-medium' title={node.label}>
					{node.label}
				</span>
				{node.sublabel ? (
					<span className='text-muted-foreground block truncate font-mono text-[11px]' title={node.sublabel}>
						{node.sublabel}
					</span>
				) : null}
			</span>
		</NodeShell>
	);
	const position = { left: node.x, top: node.y, width: NODE_WIDTH, height: NODE_HEIGHT };
	if (!node.onSelect) {
		return (
			<div className='absolute' style={position} aria-current={node.kind === 'current' || undefined}>
				{card}
			</div>
		);
	}
	return (
		<button
			type='button'
			onClick={node.onSelect}
			aria-label={`Open ${node.label}`}
			className={cn('absolute cursor-pointer rounded-[14px] text-left transition-transform duration-150 ease-out hover:-translate-y-px', focusRingClass)}
			style={position}
		>
			{card}
		</button>
	);
}
