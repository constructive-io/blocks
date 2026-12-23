'use client';

import { cn } from '../lib/utils';

const KEY_CLASSES = cn(
	'inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[5px] border border-b-2 px-1',
	'font-sans text-[10.5px] font-medium leading-none text-muted-foreground',
	'border-[color-mix(in_oklch,var(--foreground)_13%,transparent)] bg-background',
	'dark:border-[color-mix(in_oklch,var(--foreground)_12%,transparent)] dark:bg-[color-mix(in_oklch,var(--foreground)_7%,var(--sidebar))]',
);

export function KeyCap({ children }: { children: string }) {
	return (
		<kbd aria-hidden className={KEY_CLASSES}>
			{children}
		</kbd>
	);
}

export function KeyCaps({ keys, className }: { keys: readonly string[]; className?: string }) {
	return (
		<span aria-hidden className={cn('inline-flex shrink-0 items-center gap-[3px]', className)}>
			{keys.map((key, idx) => (
				<kbd key={`${key}-${idx}`} className={KEY_CLASSES}>
					{key}
				</kbd>
			))}
		</span>
	);
}
