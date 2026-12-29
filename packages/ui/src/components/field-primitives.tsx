'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Plus, X } from 'lucide-react';

import { cn } from '../lib/utils';

/* -------------------------------------------------------------------------- */
/* CompoundInputGroup & InputAddon                                            */
/* -------------------------------------------------------------------------- */

export interface CompoundInputGroupProps extends React.ComponentProps<'div'> {
	/** Control height tier. Default is standard 44px (`md`). */
	size?: 'sm' | 'md' | 'lg';
	invalid?: boolean;
	disabled?: boolean;
}

const compoundInputGroupVariants = cva(
	[
		'relative flex w-full min-w-0 items-stretch overflow-hidden rounded-lg border border-input bg-background text-sm text-foreground shadow-2xs transition-[border-color,box-shadow]',
		'hover:not-data-disabled:not-has-focus-visible:not-data-invalid:border-foreground/25',
		'has-focus-visible:border-ring has-focus-visible:ring-2 has-focus-visible:ring-ring/25 has-focus-visible:shadow-none',
		'data-invalid:border-destructive/60 has-focus-visible:data-invalid:border-destructive has-focus-visible:data-invalid:ring-destructive/20',
		'data-disabled:cursor-not-allowed data-disabled:opacity-64 data-disabled:shadow-none',
		'dark:bg-input/32',
	].join(' '),
	{
		variants: {
			size: {
				sm: 'h-9 rounded-md',
				md: 'h-11 rounded-lg',
				lg: 'h-12 rounded-lg',
			},
		},
		defaultVariants: {
			size: 'md',
		},
	},
);

export const CompoundInputGroup = React.forwardRef<HTMLDivElement, CompoundInputGroupProps>(
	({ className, size = 'md', invalid = false, disabled = false, ...props }, ref) => (
		<div
			ref={ref}
			role="group"
			data-slot="compound-input-group"
			data-size={size}
			data-invalid={invalid || undefined}
			data-disabled={disabled || undefined}
			className={cn(compoundInputGroupVariants({ size }), className)}
			{...props}
		/>
	),
);
CompoundInputGroup.displayName = 'CompoundInputGroup';

const inputAddonVariants = cva(
	'flex h-full shrink-0 items-center justify-center select-none text-xs font-medium',
	{
		variants: {
			tone: {
				neutral: 'bg-transparent text-muted-foreground',
				muted: 'bg-muted/55 text-muted-foreground dark:bg-muted/35',
				info: 'bg-info/12 text-info-foreground dark:bg-info/18',
			},
			divider: {
				none: '',
				start: 'border-l border-input',
				end: 'border-r border-input',
				both: 'border-x border-input',
			},
		},
		defaultVariants: {
			tone: 'neutral',
			divider: 'none',
		},
	},
);

export interface InputAddonProps
	extends React.ComponentProps<'span'>,
		VariantProps<typeof inputAddonVariants> {}

export const InputAddon = React.forwardRef<HTMLSpanElement, InputAddonProps>(
	({ className, tone, divider, ...props }, ref) => (
		<span
			ref={ref}
			data-slot="input-addon"
			className={cn(inputAddonVariants({ tone, divider }), className)}
			{...props}
		/>
	),
);
InputAddon.displayName = 'InputAddon';

/* -------------------------------------------------------------------------- */
/* IconButton                                                                 */
/* -------------------------------------------------------------------------- */

const iconButtonVariants = cva(
	[
		'inline-flex shrink-0 cursor-pointer items-center justify-center outline-none transition-colors',
		'focus-visible:ring-2 focus-visible:ring-ring/40',
		'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
		'[&_svg]:pointer-events-none [&_svg]:shrink-0',
	].join(' '),
	{
		variants: {
			variant: {
				ghost: 'rounded-md text-muted-foreground hover:bg-accent hover:text-foreground',
				outline:
					'rounded-lg border border-input bg-background text-muted-foreground shadow-2xs hover:border-foreground/25 hover:bg-accent/50 hover:text-foreground dark:bg-input/32',
				embedded: 'rounded-none text-muted-foreground hover:bg-accent/60 hover:text-foreground',
			},
			size: {
				xs: 'size-6 [&_svg:not([class*="size-"])]:size-3.5',
				sm: 'size-8 [&_svg:not([class*="size-"])]:size-4',
				md: 'size-9 [&_svg:not([class*="size-"])]:size-4',
				lg: 'size-11 [&_svg:not([class*="size-"])]:size-4',
			},
		},
		defaultVariants: {
			variant: 'ghost',
			size: 'sm',
		},
	},
);

