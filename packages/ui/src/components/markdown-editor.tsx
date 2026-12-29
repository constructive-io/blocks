'use client';

import {
	Bold,
	Code,
	FileCode,
	Heading1,
	Heading2,
	Heading3,
	Image,
	Italic,
	Link,
	List,
	ListOrdered,
	ListTodo,
	Minus,
	Quote,
	RemoveFormatting,
	Strikethrough,
	Table,
	Underline,
} from 'lucide-react';
import { type ComponentType, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject, useCallback, useRef, useState } from 'react';

import { cn } from '../lib/utils';
import { Markdown } from './ai/markdown';
import { Button } from './button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export type MarkdownEditorVariant = 'compact' | 'full';

export interface MarkdownEditorProps {
	value: string;
	onChange: (value: string) => void;
	onBlur?: () => void;
	id?: string;
	name?: string;
	placeholder?: string;
	disabled?: boolean;
	readOnly?: boolean;
	variant?: MarkdownEditorVariant;
	minHeight?: number;
	className?: string;
	/** Optional custom preview renderer (e.g. marked + DOMPurify for full GFM). */
	renderPreview?: (value: string) => ReactNode;
	'aria-describedby'?: string;
	'aria-invalid'?: boolean;
}

interface ToolbarAction {
	icon: ComponentType<{ className?: string }>;
	label: string;
	shortcut?: string;
	action: (textarea: HTMLTextAreaElement, value: string, onChange: (v: string) => void) => void;
}

function wrapSelection(
	textarea: HTMLTextAreaElement,
	onChange: (v: string) => void,
	before: string,
	after: string,
) {
	const text = textarea.value;
	const start = textarea.selectionStart;
	const end = textarea.selectionEnd;
	const selectedText = text.substring(start, end);
	const newText = text.substring(0, start) + before + selectedText + after + text.substring(end);
	onChange(newText);

	requestAnimationFrame(() => {
		textarea.focus();
		if (selectedText) {
			textarea.setSelectionRange(start + before.length, end + before.length);
		} else {
			textarea.setSelectionRange(start + before.length, start + before.length);
		}
	});
}

function insertAtLineStart(
	textarea: HTMLTextAreaElement,
	onChange: (v: string) => void,
	prefix: string,
) {
	const text = textarea.value;
	const start = textarea.selectionStart;
	const end = textarea.selectionEnd;

	let lineStart = start;
	while (lineStart > 0 && text[lineStart - 1] !== '\n') {
		lineStart--;
	}

	const newText = text.substring(0, lineStart) + prefix + text.substring(lineStart);
	onChange(newText);

	requestAnimationFrame(() => {
		textarea.focus();
		textarea.setSelectionRange(start + prefix.length, end + prefix.length);
	});
}

function insertBlock(
	textarea: HTMLTextAreaElement,
	onChange: (v: string) => void,
	template: string,
	cursorOffset = 0,
) {
	const text = textarea.value;
	const start = textarea.selectionStart;
	const needsNewlineBefore = start > 0 && text[start - 1] !== '\n';
	const prefix = needsNewlineBefore ? '\n' : '';
	const newText = text.substring(0, start) + prefix + template + text.substring(start);
	onChange(newText);

	requestAnimationFrame(() => {
		textarea.focus();
		const newPos = start + prefix.length + cursorOffset;
		textarea.setSelectionRange(newPos, newPos);
	});
}

