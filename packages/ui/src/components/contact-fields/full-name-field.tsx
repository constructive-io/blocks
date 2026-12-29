'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';

export interface FullNameValue {
	prefix?: string;
	firstName: string;
	middleName?: string;
	lastName: string;
}

export type FullNameVariant = 'default' | 'compact' | 'stacked';

export const DEFAULT_NAME_PREFIXES: readonly string[] = ['Mr.', 'Ms.', 'Mrs.', 'Mx.', 'Dr.', 'Prof.'];

export const EMPTY_FULL_NAME: FullNameValue = {
	prefix: '',
	firstName: '',
	middleName: '',
	lastName: '',
};

export interface FullNameLabels {
	prefix?: string;
	firstName?: string;
	middleName?: string;
	lastName?: string;
}

export interface FullNamePlaceholders {
	prefix?: string;
	firstName?: string;
	middleName?: string;
	lastName?: string;
}

export interface FullNameFieldProps {
	id?: string;
	name?: string;
	value?: Partial<FullNameValue> | null;
	onChange?: (value: FullNameValue) => void;
	/** Show the honorific prefix dropdown (e.g. Mr., Ms., Mx., Dr.). Defaults to true. */
	showPrefix?: boolean;
	/** Show an optional middle name input. Defaults to false. */
	showMiddleName?: boolean;
	/** Custom list of prefix options. */
	prefixes?: readonly string[];
	/** Layout variant: horizontal default, tighter compact, or vertical stacked. */
	variant?: FullNameVariant;
	labels?: FullNameLabels;
	placeholders?: FullNamePlaceholders;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	invalid?: boolean;
	className?: string;
}

function controlBoxClass({
	invalid,
	readOnly,
	disabled,
	className,
}: {
	invalid?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	className?: string;
}) {
	return cn(
		'relative inline-flex h-10 w-full min-w-0 items-center rounded-lg border border-input bg-background bg-clip-padding text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32 dark:bg-clip-border',
		!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
		!disabled &&
			!readOnly &&
			'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 focus-within:shadow-none',
		invalid &&
			'border-destructive/80 shadow-none focus-within:border-destructive focus-within:ring-2 focus-within:ring-destructive/20 dark:border-destructive/80 dark:focus-within:ring-destructive/24',
		readOnly && !disabled && 'bg-muted/55 text-foreground/90 shadow-none dark:bg-muted/30',
		disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 shadow-none dark:bg-muted/25',
		className,
	);
}

export function normalizeFullNameValue(value?: Partial<FullNameValue> | null): FullNameValue {
	return {
		prefix: typeof value?.prefix === 'string' ? value.prefix : '',
		firstName: typeof value?.firstName === 'string' ? value.firstName : '',
		middleName: typeof value?.middleName === 'string' ? value.middleName : '',
		lastName: typeof value?.lastName === 'string' ? value.lastName : '',
	};
}

