'use client';

import * as React from 'react';
import { Check, X } from 'lucide-react';

import { cn } from '../../lib/utils';
import { parseHsva, toHex } from './color-utils';

export const DEFAULT_COLOR_SWATCHES: readonly string[] = [
	'#18181B',
	'#71717A',
	'#3B82F6',
	'#10B981',
	'#F59E0B',
	'#EF4444',
	'#8B5CF6',
	'#EC4899',
];

export const CHECKERBOARD =
	'repeating-conic-gradient(rgb(128 128 128 / 0.35) 0% 25%, rgb(255 255 255 / 0.9) 0% 50%) 50% / 8px 8px';

/** Lays a flat color over the checkerboard so translucency is visible. */
export function overCheckerboard(color: string): string {
	return `linear-gradient(${color}, ${color}), ${CHECKERBOARD}`;
}

/** A color chip. An empty or unreadable color shows a struck-through chip instead of a made-up one. */
export function ColorChip({ color, className }: { color: string; className?: string }) {
	const parsed = parseHsva(color);
	return (
		<span
			aria-hidden="true"
			data-slot="color-chip"
			data-empty={parsed ? undefined : ''}
			className={cn(
				'relative block size-6 shrink-0 overflow-hidden rounded-md border border-black/10 dark:border-white/20',
				!parsed && 'border-dashed border-input bg-muted/40 dark:border-input',
				className,
			)}
			style={parsed ? { background: overCheckerboard(toHex(parsed)) } : undefined}
		>
			{!parsed && (
				<span className="absolute start-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -rotate-45 bg-muted-foreground/50 rtl:translate-x-1/2" />
			)}
		</span>
	);
}

/** Arrow keys move focus between the radios; Space, Enter, and click select. */
export function RadioRow({
	label,
	id,
	className,
	children,
}: {
	label: string;
	id?: string;
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div
			id={id}
			role="radiogroup"
			aria-label={label}
			className={className}
			onKeyDown={(event) => {
				const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
				if (!step) return;
				const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)')];
				const index = radios.indexOf(event.target as HTMLElement);
				if (index < 0) return;
				event.preventDefault();
				radios[(index + step + radios.length) % radios.length]?.focus();
			}}
		>
			{children}
		</div>
	);
}

export function SwatchRadios({
	id,
	label,
	value,
	swatches,
	onSelect,
	disabled,
	size = 'sm',
}: {
	id?: string;
	label: string;
	value: string;
	swatches: readonly string[];
	onSelect: (hex: string) => void;
	disabled?: boolean;
	size?: 'sm' | 'md';
}) {
	const current = parseHsva(value);
	const currentHex = current ? toHex(current) : '';
	const options = swatches.flatMap((swatch) => {
		const parsed = parseHsva(swatch);
		return parsed ? [{ hex: toHex(parsed), light: parsed.v > 0.8 && parsed.s < 0.35 }] : [];
	});
	const selectedIndex = options.findIndex((option) => option.hex === currentHex);

	return (
		<RadioRow id={id} label={label} className="flex min-w-0 flex-wrap items-center gap-2">
			{options.map(({ hex, light }, index) => {
				const selected = index === selectedIndex;
				return (
					<button
						key={`${hex}-${index}`}
						type="button"
						role="radio"
						aria-checked={selected}
						aria-label={hex}
						title={hex}
						disabled={disabled}
						tabIndex={index === Math.max(0, selectedIndex) ? 0 : -1}
						onClick={() => onSelect(hex)}
						className={cn(
							'inline-flex shrink-0 items-center justify-center rounded-full border border-black/10 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none motion-reduce:transition-none dark:border-white/20',
							size === 'md' ? 'size-7' : 'size-5.5',
							selected && 'ring-2 ring-foreground/70 ring-offset-2 ring-offset-background',
						)}
						style={{ background: overCheckerboard(hex) }}
					>
						{selected && <Check aria-hidden="true" className={cn('size-3', light ? 'text-black' : 'text-white')} strokeWidth={3} />}
					</button>
				);
			})}
		</RadioRow>
	);
}

/**
 * A text box that keeps what the user is typing until it is a complete value.
 * `onCommit` receives live text as `final: false` and the finished text on
 * Enter or blur; text it cannot use reverts to `value`.
 */
export function DraftInput({
	value,
	onCommit,
	onKeyDown,
	...props
}: Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'onBlur'> & {
	value: string;
	onCommit: (text: string, final: boolean) => void;
}) {
	const [draft, setDraft] = React.useState<string | null>(null);

	const finish = () => {
		if (draft !== null && draft !== value) onCommit(draft, true);
		setDraft(null);
	};

	return (
		<input
			type="text"
			autoComplete="off"
			spellCheck={false}
			{...props}
			value={draft ?? value}
			onChange={(event) => {
				setDraft(event.target.value);
				onCommit(event.target.value, false);
			}}
			onBlur={finish}
			onKeyDown={(event) => {
				if (event.key === 'Enter') finish();
				onKeyDown?.(event);
			}}
		/>
	);
}

/** Turns hex-box text into a value to store, or `null` while it is not one yet. */
export function readHexDraft(text: string, final: boolean, alpha: boolean): string | null {
	const trimmed = text.trim();
	if (!trimmed) return '';
	// Three or four digits may be the start of a longer code, so they wait for Enter or blur.
	if (!final && /^#?[0-9a-f]{0,5}$/i.test(trimmed)) return null;
	const parsed = parseHsva(trimmed);
	return parsed ? toHex(alpha ? parsed : { ...parsed, a: 1 }) : null;
}

export function ClearButton({ onClick, className }: { onClick: () => void; className?: string }) {
	return (
		<button
			type="button"
			aria-label="Clear color"
			onClick={onClick}
			className={cn(
				'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40',
				className,
			)}
		>
			<X aria-hidden="true" className="size-3.5" />
		</button>
	);
}
