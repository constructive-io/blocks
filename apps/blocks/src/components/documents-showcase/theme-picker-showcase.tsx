'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode, UINodeProps } from 'blocks-schema';
import { useState } from 'react';

function node(type: string, key: string, props: UINodeProps = {}, ...children: UINode[]): UINode {
	return { type, key, props, children };
}

const DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'theme-picker-showcase',
	page: node(
		'Page',
		'page',
		{},
		node(
			'Form',
			'form',
			{ submitLabel: 'Save theme' },
			node('ColorThemePickerField', 'theme', {
				name: 'theme',
				label: 'Form theme',
				description:
					'Choose a style preset, then tune colors, surfaces, typography, and header tokens with a live preview.',
			}),
		),
	),
};

export function ThemePickerShowcase() {
	const [values, setValues] = useState<Record<string, unknown>>({});
	const [saved, setSaved] = useState(false);

	return (
		<div
			data-testid="theme-picker-showcase"
			className="mx-auto w-full max-w-6xl rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8"
		>
			<header className="mb-6 space-y-1">
				<h1 className="text-xl font-semibold tracking-tight text-foreground">Live theme picker</h1>
				<p className="text-sm text-muted-foreground">
					Style presets, typography, header controls, and a live interactive form preview stored as canonical semantic tokens.
				</p>
			</header>
			<DocumentRenderer
				document={DOCUMENT}
				registry={defaultBlockRegistry}
				initialValues={{}}
				onChange={(next) => {
					setValues(next);
					setSaved(false);
				}}
				onSubmit={() => setSaved(true)}
			/>
			<p role="status" className="mt-3 text-sm text-muted-foreground empty:hidden">
				{saved ? 'Theme saved' : ''}
			</p>
			<details open className="mt-6 rounded-xl border border-border bg-muted/40 p-4">
				<summary className="cursor-pointer text-sm font-medium text-foreground">Stored semantic tokens</summary>
				<pre data-testid="theme-picker-values" className="mt-3 overflow-x-auto font-mono text-xs text-muted-foreground">
					{JSON.stringify(values, null, 2)}
				</pre>
			</details>
		</div>
	);
}
