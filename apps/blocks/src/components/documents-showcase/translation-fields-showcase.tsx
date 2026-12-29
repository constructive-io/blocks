'use client';

import { useEffect, useState } from 'react';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UINode } from 'blocks-schema';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

function node(spec: Omit<UINode, 'props' | 'children'> & Partial<Pick<UINode, 'props' | 'children'>>): UINode {
	return { props: {}, children: [], ...spec };
}

const LOCALES = ['en', 'es', 'fr', 'ja'];

const SYNCED_FORM = createDocument(
	node({
		type: 'FormLocaleProvider',
		key: 'locales',
		props: { locales: LOCALES, defaultLocale: 'en' },
		children: [
			node({ type: 'LocaleSwitcher', key: 'switcher', props: { variant: 'tabs' } }),
			node({
				type: 'TranslationsField',
				key: 'title',
				props: {
					name: 'title',
					label: 'Title',
					required: true,
					defaultValue: { en: 'Spring collection', es: 'Colección de primavera', fr: 'Collection de printemps' },
				},
				children: [node({ type: 'Input', key: 'control', props: { placeholder: 'Product title' } })],
			}),
			node({
				type: 'TranslationsField',
				key: 'description',
				props: {
					name: 'description',
					label: 'Description',
					defaultValue: {
						en: 'Lightweight layers for warmer days, made from organic cotton.',
						es: 'Capas ligeras para días cálidos, hechas de algodón orgánico.',
					},
				},
				children: [node({ type: 'Textarea', key: 'control', props: { placeholder: 'Describe the product' } })],
			}),
			node({
				type: 'TranslationsField',
				key: 'slug',
				props: {
					name: 'slug',
					label: 'Slug',
					defaultValue: { en: 'spring-collection', es: 'coleccion-de-primavera' },
				},
				children: [node({ type: 'SlugField', key: 'control', props: { prefix: '/products/' } })],
			}),
		],
	}),
	{ id: 'translations-synced-form' },
);

const TABLE_FORM = createDocument(
	node({
		type: 'FormLocaleProvider',
		key: 'locales',
		props: { locales: ['en', 'es'], defaultLocale: 'en' },
		children: [
			node({ type: 'LocaleSwitcher', key: 'switcher', props: { variant: 'dropdown' } }),
			node({
				type: 'TranslationsField',
				key: 'name',
				props: { name: 'name', label: 'Name', storage: 'table', translationsName: 'translations' },
			}),
			node({
				type: 'TranslationsField',
				key: 'summary',
				props: { name: 'summary', label: 'Summary', storage: 'table', translationsName: 'translations' },
				children: [node({ type: 'Textarea', key: 'control' })],
			}),
		],
	}),
	{ id: 'translations-table' },
);

const TABLE_VALUES = {
	name: 'Linen shirt',
	summary: 'Breathable and easy to wear.',
	translations: [{ id: 'tr_1', langCode: 'es', name: 'Camisa de lino', summary: null }],
};

const EMPTY_FIELD = createDocument(
	node({
		type: 'TranslationsField',
		key: 'headline',
		props: { name: 'headline', label: 'Headline', placeholder: 'Write a headline' },
	}),
	{ id: 'translations-empty' },
);

function Card({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
	return (
		<section className="flex min-w-0 flex-col gap-4 rounded-xl border border-border/70 bg-card/40 p-5 shadow-xs/5">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
				<span className="font-mono text-[11px] text-muted-foreground">{note}</span>
			</div>
			{children}
		</section>
	);
}

export function TranslationFieldsShowcase() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const [tableValues, setTableValues] = useState<Record<string, unknown>>(TABLE_VALUES);
	const isDark = mounted && resolvedTheme === 'dark';

	useEffect(() => {
		setMounted(true);
		const requested = new URLSearchParams(window.location.search).get('theme');
		if (requested === 'dark' || requested === 'light') setTheme(requested);
	}, [setTheme]);

	return (
		<div className="min-h-dvh bg-background text-foreground">
			<div className="mx-auto max-w-6xl px-6 py-10">
				<header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
					<h1 className="text-xl font-semibold tracking-tight text-foreground">Translation fields</h1>
					<button
						type="button"
						onClick={() => setTheme(isDark ? 'light' : 'dark')}
						className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-3.5 text-sm font-medium text-foreground shadow-xs/5 transition-colors hover:bg-muted dark:bg-input/32"
					>
						{isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
						<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
					</button>
				</header>

				<div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
					<Card title="Product" note="Locale map">
						<DocumentRenderer document={SYNCED_FORM} registry={defaultBlockRegistry} />
					</Card>
					<div className="flex min-w-0 flex-col gap-8">
						<Card title="Catalog item" note="Translations table">
							<DocumentRenderer
								document={TABLE_FORM}
								registry={defaultBlockRegistry}
								initialValues={TABLE_VALUES}
								onChange={setTableValues}
							/>
							<pre
								data-testid="table-values"
								className="overflow-x-auto rounded-lg bg-muted/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground"
							>
								{JSON.stringify(tableValues, null, 2)}
							</pre>
						</Card>
						<Card title="Standalone field" note="Empty, no form provider">
							<DocumentRenderer document={EMPTY_FIELD} registry={defaultBlockRegistry} />
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