function clearInlineFormatting(textarea: HTMLTextAreaElement, onChange: (v: string) => void) {
	const text = textarea.value;
	const start = textarea.selectionStart;
	const end = textarea.selectionEnd;
	const hasSelection = end > start;
	const rangeStart = hasSelection ? start : 0;
	const rangeEnd = hasSelection ? end : text.length;
	const target = text.substring(rangeStart, rangeEnd);
	const cleaned = target
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
		.replace(/<\/?u>/gi, '')
		.replace(/\*\*\*(?=[^\s*])([^*]*?[^\s*])\*\*\*/g, '$1')
		.replace(/\*\*(?=[^\s*])([^*]*?[^\s*])\*\*/g, '$1')
		.replace(/(?<!\*)\*(?=[^\s*])([^*]*?[^\s*])\*(?!\*)/g, '$1')
		.replace(/~~(?=[^\s~])([^~]*?[^\s~])~~/g, '$1')
		.replace(/(?<!`)`([^`]+)`(?!`)/g, '$1');

	if (cleaned === target) return;
	const next = text.substring(0, rangeStart) + cleaned + text.substring(rangeEnd);
	onChange(next);
	requestAnimationFrame(() => {
		textarea.focus();
		if (hasSelection) {
			textarea.setSelectionRange(rangeStart, rangeStart + cleaned.length);
		} else {
			textarea.setSelectionRange(cleaned.length, cleaned.length);
		}
	});
}

function insertLink(textarea: HTMLTextAreaElement, onChange: (v: string) => void) {
	const text = textarea.value;
	const start = textarea.selectionStart;
	const end = textarea.selectionEnd;
	const selectedText = text.substring(start, end);
	if (selectedText) {
		wrapSelection(textarea, onChange, '[', '](url)');
	} else {
		const newText = text.substring(0, start) + '[link text](url)' + text.substring(end);
		onChange(newText);
		requestAnimationFrame(() => {
			textarea.focus();
			textarea.setSelectionRange(start + 1, start + 10);
		});
	}
}

const COMPACT_TOOLBAR_ACTIONS: ToolbarAction[] = [
	{
		icon: Bold,
		label: 'Bold',
		shortcut: 'Ctrl+B',
		action: (t, _v, o) => wrapSelection(t, o, '**', '**'),
	},
	{
		icon: Italic,
		label: 'Italic',
		shortcut: 'Ctrl+I',
		action: (t, _v, o) => wrapSelection(t, o, '*', '*'),
	},
	{
		icon: Underline,
		label: 'Underline',
		shortcut: 'Ctrl+U',
		action: (t, _v, o) => wrapSelection(t, o, '<u>', '</u>'),
	},
	{
		icon: RemoveFormatting,
		label: 'Clear formatting',
		action: (t, _v, o) => clearInlineFormatting(t, o),
	},
	{
		icon: Link,
		label: 'Link',
		shortcut: 'Ctrl+K',
		action: (t, _v, o) => insertLink(t, o),
	},
];

const TOOLBAR_ACTIONS: ToolbarAction[] = [
	{
		icon: Bold,
		label: 'Bold',
		shortcut: 'Ctrl+B',
		action: (t, _v, o) => wrapSelection(t, o, '**', '**'),
	},
	{
		icon: Italic,
		label: 'Italic',
		shortcut: 'Ctrl+I',
		action: (t, _v, o) => wrapSelection(t, o, '*', '*'),
	},
	{
		icon: Strikethrough,
		label: 'Strikethrough',
		action: (t, _v, o) => wrapSelection(t, o, '~~', '~~'),
	},
	{
		icon: Heading1,
		label: 'Heading 1',
		action: (t, _v, o) => insertAtLineStart(t, o, '# '),
	},
	{
		icon: Heading2,
		label: 'Heading 2',
		action: (t, _v, o) => insertAtLineStart(t, o, '## '),
	},
	{
		icon: Heading3,
		label: 'Heading 3',
		action: (t, _v, o) => insertAtLineStart(t, o, '### '),
	},
	{
		icon: Link,
		label: 'Link',
		shortcut: 'Ctrl+K',
		action: (t, _v, o) => {
			const text = t.value;
			const start = t.selectionStart;
			const end = t.selectionEnd;
			const selectedText = text.substring(start, end);
			if (selectedText) {
				wrapSelection(t, o, '[', '](url)');
			} else {
				const newText = text.substring(0, start) + '[link text](url)' + text.substring(end);
				o(newText);
				requestAnimationFrame(() => {
					t.focus();
					t.setSelectionRange(start + 1, start + 10);
				});
			}
		},
	},
	{
		icon: Image,
		label: 'Image',
		action: (t, _v, o) => {
			const text = t.value;
			const start = t.selectionStart;
			const end = t.selectionEnd;
			const selectedText = text.substring(start, end);
			if (selectedText) {
				wrapSelection(t, o, '![', '](url)');
			} else {
				const newText = text.substring(0, start) + '![alt text](url)' + text.substring(end);
				o(newText);
				requestAnimationFrame(() => {
					t.focus();
					t.setSelectionRange(start + 2, start + 10);
				});
			}
		},
	},
	{
		icon: List,
		label: 'Bullet List',
		action: (t, _v, o) => insertAtLineStart(t, o, '- '),
	},
	{
		icon: ListOrdered,
		label: 'Numbered List',
		action: (t, _v, o) => insertAtLineStart(t, o, '1. '),
	},
	{
		icon: ListTodo,
		label: 'Task List',
		action: (t, _v, o) => insertAtLineStart(t, o, '- [ ] '),
	},
	{
		icon: Code,
		label: 'Inline Code',
		action: (t, _v, o) => wrapSelection(t, o, '`', '`'),
	},
	{
		icon: FileCode,
		label: 'Code Block',
		action: (t, _v, o) => insertBlock(t, o, '```\n\n```\n', 4),
	},
	{
		icon: Quote,
		label: 'Blockquote',
		action: (t, _v, o) => insertAtLineStart(t, o, '> '),
	},
	{
		icon: Minus,
		label: 'Horizontal Rule',
		action: (t, _v, o) => insertBlock(t, o, '---\n', 4),
	},
	{
		icon: Table,
		label: 'Table',
		action: (t, _v, o) =>
			insertBlock(
				t,
				o,
				'| Header 1 | Header 2 | Header 3 |\n| -------- | -------- | -------- |\n| Cell 1   | Cell 2   | Cell 3   |\n',
				2,
			),
	},
];

function ToolbarButton({
	action,
	textareaRef,
	value,
	onChange,
	disabled,
}: {
	action: ToolbarAction;
	textareaRef: RefObject<HTMLTextAreaElement | null>;
	value: string;
	onChange: (v: string) => void;
	disabled?: boolean;
}) {
	const Icon = action.icon;

	const handleMouseDown = useCallback((e: MouseEvent) => {
		e.preventDefault();
	}, []);

	const handleClick = useCallback(() => {
		const textarea = textareaRef.current;
		if (textarea) {
			action.action(textarea, value, onChange);
		}
	}, [action, textareaRef, value, onChange]);

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					type='button'
					variant='ghost'
					size='xs'
					aria-label={action.label}
					onMouseDown={handleMouseDown}
					onClick={handleClick}
					disabled={disabled}
					className='h-7 w-7 p-0'
				>
					<Icon className='h-4 w-4' />
				</Button>
			</TooltipTrigger>
			<TooltipContent>
				{action.label}
				{action.shortcut && <span className='text-muted-foreground ml-2'>{action.shortcut}</span>}
			</TooltipContent>
		</Tooltip>
	);
}

export function MarkdownEditor({
	value,
	onChange,
	onBlur,
	id,
	name,
	placeholder = 'Write your content here...',
	disabled = false,
	readOnly = false,
	variant = 'full',
	minHeight,
	className,
	renderPreview: customRenderPreview,
	'aria-describedby': ariaDescribedBy,
	'aria-invalid': ariaInvalid,
}: MarkdownEditorProps) {
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const [activeTab, setActiveTab] = useState<string>('write');
	const resolvedMinHeight = minHeight ?? (variant === 'compact' ? 44 : 200);
	const controlsDisabled = disabled || readOnly;

	const handleKeyDown = useCallback(
		(e: KeyboardEvent<HTMLTextAreaElement>) => {
			if (!textareaRef.current || controlsDisabled) return;

			const isMod = e.ctrlKey || e.metaKey;

			if (isMod && e.key === 'b') {
				e.preventDefault();
				wrapSelection(textareaRef.current, onChange, '**', '**');
			} else if (isMod && e.key === 'i') {
				e.preventDefault();
				wrapSelection(textareaRef.current, onChange, '*', '*');
			} else if (isMod && e.key === 'u') {
				e.preventDefault();
				wrapSelection(textareaRef.current, onChange, '<u>', '</u>');
			} else if (isMod && e.key === 'k') {
				e.preventDefault();
				insertLink(textareaRef.current, onChange);
			}
		},
		[controlsDisabled, onChange],
	);

	if (variant === 'compact') {
		return (
			<div
				data-slot='markdown-editor'
				data-variant='compact'
				className={cn(
					'border-input bg-background focus-within:border-ring focus-within:ring-ring/20 rounded-lg border transition-colors focus-within:ring-2',
					className,
				)}
			>
				<div className='bg-muted/30 flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1'>
					{COMPACT_TOOLBAR_ACTIONS.slice(0, 4).map((action) => (
						<ToolbarButton
							key={action.label}
							action={action}
							textareaRef={textareaRef}
							value={value}
							onChange={onChange}
							disabled={controlsDisabled}
						/>
					))}
					<div className='bg-border mx-1 h-4 w-px' />
					{COMPACT_TOOLBAR_ACTIONS.slice(4).map((action) => (
						<ToolbarButton
							key={action.label}
							action={action}
							textareaRef={textareaRef}
							value={value}
							onChange={onChange}
							disabled={controlsDisabled}
						/>
					))}
				</div>
				<textarea
					ref={textareaRef}
					id={id}
					name={name}
					data-slot='textarea'
					value={value}
					onChange={(e) => onChange(e.target.value)}
					onBlur={onBlur}
					onKeyDown={handleKeyDown}
					placeholder={placeholder}
					disabled={disabled}
					readOnly={readOnly}
					rows={1}
					className='placeholder:text-muted-foreground/72 flex min-h-0 w-full resize-y rounded-none border-0 bg-transparent px-3 py-2 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-50'
					style={{ minHeight: resolvedMinHeight }}
					aria-describedby={ariaDescribedBy}
					aria-invalid={ariaInvalid}
				/>
			</div>
		);
	}

	const previewContent = !value ? (
		<p className='text-muted-foreground italic'>Nothing to preview</p>
	) : customRenderPreview ? (
		customRenderPreview(value)
	) : (
		<Markdown className='prose prose-sm prose-neutral dark:prose-invert max-w-none'>{value}</Markdown>
	);

	return (
		<div
			data-slot='markdown-editor'
			data-variant='full'
			className={cn(
				'@container border-input bg-background focus-within:border-ring focus-within:ring-ring/20 rounded-lg border transition-colors focus-within:ring-2',
				className,
			)}
		>
			<Tabs value={activeTab} onValueChange={setActiveTab} className='flex flex-col'>
				<div className='bg-muted/30 border-b'>
					<div className='flex flex-wrap items-center px-2 @md:flex-nowrap @md:justify-between'>
						<TabsList className='h-8 shrink-0 bg-transparent p-0'>
							<TabsTrigger
								value='write'
								className='data-[state=active]:border-primary h-8 rounded-none border-b-2 border-transparent px-3 data-[state=active]:bg-transparent'
							>
								Write
							</TabsTrigger>
							<TabsTrigger
								value='preview'
								className='data-[state=active]:border-primary h-8 rounded-none border-b-2 border-transparent px-3 data-[state=active]:bg-transparent'
							>
								Preview
							</TabsTrigger>
						</TabsList>

						{activeTab === 'write' && (
							<div className='border-border/50 flex w-full flex-wrap items-center gap-0.5 border-t py-1 @md:w-auto @md:border-t-0 @md:py-0'>
								{TOOLBAR_ACTIONS.slice(0, 3).map((action) => (
									<ToolbarButton
										key={action.label}
										action={action}
										textareaRef={textareaRef}
										value={value}
										onChange={onChange}
										disabled={controlsDisabled}
									/>
								))}
								<div className='bg-border mx-1 h-4 w-px' />
								{TOOLBAR_ACTIONS.slice(3, 6).map((action) => (
									<ToolbarButton
										key={action.label}
										action={action}
										textareaRef={textareaRef}
										value={value}
										onChange={onChange}
										disabled={controlsDisabled}
									/>
								))}
								<div className='bg-border mx-1 h-4 w-px' />
								{TOOLBAR_ACTIONS.slice(6, 8).map((action) => (
									<ToolbarButton
										key={action.label}
										action={action}
										textareaRef={textareaRef}
										value={value}
										onChange={onChange}
										disabled={controlsDisabled}
									/>
								))}
								<div className='bg-border mx-1 h-4 w-px' />
								{TOOLBAR_ACTIONS.slice(8, 11).map((action) => (
									<ToolbarButton
										key={action.label}
										action={action}
										textareaRef={textareaRef}
										value={value}
										onChange={onChange}
										disabled={controlsDisabled}
									/>
								))}
								<div className='bg-border mx-1 h-4 w-px' />
								{TOOLBAR_ACTIONS.slice(11).map((action) => (
									<ToolbarButton
										key={action.label}
										action={action}
										textareaRef={textareaRef}
										value={value}
										onChange={onChange}
										disabled={controlsDisabled}
									/>
								))}
							</div>
						)}
					</div>
				</div>

				<TabsContent value='write' className='mt-0 flex-1'>
					<textarea
						ref={textareaRef}
						id={id}
						name={name}
						data-slot='textarea'
						value={value}
						onChange={(e) => onChange(e.target.value)}
						onBlur={onBlur}
						onKeyDown={handleKeyDown}
						placeholder={placeholder}
						disabled={disabled}
						readOnly={readOnly}
						className='placeholder:text-muted-foreground/72 flex w-full min-h-0 resize-none rounded-none border-0 bg-transparent px-3 py-2 text-base outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm'
						style={{ minHeight: resolvedMinHeight }}
						aria-describedby={ariaDescribedBy}
						aria-invalid={ariaInvalid}
					/>
				</TabsContent>

				<TabsContent value='preview' className='mt-0 flex-1'>
					<div className='overflow-auto p-4' style={{ minHeight: resolvedMinHeight }}>
						{previewContent}
					</div>
				</TabsContent>
			</Tabs>
		</div>
	);
}
