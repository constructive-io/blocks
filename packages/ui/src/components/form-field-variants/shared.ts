'use client';

import { cn } from '../../lib/utils';

export interface FieldBoxClassOptions {
	valid?: boolean;
	invalid?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	multiline?: boolean;
	className?: string;
}

export function variantFieldBoxClass({
	valid,
	invalid,
	readOnly,
	disabled,
	multiline,
	className,
}: FieldBoxClassOptions): string {
	return cn(
		'relative inline-flex w-full min-w-0 rounded-lg border border-input bg-background bg-clip-padding text-sm text-foreground shadow-2xs transition-[border-color,box-shadow,background-color] dark:bg-input/32 dark:bg-clip-border',
		multiline ? 'flex-col' : 'h-10 items-center',
		!disabled && !readOnly && !invalid && !valid && 'hover:border-foreground/30',
		!disabled &&
			!readOnly &&
			!invalid &&
			'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
		valid &&
			!invalid &&
			!disabled &&
			'border-emerald-600/60 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-emerald-400/50 dark:focus-within:border-emerald-400',
		invalid &&
			'border-destructive/80 bg-destructive/5 shadow-none focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20 dark:border-destructive/80 dark:bg-destructive/10 dark:focus-within:ring-destructive/24',
		readOnly && !disabled && 'bg-muted/55 text-foreground/90 shadow-none dark:bg-muted/30',
		disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25',
		className,
	);
}
