'use client';

import { type FileDiffMetadata, parseDiffFromFile, processFile } from '@pierre/diffs';
import { FileDiff } from '@pierre/diffs/react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { CODE_THEMES, DIFF_SURFACE_STYLE, DIFF_UNSAFE_CSS, useColorScheme } from './code-surface-theme';

/** Two versions of a file, or one file's unified diff with its `---`, `+++` and `@@` lines. */
export type DiffViewerSource = { name: string; before: string; after: string } | { name: string; patch: string };

export type DiffViewerProps = {
	source: DiffViewerSource;
	/** Height the diff scrolls within. */
	maxHeight?: number | string;
	className?: string;
};

type Parsed = { fileDiff: FileDiffMetadata } | { error: string } | null;

function parse(name: string, before: string, after: string, patch: string | undefined): Parsed {
	try {
		if (patch === undefined) {
			return before === after
				? null
				: { fileDiff: parseDiffFromFile({ name, contents: before }, { name, contents: after }) };
		}
		if (!patch.trim()) return null;
		const fileDiff = processFile(patch, { throwOnError: true });
		// The caller's name, not the patch's `a/` and `b/` paths, picks the highlighting language.
		return fileDiff?.hunks.length ? { fileDiff: { ...fileDiff, name } } : { error: 'Failed to parse diff' };
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
}

/** A compact, syntax-highlighted unified diff of one file, for a tool call in a transcript. */
export function DiffViewer({ source, maxHeight = 200, className }: DiffViewerProps) {
	const ref = React.useRef<HTMLDivElement>(null);
	const scheme = useColorScheme(ref);
	const patch = 'patch' in source ? source.patch : undefined;
	const before = 'patch' in source ? '' : source.before;
	const after = 'patch' in source ? '' : source.after;
	const parsed = React.useMemo(() => parse(source.name, before, after, patch), [source.name, before, after, patch]);

	return (
		<div ref={ref} data-slot="diff-viewer" className={cn('min-w-0', className)}>
			{parsed === null ? (
				<p className="text-xs text-muted-foreground">No changes</p>
			) : 'error' in parsed ? (
				<p className="text-xs text-destructive [overflow-wrap:anywhere]">{parsed.error}</p>
			) : (
				<div className="overflow-auto rounded-md border border-border" style={{ maxHeight }}>
					<FileDiff
						fileDiff={parsed.fileDiff}
						style={{ ...DIFF_SURFACE_STYLE, width: '100%' }}
						options={{
							diffStyle: 'unified',
							diffIndicators: 'classic',
							hunkSeparators: 'simple',
							disableFileHeader: true,
							theme: CODE_THEMES,
							themeType: scheme,
							unsafeCSS: DIFF_UNSAFE_CSS,
							expandUnchanged: false,
							collapsedContextThreshold: 2,
						}}
					/>
				</div>
			)}
		</div>
	);
}
