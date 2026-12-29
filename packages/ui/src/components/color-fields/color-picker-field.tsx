'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { fieldBoxClass } from '../form-fields';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { ColorPanel } from './color-panel';
import { ClearButton, ColorChip } from './color-parts';
import type { ColorFormat } from './color-utils';

export interface ColorPickerFieldProps {
	id?: string;
	/** Adds a hidden input, for native form submission. */
	name?: string;
	/** Any hex, `rgb()`, or `hsl()` color; `''` or `null` means no color. */
	value?: string | null;
	defaultValue?: string;
	/** Receives `#RRGGBB`, `#RRGGBBAA` when translucent, or `''` when cleared. */
	onChange?: (value: string) => void;
	variant?: 'popover' | 'inline';
	/** Adds the opacity slider. */
	alpha?: boolean;
	/** Which format the text boxes start in. The stored value is always hex. */
	defaultFormat?: ColorFormat;
	swatches?: readonly string[];
	placeholder?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function ColorPickerField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	variant = 'popover',
	alpha = false,
	defaultFormat = 'hex',
	swatches,
	placeholder = 'Select a color',
	clearable = true,
	disabled,
	readOnly,
	invalid,
	className,
}: ColorPickerFieldProps) {
	const [storedValue, setValue] = useControllableState<string | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange: (next) => onChange?.(next ?? ''),
	});
	const [open, setOpen] = React.useState(false);
	const value = storedValue ?? '';
	const inert = Boolean(disabled || readOnly);
	const hiddenInput = name ? <input type="hidden" name={name} value={value} disabled={disabled} /> : null;

	const panel = (
		<ColorPanel
			value={value}
			onChange={setValue}
			alpha={alpha}
			defaultFormat={defaultFormat}
			swatches={swatches}
			disabled={inert}
			{...(variant === 'inline' ? { inputId: id, invalid } : {})}
		/>
	);

	if (variant === 'inline') {
		return (
			<div
				data-slot="color-picker-field"
				className={cn(
					'w-full max-w-80 rounded-lg border border-input bg-background p-3 shadow-2xs dark:bg-input/32',
					invalid && 'border-destructive/80 dark:border-destructive/80',
					readOnly && !disabled && 'bg-muted/55 dark:bg-muted/30',
					disabled && 'opacity-64',
					className,
				)}
			>
				{panel}
				{hiddenInput}
			</div>
		);
	}

	return (
		<Popover open={open && !inert} onOpenChange={setOpen}>
			<div data-slot="color-picker-field" className={fieldBoxClass({ invalid, readOnly, disabled, className })}>
				<PopoverTrigger asChild>
					<button
						id={id}
						type="button"
						disabled={disabled}
						aria-invalid={invalid || undefined}
						className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-[inherit] px-2 text-start outline-none disabled:cursor-not-allowed"
					>
						<ColorChip color={value} />
						{value ? (
							<span className="min-w-0 flex-1 truncate font-mono text-[13px] uppercase">{value}</span>
						) : (
							<span className="min-w-0 flex-1 truncate text-subtle-foreground">{placeholder}</span>
						)}
						<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
					</button>
				</PopoverTrigger>
				{clearable && value && !inert && <ClearButton onClick={() => setValue('')} className="me-1.5" />}
				{hiddenInput}
			</div>
			<PopoverContent align="start" aria-label="Color picker" className="w-68 p-3">
				{panel}
			</PopoverContent>
		</Popover>
	);
}