export interface IconButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof iconButtonVariants> {}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
	({ className, variant, size, type = 'button', ...props }, ref) => (
		<button
			ref={ref}
			type={type}
			data-slot="icon-button"
			className={cn(iconButtonVariants({ variant, size }), className)}
			{...props}
		/>
	),
);
IconButton.displayName = 'IconButton';

/* -------------------------------------------------------------------------- */
/* RemoveButton                                                               */
/* -------------------------------------------------------------------------- */

const removeButtonVariants = cva(
	[
		'inline-flex shrink-0 cursor-pointer items-center justify-center outline-none transition-colors',
		'focus-visible:ring-2 focus-visible:ring-ring/40',
		'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
		'[&_svg]:pointer-events-none [&_svg]:shrink-0',
	].join(' '),
	{
		variants: {
			variant: {
				row: 'size-8 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
				chip: 'size-4.5 rounded-xs text-current/70 hover:bg-foreground/10 hover:text-current dark:hover:bg-foreground/15',
			},
		},
		defaultVariants: {
			variant: 'row',
		},
	},
);

export interface RemoveButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof removeButtonVariants> {}

export const RemoveButton = React.forwardRef<HTMLButtonElement, RemoveButtonProps>(
	({ className, variant = 'row', type = 'button', ...props }, ref) => (
		<button
			ref={ref}
			type={type}
			data-slot="remove-button"
			className={cn(removeButtonVariants({ variant }), className)}
			{...props}
		>
			<X
				className={variant === 'chip' ? 'size-3' : 'size-3.5'}
				strokeWidth={2}
				aria-hidden="true"
			/>
		</button>
	),
);
RemoveButton.displayName = 'RemoveButton';

/* -------------------------------------------------------------------------- */
/* CollectionAddButton                                                        */
/* -------------------------------------------------------------------------- */

const collectionAddButtonVariants = cva(
	[
		'inline-flex cursor-pointer items-center justify-center gap-1.5 font-medium outline-none transition-colors',
		'focus-visible:ring-2 focus-visible:ring-ring/40',
		'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-64',
		'[&_svg]:pointer-events-none [&_svg]:shrink-0',
	].join(' '),
	{
		variants: {
			variant: {
				primary:
					'h-11 w-full rounded-lg border border-border bg-info/10 px-3.5 text-sm text-info-foreground hover:border-info/35 hover:bg-info/15 dark:border-info/25 dark:bg-info/14 dark:hover:border-info/40 dark:hover:bg-info/20',
				inline:
					'h-8 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground',
				compact:
					'size-6 rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground',
			},
		},
		defaultVariants: {
			variant: 'primary',
		},
	},
);

export interface CollectionAddButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement>,
		VariantProps<typeof collectionAddButtonVariants> {
	iconOnly?: boolean;
}

export const CollectionAddButton = React.forwardRef<HTMLButtonElement, CollectionAddButtonProps>(
	({ className, variant = 'primary', iconOnly = false, children, type = 'button', ...props }, ref) => (
		<button
			ref={ref}
			type={type}
			data-slot="collection-add-button"
			data-variant={variant}
			className={cn(collectionAddButtonVariants({ variant }), className)}
			{...props}
		>
			<Plus
				className={variant === 'primary' ? 'size-4' : 'size-3.5'}
				strokeWidth={1.75}
				aria-hidden="true"
			/>
			{!iconOnly && children != null && <span className="leading-none">{children}</span>}
		</button>
	),
);
CollectionAddButton.displayName = 'CollectionAddButton';

/* -------------------------------------------------------------------------- */
/* FieldChip                                                                  */
/* -------------------------------------------------------------------------- */

