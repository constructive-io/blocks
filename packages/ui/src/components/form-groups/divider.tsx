import * as React from 'react';

import { cn } from '../../lib/utils';

export type DividerVariant = 'solid' | 'dashed' | 'dotted';
export type DividerSpacing = 'sm' | 'md' | 'lg';

export interface DividerProps extends Omit<React.ComponentProps<'div'>, 'children'> {
	variant?: DividerVariant;
	label?: React.ReactNode;
	/** Where the label sits on the line. */
	align?: 'start' | 'center';
	spacing?: DividerSpacing;
}

const LINE: Record<DividerVariant, string> = {
	solid: 'border-solid',
	dashed: 'border-dashed',
	dotted: 'border-dotted',
};

const SPACING: Record<DividerSpacing, string> = { sm: 'py-1', md: 'py-3', lg: 'py-6' };

/** A horizontal rule with an optional label on the line. */
export function Divider({ variant = 'solid', label, align = 'center', spacing = 'md', className, ...props }: DividerProps) {
	const line = cn('min-w-4 flex-1 border-t border-border', LINE[variant]);
	const labelled = label !== undefined && label !== null && label !== '';

	return (
		<div
			role="separator"
			aria-label={typeof label === 'string' && label ? label : undefined}
			data-slot="divider"
			data-variant={variant}
			className={cn('flex w-full items-center gap-3', SPACING[spacing], className)}
			{...props}
		>
			{(!labelled || align === 'center') && <span className={line} />}
			{labelled && (
				<>
					<span className="max-w-[80%] text-xs font-medium text-muted-foreground">{label}</span>
					<span className={line} />
				</>
			)}
		</div>
	);
}
