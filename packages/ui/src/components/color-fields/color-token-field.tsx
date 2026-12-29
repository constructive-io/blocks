'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { fieldBoxClass } from '../form-fields';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { ColorPanel } from './color-panel';
import {
	ClearButton,
	ColorChip,
	DEFAULT_COLOR_SWATCHES,
	DraftInput,
	RadioRow,
	readHexDraft,
	SwatchRadios,
} from './color-parts';
import { COLOR_TONE_STYLES, COLOR_TONES, isColorTone, type ColorTone } from './color-tones';

interface ColorValueFieldProps {
	id?: string;
	/** Adds a hidden input, for native form submission. */
	name?: string;
	value?: string | null;
	defaultValue?: string;
	/** Receives `''` when cleared. */
	onChange?: (value: string) => void;
	placeholder?: string;
	clearable?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export interface ColorSwatchInputProps extends ColorValueFieldProps {
	alpha?: boolean;
	swatches?: readonly string[];
}

export interface ColorTokenFieldProps extends ColorSwatchInputProps {
	/**
	 * `tokens` stores a palette name such as `blue`, which adapts to light and dark
	 * themes. `input` and `swatches` store a hex color.
	 */
	variant?: 'input' | 'swatches' | 'tokens';
	/** Limits the `tokens` palette. */
	tones?: readonly ColorTone[];
}

function useColorValue({ value, defaultValue = '', onChange }: Pick<ColorValueFieldProps, 'value' | 'defaultValue' | 'onChange'>) {
	const [stored, setValue] = useControllableState<string | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange: (next) => onChange?.(next ?? ''),
	});
	return [stored ?? '', setValue] as const;
}

/** A one-line hex box whose swatch opens the full picker. */
export function ColorSwatchInput({
	id,
	name,
	value: valueProp,
	defaultValue,
	onChange,
	placeholder = '#RRGGBB',
	clearable = true,
	alpha = false,
	swatches,
	disabled,
	readOnly,
	invalid,
	className,
}: ColorSwatchInputProps) {
	const [value, setValue] = useColorValue({ value: valueProp, defaultValue, onChange });
	const [open, setOpen] = React.useState(false);
	const inert = Boolean(disabled || readOnly);

	return (
		<Popover open={open && !inert} onOpenChange={setOpen}>
			<div data-slot="color-swatch-input" className={fieldBoxClass({ invalid, readOnly, disabled, className })}>
				<PopoverTrigger asChild>
					<button
						type="button"
						aria-label="Open color picker"
						disabled={inert}
						className="ms-2 shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
					>
						<ColorChip color={value} />
					</button>
				</PopoverTrigger>
				<DraftInput
					id={id}
					value={value}
					placeholder={placeholder}
					disabled={disabled}
					readOnly={readOnly}
					aria-invalid={invalid || undefined}
					onCommit={(text, final) => {
						const next = readHexDraft(text, final, alpha);
						if (next !== null && next !== value) setValue(next);
					}}
					className="h-full w-full min-w-0 flex-1 rounded-[inherit] bg-transparent px-2.5 font-mono text-[13px] uppercase outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed"
				/>
				{clearable && value && !inert && <ClearButton onClick={() => setValue('')} className="me-1.5" />}
				{name && <input type="hidden" name={name} value={value} disabled={disabled} />}
			</div>
			<PopoverContent align="start" aria-label="Color picker" className="w-68 p-3">
				<ColorPanel value={value} onChange={setValue} alpha={alpha} swatches={swatches} />
			</PopoverContent>
		</Popover>
	);
}

