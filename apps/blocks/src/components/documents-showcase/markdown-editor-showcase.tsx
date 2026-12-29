'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { markdownFormRegistry, TipTapMarkdownEditor } from '@constructive-io/forms-markdown';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { useMemo, useState } from 'react';

const INITIAL_COMPACT_LABEL = '**Event date** *(required)*';
const INITIAL_COMPACT_HELP = 'Select a date in `YYYY-MM-DD` format or view [scheduling guidelines](https://constructive.io).';

const INITIAL_FULL_DESCRIPTION = [
	'## Field Description',
	'',
	'Provide clear instructions with **bold**, *italic*, and <u>underlined</u> formatting.',
	'',
	'- Collect accurate dates for kickoff milestones',
	'- Link supporting specs when needed',
	'',
	'- [x] Validate timezone offset',
	'- [ ] Confirm reviewer sign-off',
	'',
	'> Tip: Switch to **Markdown** in the toolbar to inspect or edit raw source.',
	'',
	'| Field | Type | Required |',
	'| --- | --- | --- |',
	'| Event date | Date | Yes |',
	'| Owner | User | No |',
].join('\n');

const REGISTRY_DEMO_DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'markdown-registry-demo',
	page: {
		type: 'Page',
		key: 'page',
		props: { title: 'Opt-in registry composition' },
		children: [
			{
				type: 'Markdown',
				key: 'intro',
				props: {
					content:
						'Composed via `composeRegistry(defaultBlockRegistry, markdownFormRegistry)` — upgrades `MarkdownEditor` and `RichTextEditor` with zero core `@constructive-io/ui` dependencies.',
				},
				children: [],
			},
			{
				type: 'Form',
				key: 'form',
				props: {},
				children: [
					{
						type: 'MarkdownEditor',
						key: 'field_label',
						props: {
							name: 'field_label',
							label: 'Field label',
							description: 'Compact inline preset inside DocumentRenderer.',
							variant: 'compact',
						},
						children: [],
					},
					{
						type: 'RichTextEditor',
						key: 'field_instructions',
						props: {
							name: 'field_instructions',
							label: 'Field instructions',
							description: 'Full WYSIWYG preset with Markdown round-trip.',
							variant: 'full',
							minHeight: 140,
						},
						children: [],
					},
				],
			},
		],
	},
};

const INITIAL_REGISTRY_VALUES: Record<string, unknown> = {
	field_label: 'Confirm **submission details**',
	field_instructions: 'Review the attached checklist before submitting your request.',
};

export function MarkdownEditorShowcase() {
	const [compactLabel, setCompactLabel] = useState(INITIAL_COMPACT_LABEL);
	const [compactHelp, setCompactHelp] = useState(INITIAL_COMPACT_HELP);
	const [fullDescription, setFullDescription] = useState(INITIAL_FULL_DESCRIPTION);
	const [submittedValues, setSubmittedValues] = useState<Record<string, unknown> | null>(null);

	const composedRegistry = useMemo(() => composeRegistry(defaultBlockRegistry, markdownFormRegistry), []);

	return (
		<div className="mx-auto max-w-5xl space-y-8">
			<header className="space-y-1.5 border-b border-border pb-5">
				<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
					@constructive-io/forms-markdown
				</p>
				<h1 className="text-2xl font-semibold tracking-tight text-foreground">
					TipTap Markdown Form Pack
				</h1>
				<p className="text-sm text-muted-foreground">
					Opt-in WYSIWYG Markdown editors with compact inline and full presets, clean Markdown string I/O, and
					one-line blocks-renderer composition.
				</p>
			</header>

			<div className="grid gap-6 lg:grid-cols-2">
				<section className="space-y-4 rounded-xl border border-border bg-card p-5">
					<div>
						<h2 className="text-base font-semibold text-foreground">Compact variant</h2>
						<p className="text-xs text-muted-foreground">
							Inline toolbar (Bold, Italic, Underline, Clear formatting, Link) for labels and help text.
						</p>
					</div>

					<div className="space-y-3">
						<div className="space-y-1.5">
							<label htmlFor="demo-compact-label" className="text-xs font-medium text-foreground">
								Label
							</label>
							<TipTapMarkdownEditor
								id="demo-compact-label"
								variant="compact"
								value={compactLabel}
								onChange={setCompactLabel}
								aria-label="Compact label editor"
							/>
						</div>

						<div className="space-y-1.5">
							<label htmlFor="demo-compact-help" className="text-xs font-medium text-foreground">
								Help text
							</label>
							<TipTapMarkdownEditor
								id="demo-compact-help"
								variant="compact"
								value={compactHelp}
								onChange={setCompactHelp}
								aria-label="Compact help text editor"
							/>
						</div>
					</div>

					<div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
						<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
							Markdown output
						</p>
						<pre
							data-testid="compact-markdown-output"
							className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-foreground"
						>
							{compactLabel}
						</pre>
					</div>
				</section>

				<section className="space-y-4 rounded-xl border border-border bg-card p-5">
					<div>
						<h2 className="text-base font-semibold text-foreground">Full variant</h2>
						<p className="text-xs text-muted-foreground">
							Headings, inline marks, lists, task lists, blockquotes, links, tables, code, undo/redo, and
							Markdown source toggle.
						</p>
					</div>

					<TipTapMarkdownEditor
						id="demo-full-description"
						variant="full"
						value={fullDescription}
						onChange={setFullDescription}
						minHeight={220}
						aria-label="Full description editor"
					/>

					<div className="space-y-1 rounded-lg border border-border bg-muted/30 p-3">
						<p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
							Markdown output
						</p>
						<pre
							data-testid="full-markdown-output"
							className="max-h-36 overflow-auto whitespace-pre-wrap font-mono text-xs text-foreground"
						>
							{fullDescription}
						</pre>
					</div>
				</section>
			</div>

			<section className="space-y-4 rounded-xl border border-border bg-card p-5">
				<DocumentRenderer
					document={REGISTRY_DEMO_DOCUMENT}
					registry={composedRegistry}
					initialValues={INITIAL_REGISTRY_VALUES}
					onSubmit={(values) => setSubmittedValues(values)}
				/>
				{submittedValues && (
					<pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs text-foreground">
						{JSON.stringify(submittedValues, null, 2)}
					</pre>
				)}
			</section>
		</div>
	);
}
