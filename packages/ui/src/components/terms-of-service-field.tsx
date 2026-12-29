'use client';

import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Button } from './button';
import { Checkbox } from './checkbox';

export interface TermsOfServiceValue {
	accepted: boolean;
	/** ISO timestamp of the acceptance, or `null` while not accepted. */
	acceptedAt: string | null;
	/** The version that was accepted. */
	version: string | null;
}

/** Reads any stored shape: a bare timestamp, a full value, or some of its parts. */
export function toTermsOfServiceValue(stored: unknown): TermsOfServiceValue {
	const parts: { accepted?: unknown; acceptedAt?: unknown; version?: unknown } =
		typeof stored === 'string' ? { acceptedAt: stored } : stored !== null && typeof stored === 'object' ? stored : {};
	const acceptedAt = typeof parts.acceptedAt === 'string' && parts.acceptedAt ? parts.acceptedAt : null;
	return {
		accepted: typeof parts.accepted === 'boolean' ? parts.accepted : acceptedAt !== null,
		acceptedAt,
		version: typeof parts.version === 'string' ? parts.version : null,
	};
}

/** `Mar 4, 2026, 5:06 AM`, or `null` for text that is not a date. */
export function formatAcceptedAt(acceptedAt: string | null): string | null {
	const date = acceptedAt ? new Date(acceptedAt) : null;
	if (!date || Number.isNaN(date.getTime())) return null;
	return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export interface TermsOfServiceFieldProps {
	id?: string;
	value?: TermsOfServiceValue | null;
	defaultValue?: TermsOfServiceValue | null;
	onChange?: (value: TermsOfServiceValue) => void;
	title?: string;
	description?: React.ReactNode;
	/** The terms themselves. Line breaks in plain text are kept. */
	content?: React.ReactNode;
	checkboxLabel?: React.ReactNode;
	/** The version on offer. It is saved with the acceptance. */
	version?: string;
	/** Locks the checkbox until the terms have been scrolled to the end. */
	requireScrollToBottom?: boolean;
	required?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

/** Terms to read, a checkbox to accept them, and the moment they were accepted. */
export function TermsOfServiceField({
	id,
	value: valueProp,
	defaultValue = null,
	onChange,
	title = 'Terms of Service',
	description,
	content,
	checkboxLabel = `I agree to the ${title}`,
	version,
	requireScrollToBottom = false,
	required,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: TermsOfServiceFieldProps) {
	const [value, setValue] = useControllableState<TermsOfServiceValue | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange: (next) => next && onChange?.(next),
	});
	const region = React.useRef<HTMLDivElement>(null);
	const hintId = React.useId();
	const [expanded, setExpanded] = React.useState(false);
	const [reachedEnd, setReachedEnd] = React.useState(false);

	const hasContent = content !== undefined && content !== null && content !== '';
	const accepted = value?.accepted ?? false;
	const locked = requireScrollToBottom && hasContent && !reachedEnd && !accepted;
	const acceptedAt = accepted ? formatAcceptedAt(value?.acceptedAt ?? null) : null;

	const checkEnd = React.useCallback(() => {
		const element = region.current;
		// A height of 0 means it is not on screen yet, not that it was read.
		if (!element || element.clientHeight === 0) return;
		if (element.scrollHeight - element.clientHeight - element.scrollTop <= 4) setReachedEnd(true);
	}, []);

	// Short terms fit without scrolling, so there is nothing to wait for.
	React.useEffect(() => {
		setReachedEnd(false);
		checkEnd();
		if (!region.current || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(checkEnd);
		observer.observe(region.current);
		return () => observer.disconnect();
	}, [content, checkEnd]);

	return (
		<div
			data-slot="terms-of-service-field"
			className={cn(
				'w-full min-w-0 overflow-hidden rounded-lg border border-input bg-background shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 dark:border-destructive/80',
				disabled && 'opacity-64',
				className,
			)}
		>
			<div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2">
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="text-sm font-medium text-foreground">{title}</span>
					{description && <span className="text-xs text-muted-foreground">{description}</span>}
				</div>
				{version && (
					<span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">
						Version {version}
					</span>
				)}
				{hasContent && (
					<Button type="button" variant="ghost" size="xs" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
						{expanded ? 'Collapse' : 'Expand'}
					</Button>
				)}
			</div>

			{hasContent && (
				<div
					ref={region}
					role="region"
					aria-label={title}
					tabIndex={0}
					onScroll={checkEnd}
					className={cn(
						'overflow-y-auto overscroll-contain border-t border-border/70 bg-muted/30 px-3.5 py-3 text-sm leading-relaxed whitespace-pre-line text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset',
						expanded ? 'max-h-112' : 'max-h-36',
					)}
				>
					{content}
				</div>
			)}

			<div className="flex flex-col gap-1 border-t border-border/70 px-3.5 py-3">
				<label className={cn('flex items-start gap-2.5 text-sm text-foreground', !locked && !disabled && !readOnly && 'cursor-pointer')}>
					<Checkbox
						id={id}
						className="mt-0.5"
						checked={accepted}
						onCheckedChange={(next) =>
							setValue(
								next
									? { accepted: true, acceptedAt: new Date().toISOString(), version: version ?? null }
									: { accepted: false, acceptedAt: null, version: null },
							)
						}
						disabled={disabled || locked}
						readOnly={readOnly}
						required={required}
						aria-invalid={invalid || undefined}
						aria-describedby={locked || acceptedAt ? hintId : undefined}
					/>
					<span className="min-w-0">
						{checkboxLabel}
						{required && (
							<span aria-hidden="true" className="ms-0.5 text-destructive">
								*
							</span>
						)}
					</span>
				</label>
				{(locked || acceptedAt) && (
					<p id={hintId} className="ps-7 text-xs text-muted-foreground tabular-nums">
						{locked ? (
							'Scroll to the end to continue'
						) : (
							// The server's locale and time zone may differ from the reader's.
							<time dateTime={value?.acceptedAt ?? undefined} suppressHydrationWarning>
								Accepted {acceptedAt}
								{value?.version && value.version !== version ? ` (version ${value.version})` : ''}
							</time>
						)}
					</p>
				)}
			</div>
		</div>
	);
}
