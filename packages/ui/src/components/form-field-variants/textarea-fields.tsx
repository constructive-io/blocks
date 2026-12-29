'use client';

import * as React from 'react';
import { Check, Copy, X } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { variantFieldBoxClass } from './shared';

export type TextareaResizeMode = 'none' | 'vertical' | 'both';

export interface AutoGrowTextareaFieldProps
	extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'defaultValue' | 'onChange'> {
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Minimum visible rows (default 3). */
	minRows?: number;
	/** Maximum visible rows before scrolling (default 8). */
	maxRows?: number;
	/** Enable auto-growing height between minRows and maxRows (default true). */
	autoGrow?: boolean;
	/** Show live character count (and `/ maxLength` when set). */
	showCharCount?: boolean;
	/** Show live word count. */
	showWordCount?: boolean;
	/** Show a clear button when non-empty. */
	clearable?: boolean;
	/** Show a copy-to-clipboard button when non-empty. */
	copyable?: boolean;
	/** CSS resize behavior (default `'none'` when autoGrow is true, `'vertical'` otherwise). */
	resize?: TextareaResizeMode;
	valid?: boolean;
	invalid?: boolean;
}

const LINE_HEIGHT_PX = 20;
const VERTICAL_PADDING_PX = 16;

function countWords(text: string): number {
	const trimmed = text.trim();
	if (!trimmed) return 0;
	return trimmed.split(/\s+/).length;
}

export function AutoGrowTextareaField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	minRows = 3,
	maxRows = 8,
	autoGrow = true,
	showCharCount = true,
	showWordCount = false,
	clearable = false,
	copyable = false,
	resize,
	maxLength,
	placeholder = 'Write a note…',
	valid = false,
	invalid = false,
	disabled = false,
	readOnly = false,
	className,
	...props
}: AutoGrowTextareaFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const textareaRef = React.useRef<HTMLTextAreaElement>(null);
	const [copied, setCopied] = React.useState(false);

	const resolvedResize: TextareaResizeMode = resize ?? (autoGrow ? 'none' : 'vertical');

	React.useLayoutEffect(() => {
		const el = textareaRef.current;
		if (!el || !autoGrow) return;
		const minHeight = minRows * LINE_HEIGHT_PX + VERTICAL_PADDING_PX;
		const maxHeight = Math.max(minRows, maxRows) * LINE_HEIGHT_PX + VERTICAL_PADDING_PX;
		el.style.height = 'auto';
		const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
		el.style.height = `${nextHeight}px`;
		el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
	}, [value, autoGrow, minRows, maxRows]);

	const charCount = value.length;
	const wordCount = React.useMemo(() => (showWordCount ? countWords(value) : 0), [showWordCount, value]);
	const nearLimit = maxLength !== undefined && charCount >= Math.floor(maxLength * 0.9);
	const atLimit = maxLength !== undefined && charCount >= maxLength;
	const hasValue = charCount > 0;
	const canClear = clearable && hasValue && !disabled && !readOnly;
	const canCopy = copyable && hasValue;
	const showFooter = showCharCount || showWordCount || canClear || canCopy;

	const handleCopy = () => {
		if (!hasValue) return;
		if (typeof navigator !== 'undefined' && navigator.clipboard) {
			void navigator.clipboard.writeText(value);
		}
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1500);
	};

	return (
		<div
			data-slot="autogrow-textarea-field"
			className={variantFieldBoxClass({
				valid,
				invalid,
				readOnly,
				disabled,
				multiline: true,
				className,
			})}
		>
			<textarea
				ref={textareaRef}
				id={id}
				name={name}
				rows={minRows}
				value={value}
				maxLength={maxLength}
				placeholder={placeholder}
				disabled={disabled}
				readOnly={readOnly}
				aria-invalid={invalid || undefined}
				onChange={(event) => setValue(event.target.value)}
				style={{
					minHeight: `${minRows * LINE_HEIGHT_PX + VERTICAL_PADDING_PX}px`,
				}}
				className={cn(
					'w-full rounded-[inherit] bg-transparent px-3 py-2 text-sm leading-5 outline-none placeholder:text-subtle-foreground disabled:cursor-not-allowed',
					resolvedResize === 'none' && 'resize-none',
					resolvedResize === 'vertical' && 'resize-y',
					resolvedResize === 'both' && 'resize',
				)}
				{...props}
			/>
			{showFooter && (
				<div className="flex items-center justify-between gap-2 border-t border-border/60 px-2.5 py-1.5 text-xs text-muted-foreground">
					<div className="flex items-center gap-3 tabular-nums">
						{showWordCount && (
							<span data-slot="word-count">
								{wordCount} {wordCount === 1 ? 'word' : 'words'}
							</span>
						)}
						{showCharCount && (
							<span
								data-slot="char-count"
								className={cn(
									nearLimit && !atLimit && 'text-amber-600 dark:text-amber-400',
									atLimit && 'font-medium text-destructive',
								)}
							>
								{maxLength !== undefined ? `${charCount} / ${maxLength}` : `${charCount} chars`}
							</span>
						)}
					</div>
					<div className="flex items-center gap-1">
						{canCopy && (
							<button
								type="button"
								aria-label={copied ? 'Copied text' : 'Copy text'}
								onClick={handleCopy}
								className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
							>
								{copied ? (
									<Check className="size-3 text-emerald-600 dark:text-emerald-400" />
								) : (
									<Copy className="size-3" />
								)}
								<span>{copied ? 'Copied' : 'Copy'}</span>
							</button>
						)}
						{canClear && (
							<button
								type="button"
								aria-label="Clear text"
								onClick={() => {
									setValue('');
									textareaRef.current?.focus();
								}}
								className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
							>
								<X className="size-3" />
								<span>Clear</span>
							</button>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
