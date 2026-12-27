import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@constructive-io/ui/button';

import { EditorFocusTrap } from './editor-focus-trap';
import { EditorFooter, EditorHeader, editorClear, modifierKeyLabel } from './editor-frame';
import { OVERLAY } from './overlay-presets';


const JSON_HIGHLIGHT_STYLES = `
.json-highlight .jh-key { color: var(--color-foreground); }
.json-highlight .jh-str { color: oklch(0.72 0.14 168); }
.json-highlight .jh-num { color: oklch(0.7 0.14 250); }
.json-highlight .jh-bool { color: oklch(0.75 0.14 55); }
.json-highlight .jh-punct { color: var(--color-muted-foreground); }
@media (prefers-color-scheme: light) {
	.json-highlight .jh-str { color: oklch(0.5 0.16 168); }
	.json-highlight .jh-num { color: oklch(0.48 0.16 250); }
	.json-highlight .jh-bool { color: oklch(0.55 0.16 55); }
}
`;

// Zero-dependency JSON syntax highlighter using regex tokenisation.
// Returns HTML string with spans for: strings, numbers, booleans/null, keys, punctuation.
function highlightJson(json: string): string {
	// Escape HTML entities first
	const escaped = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	return escaped.replace(
		// Match JSON tokens: strings, numbers, booleans, null, structural chars
		/("(?:[^"\\]|\\.)*")\s*(?=:)|("(?:[^"\\]|\\.)*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|(true|false|null)\b|([{}[\]:,])/g,
		(match, key, str, num, bool, punct) => {
			if (key !== undefined) return `<span class="jh-key">${key}</span>`;
			if (str !== undefined) return `<span class="jh-str">${str}</span>`;
			if (num !== undefined) return `<span class="jh-num">${num}</span>`;
			if (bool !== undefined) return `<span class="jh-bool">${bool}</span>`;
			if (punct !== undefined) return `<span class="jh-punct">${punct}</span>`;
			return match;
		},
	);
}

type Props = {
	value: unknown;
	onChange: (next: unknown) => void;
	onFinished: (next?: unknown) => void;
	/** The field's readable name, shown as the title. */
	title?: string;
	/** The column takes no value, so Clear is offered. */
	nullable?: boolean;
};

export function JsonEditor({ value, onChange, onFinished, title = 'JSON value', nullable = false }: Props) {
	const [text, setText] = useState(() => (typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? ''));
	const textareaRef = useRef<HTMLTextAreaElement>(null);
	const preRef = useRef<HTMLPreElement>(null);
	const keyContainerRef = useRef<HTMLDivElement>(null);

	const { parsed, error } = useMemo<{ parsed: unknown; error: string | null }>(() => {
		// An empty text is a valid "no value".
		if (text.trim() === '') return { parsed: null, error: null };
		try {
			return { parsed: JSON.parse(text), error: null };
		} catch (cause) {
			const message = cause instanceof Error ? cause.message.replace(/\s+/g, ' ').trim() : 'Enter valid JSON.';
			return { parsed: null, error: message.length > 140 ? `${message.slice(0, 137)}…` : message };
		}
	}, [text]);
	const canFormat = Boolean(text.trim()) && !error;

	const updateText = useCallback(
		(next: string) => {
			setText(next);
			try {
				onChange(JSON.parse(next));
			} catch {
				// invalid JSON — don't propagate
			}
		},
		[onChange],
	);

	const handleCancel = useCallback(() => onFinished(undefined), [onFinished]);
	const handleSave = useCallback(() => {
		if (!error) onFinished(parsed);
	}, [error, onFinished, parsed]);
	const format = useCallback((spaces: number) => {
		if (canFormat) setText(JSON.stringify(parsed, null, spaces));
	}, [canFormat, parsed]);

	// Sync scroll between textarea and highlighted pre
	const handleScroll = useCallback(() => {
		const ta = textareaRef.current;
		const pre = preRef.current;
		if (ta && pre) {
			pre.scrollTop = ta.scrollTop;
			pre.scrollLeft = ta.scrollLeft;
		}
	}, []);

	// Refs for native key handler
	const actionsRef = useRef({ handleSave, handleCancel, format, updateText });
	actionsRef.current = { handleSave, handleCancel, format, updateText };

	// Native DOM keydown listener — prevents Glide from intercepting keys
	useEffect(() => {
		const el = keyContainerRef.current;
		if (!el) return;
		const handler = (e: KeyboardEvent) => {
			const { handleSave, handleCancel, format, updateText } = actionsRef.current;
			const key = e.key.toLowerCase();

			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				handleCancel();
				return;
			}
			if ((key === 'enter' || key === 's') && (e.metaKey || e.ctrlKey)) {
				e.preventDefault();
				e.stopPropagation();
				handleSave();
				return;
			}
			if ((key === 'f' || e.code === 'KeyF') && e.shiftKey && e.altKey && !e.metaKey && !e.ctrlKey) {
				e.preventDefault();
				e.stopPropagation();
				format(2);
			}
			const ta = textareaRef.current;
			if (key === 'tab' && !e.shiftKey && ta && e.target === ta) {
				e.preventDefault();
				e.stopPropagation();
				ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
				updateText(ta.value);
			}
		};
		el.addEventListener('keydown', handler);
		return () => el.removeEventListener('keydown', handler);
	}, []);

	// Memoize highlighted HTML
	const highlighted = useMemo(() => highlightJson(text), [text]);


	return (
		<EditorFocusTrap onEscape={handleCancel} className={`bg-popover ${OVERLAY.lg} rounded-lg border p-2.5 shadow-lg`}>
			<div ref={keyContainerRef} className='flex flex-col gap-2'>
				<EditorHeader title={title} className='px-1'>
					<div className='flex shrink-0 items-center gap-1'>
						<Button type='button' variant='ghost' size='xs' disabled={!canFormat} onClick={() => format(2)} title='Format (Shift+Alt+F)'>
							Format
						</Button>
						<Button type='button' variant='ghost' size='xs' disabled={!canFormat} onClick={() => format(0)}>
							Minify
						</Button>
					</div>
				</EditorHeader>
				{/* Editor area — grid overlay technique for matched sizing */}
				<div
					className='bg-muted/40 grid cursor-text overflow-hidden rounded-md border border-border/40'
					style={{ height: 300 }}
					onClick={() => textareaRef.current?.focus()}
				>
					{/* Both layers occupy the same grid cell */}
					<pre
						ref={preRef}
						className='json-highlight pointer-events-none col-start-1 row-start-1 m-0 overflow-hidden whitespace-pre-wrap break-words bg-transparent p-3 font-mono text-sm leading-relaxed [word-break:break-all]'
						aria-hidden='true'
						dangerouslySetInnerHTML={{ __html: highlighted + '\n' }}
					/>
					<textarea
						ref={textareaRef}
						value={text}
						onChange={(event) => updateText(event.target.value)}
						onScroll={handleScroll}
						spellCheck={false}
						className='col-start-1 row-start-1 m-0 resize-none overflow-auto whitespace-pre-wrap break-words bg-transparent p-3 font-mono text-sm leading-relaxed text-transparent outline-none [word-break:break-all]'
						style={{ caretColor: 'var(--color-foreground)' }}
						autoFocus
					/>
				</div>

				<EditorFooter
					className='px-1'
					onSave={handleSave}
					saveShortcut={`${modifierKeyLabel()} Enter`}
					saveBlockedReason={error}
					status={error ? <span role='alert' title={error} className='text-destructive'>{error}</span> : null}
					clear={editorClear(nullable, () => onFinished(null))}
				/>

				{/* Syntax highlighting styles — uses CSS variables for theme compatibility */}
				<style>{JSON_HIGHLIGHT_STYLES}</style>
			</div>
		</EditorFocusTrap>
	);
}
