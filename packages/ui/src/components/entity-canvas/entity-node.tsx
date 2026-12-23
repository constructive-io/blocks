'use client';

import { memo, type CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip';
import { RiStackLine } from '@remixicon/react';
import { Plus } from 'lucide-react';

import { cn } from '../../lib/utils';

import { useEntityCanvasContext } from './entity-canvas-context';
import type { EntityCanvasNode } from './entity-canvas.types';
import { useEntityAccent } from './entity-themes';
import { NODE_HEIGHT, NODE_WIDTH } from './layout';

function EntityNodeComponent({ id, data }: NodeProps<EntityCanvasNode>) {
	const { onAddChild } = useEntityCanvasContext();
	const accent = useEntityAccent(data.depth);

	const isSelected = data.highlight === 'selected';
	const showAddHandle = data.canAddChild && Boolean(onAddChild);

	const nodeStyle: CSSProperties = {
		width: NODE_WIDTH,
		height: NODE_HEIGHT,
		...(isSelected ? { borderColor: accent.border, boxShadow: `0 0 0 2px ${accent.rail}` } : {}),
	};

	return (
		<div
			style={nodeStyle}
			data-highlight={data.highlight}
			className={cn(
				'group bg-card shadow-card relative flex items-center gap-2.5 rounded-xl px-3 transition-[box-shadow,opacity] duration-(--duration-fast)',
				data.ghost && 'border-foreground/15 border border-dashed bg-transparent opacity-60 shadow-none',
			)}
		>
			{data.parentId && (
				<Handle type='target' position={Position.Top} className='!bg-border !size-2 !rounded-full !border-0' />
			)}

			<div
				className='flex size-8 shrink-0 items-center justify-center rounded-lg'
				style={{ backgroundColor: data.ghost ? 'transparent' : accent.fill }}
				aria-hidden='true'
			>
				<RiStackLine className='size-4' style={{ color: data.ghost ? 'var(--color-muted-foreground)' : accent.primary }} />
			</div>

			<div className='min-w-0 flex-1'>
				<p className='text-foreground truncate text-sm font-medium'>{data.title}</p>
				{data.subtitle && <p className='text-muted-foreground truncate text-[11px]'>{data.subtitle}</p>}
			</div>

			{typeof data.badgeCount === 'number' && (
				<span
					className='shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums'
					style={{ backgroundColor: accent.fill, color: accent.primary }}
					title={data.badgeLabel}
				>
					{data.badgeCount}
				</span>
			)}

			<Handle type='source' position={Position.Bottom} className='!size-0 !border-0 !bg-transparent' />

			{showAddHandle && (
				<div className='nodrag nopan absolute -bottom-3.5 left-1/2 -translate-x-1/2'>
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								type='button'
								aria-label={`Add child under ${data.title}`}
								onClick={(event) => {
									event.stopPropagation();
									onAddChild?.(id);
								}}
								className={cn(
									'bg-background text-muted-foreground flex size-6 items-center justify-center rounded-full border shadow-sm transition-opacity',
									'hover:text-foreground hover:border-foreground/40 opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
									isSelected && 'opacity-100',
								)}
							>
								<Plus className='size-3.5' />
							</button>
						</TooltipTrigger>
						<TooltipContent>Add child</TooltipContent>
					</Tooltip>
				</div>
			)}
		</div>
	);
}

export const EntityNode = memo(EntityNodeComponent);
