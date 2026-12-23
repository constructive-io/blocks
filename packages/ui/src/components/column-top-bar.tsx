'use client';

import type { ReactNode } from 'react';

import { cn } from '../lib/utils';

export type ColumnTopBarProps = {
	title?: ReactNode;
	subtitle?: ReactNode;
	leading?: ReactNode;
	actions?: ReactNode;
	className?: string;
};

export function ColumnTopBar({ title, subtitle, leading, actions, className }: ColumnTopBarProps) {
	return (
		<div
			className={cn(
				'drag-region relative flex h-11 shrink-0 items-center justify-between gap-2 px-3',
				'after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-px',
				'after:bg-[color-mix(in_oklch,var(--border)_60%,transparent)]',
				className,
			)}
		>
			<div className={cn('flex min-w-0 flex-1 items-center gap-2')}>
				{leading}
				<div className={cn('flex min-w-0 flex-1 flex-col leading-tight')}>
					{title ? (
						<div
							className={cn(
								'min-w-0 text-sm font-medium tracking-[-0.005em] text-foreground',
								typeof title === 'string' && 'truncate',
							)}
						>
							{title}
						</div>
					) : null}
					{subtitle ? (
						<span className={cn('truncate font-mono text-2xs text-muted-foreground/80')}>{subtitle}</span>
					) : null}
				</div>
			</div>
			<div className={cn('flex shrink-0 items-center gap-0.5')}>{actions}</div>
		</div>
	);
}
