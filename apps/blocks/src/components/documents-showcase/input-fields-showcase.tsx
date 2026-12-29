'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UIDocument, type UINode } from 'blocks-schema';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

function node(
	spec: Omit<UINode, 'props' | 'children'> & Partial<Pick<UINode, 'props' | 'children'>>,
): UINode {
	return {
		props: {},
		children: [],
		...spec,
	};
}

interface ShowcaseCardSpec {
	title: string;
	category: 'Asset & swap' | 'Quick submit & slider' | 'Input appearances';
	document: UIDocument;
}

const SHOWCASE_CARDS: ShowcaseCardSpec[] = [
	{
		title: 'Token amount & slippage',
		category: 'Asset & swap',
		document: createDocument(
			node({
				type: 'Section',
				key: 'token-section',
				children: [
					node({
						type: 'TokenAmountField',
						key: 'deposit',
						props: {
							name: 'deposit',
							label: 'Deposit amount',
							placeholder: '0.00',
							showBalance: true,
							showMax: true,
							showEstimate: true,
							showSlippage: true,
						},
					}),
				],
			}),
			{ id: 'token-amount-demo' },
		),
	},
	{
		title: 'Swap pair (FROM / TO)',
		category: 'Asset & swap',
		document: createDocument(
			node({
				type: 'Section',
				key: 'swap-section',
				children: [
					node({
						type: 'SwapPairField',
						key: 'swap',
						props: {
							name: 'swap',
							label: 'Swap assets',
							placeholder: '0.00',
							showBalance: true,
							showMax: true,
							showRate: true,
							showSlippage: true,
						},
					}),
				],
			}),
			{ id: 'swap-pair-demo' },
		),
	},
	{
		title: 'Inline submit (comment & expandable)',
		category: 'Quick submit & slider',
		document: createDocument(
			node({
				type: 'Section',
				key: 'inline-section',
				children: [
					node({
						type: 'InlineSubmitField',
						key: 'comment',
						props: {
							name: 'comment',
							label: 'Comment below',
							placeholder: 'Write a quick reply…',
							maxLength: 100,
							showCount: true,
							clearOnSubmit: true,
						},
						actions: {
							submit: { type: 'handler', handler: 'submitComment' },
						},
					}),
					node({
						type: 'InlineSubmitField',
						key: 'prompt',
						props: {
							name: 'prompt',
							label: 'Expandable prompt',
							placeholder: 'Ask anything (Shift+Enter for newline)…',
							maxLength: 240,
							showCount: true,
							expandable: true,
							appearance: 'filled',
						},
						actions: {
							submit: { type: 'handler', handler: 'submitComment' },
						},
					}),
				],
			}),
			{ id: 'inline-submit-demo' },
		),
	},
	{
		title: 'Slider input (bottom-edge track)',
		category: 'Quick submit & slider',
		document: createDocument(
			node({
				type: 'Section',
				key: 'slider-section',
				children: [
					node({
						type: 'SliderInputField',
						key: 'creditLimit',
						props: {
							name: 'creditLimit',
							label: 'Budget allocation',
							insetLabel: 'Target amount',
							placeholder: '50,000',
							min: 50000,
							max: 3000000,
							step: 10000,
							prefix: '$',
							description: 'Drag the bottom slider or enter an exact amount.',
						},
					}),
				],
			}),
			{ id: 'slider-input-demo' },
		),
	},
	{
		title: 'Outline & filled appearances',
		category: 'Input appearances',
		document: createDocument(
			node({
				type: 'Section',
				key: 'outline-filled-section',
				children: [
					node({
						type: 'Input',
						key: 'outlineInput',
						props: {
							name: 'outlineInput',
							label: 'Outline (default)',
							placeholder: 'Enter workspace name',
							appearance: 'outline',
							clearable: true,
							showCount: true,
							constraints: { maxLength: 60 },
						},
					}),
					node({
						type: 'Input',
						key: 'filledInput',
						props: {
							name: 'filledInput',
							label: 'Filled input',
							placeholder: 'Enter email address',
							inputType: 'email',
							appearance: 'filled',
							clearable: true,
						},
					}),
					node({
						type: 'Select',
						key: 'filledSelect',
						props: {
							name: 'filledSelect',
							label: 'Filled select',
							placeholder: 'Choose a plan',
							appearance: 'filled',
							options: ['Starter', 'Team', 'Enterprise'],
						},
					}),
				],
			}),
			{ id: 'outline-filled-demo' },
		),
	},
	{
		title: 'Underline, floating-label & inline-label',
		category: 'Input appearances',
		document: createDocument(
			node({
				type: 'Section',
				key: 'other-appearances-section',
				children: [
					node({
						type: 'Input',
						key: 'floatingInput',
						props: {
							name: 'floatingInput',
							label: 'Label over border',
							placeholder: 'Type a handle',
							appearance: 'floating-label',
							clearable: true,
							showCount: true,
							constraints: { maxLength: 100 },
						},
					}),
					node({
						type: 'Input',
						key: 'underlineInput',
						props: {
							name: 'underlineInput',
							label: 'Underline stroke',
							placeholder: 'Type a project key',
							appearance: 'underline',
						},
					}),
					node({
						type: 'NumberInput',
						key: 'inlineNumber',
						props: {
							name: 'inlineNumber',
							label: 'Seats',
							placeholder: 'Number of seats',
							appearance: 'inline-label',
						},
					}),
					node({
						type: 'Textarea',
						key: 'floatingTextarea',
						props: {
							name: 'floatingTextarea',
							label: 'Notes',
							placeholder: 'Add optional details…',
							appearance: 'floating-label',
							showCount: true,
							constraints: { maxLength: 200 },
						},
					}),
				],
			}),
			{ id: 'other-appearances-demo' },
		),
	},
];

