'use client';

import type * as React from 'react';

import { cn } from '../lib/utils';

type TextareaProps = React.ComponentProps<'textarea'> & {
	size?: 'sm' | 'default' | 'lg' | number;
	unstyled?: boolean;
};

function Textarea({ className, size = 'default', unstyled = false, ...props }: TextareaProps) {
	const isFloating = props.placeholder === ' ';

	return (
		<span
			className={
				cn(
					!unstyled && [
						// Base layout
						'relative inline-flex w-full rounded-lg border border-input bg-background bg-clip-padding text-sm shadow-2xs transition-[border-color,box-shadow]',
						// Hover state
						'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:border-foreground/25',
						// Focus state (matches Input)
						'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
						// Invalid state
						'has-aria-invalid:border-destructive/50',
						'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
						// Disabled state
						'has-disabled:opacity-64 has-[:disabled,:focus-visible,[aria-invalid]]:shadow-none',
						// Dark mode
						'dark:bg-input/32 dark:bg-clip-border',
						'dark:has-aria-invalid:ring-destructive/24',
					],
					className,
				) || undefined
			}
			data-size={size}
			data-slot="textarea-control"
		>
			<textarea
				className={cn(
					'field-sizing-content max-h-[40vh] min-h-20 w-full rounded-[inherit] bg-transparent px-3 py-2 outline-none placeholder:text-subtle-foreground',
					size === 'sm' && 'min-h-16 px-2.5 py-1.5',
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
