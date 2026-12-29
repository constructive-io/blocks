'use client';

import * as React from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from './command';
import { CountryFlagBadge } from './contact-fields/flag-registry';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export interface LocaleOption {
	/** BCP 47 language code, the same value stored in `lang_code` (e.g. `en`, `pt-BR`). */
	code: string;
	/** English display name. */
	label?: string;
	/** The language's own name. */
	nativeLabel?: string;
	/** ISO 3166-1 alpha-2 country whose flag stands for the language. */
	country?: string;
}

export type LocaleInput = string | LocaleOption;

const LOCALE_ROWS: ReadonlyArray<readonly [code: string, label: string, nativeLabel: string, country: string]> = [
	['en', 'English', 'English', 'US'],
	['en-GB', 'English (UK)', 'English (UK)', 'GB'],
	['es', 'Spanish', 'Español', 'ES'],
	['es-MX', 'Spanish (Mexico)', 'Español (México)', 'MX'],
	['fr', 'French', 'Français', 'FR'],
	['fr-CA', 'French (Canada)', 'Français (Canada)', 'CA'],
	['de', 'German', 'Deutsch', 'DE'],
	['it', 'Italian', 'Italiano', 'IT'],
	['pt', 'Portuguese', 'Português', 'PT'],
	['pt-BR', 'Portuguese (Brazil)', 'Português (Brasil)', 'BR'],
	['nl', 'Dutch', 'Nederlands', 'NL'],
	['sv', 'Swedish', 'Svenska', 'SE'],
	['da', 'Danish', 'Dansk', 'DK'],
	['nb', 'Norwegian', 'Norsk bokmål', 'NO'],
	['fi', 'Finnish', 'Suomi', 'FI'],
	['is', 'Icelandic', 'Íslenska', 'IS'],
	['pl', 'Polish', 'Polski', 'PL'],
	['cs', 'Czech', 'Čeština', 'CZ'],
	['sk', 'Slovak', 'Slovenčina', 'SK'],
	['hu', 'Hungarian', 'Magyar', 'HU'],
	['ro', 'Romanian', 'Română', 'RO'],
	['bg', 'Bulgarian', 'Български', 'BG'],
	['el', 'Greek', 'Ελληνικά', 'GR'],
	['tr', 'Turkish', 'Türkçe', 'TR'],
	['uk', 'Ukrainian', 'Українська', 'UA'],
	['ru', 'Russian', 'Русский', 'RU'],
	['ar', 'Arabic', 'العربية', 'SA'],
	['he', 'Hebrew', 'עברית', 'IL'],
	['fa', 'Persian', 'فارسی', 'IR'],
	['ur', 'Urdu', 'اردو', 'PK'],
	['hi', 'Hindi', 'हिन्दी', 'IN'],
	['bn', 'Bengali', 'বাংলা', 'BD'],
	['th', 'Thai', 'ไทย', 'TH'],
	['vi', 'Vietnamese', 'Tiếng Việt', 'VN'],
	['id', 'Indonesian', 'Bahasa Indonesia', 'ID'],
	['ms', 'Malay', 'Bahasa Melayu', 'MY'],
	['fil', 'Filipino', 'Filipino', 'PH'],
	['ja', 'Japanese', '日本語', 'JP'],
	['ko', 'Korean', '한국어', 'KR'],
	['zh', 'Chinese (Simplified)', '简体中文', 'CN'],
	['zh-TW', 'Chinese (Traditional)', '繁體中文', 'TW'],
	['sw', 'Swahili', 'Kiswahili', 'KE'],
];

/** Languages offered by "Add language" when the host does not pass its own list. */
export const COMMON_LOCALES: readonly LocaleOption[] = LOCALE_ROWS.map(([code, label, nativeLabel, country]) => ({
	code,
	label,
	nativeLabel,
	country,
}));

const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'yi', 'dv', 'ckb', 'sd', 'ug']);

/** `lang_code` is `citext`, so codes compare case-insensitively. */
export function sameLocale(a: string, b: string): boolean {
	return a.toLowerCase() === b.toLowerCase();
}

