'use client';

import * as React from 'react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import {
	AddLocaleButton,
	LocaleTabs,
	localeDirection,
	mergeLocales,
	resolveLocale,
	sameLocale,
	useFormLocale,
	type LocaleInput,
	type ResolvedLocale,
} from './form-locale';

/** Text per language code, e.g. `{ en: 'Hello', es: 'Hola' }`. */
export type TranslationsValue = Record<string, string>;

/** One row of a `<table>_translations` table. */
export type TranslationRow = Record<string, unknown>;

export interface TranslationRowsBinding {
	/** The translated column on the translations table, e.g. `title`. */
	column: string;
	/** Key holding the language code. `DataI18n` tables use `lang_code`, which GraphQL exposes as `langCode`. */
	localeKey?: string;
	/** Language stored on the base row. */
	defaultLocale?: string;
}

function readKey(value: TranslationsValue, locale: string): string | undefined {
	return Object.keys(value).find((key) => sameLocale(key, locale));
}

function hasText(text: unknown): text is string {
	return typeof text === 'string' && text.trim() !== '';
}

function setTranslation(value: TranslationsValue, locale: string, text: string): TranslationsValue {
	const next = { ...value };
	const key = readKey(next, locale) ?? locale;
	if (text === '') delete next[key];
	else next[key] = text;
	return next;
}

/**
 * Read one column of a base row plus its translation rows as a locale map. A row
 * for the default language overrides the base column, matching `localeStrings`.
 */
export function translationsFromRows(
	baseValue: string | null | undefined,
	rows: readonly TranslationRow[],
	{ column, localeKey = 'langCode', defaultLocale = 'en' }: TranslationRowsBinding,
): TranslationsValue {
	const value: TranslationsValue = baseValue ? { [defaultLocale]: baseValue } : {};
	for (const row of rows) {
		const locale = row[localeKey];
		const text = row[column];
		if (typeof locale === 'string' && typeof text === 'string') value[readKey(value, locale) ?? locale] = text;
	}
	return value;
}

/**
 * Write a locale map back to the base value and translation rows. Rows keep their
 * other columns; a cleared translation becomes `null`, and a row holding nothing
 * but its language code is dropped.
 */
export function translationsToRows(
	value: TranslationsValue,
	rows: readonly TranslationRow[],
	{ column, localeKey = 'langCode', defaultLocale = 'en' }: TranslationRowsBinding,
): { baseValue: string; rows: TranslationRow[] } {
	const pending = { ...value };
	const defaultKey = readKey(pending, defaultLocale);
	const baseValue = defaultKey ? pending[defaultKey] : '';

	const next: TranslationRow[] = [];
	for (const row of rows) {
		const locale = String(row[localeKey] ?? '');
		const key = readKey(pending, locale);
		const text = key ? pending[key] : null;
		if (key) delete pending[key];
		const updated = text === null && row[column] == null ? row : { ...row, [column]: text };
		const hasContent = Object.entries(updated).some(([name, entry]) => name !== localeKey && entry != null);
		if (hasContent) next.push(updated);
	}
	for (const [locale, text] of Object.entries(pending)) {
		if (!sameLocale(locale, defaultLocale)) next.push({ [localeKey]: locale, [column]: text });
	}
	return { baseValue, rows: next };
}

export interface TranslationControl {
	id?: string;
	/** Active language code. */
	locale: string;
	value: string;
	/** Accepts the text itself or a native change event, so it fits every field's `onChange`. */
	onChange: (next: string | { target: { value: string } }) => void;
	/** Fallback text, when the active language is empty and another one can stand in. */
	placeholder?: string;
	disabled?: boolean;
}

type ControlElementProps = Partial<Omit<TranslationControl, 'locale'>>;

export interface TranslationsFieldProps {
	id?: string;
	value?: TranslationsValue;
	defaultValue?: TranslationsValue;
	onChange?: (value: TranslationsValue) => void;
	label?: React.ReactNode;
	required?: boolean;
	/** Languages to edit. Defaults to the surrounding form's; languages already in `value` always show. */
	locales?: readonly LocaleInput[];
	defaultLocale?: string;
	/** Language previewed for empty translations. Defaults to `defaultLocale`. */
	fallbackLocale?: string;
	/** Controlled language for this field alone. */
	locale?: string;
	onLocaleChange?: (locale: string) => void;
	allowAdd?: boolean;
	/** Languages offered by "+ Add language". */
	availableLocales?: readonly LocaleInput[];
	disabled?: boolean;
	className?: string;
	/** A field element taking `value` and `onChange`, or a function given the control props. */
	children: React.ReactElement<ControlElementProps> | ((control: TranslationControl) => React.ReactNode);
}

