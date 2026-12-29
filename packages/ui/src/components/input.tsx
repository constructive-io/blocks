'use client';

import { Input as InputPrimitive } from '@base-ui/react/input';
import type * as React from 'react';

import { cn } from '../lib/utils';

// Emails, URLs and phone numbers read left to right in every script. On a right-to-left page they would otherwise be
// right-aligned and clip their start, which is the part that identifies them.
const LEFT_TO_RIGHT_TYPES = new Set(['email', 'url', 'tel']);

type InputProps = Omit<InputPrimitive.Props & React.RefAttributes<HTMLInputElement>, 'size'> & {
	size?: 'sm' | 'default' | 'lg' | number;
	unstyled?: boolean;
};

function Input({ className, size = 'default', unstyled = false, ...props }: InputProps) {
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
						// Focus state
						'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
						// Invalid state
						'has-aria-invalid:border-destructive/50',
						'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
						// Disabled state
						'has-disabled:opacity-64 has-[:disabled,:focus-visible,[aria-invalid]]:shadow-none',
						// Dark mode
						'dark:bg-input/32 dark:not-in-data-[slot=group]:bg-clip-border',
						'dark:has-aria-invalid:ring-destructive/24',
					],
					className,
				) || undefined
			}
			data-size={size}
			data-slot="input-control"
		>
			<InputPrimitive
				className={cn(
					'w-full min-w-0 text-ellipsis rounded-[inherit] bg-transparent px-3 outline-none pointer-coarse:min-h-11',
					isFloating
						? 'h-11 pt-4.5 pb-1 leading-none placeholder:text-transparent sm:h-10'
						: 'h-10 leading-10 placeholder:text-subtle-foreground',
					size === 'sm' &&
						(isFloating
							? 'h-10 px-2.5 pt-4 pb-1 sm:h-9'
							: 'h-9 px-2.5 leading-9'),
					size === 'lg' &&
						(isFloating ? 'h-12 pt-5 pb-1.5 sm:h-11' : 'h-11 leading-11'),
					props.type === 'search' &&
						'[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none [&::-webkit-search-results-button]:appearance-none [&::-webkit-search-results-decoration]:appearance-none',
					props.type === 'file' &&
						'text-muted-foreground file:me-3 file:bg-transparent file:font-medium file:text-foreground file:text-sm',
				)}
				data-slot="input"
				dir={LEFT_TO_RIGHT_TYPES.has(props.type ?? '') ? 'ltr' : undefined}
				size={typeof size === 'number' ? size : undefined}
				{...props}
			/>
		</span>
	);
}

export { Input };
export type { InputProps };