export function localeDirection(code: string): 'ltr' | 'rtl' {
	return RTL_LANGUAGES.has(code.split('-')[0].toLowerCase()) ? 'rtl' : 'ltr';
}

export type ResolvedLocale = LocaleOption & { label: string };

/** English name of any language the runtime knows, for codes outside `COMMON_LOCALES`. */
function languageName(code: string): string | undefined {
	try {
		return new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(code);
	} catch {
		return undefined;
	}
}

export function resolveLocale(input: LocaleInput): ResolvedLocale {
	const option = typeof input === 'string' ? { code: input } : input;
	const known = COMMON_LOCALES.find((entry) => sameLocale(entry.code, option.code));
	const parts = option.code.split('-');
	const region = parts.slice(1).find((part) => /^[a-z]{2}$/i.test(part));
	const base = COMMON_LOCALES.find((entry) => sameLocale(entry.code, parts[0]));
	return {
		...option,
		label: option.label ?? known?.label ?? (base && region ? `${base.label} (${region.toUpperCase()})` : base?.label) ?? languageName(option.code) ?? option.code,
		nativeLabel: option.nativeLabel ?? known?.nativeLabel,
		country: option.country ?? known?.country ?? region?.toUpperCase() ?? base?.country,
	};
}

/** Resolve and de-duplicate locale lists, first occurrence wins. */
export function mergeLocales(...lists: ReadonlyArray<readonly LocaleInput[]>): ResolvedLocale[] {
	const merged: ResolvedLocale[] = [];
	for (const input of lists.flat()) {
		const locale = resolveLocale(input);
		if (locale.code && !merged.some((entry) => sameLocale(entry.code, locale.code))) merged.push(locale);
	}
	return merged;
}

function LocaleFlag({ locale, disabled }: { locale: ResolvedLocale; disabled?: boolean }) {
	if (!locale.country) return null;
	return (
		<span
			aria-hidden="true"
			data-slot="locale-flag"
			data-disabled={disabled ? '' : undefined}
			className="inline-flex shrink-0"
		>
			<CountryFlagBadge code={locale.country} name={locale.label} disabled={disabled} className="h-3 w-[1.125rem]" />
		</span>
	);
}

export interface LocaleProgress {
	filled: number;
	total: number;
}

type LocaleReport = readonly string[];

interface FormLocaleContextValue {
	locale: string;
	/** Bumped by every form-level switch, so fields drop their own override even when the locale is unchanged. */
	revision: number;
	locales: ResolvedLocale[];
	defaultLocale: string;
	fallbackLocale?: string;
	fallbackChain?: Record<string, readonly string[]>;
	setLocale: (locale: string) => void;
	addLocale: (locale: ResolvedLocale) => void;
	report: (fieldId: string, filledLocales: LocaleReport | null) => void;
	progress: (locale: string) => LocaleProgress;
}

const FormLocaleContext = React.createContext<FormLocaleContextValue | null>(null);

export function useFormLocale(): FormLocaleContextValue | null {
	return React.useContext(FormLocaleContext);
}

export interface FormLocaleProviderProps {
	/** Languages being edited (`supported_languages` in `app_settings_i18n`). */
	locales?: readonly LocaleInput[];
	/** Language of the source content (`default_language`). */
	defaultLocale?: string;
	/** Language previewed for empty translations. Defaults to `defaultLocale`. */
	fallbackLocale?: string;
	/** Ordered fallbacks per language (`fallback_chain`), e.g. `{ 'es-MX': ['es', 'en'] }`. */
	fallbackChain?: Record<string, readonly string[]>;
	/** Controlled active language. */
	locale?: string;
	onLocaleChange?: (locale: string) => void;
	/** Called with every language code when a user adds one. */
	onLocalesChange?: (locales: string[]) => void;
	children?: React.ReactNode;
}