/** Edits one text per language through any wrapped field, with a language bar above it. */
export function TranslationsField({
	id: idProp,
	value: valueProp,
	defaultValue,
	onChange,
	label,
	required = false,
	locales: localesProp,
	defaultLocale: defaultLocaleProp,
	fallbackLocale: fallbackLocaleProp,
	locale: localeProp,
	onLocaleChange,
	allowAdd = true,
	availableLocales,
	disabled = false,
	className,
	children,
}: TranslationsFieldProps) {
	const generatedId = React.useId();
	const id = idProp ?? generatedId;
	const form = useFormLocale();
	const report = form?.report;
	const [value, setValue] = useControllableState<TranslationsValue>({
		prop: valueProp,
		defaultProp: defaultValue ?? {},
		onChange,
	});
	const [added, setAdded] = React.useState<ResolvedLocale[]>([]);
	const [override, setOverride] = React.useState<{ locale: string; revision: number } | null>(null);

	const defaultLocale = defaultLocaleProp ?? form?.defaultLocale ?? 'en';
	const fallbackLocale = fallbackLocaleProp ?? form?.fallbackLocale ?? defaultLocale;
	const revision = form?.revision ?? 0;
	const listed: readonly LocaleInput[] = localesProp ?? form?.locales ?? [];
	const isListed = listed.some((entry) => sameLocale(resolveLocale(entry).code, defaultLocale));
	const locales = mergeLocales(isListed ? [] : [defaultLocale], listed, added, Object.keys(value));

	const requested =
		localeProp ?? (override && override.revision === revision ? override.locale : (form?.locale ?? defaultLocale));
	const active = locales.find((entry) => sameLocale(entry.code, requested)) ?? resolveLocale(defaultLocale);

	const textFor = (locale: string): string => {
		const key = readKey(value, locale);
		return key ? (value[key] ?? '') : '';
	};
	const text = textFor(active.code);

	const fallbacks = [
		...(form?.fallbackChain?.[active.code] ?? []),
		active.code.split('-')[0],
		fallbackLocale,
		defaultLocale,
	];
	const fallback = hasText(text)
		? undefined
		: fallbacks.find((locale) => !sameLocale(locale, active.code) && hasText(textFor(locale)));

	const filledKey = Object.keys(value)
		.filter((locale) => hasText(value[locale]))
		.sort()
		.join(',');
	React.useEffect(() => {
		if (!report) return;
		report(generatedId, filledKey ? filledKey.split(',') : []);
	}, [report, generatedId, filledKey]);
	React.useEffect(() => () => report?.(generatedId, null), [report, generatedId]);

	const selectLocale = (locale: string) => {
		setOverride({ locale, revision });
		onLocaleChange?.(locale);
	};

	const control: TranslationControl = {
		id,
		locale: active.code,
		value: text,
		onChange: (next) => setValue(setTranslation(value, active.code, typeof next === 'string' ? next : next.target.value)),
		...(fallback ? { placeholder: textFor(fallback) } : {}),
		...(disabled ? { disabled } : {}),
	};

	let field: React.ReactNode;
	if (typeof children === 'function') {
		field = children(control);
	} else {
		const { locale: _locale, ...controlProps } = control;
		field = React.cloneElement(children, controlProps);
	}

	return (
		<div
			data-slot="translations-field"
			data-locale={active.code}
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full min-w-0 flex-col gap-1.5', className)}
		>
			<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
				{label != null && (
					<label htmlFor={id} className={cn('text-sm font-medium', disabled ? 'text-muted-foreground' : 'text-foreground')}>
						{label}
						{required && (
							<span className="ms-1 text-destructive" aria-hidden="true">
								*
							</span>
						)}
					</label>
				)}
				<div className="flex min-w-0 items-center gap-1">
					<LocaleTabs
						label={typeof label === 'string' ? `${label} language` : 'Field language'}
						locales={locales}
						value={active.code}
						onValueChange={selectLocale}
						getProgress={(locale) => ({ filled: hasText(textFor(locale)) ? 1 : 0, total: 1 })}
						disabled={disabled}
					/>
					{allowAdd && !disabled && (
						<AddLocaleButton
							compact={form !== null}
							existing={locales}
							options={availableLocales}
							onAdd={(locale) => {
								if (form && !localesProp) form.addLocale(locale);
								else setAdded((previous) => [...previous, locale]);
								selectLocale(locale.code);
							}}
						/>
					)}
				</div>
			</div>
			{/* Remounted per language so undo history and editor drafts never cross languages. */}
			<div key={active.code} lang={active.code} dir={localeDirection(active.code)}>
				{field}
			</div>
			{fallback && (
				<p className="text-xs text-muted-foreground">
					No {active.label} text yet. Showing {resolveLocale(fallback).label}.
				</p>
			)}
		</div>
	);
}
