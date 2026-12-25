'use client';

import * as React from 'react';

import { cn } from '../../lib/utils';
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from '../tooltip';

type PromptInputContextValue = {
	isLoading: boolean;
	value: string;
	setValue: (value: string) => void;
	maxHeight: number | string;
	onSubmit?: () => void;
	disabled?: boolean;
	textareaRef: React.RefObject<HTMLTextAreaElement | null>;
};

const PromptInputContext = React.createContext<PromptInputContextValue | null>(null);

function usePromptInput() {
	const context = React.useContext(PromptInputContext);
	if (!context) {
		throw new Error('PromptInput compound parts must be used within <PromptInput>.');
	}
	return context;
}

type PromptInputProps = React.ComponentProps<'div'> & {
	isLoading?: boolean;
	value?: string;
	onValueChange?: (value: string) => void;
	maxHeight?: number | string;
	onSubmit?: () => void;
	disabled?: boolean;
	/** Visual shell. `default` uses Constructive radius; `pill` is more rounded. */
	shape?: 'default' | 'pill';
};

/**
 * Compound chat composer shell. Host owns submit/streaming; this owns layout,
 * autosize context, and action slots.
 */
function PromptInput({
	className,
	isLoading = false,
	maxHeight = 240,
	value,
	onValueChange,
	onSubmit,
	children,
	disabled = false,
	shape = 'default',
	onClick,
	...props
}: PromptInputProps) {
	const [internalValue, setInternalValue] = React.useState(value ?? '');
	const textareaRef = React.useRef<HTMLTextAreaElement>(null);

	React.useEffect(() => {
		if (value !== undefined) setInternalValue(value);
	}, [value]);

	const handleChange = React.useCallback(
		(next: string) => {
			setInternalValue(next);
			onValueChange?.(next);
		},
		[onValueChange],
	);

	const handleClick: React.MouseEventHandler<HTMLDivElement> = (event) => {
		if (!disabled) textareaRef.current?.focus();
		onClick?.(event);
	};

	return (
		<TooltipProvider>
			<PromptInputContext.Provider
				value={{
					isLoading,
					value: value ?? internalValue,
					setValue: onValueChange ?? handleChange,
					maxHeight,
					onSubmit,
					disabled: disabled || isLoading,
					textareaRef,
				}}
			>
				<div
					data-slot="prompt-input"
					data-shape={shape}
					data-loading={isLoading ? 'true' : 'false'}
					onClick={handleClick}
					className={cn(
						'cursor-text border border-input bg-background p-2 shadow-xs',
						'transition-shadow focus-within:border-ring/60 focus-within:ring-[3px] focus-within:ring-ring/35',
						shape === 'pill' ? 'rounded-3xl' : 'rounded-lg',
						disabled && 'cursor-not-allowed opacity-60',
						className,
					)}
					{...props}
				>
					{children}
				</div>
			</PromptInputContext.Provider>
		</TooltipProvider>
	);
}

const DEFAULT_LARGE_PASTE_CHARS = 1000;
const DEFAULT_LARGE_PASTE_LINES = 20;

type LargePasteThreshold = {
	chars?: number;
	lines?: number;
};

function normalizePasteText(text: string): string {
	return text.replace(/\r\n?/g, '\n');
}

/** True when pasted plain text is large enough to attach as a file chip instead of inlining. */
function shouldCollapseLargePaste(text: string, threshold?: LargePasteThreshold): boolean {
	const normalized = normalizePasteText(text);
	const maxChars = threshold?.chars ?? DEFAULT_LARGE_PASTE_CHARS;
	const maxLines = threshold?.lines ?? DEFAULT_LARGE_PASTE_LINES;
	if (normalized.length >= maxChars) return true;
	let lines = 1;
	for (let i = 0; i < normalized.length; i++) {
		if (normalized.charCodeAt(i) === 10) {
			lines += 1;
			if (lines >= maxLines) return true;
		}
	}
	return false;
}

/** Next collision-free pasted text filename: `pasted.txt`, `pasted-1.txt`, `pasted-2.txt`, … */
function nextPastedFilename(existingNames?: Iterable<string>): string {
	const taken = new Set<string>();
	if (existingNames) {
		for (const name of existingNames) taken.add(name.toLowerCase());
	}
	if (!taken.has('pasted.txt')) return 'pasted.txt';
	let index = 1;
	while (taken.has(`pasted-${index}.txt`)) index += 1;
	return `pasted-${index}.txt`;
}

/** Wraps pasted plain text in a `text/plain` File with a collision-free `pasted.txt` name. */
function createPastedTextFile(text: string, existingNames?: Iterable<string>): File {
	const normalized = normalizePasteText(text);
	return new File([normalized], nextPastedFilename(existingNames), { type: 'text/plain' });
}