/** Shares one active language, language list, and completion count with every `TranslationsField` below it. */
export function FormLocaleProvider({
	locales = [],
	defaultLocale = 'en',
	fallbackLocale,
	fallbackChain,
	locale: localeProp,
	onLocaleChange,
	onLocalesChange,
	children,
}: FormLocaleProviderProps) {
	const [locale, setActive] = useControllableState<string>({
		prop: localeProp,
		defaultProp: defaultLocale,
		onChange: onLocaleChange,
	});
	const [revision, setRevision] = React.useState(0);
	const [added, setAdded] = React.useState<ResolvedLocale[]>([]);
	const [reports, setReports] = React.useState<Record<string, LocaleReport>>({});

	const allLocales = React.useMemo(
		() => mergeLocales([defaultLocale].filter((code) => !locales.some((entry) => sameLocale(resolveLocale(entry).code, code))), locales, added, Object.values(reports).flat()),
		[defaultLocale, locales, added, reports],
	);

	const setLocale = React.useCallback(
		(next: string) => {
			setActive(next);
			setRevision((previous) => previous + 1);
		},
		[setActive],
	);

	const addLocale = React.useCallback(
		(next: ResolvedLocale) => {
			setAdded((previous) => mergeLocales(previous, [next]));
			onLocalesChange?.(mergeLocales(allLocales, [next]).map((entry) => entry.code));
		},
		[allLocales, onLocalesChange],
	);

	const report = React.useCallback((fieldId: string, filled: LocaleReport | null) => {
		setReports((previous) => {
			if (filled) return { ...previous, [fieldId]: filled };
			const next = { ...previous };
			delete next[fieldId];
			return next;
		});
	}, []);

	const progress = React.useCallback(
		(code: string): LocaleProgress => {
			const fields = Object.values(reports);
			return {
				filled: fields.filter((filled) => filled.some((entry) => sameLocale(entry, code))).length,
				total: fields.length,
			};
		},
		[reports],
	);

	const value = React.useMemo<FormLocaleContextValue>(
		() => ({
			locale,
			revision,
			locales: allLocales,
			defaultLocale,
			fallbackLocale,
			fallbackChain,
			setLocale,
			addLocale,
			report,
			progress,
		}),
		[locale, revision, allLocales, defaultLocale, fallbackLocale, fallbackChain, setLocale, addLocale, report, progress],
	);

	return <FormLocaleContext.Provider value={value}>{children}</FormLocaleContext.Provider>;
}

type LocaleStatus = 'filled' | 'partial' | 'missing';

const STATUS_LABEL: Record<LocaleStatus, string> = {
	filled: 'translated',
	partial: 'partly translated',
	missing: 'missing',
};

function progressStatus({ filled, total }: LocaleProgress): LocaleStatus {
	if (filled === 0) return 'missing';
	return filled >= total ? 'filled' : 'partial';
}

function StatusDot({ status, disabled }: { status: LocaleStatus; disabled?: boolean }) {
	return (
		<span
			aria-hidden="true"
			data-slot="locale-status"
			data-status={status}
			className={cn(
				'size-1.5 shrink-0 rounded-full border border-foreground/45',
				!disabled && status === 'filled' && 'border-foreground bg-foreground',
				!disabled && status === 'partial' && 'border-foreground/60 bg-foreground/35',
				disabled && 'border-muted-foreground/45',
				disabled && status === 'filled' && 'border-muted-foreground/65 bg-muted-foreground/65',
				disabled && status === 'partial' && 'border-muted-foreground/50 bg-muted-foreground/35',
			)}
		/>
	);
}

export interface LocaleTabsProps {
	label: string;
	locales: readonly ResolvedLocale[];
	value: string;
	onValueChange: (locale: string) => void;
	getProgress: (locale: string) => LocaleProgress;
	appearance?: 'tabs' | 'pills';
	/** `sm` sits above a field; `md` is the form-level bar. */
	size?: 'sm' | 'md';
	/** Show `filled/total` beside each language. */
	showCounts?: boolean;
	disabled?: boolean;
	className?: string;
}

