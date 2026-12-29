'use client';

import type * as React from 'react';

import { cn } from '../lib/utils';

import type { InputAppearance } from './input';

type TextareaProps = React.ComponentProps<'textarea'> & {
	size?: 'sm' | 'default' | 'lg' | number;
	appearance?: InputAppearance;
	unstyled?: boolean;
};

function Textarea({ className, size = 'default', appearance = 'outline', unstyled = false, ...props }: TextareaProps) {
	const isFloating = props.placeholder === ' ';

	return (
		<span
			className={
				cn(
					!unstyled && [
						// Base layout
						'relative inline-flex w-full text-sm transition-[border-color,box-shadow,background-color]',
						(appearance === 'outline' || appearance === 'floating-label') && [
							'rounded-lg border border-input bg-background bg-clip-padding shadow-2xs',
							'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:border-foreground/25',
							'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
							'has-aria-invalid:border-destructive/50',
							'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
							'dark:bg-input/32 dark:bg-clip-border',
							'dark:has-aria-invalid:ring-destructive/24',
						],
						appearance === 'filled' && [
							'rounded-lg border border-transparent bg-muted/75 shadow-none dark:bg-muted/45',
							'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:bg-muted dark:not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:bg-muted/60',
							'has-focus-visible:border-ring has-focus-visible:bg-background has-focus-visible:ring-2 has-focus-visible:ring-ring/25 dark:has-focus-visible:bg-input/32',
							'has-aria-invalid:border-destructive/60 has-aria-invalid:bg-destructive/5 dark:has-aria-invalid:bg-destructive/10',
							'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
						],
						appearance === 'underline' && [
							'rounded-none border-0 border-b border-input bg-transparent shadow-none',
							'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:border-b-foreground/40',
							'has-focus-visible:border-b-ring has-focus-visible:shadow-[0_1px_0_0_var(--color-ring)]',
							'has-aria-invalid:border-b-destructive has-aria-invalid:shadow-[0_1px_0_0_var(--color-destructive)]',
						],
						appearance === 'inline-label' && [
							'rounded-md border-0 bg-transparent shadow-none',
						],
						// Disabled state
						'has-disabled:opacity-64 has-[:disabled,:focus-visible,[aria-invalid]]:shadow-none',
					],
					className,
				) || undefined
			}
			data-appearance={appearance}
			data-size={size}
			data-slot="textarea-control"
		>
			<textarea
				className={cn(
					'field-sizing-content max-h-[40vh] min-h-20 w-full rounded-[inherit] bg-transparent py-2 outline-none placeholder:text-subtle-foreground',
					appearance === 'underline' || appearance === 'inline-label' ? 'px-0' : 'px-3',
					size === 'sm' && (appearance === 'underline' || appearance === 'inline-label' ? 'min-h-16 px-0 py-1.5' : 'min-h-16 px-2.5 py-1.5'),
					size === 'lg' && 'min-h-24 py-2.5',
					// A floating label (FormControl) rests on the first line, so leave it a row of headroom.
					isFloating && 'pt-5',
				)}
				data-slot="textarea"
				{...props}
			/>
		</span>
	);
}

export { Textarea };
export type { TextareaProps };
