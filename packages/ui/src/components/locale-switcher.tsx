'use client';

import * as React from 'react';

import { cn } from '../lib/utils';
import { AddLocaleButton, LocaleDropdown, LocaleTabs, useFormLocale, type LocaleInput } from './form-locale';

export type LocaleSwitcherVariant = 'tabs' | 'dropdown' | 'pills';

export interface LocaleSwitcherProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
	variant?: LocaleSwitcherVariant;
	label?: string;
	/** Show "+ Add language". */
	allowAdd?: boolean;
	/** Languages offered by "+ Add language". */
	availableLocales?: readonly LocaleInput[];
	disabled?: boolean;
}

/** Form-level language bar: switches every `TranslationsField` in the surrounding `FormLocaleProvider`. */
export function LocaleSwitcher({
	variant = 'tabs',
	label = 'Form language',
	allowAdd = true,
	availableLocales,
	disabled = false,
	className,
	...props
}: LocaleSwitcherProps) {
	const form = useFormLocale();
	if (!form) throw new Error('LocaleSwitcher must be used within a FormLocaleProvider');

	const { filled, total } = form.progress(form.locale);
	const shared = {
		label,
		locales: form.locales,
		value: form.locale,
		onValueChange: form.setLocale,
		getProgress: form.progress,
		disabled,
	};

	return (
		<div
			data-slot="locale-switcher"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-wrap items-center gap-x-3 gap-y-2', className)}
			{...props}
		>
			{variant === 'dropdown' ? <LocaleDropdown {...shared} /> : <LocaleTabs {...shared} appearance={variant} size="md" showCounts />}
			{allowAdd && !disabled && (
				<AddLocaleButton
					size="md"
					existing={form.locales}
					options={availableLocales}
					onAdd={(locale) => {
						form.addLocale(locale);
						form.setLocale(locale.code);
					}}
				/>
			)}
			{total > 0 && (
				<span role="status" className="ms-auto text-xs tabular-nums text-muted-foreground">
					{filled}/{total} translated
				</span>
			)}
		</div>
	);
}