/** The language toggle strip shared by `TranslationsField` and `LocaleSwitcher`. */
export function LocaleTabs({
	label,
	locales,
	value,
	onValueChange,
	getProgress,
	appearance = 'tabs',
	size = 'sm',
	showCounts = false,
	disabled = false,
	className,
}: LocaleTabsProps) {
	return (
		<div
			role="group"
			aria-label={label}
			data-slot="locale-tabs"
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'flex min-w-0 flex-wrap items-center',
				appearance === 'tabs' ? 'gap-0.5 rounded-lg bg-muted/70 p-0.5' : 'gap-1.5',
				disabled && (appearance === 'tabs' ? 'bg-muted/60 opacity-70 dark:bg-muted/40' : 'opacity-70'),
				className,
			)}
		>
			{locales.map((locale) => {
				const active = sameLocale(locale.code, value);
				const progress = getProgress(locale.code);
				const status = progressStatus(progress);
				return (
					<button
						key={locale.code}
						type="button"
						disabled={disabled}
						lang={locale.code}
						title={locale.label}
						aria-pressed={active}
						aria-label={`${locale.label}, ${showCounts ? `${progress.filled} of ${progress.total} translated` : STATUS_LABEL[status]}`}
						onClick={() => onValueChange(locale.code)}
						className={cn(
							'inline-flex shrink-0 items-center gap-1.5 rounded-md font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed',
							!disabled && 'hover:text-foreground',
							size === 'sm' ? 'h-6 px-1.5 text-[0.6875rem]' : 'h-8 px-2.5 text-xs',
							appearance === 'pills' && cn('rounded-full border border-input', !disabled && 'hover:bg-muted'),
							appearance === 'pills' && disabled && 'bg-muted/50 dark:bg-muted/30',
							active &&
								(disabled
									? appearance === 'pills'
										? 'border-muted-foreground/35 bg-muted text-muted-foreground dark:bg-muted/60'
										: 'bg-background/70 text-muted-foreground shadow-none dark:bg-muted/60'
									: appearance === 'pills'
										? 'border-foreground bg-foreground text-background hover:bg-foreground hover:text-background'
										: 'bg-background text-foreground shadow-xs dark:bg-input'),
						)}
					>
						<LocaleFlag locale={locale} disabled={disabled} />
						<span className="tracking-wide">{locale.code.toUpperCase()}</span>
						{showCounts ? (
							<span className="font-normal tabular-nums opacity-70">
								{progress.filled}/{progress.total}
							</span>
						) : (
							<StatusDot status={status} disabled={disabled} />
						)}
					</button>
				);
			})}
		</div>
	);
}

function LocaleItemContent({ locale }: { locale: ResolvedLocale }) {
	return (
		<>
			<LocaleFlag locale={locale} />
			<span className="min-w-0 flex-1 truncate">
				{locale.label}
				{locale.nativeLabel && locale.nativeLabel !== locale.label && (
					<span lang={locale.code} className="ms-1.5 text-muted-foreground">
						{locale.nativeLabel}
					</span>
				)}
			</span>
			<span className="shrink-0 font-mono text-[0.6875rem] text-muted-foreground">{locale.code}</span>
		</>
	);
}

function canonicalLocale(query: string): string | undefined {
	if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(query)) return undefined;
	try {
		return Intl.getCanonicalLocales(query)[0];
	} catch {
		return undefined;
	}
}

export interface AddLocaleButtonProps {
	/** Languages already present, left out of the list. */
	existing: readonly ResolvedLocale[];
	/** Languages offered. Defaults to `COMMON_LOCALES`, plus any valid code the user types. */
	options?: readonly LocaleInput[];
	onAdd: (locale: ResolvedLocale) => void;
	size?: 'sm' | 'md';
	/** Icon-only trigger. */
	compact?: boolean;
}