function SwatchRowField({
	id,
	name,
	value: valueProp,
	defaultValue,
	onChange,
	clearable = true,
	swatches = DEFAULT_COLOR_SWATCHES,
	disabled,
	readOnly,
	invalid,
	className,
}: ColorSwatchInputProps) {
	const [value, setValue] = useColorValue({ value: valueProp, defaultValue, onChange });
	const inert = Boolean(disabled || readOnly);

	return (
		<div
			data-slot="color-swatch-row"
			data-invalid={invalid ? '' : undefined}
			className={cn(
				'flex min-h-10 w-full min-w-0 items-center gap-2 rounded-lg px-0.5 py-1',
				invalid && 'ring-1 ring-destructive/80',
				disabled && 'opacity-64',
				className,
			)}
		>
			<SwatchRadios id={id} label="Color" size="md" value={value} swatches={swatches} disabled={inert} onSelect={setValue} />
			{clearable && !inert && (
				// Keeps its space while hidden so clearing does not re-wrap the swatches.
				<ClearButton onClick={() => setValue('')} className={value ? undefined : 'invisible'} />
			)}
			{name && <input type="hidden" name={name} value={value} disabled={disabled} />}
		</div>
	);
}

function TonePill({ tone, label }: { tone: ColorTone; label?: string }) {
	const styles = COLOR_TONE_STYLES[tone];
	return (
		<span
			data-tone={tone}
			className={cn('inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-5', styles.pill)}
		>
			<span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', styles.dot)} />
			<span className="truncate">{label ?? styles.label}</span>
		</span>
	);
}

function TokenSelectField({
	id,
	name,
	value: valueProp,
	defaultValue,
	onChange,
	placeholder = 'Select a color',
	clearable = true,
	tones = COLOR_TONES,
	disabled,
	readOnly,
	invalid,
	className,
}: Omit<ColorTokenFieldProps, 'variant'>) {
	const [value, setValue] = useColorValue({ value: valueProp, defaultValue, onChange });
	const [open, setOpen] = React.useState(false);
	const inert = Boolean(disabled || readOnly);
	const selectedIndex = tones.findIndex((tone) => tone === value);

	return (
		<Popover open={open && !inert} onOpenChange={setOpen}>
			<div data-slot="color-token-field" className={fieldBoxClass({ invalid, readOnly, disabled, className })}>
				<PopoverTrigger asChild>
					<button
						id={id}
						type="button"
						disabled={disabled}
						aria-invalid={invalid || undefined}
						className="flex h-full min-w-0 flex-1 items-center justify-between gap-2 rounded-[inherit] px-2.5 text-start outline-none disabled:cursor-not-allowed"
					>
						{value ? (
							<TonePill tone={isColorTone(value) ? value : 'neutral'} {...(isColorTone(value) ? {} : { label: value })} />
						) : (
							<span className="truncate text-subtle-foreground">{placeholder}</span>
						)}
						<ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
					</button>
				</PopoverTrigger>
				{clearable && value && !inert && <ClearButton onClick={() => setValue('')} className="me-1.5" />}
				{name && <input type="hidden" name={name} value={value} disabled={disabled} />}
			</div>
			<PopoverContent align="start" aria-label="Color tokens" className="w-64 p-1.5">
				<RadioRow label="Color" className="grid grid-cols-2 gap-0.5">
					{tones.map((tone, index) => {
						const selected = index === selectedIndex;
						return (
							<button
								key={tone}
								type="button"
								role="radio"
								aria-checked={selected}
								tabIndex={index === Math.max(0, selectedIndex) ? 0 : -1}
								onClick={() => {
									setValue(tone);
									setOpen(false);
								}}
								className="flex h-9 min-w-0 items-center justify-between gap-2 rounded-md px-2 outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
							>
								<TonePill tone={tone} />
								{selected && <Check aria-hidden="true" className="size-3.5 shrink-0 text-foreground" />}
							</button>
						);
					})}
				</RadioRow>
			</PopoverContent>
		</Popover>
	);
}

export function ColorTokenField({ variant = 'tokens', tones, ...props }: ColorTokenFieldProps) {
	if (variant === 'input') return <ColorSwatchInput {...props} />;
	if (variant === 'swatches') return <SwatchRowField {...props} />;
	return <TokenSelectField tones={tones} {...props} />;
}