type PromptInputTextareaProps = Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange'> & {
	disableAutosize?: boolean;
	/** Called when pasted plain text exceeds `largePasteThreshold`, converting it into a `pasted.txt` File. */
	onLargePaste?: (file: File, text: string) => void;
	largePasteThreshold?: LargePasteThreshold;
	/** Existing staged attachment names, used to avoid filename collisions (`pasted-1.txt`, …). */
	existingAttachmentNames?: readonly string[];
};

function PromptInputTextarea({
	className,
	onKeyDown,
	onPaste,
	onLargePaste,
	largePasteThreshold,
	existingAttachmentNames,
	disableAutosize = false,
	...props
}: PromptInputTextareaProps) {
	const { value, setValue, maxHeight, onSubmit, disabled, textareaRef } = usePromptInput();

	const adjustHeight = React.useCallback(
		(element: HTMLTextAreaElement | null) => {
			if (!element || disableAutosize) return;
			element.style.height = 'auto';
			if (typeof maxHeight === 'number') {
				element.style.height = `${Math.min(element.scrollHeight, maxHeight)}px`;
			} else {
				element.style.height = `min(${element.scrollHeight}px, ${maxHeight})`;
			}
		},
		[disableAutosize, maxHeight],
	);

	const setRefs = React.useCallback(
		(element: HTMLTextAreaElement | null) => {
			textareaRef.current = element;
			adjustHeight(element);
		},
		[adjustHeight, textareaRef],
	);

	React.useLayoutEffect(() => {
		adjustHeight(textareaRef.current);
	}, [adjustHeight, textareaRef, value]);

	const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
			event.preventDefault();
			onSubmit?.();
		}
		onKeyDown?.(event);
	};

	const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
		onPaste?.(event);
		if (event.defaultPrevented || !onLargePaste || disabled) return;
		const items = Array.from(event.clipboardData?.items ?? []);
		if (items.some((item) => item.kind === 'file')) return;
		const raw = event.clipboardData?.getData('text/plain') ?? '';
		if (!raw || !shouldCollapseLargePaste(raw, largePasteThreshold)) return;
		event.preventDefault();
		const normalized = normalizePasteText(raw);
		onLargePaste(createPastedTextFile(normalized, existingAttachmentNames), normalized);
	};

	return (
		<textarea
			ref={setRefs}
			data-slot="prompt-input-textarea"
			value={value}
			onChange={(event) => {
				adjustHeight(event.target);
				setValue(event.target.value);
			}}
			onKeyDown={handleKeyDown}
			onPaste={handlePaste}
			disabled={disabled}
			rows={1}
			className={cn(
				'min-h-11 w-full resize-none border-none bg-transparent px-2 py-1.5 text-sm outline-none pointer-coarse:text-base',
				'placeholder:text-subtle-foreground disabled:cursor-not-allowed',
				className,
			)}
			{...props}
		/>
	);
}

type PromptInputActionsProps = React.ComponentProps<'div'>;

function PromptInputActions({ className, ...props }: PromptInputActionsProps) {
	return (
		<div
			data-slot="prompt-input-actions"
			className={cn('flex items-center gap-1.5 px-1', className)}
			{...props}
		/>
	);
}

type PromptInputActionProps = {
	tooltip: React.ReactNode;
	side?: 'top' | 'bottom' | 'left' | 'right';
	children: React.ReactNode;
	className?: string;
} & Omit<React.ComponentProps<typeof Tooltip>, 'children'>;

function PromptInputAction({
	tooltip,
	children,
	className,
	side = 'top',
	...props
}: PromptInputActionProps) {
	const { disabled } = usePromptInput();
	// Explicit render keeps the action intact when shadcn installs this for Base UI.
	const trigger = React.isValidElement(children) ? children : undefined;
	return (
		<Tooltip {...props}>
			<TooltipTrigger
				render={trigger}
				// Keep the composer shell from refocusing the textarea.
				onClick={(event) => event.stopPropagation()}
				disabled={disabled}
			>
				{trigger ? undefined : children}
			</TooltipTrigger>
			<TooltipContent side={side} className={className}>
				{tooltip}
			</TooltipContent>
		</Tooltip>
	);
}

type PromptInputBodyProps = React.ComponentProps<'div'>;

function PromptInputBody({ className, ...props }: PromptInputBodyProps) {
	return (
		<div data-slot="prompt-input-body" className={cn('flex min-w-0 flex-col gap-1', className)} {...props} />
	);
}

export {
	DEFAULT_LARGE_PASTE_CHARS,
	DEFAULT_LARGE_PASTE_LINES,
	shouldCollapseLargePaste,
	nextPastedFilename,
	createPastedTextFile,
	PromptInput,
	PromptInputTextarea,
	PromptInputActions,
	PromptInputAction,
	PromptInputBody,
	usePromptInput,
};
export type {
	LargePasteThreshold,
	PromptInputProps,
	PromptInputTextareaProps,
	PromptInputActionsProps,
	PromptInputActionProps,
	PromptInputBodyProps,
};
