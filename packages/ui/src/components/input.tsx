'use client';

import { Input as InputPrimitive } from '@base-ui/react/input';
import type * as React from 'react';

import { cn } from '../lib/utils';

// Emails, URLs and phone numbers read left to right in every script. On a right-to-left page they would otherwise be
// right-aligned and clip their start, which is the part that identifies them.
const LEFT_TO_RIGHT_TYPES = new Set(['email', 'url', 'tel']);

export const INPUT_APPEARANCES = ['outline', 'filled', 'underline', 'floating-label', 'inline-label'] as const;
export type InputAppearance = (typeof INPUT_APPEARANCES)[number];

type InputProps = Omit<InputPrimitive.Props & React.RefAttributes<HTMLInputElement>, 'size'> & {
	size?: 'sm' | 'default' | 'lg' | number;
	appearance?: InputAppearance;
	unstyled?: boolean;
};

function Input({ className, size = 'default', appearance = 'outline', unstyled = false, ...props }: InputProps) {
	const isFloating = props.placeholder === ' ';

	return (
		<span
			className={
				cn(
					!unstyled && [
						// Base layout
						'relative inline-flex w-full text-sm transition-[border-color,box-shadow,background-color]',
						appearance === 'outline' && [
							'rounded-lg border border-input bg-background bg-clip-padding shadow-2xs',
							'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:border-foreground/25',
							'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
							'has-aria-invalid:border-destructive/50',
							'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
							'dark:bg-input/32 dark:not-in-data-[slot=group]:bg-clip-border',
							'dark:has-aria-invalid:ring-destructive/24',
						],
						appearance === 'floating-label' && [
							'rounded-lg border border-input bg-background bg-clip-padding shadow-2xs',
							'not-has-disabled:not-has-focus-visible:not-has-aria-invalid:hover:border-foreground/25',
							'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25',
							'has-aria-invalid:border-destructive/50',
							'has-focus-visible:has-aria-invalid:border-destructive has-focus-visible:has-aria-invalid:ring-destructive/20',
							'dark:bg-input/32 dark:not-in-data-[slot=group]:bg-clip-border',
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
			data-slot="input-control"
		>
			<InputPrimitive
				className={cn(
					'w-full min-w-0 text-ellipsis rounded-[inherit] bg-transparent outline-none pointer-coarse:min-h-11',
					appearance === 'underline' || appearance === 'inline-label' ? 'px-0' : 'px-3',
					isFloating
						? 'h-11 pt-4.5 pb-1 leading-none placeholder:text-transparent sm:h-10'
						: appearance === 'inline-label'
							? 'h-7 leading-7 placeholder:text-subtle-foreground'
							: 'h-10 leading-10 placeholder:text-subtle-foreground',
					size === 'sm' &&
						(isFloating
							? 'h-10 px-2.5 pt-4 pb-1 sm:h-9'
							: appearance === 'underline' || appearance === 'inline-label'
								? 'h-9 px-0 leading-9'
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
