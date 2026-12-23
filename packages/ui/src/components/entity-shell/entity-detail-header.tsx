'use client';

import { RiArrowRightSLine, RiNodeTree } from '@remixicon/react';

import { Badge } from '../badge';
import { Button } from '../button';

import { useEntityAccent } from '../entity-canvas/entity-themes';
import { cn } from '../../lib/utils';

export interface EntityCrumb {
	id: string;
	label: string;
	onSelect?: () => void;
}

export interface EntityDetailHeaderProps {
	crumbs?: EntityCrumb[];
	title: string;
	typeChip?: string | null;
	typeChipDepth?: number;
	extraChips?: React.ReactNode;
	mapLabel?: string;
	onViewInMap?: () => void;
	meta?: React.ReactNode;
	metaClassName?: string;
	description?: string | null;
	className?: string;
}

export function EntityDetailHeader({
	crumbs = [],
	title,
	typeChip,
	typeChipDepth,
	extraChips,
	mapLabel = 'View in hierarchy',
	onViewInMap,
	meta,
	metaClassName,
	description,
	className,
}: EntityDetailHeaderProps) {
	const accent = useEntityAccent(typeChipDepth ?? 0);
	const chipStyle = typeChipDepth != null ? { backgroundColor: accent.fill, color: accent.primary } : undefined;

	return (
		<div className={cn('flex shrink-0 flex-col gap-1.5 border-b px-5 pt-4 pb-3', className)}>
			{crumbs.length > 0 ? (
				<nav className='text-muted-foreground flex flex-wrap items-center gap-0.5 text-xs' aria-label='Ancestors'>
					{crumbs.map((crumb, index) => (
						<span key={crumb.id} className='flex items-center gap-0.5'>
							{index > 0 ? <RiArrowRightSLine className='size-3.5' /> : null}
							{crumb.onSelect ? (
								<button type='button' onClick={crumb.onSelect} className='hover:text-foreground transition-colors'>
									{crumb.label}
								</button>
							) : (
								<span>{crumb.label}</span>
							)}
						</span>
					))}
				</nav>
			) : null}

			<div className='flex items-center justify-between gap-3'>
				<div className='flex min-w-0 items-center gap-2'>
					<h2 className='truncate text-lg font-semibold'>{title}</h2>
					{typeChip ? (
						<Badge variant='secondary' className='rounded-full px-2.5 py-0.5 font-mono' style={chipStyle}>
							{typeChip}
						</Badge>
					) : null}
					{extraChips}
				</div>
				{onViewInMap ? (
					<Button variant='outline' size='sm' onClick={onViewInMap}>
						<RiNodeTree className='size-3.5' />
						{mapLabel}
					</Button>
				) : null}
			</div>

			{meta ? (
				<div className={cn('text-muted-foreground font-mono text-[11px]', metaClassName)}>{meta}</div>
			) : null}
			{description ? <p className='text-muted-foreground text-xs leading-relaxed'>{description}</p> : null}
		</div>
	);
}