export function FullNameField({
	id,
	name,
	value,
	onChange,
	showPrefix = true,
	showMiddleName = false,
	prefixes = DEFAULT_NAME_PREFIXES,
	variant = 'default',
	labels,
	placeholders,
	disabled,
	readOnly,
	required,
	invalid,
	className,
}: FullNameFieldProps) {
	const [prefixOpen, setPrefixOpen] = React.useState(false);
	const current = normalizeFullNameValue(value);

	const resolvedLabels = {
		prefix: labels?.prefix ?? 'Prefix',
		firstName: labels?.firstName ?? 'First Name',
		middleName: labels?.middleName ?? 'Middle Name',
		lastName: labels?.lastName ?? 'Last Name',
	};

	const update = (patch: Partial<FullNameValue>) => {
		onChange?.({ ...current, ...patch });
	};

	const baseId = id ?? name ?? 'full-name';
	const isStacked = variant === 'stacked';
	const gapClass = variant === 'compact' ? 'gap-2' : 'gap-3';

	return (
		<div
			data-slot="full-name-field"
			data-variant={variant}
			className={cn(
				isStacked ? 'flex flex-col' : 'flex flex-wrap sm:flex-nowrap',
				gapClass,
				className,
			)}
		>
			{showPrefix && (
				<div className={cn('flex flex-col', isStacked ? 'w-full' : 'w-28 shrink-0')}>
					<Popover open={prefixOpen && !disabled && !readOnly} onOpenChange={setPrefixOpen}>
						<PopoverTrigger asChild>
							<button
								id={`${baseId}-prefix`}
								type="button"
								disabled={disabled}
								aria-label={resolvedLabels.prefix}
								aria-invalid={invalid || undefined}
								className={controlBoxClass({
									invalid,
									readOnly,
									disabled,
									className: 'justify-between gap-1.5 px-3 text-start outline-none',
								})}
							>
								<span className={cn('truncate', !current.prefix && 'text-subtle-foreground')}>
									{current.prefix || (placeholders?.prefix ?? '—')}
								</span>
								<ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
							</button>
						</PopoverTrigger>
						<PopoverContent align="start" className="w-32 p-1">
							{current.prefix && (
								<button
									type="button"
									onClick={() => {
										update({ prefix: '' });
										setPrefixOpen(false);
									}}
									className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
								>
									<span>None</span>
								</button>
							)}
							{prefixes.map((option) => (
								<button
									key={option}
									type="button"
									onClick={() => {
										update({ prefix: option });
										setPrefixOpen(false);
									}}
									className={cn(
										'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
										option === current.prefix && 'bg-accent/70 font-medium',
									)}
								>
									<span>{option}</span>
									{option === current.prefix && <Check className="size-3.5" />}
								</button>
							))}
						</PopoverContent>
					</Popover>
					<label
						htmlFor={`${baseId}-prefix`}
						className="mt-1.5 text-xs text-muted-foreground"
					>
						{resolvedLabels.prefix}
					</label>
				</div>
			)}

			<div className="flex min-w-0 flex-1 flex-col">
				<div className={controlBoxClass({ invalid, readOnly, disabled })}>
					<input
						id={`${baseId}-first`}
						name={name ? `${name}.firstName` : undefined}
						type="text"
						autoComplete="given-name"
						value={current.firstName}
						placeholder={placeholders?.firstName ?? ''}
						disabled={disabled}
						readOnly={readOnly}
						required={required}
						aria-invalid={invalid || undefined}
						onChange={(event) => update({ firstName: event.target.value })}
						className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					/>
				</div>
				<label htmlFor={`${baseId}-first`} className="mt-1.5 text-xs text-muted-foreground">
					{resolvedLabels.firstName}
				</label>
			</div>

			{showMiddleName && (
				<div className="flex min-w-0 flex-1 flex-col">
					<div className={controlBoxClass({ invalid, readOnly, disabled })}>
						<input
							id={`${baseId}-middle`}
							name={name ? `${name}.middleName` : undefined}
							type="text"
							autoComplete="additional-name"
							value={current.middleName ?? ''}
							placeholder={placeholders?.middleName ?? ''}
							disabled={disabled}
							readOnly={readOnly}
							aria-invalid={invalid || undefined}
							onChange={(event) => update({ middleName: event.target.value })}
							className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
						/>
					</div>
					<label htmlFor={`${baseId}-middle`} className="mt-1.5 text-xs text-muted-foreground">
						{resolvedLabels.middleName}
					</label>
				</div>
			)}

			<div className="flex min-w-0 flex-1 flex-col">
				<div className={controlBoxClass({ invalid, readOnly, disabled })}>
					<input
						id={`${baseId}-last`}
						name={name ? `${name}.lastName` : undefined}
						type="text"
						autoComplete="family-name"
						value={current.lastName}
						placeholder={placeholders?.lastName ?? ''}
						disabled={disabled}
						readOnly={readOnly}
						required={required}
						aria-invalid={invalid || undefined}
						onChange={(event) => update({ lastName: event.target.value })}
						className="h-full w-full min-w-0 rounded-[inherit] bg-transparent px-3 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					/>
				</div>
				<label htmlFor={`${baseId}-last`} className="mt-1.5 text-xs text-muted-foreground">
					{resolvedLabels.lastName}
				</label>
			</div>
		</div>
	);
}
