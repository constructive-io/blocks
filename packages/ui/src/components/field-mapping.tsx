'use client';

import * as React from 'react';
import { Calendar, Database, Hash, Mail, Type } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type FieldMappingIcon = 'database' | 'text' | 'mail' | 'hash' | 'calendar';

export interface FieldMappingNode {
	id: string;
	label: string;
	icon?: FieldMappingIcon;
}

export interface FieldMappingEdge {
	source: string;
	target: string;
}

export interface FieldMappingProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	sources?: FieldMappingNode[];
	targets?: FieldMappingNode[];
	value?: FieldMappingEdge[];
	defaultValue?: FieldMappingEdge[];
	onChange?: (value: FieldMappingEdge[]) => void;
	disabled?: boolean;
}

const DEFAULT_SOURCES: FieldMappingNode[] = [];

const DEFAULT_TARGETS: FieldMappingNode[] = [];

const DEFAULT_EDGES: FieldMappingEdge[] = [];

const ROW_HEIGHT = 40;
const ROW_GAP = 12;
const ROW_STEP = ROW_HEIGHT + ROW_GAP;

function NodeIcon({ icon = 'database', className }: { icon?: FieldMappingIcon; className?: string }) {
	switch (icon) {
		case 'text':
			return <Type aria-hidden="true" className={className} />;
		case 'mail':
			return <Mail aria-hidden="true" className={className} />;
		case 'hash':
			return <Hash aria-hidden="true" className={className} />;
		case 'calendar':
			return <Calendar aria-hidden="true" className={className} />;
		default:
			return <Database aria-hidden="true" className={className} />;
	}
}

export function FieldMapping({
	sources = DEFAULT_SOURCES,
	targets = DEFAULT_TARGETS,
	value,
	defaultValue = DEFAULT_EDGES,
	onChange,
	disabled = false,
	className,
	...props
}: FieldMappingProps) {
	const [edges, setEdges] = useControllableState<FieldMappingEdge[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [activeSource, setActiveSource] = React.useState<string | null>(null);
	const gradientId = React.useId();

	const rowCount = Math.max(sources.length, targets.length, 1);
	const svgHeight = rowCount * ROW_HEIGHT + Math.max(0, rowCount - 1) * ROW_GAP;

	const sourceIndexMap = React.useMemo(() => new Map(sources.map((s, i) => [s.id, i])), [sources]);
	const targetIndexMap = React.useMemo(() => new Map(targets.map((t, i) => [t.id, i])), [targets]);
	const connectedSources = React.useMemo(() => new Set(edges.map((e) => e.source)), [edges]);
	const connectedTargets = React.useMemo(() => new Set(edges.map((e) => e.target)), [edges]);

	const handleSourceClick = (sourceId: string) => {
		if (disabled) return;
		setActiveSource((prev) => (prev === sourceId ? null : sourceId));
	};

	const handleTargetClick = (targetId: string) => {
		if (disabled) return;
		if (activeSource) {
			const exists = edges.some((e) => e.source === activeSource && e.target === targetId);
			if (exists) {
				setEdges(edges.filter((e) => !(e.source === activeSource && e.target === targetId)));
			} else {
				const filtered = edges.filter((e) => e.source !== activeSource && e.target !== targetId);
				setEdges([...filtered, { source: activeSource, target: targetId }]);
			}
			setActiveSource(null);
			return;
		}
		// Clicking a mapped target without an active source unmaps it.
		if (connectedTargets.has(targetId)) {
			setEdges(edges.filter((e) => e.target !== targetId));
		}
	};

	return (
		<div
			data-slot="field-mapping"
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'grid w-full grid-cols-[minmax(0,1fr)_minmax(3.5rem,5.5rem)_minmax(0,1fr)] items-start',
				disabled && 'opacity-64',
				className,
			)}
			{...props}
		>
			<div className="flex flex-col gap-3">
				{sources.map((source) => {
					const isActive = activeSource === source.id;
					const isConnected = connectedSources.has(source.id);
					return (
						<button
							key={source.id}
							type="button"
							aria-pressed={isActive}
							disabled={disabled}
							onClick={() => handleSourceClick(source.id)}
							className={cn(
								'relative flex h-10 w-full items-center gap-2 rounded-lg border px-3 pe-5 text-left text-sm font-medium transition-colors outline-none',
								'focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
								isActive
									? 'border-primary bg-primary/15 text-foreground ring-1 ring-primary/35'
									: 'border-primary/35 bg-primary/8 text-foreground hover:border-primary/60',
							)}
						>
							<NodeIcon icon={source.icon} className="size-4 shrink-0 text-primary" />
							<span className="truncate">{source.label}</span>
							<span
								aria-hidden="true"
								className={cn(
									'absolute -end-1.5 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-primary transition-colors',
									isActive || isConnected ? 'bg-background' : 'bg-muted',
								)}
							/>
						</button>
					);
				})}
			</div>

			<svg
				aria-hidden="true"
				viewBox={`0 0 100 ${svgHeight}`}
				preserveAspectRatio="none"
				style={{ height: `${svgHeight}px` }}
				className="w-full overflow-visible"
			>
				<defs>
					<linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
						<stop offset="0%" stopColor="var(--primary)" />
						<stop offset="100%" stopColor="oklch(0.60 0.17 292)" />
					</linearGradient>
				</defs>
				{edges.map((edge) => {
					const sIdx = sourceIndexMap.get(edge.source);
					const tIdx = targetIndexMap.get(edge.target);
					if (sIdx === undefined || tIdx === undefined) return null;
					const y1 = sIdx * ROW_STEP + ROW_HEIGHT / 2;
					const y2 = tIdx * ROW_STEP + ROW_HEIGHT / 2;
					return (
						<path
							key={`${edge.source}->${edge.target}`}
							d={`M 0 ${y1} C 50 ${y1}, 50 ${y2}, 100 ${y2}`}
							fill="none"
							stroke={`url(#${gradientId})`}
							strokeWidth="2.5"
							vectorEffect="non-scaling-stroke"
							className="cursor-pointer transition-opacity hover:opacity-70"
							onClick={() => {
								if (!disabled) {
									setEdges(edges.filter((e) => !(e.source === edge.source && e.target === edge.target)));
								}
							}}
						/>
					);
				})}
			</svg>

			<div className="flex flex-col gap-3">
				{targets.map((target) => {
					const isConnected = connectedTargets.has(target.id);
					return (
						<button
							key={target.id}
							type="button"
							disabled={disabled}
							onClick={() => handleTargetClick(target.id)}
							className={cn(
								'relative flex h-10 w-full items-center gap-2 rounded-lg border ps-5 pe-3 text-left text-sm font-medium transition-colors outline-none',
								'focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
								activeSource
									? 'border-violet-500/60 bg-violet-500/12 text-foreground hover:bg-violet-500/18'
									: 'border-violet-500/35 bg-violet-500/8 text-foreground hover:border-violet-500/60',
							)}
						>
							<span
								aria-hidden="true"
								className={cn(
									'absolute -start-1.5 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-violet-500 transition-colors',
									isConnected ? 'bg-background' : 'bg-muted',
								)}
							/>
							<NodeIcon icon={target.icon} className="size-4 shrink-0 text-violet-600 dark:text-violet-400" />
							<span className="truncate">{target.label}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