const fieldChipVariants = cva(
	'inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium leading-none transition-colors',
	{
		variants: {
			tone: {
				info: 'border-[color-mix(in_oklab,var(--info)_26%,var(--card))] bg-info/12 text-info-foreground dark:border-[color-mix(in_oklab,var(--info)_34%,var(--card))] dark:bg-info/18',
				neutral: 'border-border bg-muted/65 text-foreground dark:bg-muted/45',
				success:
					'border-[color-mix(in_oklab,var(--success)_28%,var(--card))] bg-success/12 text-success-foreground dark:border-[color-mix(in_oklab,var(--success)_36%,var(--card))] dark:bg-success/18',
				warning:
					'border-[color-mix(in_oklab,var(--warning)_28%,var(--card))] bg-warning/14 text-warning-foreground dark:border-[color-mix(in_oklab,var(--warning)_36%,var(--card))] dark:bg-warning/18',
				violet:
					'border-[color-mix(in_oklab,#8b5cf6_26%,var(--card))] bg-violet-500/12 text-violet-700 dark:border-[color-mix(in_oklab,#a78bfa_34%,var(--card))] dark:bg-violet-400/18 dark:text-violet-300',
			},
		},
		defaultVariants: {
			tone: 'info',
		},
	},
);

export interface FieldChipProps
	extends React.ComponentProps<'span'>,
		VariantProps<typeof fieldChipVariants> {
	onRemove?: () => void;
	removeLabel?: string;
	disabled?: boolean;
}

export const FieldChip = React.forwardRef<HTMLSpanElement, FieldChipProps>(
	({ className, tone, onRemove, removeLabel, disabled = false, children, ...props }, ref) => (
		<span
			ref={ref}
			data-slot="field-chip"
			className={cn(fieldChipVariants({ tone }), onRemove && 'pr-1.5', className)}
			{...props}
		>
			<span className="truncate leading-none">{children}</span>
			{onRemove && (
				<RemoveButton
					variant="chip"
					disabled={disabled}
					aria-label={removeLabel ?? 'Remove item'}
					onClick={onRemove}
				/>
			)}
		</span>
	),
);
FieldChip.displayName = 'FieldChip';

/* -------------------------------------------------------------------------- */
/* CircularIndicator                                                          */
/* -------------------------------------------------------------------------- */

export interface CircularIndicatorProps extends React.ComponentProps<'span'> {
	/** Explicit pixel diameter (enforces strict 1:1 aspect ratio). */
	size?: number;
	/** Filled active/selected visual state without changing outer dimensions. */
	filled?: boolean;
	/** Optional centered inner dot diameter in pixels. */
	innerDotSize?: number;
	tone?: 'info' | 'neutral' | 'success' | 'warning' | 'violet';
}

const CIRCULAR_TONE_CLASSES: Record<NonNullable<CircularIndicatorProps['tone']>, { filled: string; outline: string }> = {
	info: {
		filled: 'border-info bg-info text-primary-foreground',
		outline: 'border-info bg-card text-info',
	},
	neutral: {
		filled: 'border-foreground bg-foreground text-background',
		outline: 'border-input bg-card text-foreground',
	},
	success: {
		filled: 'border-success bg-success text-white',
		outline: 'border-success bg-card text-success',
	},
	warning: {
		filled: 'border-warning bg-warning text-white',
		outline: 'border-warning bg-card text-warning',
	},
	violet: {
		filled: 'border-violet-500 bg-violet-500 text-white',
		outline: 'border-violet-500 bg-card text-violet-500',
	},
};

export const CircularIndicator = React.forwardRef<HTMLSpanElement, CircularIndicatorProps>(
	(
		{
			className,
			style,
			size = 14,
			filled = false,
			innerDotSize,
			tone = 'info',
			...props
		},
		ref,
	) => {
		const toneClasses = CIRCULAR_TONE_CLASSES[tone];
		return (
			<span
				ref={ref}
				aria-hidden="true"
				data-slot="circular-indicator"
				data-filled={filled ? 'true' : 'false'}
				style={{ width: `${size}px`, height: `${size}px`, ...style }}
				className={cn(
					'box-border grid aspect-square shrink-0 place-items-center rounded-full border-2 transition-colors duration-150',
					filled ? toneClasses.filled : toneClasses.outline,
					className,
				)}
				{...props}
			>
				{innerDotSize != null && innerDotSize > 0 && (
					<span
						style={{ width: `${innerDotSize}px`, height: `${innerDotSize}px` }}
						className={cn(
							'block aspect-square shrink-0 rounded-full transition-opacity duration-150',
							filled ? 'bg-current opacity-100' : 'bg-transparent opacity-0',
						)}
					/>
				)}
			</span>
		);
	},
);
CircularIndicator.displayName = 'CircularIndicator';