const CATEGORIES: readonly ShowcaseCardSpec['category'][] = [
	'Asset & swap',
	'Quick submit & slider',
	'Input appearances',
];

export function InputFieldsShowcase() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const [lastSubmitted, setLastSubmitted] = useState<string | null>(null);

	useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === 'dark';

	return (
		<main className="min-h-screen bg-background px-6 py-8 text-foreground">
			<div className="mx-auto flex max-w-6xl flex-col gap-8">
				<header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
					<div>
						<p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
							Constructive Blocks
						</p>
						<h1 className="mt-1 text-2xl font-semibold tracking-tight">
							Token, swap, inline submit &amp; input appearances
						</h1>
						<p className="mt-1 text-sm text-muted-foreground">
							Zero-dependency monochrome fields and input appearance variants rendered from{' '}
							<code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">blocks-schema</code> documents.
						</p>
					</div>
					<div className="flex items-center gap-3">
						{lastSubmitted && (
							<span
								data-testid="last-submitted"
								className="rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground"
							>
								Sent: {lastSubmitted}
							</span>
						)}
						<button
							type="button"
							aria-label="Toggle theme"
							onClick={() => setTheme(isDark ? 'light' : 'dark')}
							className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-accent"
						>
							{isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
							<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
						</button>
					</div>
				</header>

				{CATEGORIES.map((category) => (
					<section key={category} className="flex flex-col gap-4">
						<h2 className="text-sm font-semibold tracking-tight text-foreground">{category}</h2>
						<div className="grid grid-cols-1 gap-5 md:grid-cols-2">
							{SHOWCASE_CARDS.filter((card) => card.category === category).map((card) => (
								<div
									key={card.title}
									className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xs"
								>
									<h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
										{card.title}
									</h3>
									<DocumentRenderer
										document={card.document}
										registry={defaultBlockRegistry}
										onAction={(action, trigger) => {
											if (trigger === 'submit' && action.type === 'handler') {
												setLastSubmitted(action.handler ?? 'submit');
											}
										}}
									/>
								</div>
							))}
						</div>
					</section>
				))}
			</div>
		</main>
	);
}
