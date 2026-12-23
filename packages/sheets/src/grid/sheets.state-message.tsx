'use client';

import { Button } from '@constructive-io/ui/button';

import { cn } from '../utils/cn';

export interface SheetsStateMessageProps {
	title: string;
	body: string;
	detail?: string;
	onRetry?: () => void;
	retryLabel?: string;
	className?: string;
}

/**
 * Centered state message for a Sheets surface without an active grid (e.g.
 * missing database, empty schema, expired session, or error with retry action).
 */
export function SheetsStateMessage({
	title,
	body,
	detail,
	onRetry,
	retryLabel = 'Retry',
	className,
}: SheetsStateMessageProps) {
	return (
		<div className={cn('flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center', className)}>
			<div className='flex flex-col items-center gap-2'>
				<div className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>{title}</div>
				<p className='max-w-[16rem] text-xs leading-snug text-muted-foreground/80'>{body}</p>
				{detail && (
					<p className='max-w-[16rem] select-text break-words text-[11px] leading-snug text-muted-foreground/60'>
						{detail}
					</p>
				)}
			</div>
			{onRetry && (
				<Button size='sm' variant='outline' onClick={onRetry}>
					{retryLabel}
				</Button>
			)}
		</div>
	);
}
