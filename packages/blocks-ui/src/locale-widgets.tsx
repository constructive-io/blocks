'use client';

/**
 * Translation nodes → `@constructive-io/ui` controls. `TranslationsField` wraps
 * whichever field node it is given as a child and binds that field to the text
 * of the active language.
 */

import {
	FormLocaleProvider,
	useFormLocale,
	type LocaleInput,
} from '@constructive-io/ui/form-locale';
import { LocaleSwitcher } from '@constructive-io/ui/locale-switcher';
import {
	TranslationsField,
	translationsFromRows,
	translationsToRows,
	type TranslationControl,
	type TranslationRow,
	type TranslationsValue,
} from '@constructive-io/ui/translations-field';
import { BlockRenderer, RendererProvider, useRenderer } from 'blocks-renderer';
import type { BlockProps } from 'blocks-renderer';
import type { UINode } from 'blocks-schema';
import { useMemo } from 'react';

import { textValue, useNodeField, WrappedFieldContext } from './field';

function isObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
	return typeof value === 'string' && value !== '' ? value : undefined;
}

function readLocales(value: unknown): LocaleInput[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter(
		(entry) => typeof entry === 'string' || (isObject(entry) && typeof entry.code === 'string'),
	) as LocaleInput[];
}

function readFallbackChain(value: unknown): Record<string, string[]> | undefined {
	if (!isObject(value)) return undefined;
	return Object.fromEntries(
		Object.entries(value).map(([locale, chain]) => [
			locale,
			Array.isArray(chain) ? chain.filter((entry): entry is string => typeof entry === 'string') : [],
		]),
	);
}

function readTranslations(value: unknown): TranslationsValue {
	if (!isObject(value)) return {};
	return Object.fromEntries(
		Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
	);
}

const DEFAULT_CONTROL: UINode = { type: 'Input', key: 'control', props: {}, children: [] };

/** Renders the child field node against form state where its name reads and writes one language's text. */
function TranslatedControl({
	child,
	name,
	disabled,
	readOnly,
	placeholder,
	control,
}: {
	child: UINode;
	name: string;
	disabled: boolean;
	readOnly: boolean;
	placeholder?: string;
	control: TranslationControl;
}) {
	const renderer = useRenderer();
	const resolvedPlaceholder = control.placeholder ?? readString(child.props.placeholder) ?? placeholder;
	const node: UINode = {
		...child,
		props: {
			...child.props,
			name,
			disabled: disabled || Boolean(child.props.disabled),
			readOnly: readOnly || Boolean(child.props.readOnly),
			...(resolvedPlaceholder ? { placeholder: resolvedPlaceholder } : {}),
		},
	};

	return (
		<RendererProvider
			value={{
				...renderer,
				values: { ...renderer.values, [name]: control.value },
				setValue: (field, next) => {
					if (field === name) control.onChange(textValue(next));
					else renderer.setValue(field, next);
				},
			}}
		>
			<WrappedFieldContext.Provider value={control.id ?? null}>
				<BlockRenderer node={node} />
			</WrappedFieldContext.Provider>
		</RendererProvider>
	);
}

export function TranslationsFieldBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const form = useFormLocale();
	const { values, setValue } = useRenderer();
	const locales = useMemo(() => readLocales(props.locales), [props.locales]);
	const defaultLocale = readString(props.defaultLocale);
	const fallbackLocale = readString(props.fallbackLocale);

	if (props.hidden) return null;

	const name = field.name ?? node.key;
	const usesRows = props.storage === 'table';
	const rowsName = readString(props.translationsName) ?? 'translations';
	const rows = Array.isArray(values[rowsName]) ? (values[rowsName] as unknown[]).filter(isObject) : [];
	const description = readString(props.description);
	const binding = {
		column: readString(props.column) ?? name,
		localeKey: readString(props.localeKey),
		defaultLocale: defaultLocale ?? form?.defaultLocale,
	};
	const translations = usesRows
		? translationsFromRows(textValue(field.value), rows, binding)
		: readTranslations(field.value);
	const handleChange = (next: TranslationsValue) => {
		if (!usesRows) {
			field.setValue(Object.keys(next).length > 0 ? next : null);
			return;
		}
		const written = translationsToRows(next, rows as TranslationRow[], binding);
		// A default-language row can differ from the base column; only an edit to that language writes the base.
		const shown = translationsToRows(translations, rows as TranslationRow[], binding);
		if (written.baseValue !== shown.baseValue) field.setValue(written.baseValue);
		if (JSON.stringify(written.rows) !== JSON.stringify(rows)) setValue(rowsName, written.rows);
	};

	return (
		<div className="flex w-full flex-col gap-1.5">
			<TranslationsField
				id={field.id}
				label={typeof props.label === 'string' ? props.label : name}
				required={field.required}
				value={translations}
				onChange={handleChange}
				locales={locales}
				defaultLocale={defaultLocale}
				fallbackLocale={fallbackLocale}
				allowAdd={props.allowAdd !== false && !field.readOnly}
				availableLocales={readLocales(props.availableLocales)}
				disabled={field.disabled}
			>
				{(control) => (
					<TranslatedControl
						child={node.children[0] ?? DEFAULT_CONTROL}
						name={name}
						disabled={field.disabled}
						readOnly={field.readOnly}
						placeholder={field.placeholder}
						control={control}
					/>
				)}
			</TranslationsField>
			{description && <p className="text-sm text-muted-foreground">{description}</p>}
			{field.error && (
				<p role="alert" className="text-sm text-destructive">
					{field.error}
				</p>
			)}
		</div>
	);
}

export function FormLocaleProviderBlock({ props, children }: BlockProps) {
	const locales = useMemo(() => readLocales(props.locales), [props.locales]);
	const fallbackChain = useMemo(() => readFallbackChain(props.fallbackChain), [props.fallbackChain]);

	return (
		<FormLocaleProvider
			locales={locales}
			defaultLocale={readString(props.defaultLocale)}
			fallbackLocale={readString(props.fallbackLocale)}
			fallbackChain={fallbackChain}
		>
			<div className="flex flex-col gap-5">{children}</div>
		</FormLocaleProvider>
	);
}

export function LocaleSwitcherBlock({ props }: BlockProps) {
	if (props.hidden) return null;
	const variant = props.variant === 'dropdown' || props.variant === 'pills' ? props.variant : 'tabs';

	return (
		<LocaleSwitcher
			variant={variant}
			label={readString(props.label)}
			allowAdd={props.allowAdd !== false}
			availableLocales={readLocales(props.availableLocales)}
			disabled={Boolean(props.disabled)}
		/>
	);
}
