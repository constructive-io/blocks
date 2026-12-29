'use client';

import * as React from 'react';
import { Check, Copy, Link2, RefreshCw } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export interface SlugFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** URL prefix shown before the slug (e.g. "https://app.constructive.io/"). */
	prefix?: string;
	/** Optional source string (e.g. page title) used to auto-generate the slug. */
	source?: string;
	placeholder?: string;
	disabled?: boolean;
}

export function slugify(input: string): string {
	return input
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.replace(/-{2,}/g, '-');
}

function slugifyDraft(input: string): string {
	return input
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+/, '');
}

export function SlugField({
	value,
	defaultValue = '',
	onChange,
	prefix = '',
	source,
	placeholder = 'my-page-slug',
	disabled = false,
	className,
	...props
}: SlugFieldProps) {
	const [slug, setSlug] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [copied, setCopied] = React.useState(false);

	const fullUrl = `${prefix}${slug}`;

	const handleCopy = async () => {
		if (!slug) return;
		try {
			await navigator.clipboard?.writeText(fullUrl);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1500);
		} catch {
			// Clipboard unavailable in restricted contexts
		}
	};

	return (
		<div
			data-slot="slug-field"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<div
				className={cn(
					'flex h-10 w-full items-center overflow-hidden rounded-lg border border-input bg-background shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
					'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				)}
			>
				<span className="flex h-full shrink-0 items-center border-e border-border bg-muted/60 px-3 text-xs font-medium text-muted-foreground select-none">
					{prefix}
				</span>
				<input
					type="text"
					aria-label="URL slug"
					disabled={disabled}
					value={slug}
					placeholder={placeholder}
					onChange={(event) => setSlug(slugifyDraft(event.target.value))}
					onBlur={() => {
						const normalized = slugify(slug);
						if (normalized !== slug) setSlug(normalized);
					}}
					className="h-full min-w-0 flex-1 bg-transparent px-3 font-mono text-sm text-foreground outline-none placeholder:text-subtle-foreground disabled:pointer-events-none"
				/>
				{source !== undefined && (
					<button
						type="button"
						aria-label="Regenerate slug from source"
						title="Regenerate from title"
						disabled={disabled}
						onClick={() => setSlug(slugify(source))}
						className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<RefreshCw className="size-3.5" />
					</button>
				)}
				<button
					type="button"
					aria-label="Copy full URL"
					disabled={disabled || !slug}
					onClick={handleCopy}
					className="me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none"
				>
					{copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
				</button>
			</div>

			<div className="flex items-center gap-1.5 rounded-lg bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground">
				<Link2 aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
				<span className="truncate font-mono text-foreground/80">{fullUrl}</span>
			</div>
		</div>
	);
}
