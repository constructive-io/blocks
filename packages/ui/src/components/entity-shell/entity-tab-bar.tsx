'use client';

import { cn } from '../../lib/utils';

export interface EntityTab {
	id: string;
	label: string;
	count?: number | null;
}

export interface EntityTabBarProps {
	tabs: EntityTab[];
	activeId: string;
	onChange: (tabId: string) => void;
	className?: string;
}

export function EntityTabBar({ tabs, activeId, onChange, className }: EntityTabBarProps) {
	return (
		<div className={cn('flex shrink-0 items-center gap-1 border-b px-3', className)} role='tablist'>
			{tabs.map((tab) => {
				const isActive = tab.id === activeId;

				return (
					<button
						key={tab.id}
						type='button'
						role='tab'
						aria-selected={isActive}
						onClick={() => onChange(tab.id)}
						className={cn(
							'-mb-px flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm font-medium transition-colors',
							isActive
								? 'border-foreground text-foreground'
								: 'text-muted-foreground hover:text-foreground border-transparent',
						)}
					>
						{tab.label}
						{tab.count != null ? (
							<span
								className={cn(
									'rounded-full px-1.5 py-px text-[11px] tabular-nums',
									isActive ? 'bg-foreground/10' : 'bg-muted',
								)}
							>
								{tab.count}
							</span>
						) : null}
					</button>
				);
			})}
		</div>
	);
}
