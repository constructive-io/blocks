'use client';

import * as React from 'react';
import { Loader2, Send } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import type { InputAppearance } from './input';

export interface InlineSubmitFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'onSubmit'> {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Called when the user clicks Send or presses Enter (Shift+Enter inserts a newline when expandable). */
	onSubmit?: (value: string) => void | Promise<unknown>;
	placeholder?: string;
	/** Maximum character count; also drives the live counter when `showCount` is true. */
	maxLength?: number;
	showCount?: boolean;
	/** Render an auto-expanding multiline textarea instead of a single-line input. */
	expandable?: boolean;
	/** Controlled loading state; async `onSubmit` promises also set loading automatically. */
	loading?: boolean;
	/** Clear the input after a successful submit. */
	clearOnSubmit?: boolean;
	appearance?: InputAppearance;
	submitLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

export function InlineSubmitField({
	id,
	name,
	value,
	defaultValue = '',
	onChange,
	onSubmit,
	placeholder = 'Write a comment…',
	maxLength = 100,
	showCount = true,
	expandable = false,
	loading: loadingProp,
	clearOnSubmit = false,
	appearance = 'outline',
	submitLabel = 'Send',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: InlineSubmitFieldProps) {
	const [text, setText] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [pending, setPending] = React.useState(false);
	const isLoading = Boolean(loadingProp || pending);
	const isOverLimit = maxLength > 0 && text.length > maxLength;
	const canSubmit = !disabled && !readOnly && !isLoading && text.trim().length > 0 && !isOverLimit;
	const isFlush = appearance === 'underline' || appearance === 'inline-label';

	const triggerSubmit = async () => {
		if (!canSubmit || !onSubmit) return;
		const payload = text.trim();
		try {
			const result = onSubmit(payload);
			if (result && typeof (result as Promise<unknown>).then === 'function') {
				setPending(true);
				await result;
			}
			if (clearOnSubmit) {
				setText('');
			}
		} finally {
			setPending(false);
		}
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		if (event.nativeEvent.isComposing || event.keyCode === 229) return;
		if (event.key === 'Enter' && (!expandable || !event.shiftKey)) {
			event.preventDefault();
			void triggerSubmit();
		}
	};

	const boxClass = cn(
		'relative flex w-full min-w-0 items-center gap-1.5 text-sm text-foreground transition-[border-color,box-shadow,background-color]',
		expandable ? 'items-end py-1.5' : 'min-h-10',
		(appearance === 'outline' || appearance === 'floating-label') && [
			'rounded-lg border border-input bg-background shadow-2xs dark:bg-input/32',
			!disabled && !readOnly && !invalid && !isOverLimit && 'hover:border-foreground/25',
			!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
		],
		appearance === 'filled' && [
			'rounded-lg border border-transparent bg-muted/75 shadow-none dark:bg-muted/45',
			!disabled && !readOnly && !invalid && !isOverLimit && 'hover:bg-muted dark:hover:bg-muted/60',
			!disabled && !readOnly && 'focus-within:border-ring focus-within:bg-background focus-within:ring-2 focus-within:ring-ring/25 dark:focus-within:bg-input/32',
		],
		appearance === 'underline' && [
			'rounded-none border-0 border-b border-input bg-transparent shadow-none',
			!disabled && !readOnly && !invalid && !isOverLimit && 'hover:border-b-foreground/40',
			!disabled && !readOnly && 'focus-within:border-b-ring focus-within:shadow-[0_1px_0_0_var(--color-ring)]',
		],
		appearance === 'inline-label' && ['rounded-md border-0 bg-transparent shadow-none'],
		(invalid || isOverLimit) &&
			(appearance === 'underline'
				? 'border-b-destructive shadow-[0_1px_0_0_var(--color-destructive)]'
				: 'border-destructive/80 focus-within:border-destructive focus-within:ring-destructive/20'),
		disabled && 'cursor-not-allowed opacity-64',
	);

	return (
		<div
			data-slot="inline-submit-field"
			data-appearance={appearance}
			data-loading={isLoading ? '' : undefined}
			className={cn('flex w-full min-w-0 flex-col gap-1.5', className)}
			{...props}
		>
			<div className={boxClass}>
				{expandable ? (
					<textarea
						id={id}
						name={name}
						rows={1}
						disabled={disabled || isLoading}
						readOnly={readOnly}
						aria-invalid={invalid || isOverLimit || undefined}
						value={text}
						placeholder={placeholder}
						onChange={(event) => setText(event.target.value)}
						onKeyDown={handleKeyDown}
						className={cn(
							'field-sizing-content max-h-32 min-h-7 w-full min-w-0 flex-1 resize-none bg-transparent py-1 text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
							isFlush ? 'ps-0' : 'ps-3',
						)}
					/>
				) : (
					<input
						id={id}
						name={name}
						type="text"
						disabled={disabled || isLoading}
						readOnly={readOnly}
						aria-invalid={invalid || isOverLimit || undefined}
						value={text}
						placeholder={placeholder}
						onChange={(event) => setText(event.target.value)}
						onKeyDown={handleKeyDown}
						className={cn(
							'h-10 w-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
							isFlush ? 'ps-0' : 'ps-3',
						)}
					/>
				)}

				<button
					type="button"
					disabled={!canSubmit}
					aria-label={submitLabel}
					data-slot="inline-submit-button"
					onClick={() => void triggerSubmit()}
					className={cn(
						'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-foreground transition-colors',
						!isFlush && 'me-1',
						canSubmit
							? 'hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40'
							: 'cursor-not-allowed text-muted-foreground/45',
					)}
				>
					{isLoading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
				</button>
			</div>

			{showCount && (
				<div className="flex items-center justify-end">
					<span
						data-slot="inline-submit-counter"
						className={cn(
							'text-xs tabular-nums',
							isOverLimit ? 'font-medium text-destructive' : 'text-muted-foreground',
						)}
					>
						<span className={cn(text.length > 0 && !isOverLimit && 'font-medium text-foreground')}>
							{text.length}
						</span>
						{maxLength > 0 ? ` / ${maxLength}` : ''}
					</span>
				</div>
			)}
		</div>
	);
}
