'use client';

import { ContentTransition } from './content-transition';

import { ScrollArea } from '../scroll-area';
import { Skeleton } from '../skeleton';

import { getEntityAccent, useEntityAccentMode } from '../entity-canvas/entity-themes';
import { cn } from '../../lib/utils';

export interface EntityListItem {
	id: string;
	title: string;
	subtitle?: string | null;
	count?: number | null;
	countLabel?: string;
	iconLabel?: string;
	depth?: number;
}

export interface EntityListGroup {
	id: string;
	label: string | null;
	items: EntityListItem[];
}

export interface EntityListPanelProps {
	groups: EntityListGroup[];
	selectedId: string | null;
	onSelect: (id: string) => void;
	isLoading?: boolean;
	emptyMessage?: string;
	className?: string;
	action?: React.ReactNode;
}

export function EntityListPanel({
	groups,
	selectedId,
	onSelect,
	isLoading,
	emptyMessage = 'Nothing here yet.',
	className,
	action,
}: EntityListPanelProps) {
	const accentMode = useEntityAccentMode();
	const isEmpty = groups.every((group) => group.items.length === 0);

	return (
		<aside className={cn('flex w-72 shrink-0 flex-col border-r', className)}>
			{action ? <div className='border-b p-2'>{action}</div> : null}
			<ScrollArea className='min-h-0 flex-1'>
				<ContentTransition loading={isLoading}>
					{isLoading ? (
						<div className='flex flex-col gap-2 p-3'>
							{[0, 1, 2, 3].map((row) => (
								<Skeleton key={row} className='h-11 w-full' />
							))}
						</div>
					) : isEmpty ? (
						<p className='text-muted-foreground px-4 py-8 text-center text-xs'>{emptyMessage}</p>
					) : (
						<div className='flex flex-col gap-3 p-2'>
							{groups
								.filter((group) => group.items.length > 0)
								.map((group) => (
									<div key={group.id} className='flex flex-col gap-0.5'>
										{group.label ? (
											<span className='text-muted-foreground px-2 pt-1 pb-1.5 text-[10px] font-medium tracking-wider uppercase'>
												{group.label}
											</span>
										) : null}
										{group.items.map((item) => {
											const accent = item.depth != null ? getEntityAccent(item.depth, accentMode) : null;
											return (
												<button
													key={item.id}
													type='button'
													onClick={() => onSelect(item.id)}
													className={cn(
														'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors',
														item.id === selectedId ? 'bg-muted' : 'hover:bg-muted/50',
													)}
												>
													<span
														className={cn(
															'flex size-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold uppercase',
															!accent && 'bg-muted text-muted-foreground',
														)}
														style={accent ? { backgroundColor: accent.fill, color: accent.primary } : undefined}
													>
														{(item.iconLabel ?? item.title).slice(0, 1)}
													</span>
													<span className='grid min-w-0 flex-1 gap-px'>
														<span className='truncate text-sm font-medium'>{item.title}</span>
														{item.subtitle ? (
															<span className='text-muted-foreground truncate text-[11px]'>{item.subtitle}</span>
														) : null}
													</span>
													{item.count != null ? (
														<span className='text-muted-foreground shrink-0 text-[11px] tabular-nums'>
															{item.count}
															{item.countLabel ? ` ${item.countLabel}` : ''}
														</span>
													) : null}
												</button>
											);
										})}
									</div>
								))}
						</div>
					)}
				</ContentTransition>
			</ScrollArea>
		</aside>
	);
}