/* -------------------------------------------------------------------------- */
/* StepIndicator                                                              */
/* -------------------------------------------------------------------------- */

export interface StepIndicatorItem {
	id: string;
	label: React.ReactNode;
	active?: boolean;
	ariaLabel?: string;
}

export interface StepIndicatorProps {
	steps: readonly StepIndicatorItem[];
	nodeSize?: number;
	onSelectStep?: (index: number) => void;
	disabled?: boolean;
	className?: string;
}

export function StepIndicator({
	steps,
	nodeSize = 16,
	onSelectStep,
	disabled = false,
	className,
}: StepIndicatorProps) {
	const count = steps.length;
	const edgeInset = count > 0 ? `calc(100% / ${count * 2})` : '0px';

	return (
		<div
			data-slot="step-indicator"
			className={cn('grid', className)}
			style={{ gridTemplateColumns: `repeat(${Math.max(1, count)}, minmax(0, 1fr))` }}
		>
			{/* Track row: connecting line sits behind node centers from first center to last center */}
			<div
				data-slot="step-indicator-track"
				className="relative col-span-full grid items-center"
				style={{
					gridTemplateColumns: `repeat(${Math.max(1, count)}, minmax(0, 1fr))`,
					height: `${Math.max(nodeSize + 12, 28)}px`,
				}}
			>
				{count > 1 && (
					<div
						aria-hidden="true"
						data-slot="step-indicator-line"
						style={{ left: edgeInset, right: edgeInset }}
						className="pointer-events-none absolute top-1/2 h-0.5 -translate-y-1/2 bg-border"
					/>
				)}

				{steps.map((step, index) => {
					const node = (
						<CircularIndicator
							size={nodeSize}
							filled={Boolean(step.active)}
							innerDotSize={step.active ? Math.max(4, Math.round(nodeSize * 0.35)) : undefined}
							tone="info"
						/>
					);

					return (
						<div key={step.id} className="relative z-10 flex items-center justify-center">
							{onSelectStep ? (
								<button
									type="button"
									disabled={disabled}
									aria-label={step.ariaLabel}
									aria-pressed={Boolean(step.active)}
									onClick={() => onSelectStep(index)}
									className={cn(
										'grid size-7 cursor-pointer place-items-center rounded-full outline-none transition-colors',
										'hover:not-disabled:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/40',
										'disabled:pointer-events-none disabled:opacity-64',
									)}
								>
									{node}
								</button>
							) : (
								node
							)}
						</div>
					);
				})}
			</div>

			{/* Label row: aligned in the exact same equal-width grid columns */}
			{steps.map((step) => (
				<div
					key={`${step.id}-label`}
					data-slot="step-indicator-label"
					className="mt-2 flex items-center justify-center"
				>
					{step.label}
				</div>
			))}
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* DotMatrix                                                                  */
/* -------------------------------------------------------------------------- */

export interface DotMatrixProps {
	columns: number;
	rows: number;
	activeCount: number;
	dotSize?: number;
	disabled?: boolean;
	ariaLabel: string;
	onDotClick?: (index: number, total: number) => void;
	getDotAriaLabel?: (index: number, total: number) => string;
	className?: string;
}

export function DotMatrix({
	columns,
	rows,
	activeCount,
	dotSize = 12,
	disabled = false,
	ariaLabel,
	onDotClick,
	getDotAriaLabel,
	className,
}: DotMatrixProps) {
	const safeCols = Math.max(1, Math.round(columns));
	const safeRows = Math.max(1, Math.round(rows));
	const total = safeCols * safeRows;
	const clampedActive = Math.max(0, Math.min(total, Math.round(activeCount)));

	return (
		<div
			data-slot="dot-matrix"
			role="img"
			aria-label={ariaLabel}
			className={cn(
				'mx-auto grid w-full max-w-[20.5rem] place-items-center gap-x-2 gap-y-2 py-1',
				className,
			)}
			style={{ gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))` }}
		>
			{Array.from({ length: total }, (_, index) => {
				const active = index < clampedActive;
				const dot = (
					<span
						aria-hidden="true"
						data-slot="dot-matrix-dot"
						data-active={active ? 'true' : 'false'}
						style={{ width: `${dotSize}px`, height: `${dotSize}px` }}
						className={cn(
							'box-border block aspect-square shrink-0 rounded-full transition-colors duration-150',
							active
								? 'bg-info'
								: 'bg-muted-foreground/22 dark:bg-muted-foreground/28',
						)}
					/>
				);

				if (!onDotClick) {
					return (
						<span key={index} className="grid size-6 place-items-center">
							{dot}
						</span>
					);
				}

				return (
					<button
						key={index}
						type="button"
						tabIndex={-1}
						disabled={disabled}
						aria-label={getDotAriaLabel ? getDotAriaLabel(index, total) : `Dot ${index + 1} of ${total}`}
						onClick={() => onDotClick(index, total)}
						className={cn(
							'grid size-6 place-items-center rounded-full outline-none transition-transform duration-100',
							!disabled && 'cursor-pointer hover:scale-115',
							disabled && 'cursor-not-allowed opacity-64',
						)}
					>
						{dot}
					</button>
				);
			})}
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* TreeConnector                                                              */
/* -------------------------------------------------------------------------- */

export interface TreeConnectorProps extends React.ComponentProps<'div'> {
	/** Offset of the vertical rail from the left edge in pixels. */
	railOffsetPx?: number;
}

export function TreeConnector({
	className,
	railOffsetPx = 10,
	style,
	children,
	...props
}: TreeConnectorProps) {
	return (
		<div
			data-slot="tree-connector"
			style={
				{
					'--tree-rail-x': `${railOffsetPx}px`,
					paddingLeft: `${railOffsetPx + 14}px`,
					...style,
				} as React.CSSProperties
			}
			className={cn('relative grid gap-2.5 py-1.5', className)}
			{...props}
		>
			{children}
		</div>
	);
}

export interface TreeConnectorItemProps extends React.ComponentProps<'div'> {
	/** Vertical center of this item's primary row in pixels (default 22px for 44px rows). */
	rowCenterPx?: number;
	/** True when this is the final item in the branch (stops the vertical rail at rowCenterPx). */
	isLast?: boolean;
	/** Whether to draw the horizontal branch tick into the row. */
	showBranch?: boolean;
}

export function TreeConnectorItem({
	className,
	rowCenterPx = 22,
	isLast = false,
	showBranch = true,
	children,
	...props
}: TreeConnectorItemProps) {
	return (
		<div
			data-slot="tree-connector-item"
			className={cn('relative min-w-0', className)}
			{...props}
		>
			{/* Vertical rail segment for this item */}
			<span
				aria-hidden="true"
				data-slot="tree-connector-rail"
				style={{
					left: '-14px',
					top: '-10px',
					height: isLast ? `${rowCenterPx + 10}px` : 'calc(100% + 10px)',
				}}
				className="pointer-events-none absolute w-px bg-border"
			/>
			{/* Horizontal tick intersecting the vertical rail at exact rowCenterPx */}
			{showBranch && (
				<span
					aria-hidden="true"
					data-slot="tree-connector-tick"
					style={{
						left: '-14px',
						top: `${rowCenterPx}px`,
					}}
					className="pointer-events-none absolute h-px w-3 -translate-y-1/2 bg-border"
				/>
			)}
			{children}
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* SelectionRow                                                               */
/* -------------------------------------------------------------------------- */

export interface SelectionRowProps extends React.ComponentProps<'div'> {
	selected?: boolean;
	disabled?: boolean;
}

export const SelectionRow = React.forwardRef<HTMLDivElement, SelectionRowProps>(
	({ className, selected = false, disabled = false, ...props }, ref) => (
		<div
			ref={ref}
			data-slot="selection-row"
			data-selected={selected ? 'true' : undefined}
			data-disabled={disabled ? 'true' : undefined}
			className={cn(
				'flex min-w-0 items-center rounded-lg transition-colors duration-150',
				!disabled && 'hover:bg-accent/55',
				selected && 'bg-accent/70 dark:bg-accent/50',
				disabled && 'opacity-64',
				className,
			)}
			{...props}
		/>
	),
);
SelectionRow.displayName = 'SelectionRow';