export function AddLocaleButton({ existing, options, onAdd, size = 'sm', compact = false }: AddLocaleButtonProps) {
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');
	const isTaken = (code: string) => existing.some((entry) => sameLocale(entry.code, code));
	const needle = query.trim().toLowerCase();
	const available = mergeLocales(options ?? COMMON_LOCALES).filter(
		(locale) =>
			!isTaken(locale.code) &&
			[locale.code, locale.label, locale.nativeLabel ?? ''].some((text) => text.toLowerCase().includes(needle)),
	);
	const typed = options ? undefined : canonicalLocale(query.trim());
	const custom =
		typed && (typed.includes('-') || languageName(typed)) && !isTaken(typed) && !available.some((entry) => sameLocale(entry.code, typed))
			? resolveLocale(typed)
			: undefined;

	const add = (locale: ResolvedLocale) => {
		onAdd(locale);
		setOpen(false);
		setQuery('');
	};

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) setQuery('');
			}}
		>
			<PopoverTrigger
				type="button"
				aria-label="Add language"
				className={cn(
					'inline-flex shrink-0 items-center gap-1 rounded-md font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40',
					size === 'sm' ? 'h-6 px-1.5 text-[0.6875rem]' : 'h-8 px-2.5 text-xs',
				)}
			>
				<Plus aria-hidden="true" className="size-3.5" />
				{!compact && 'Add language'}
			</PopoverTrigger>
			<PopoverContent align={size === 'md' ? 'start' : 'end'} className="w-72 overflow-hidden p-0">
				<Command shouldFilter={false}>
					<CommandInput
						autoFocus
						aria-label="Search languages"
						placeholder="Search languages"
						value={query}
						onValueChange={setQuery}
					/>
					<CommandList className="max-h-64">
						<CommandEmpty>No languages found</CommandEmpty>
						{[...available, ...(custom ? [custom] : [])].map((locale) => (
							<CommandItem key={locale.code} value={locale.code} onSelect={() => add(locale)}>
								<LocaleItemContent locale={locale} />
							</CommandItem>
						))}
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

export interface LocaleDropdownProps {
	label: string;
	locales: readonly ResolvedLocale[];
	value: string;
	onValueChange: (locale: string) => void;
	getProgress: (locale: string) => LocaleProgress;
	disabled?: boolean;
}

export function LocaleDropdown({ label, locales, value, onValueChange, getProgress, disabled = false }: LocaleDropdownProps) {
	const [open, setOpen] = React.useState(false);
	const active = locales.find((locale) => sameLocale(locale.code, value)) ?? resolveLocale(value);

	return (
		<Popover open={open && !disabled} onOpenChange={setOpen}>
			<PopoverTrigger
				type="button"
				disabled={disabled}
				aria-label={`${label}: ${active.label}`}
				className="inline-flex h-8 items-center gap-2 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:bg-muted/65 disabled:text-muted-foreground disabled:opacity-70 disabled:hover:bg-muted/65 dark:bg-input/32 dark:disabled:bg-muted/40 dark:disabled:hover:bg-muted/40"
			>
				<LocaleFlag locale={active} disabled={disabled} />
				{active.label}
				<ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
			</PopoverTrigger>
			<PopoverContent align="start" className="w-64 p-1">
				<div role="group" aria-label={label} className="flex flex-col">
					{locales.map((locale) => {
						const { filled, total } = getProgress(locale.code);
						const selected = sameLocale(locale.code, value);
						return (
							<button
								key={locale.code}
								type="button"
								aria-pressed={selected}
								onClick={() => {
									onValueChange(locale.code);
									setOpen(false);
								}}
								className="flex h-8 items-center gap-2 rounded-md px-2 text-start text-sm outline-none hover:bg-muted focus-visible:bg-muted"
							>
								<LocaleFlag locale={locale} />
								<span className="min-w-0 flex-1 truncate">{locale.label}</span>
								<span className="text-xs tabular-nums text-muted-foreground">
									{filled}/{total}
								</span>
								<Check aria-hidden="true" className={cn('size-3.5', !selected && 'invisible')} />
							</button>
						);
					})}
				</div>
			</PopoverContent>
		</Popover>
	);
}
