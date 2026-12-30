'use client';

import * as React from 'react';
import { Check, LayoutTemplate, Palette, Type } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { ColorPickerField } from '../color-fields/color-picker-field';
import { SegmentedControl } from '../form-fields';
import { Input } from '../input';
import {
	completeFormTheme,
	DEFAULT_FORM_THEME_PRESETS,
	findFormThemePreset,
	FONT_FAMILY_STACKS,
	FORM_THEME_FONT_FAMILIES,
	FORM_THEME_FONT_SCALES,
	FORM_THEME_HEADER_COVER_TONES,
	FORM_THEME_HEADER_LAYOUTS,
	FORM_THEME_HEADING_WEIGHTS,
	FORM_THEME_INPUT_STYLES,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	FORM_THEME_SURFACES,
	isSafeThemeLogoUrl,
	NEUTRAL_PALETTES,
	RADIUS_SIZES,
	resolveButtonColors,
	type FormTheme,
	type FormThemeFontFamily,
	type FormThemePreset,
} from './form-theme';
import { ThemeLivePreview } from './theme-live-preview';

export interface ColorThemePickerFieldProps {
	id?: string;
	/** `null` means no theme was chosen. Missing tokens are allowed. */
	value?: Partial<FormTheme> | null;
	defaultValue?: Partial<FormTheme> | null;
	onChange?: (value: FormTheme) => void;
	presets?: readonly FormThemePreset[];
	/** Shows the Style, Typography, and Header token controls. */
	customizable?: boolean;
	/** Shows the live interactive form preview pane. */
	showPreview?: boolean;
	/** When bound to a subset of columns, restricts editable controls to those tokens so edits are not dropped. */
	boundTokens?: readonly (keyof FormTheme)[];
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

type ThemeTab = 'style' | 'typography' | 'header';

const TABS: ReadonlyArray<{ id: ThemeTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
	{ id: 'style', label: 'Style', icon: Palette },
	{ id: 'typography', label: 'Typography', icon: Type },
	{ id: 'header', label: 'Header', icon: LayoutTemplate },
];

const LABELS: Record<string, string> = {
	light: 'Light',
	dark: 'Dark',
	system: 'System',
	zinc: 'Zinc',
	slate: 'Slate',
	stone: 'Stone',
	none: 'None',
	sm: 'Small',
	md: 'Medium',
	lg: 'Large',
	card: 'Card',
	plain: 'Plain',
	tinted: 'Tinted',
	outlined: 'Outlined',
	elevated: 'Elevated',
	outline: 'Outline',
	filled: 'Filled',
	underline: 'Underline',
	sans: 'Sans',
	serif: 'Serif',
	mono: 'Mono',
	rounded: 'Rounded',
	normal: 'Normal',
	medium: 'Medium',
	semibold: 'Semibold',
	bold: 'Bold',
	left: 'Left',
	center: 'Center',
	banner: 'Banner',
	subtle: 'Subtle',
	primary: 'Primary',
	accent: 'Accent',
};

const SCALE_LABELS: Record<string, string> = {
	sm: 'Compact',
	md: 'Default',
	lg: 'Large',
};

function toOptions(values: readonly string[], labels: Record<string, string> = LABELS) {
	return values.map((value) => ({ value, label: labels[value] ?? value }));
}

/** Miniature visual thumbnail drawn from a preset's semantic tokens. */
function PresetThumbnail({ preset }: { preset: FormThemePreset }) {
	const palettes = NEUTRAL_PALETTES[preset.neutral];
	const light = preset.mode === 'dark' ? palettes.dark : palettes.light;
	const dark = preset.mode === 'light' ? palettes.light : palettes.dark;
	const lightBtn = resolveButtonColors(preset.primary, preset.mode === 'dark');
	const darkBtn = resolveButtonColors(preset.primary, preset.mode !== 'light');
	const radius = RADIUS_SIZES[preset.radius];

	const lightSurface =
		preset.surface === 'tinted' ? light.tinted : preset.surface === 'plain' ? 'transparent' : light.surface;
	const darkSurface =
		preset.surface === 'tinted' ? dark.tinted : preset.surface === 'plain' ? 'transparent' : dark.surface;
	const lightBorder =
		preset.surface === 'plain'
			? 'transparent'
			: preset.surface === 'outlined'
				? light.strongBorder
				: light.border;
	const darkBorder =
		preset.surface === 'plain'
			? 'transparent'
			: preset.surface === 'outlined'
				? dark.strongBorder
				: dark.border;

	const style = {
		'--pt-l-canvas': light.canvas,
		'--pt-d-canvas': dark.canvas,
		'--pt-l-surface': lightSurface,
		'--pt-d-surface': darkSurface,
		'--pt-l-border': lightBorder,
		'--pt-d-border': darkBorder,
		'--pt-l-input': preset.inputStyle === 'filled' ? light.inputBg : 'transparent',
		'--pt-d-input': preset.inputStyle === 'filled' ? dark.inputBg : 'transparent',
		'--pt-l-line': light.strongBorder,
		'--pt-d-line': dark.strongBorder,
		'--pt-l-text': light.muted,
		'--pt-d-text': dark.muted,
		'--pt-l-btn': lightBtn.bg,
		'--pt-d-btn': darkBtn.bg,
		borderRadius: radius,
	} as React.CSSProperties;

	const hasBanner = preset.headerLayout === 'banner' || preset.headerCoverTone === 'primary';
	const bannerBg =
		preset.headerCoverTone === 'primary'
			? preset.primary
			: preset.headerCoverTone === 'accent'
				? preset.accent
				: undefined;

	return (
		<span
			aria-hidden="true"
			style={style}
			className="flex h-20 w-full items-center justify-center overflow-hidden rounded-lg bg-(--pt-l-canvas) p-1.5 dark:bg-(--pt-d-canvas)"
		>
			<span
				style={{ borderRadius: radius }}
				className={cn(
					'flex h-full w-full flex-col justify-between overflow-hidden border border-(--pt-l-border) bg-(--pt-l-surface) dark:border-(--pt-d-border) dark:bg-(--pt-d-surface)',
					preset.surface === 'elevated' && 'shadow-md',
					preset.surface === 'outlined' && 'border-[1.5px]',
				)}
			>
				{hasBanner ? (
					<span
						style={bannerBg ? { background: bannerBg } : undefined}
						className={cn(
							'flex h-4 w-full items-center justify-between px-2',
							!bannerBg && 'bg-(--pt-l-input) dark:bg-(--pt-d-input)',
						)}
					>
						<span className="h-1 w-8 rounded-full bg-white/80" />
						<span className="size-1.5 rounded-full" style={{ background: preset.accent }} />
					</span>
				) : (
					<span
						className={cn(
							'flex items-center px-2 pt-2',
							preset.headerLayout === 'center' ? 'justify-center gap-1.5' : 'justify-between',
						)}
					>
						<span className="h-1.5 w-9 rounded-full bg-(--pt-l-text) dark:bg-(--pt-d-text)" />
						<span className="size-2 rounded-full" style={{ background: preset.accent }} />
					</span>
				)}
				<span className="flex flex-col gap-1.5 px-2 pb-2">
					<span
						style={{
							borderRadius: preset.inputStyle === 'underline' ? '0px' : `calc(${radius} * 0.5)`,
						}}
						className={cn(
							'h-3.5 w-full bg-(--pt-l-input) dark:bg-(--pt-d-input)',
							preset.inputStyle === 'underline'
								? 'border-b border-(--pt-l-line) dark:border-(--pt-d-line)'
								: preset.inputStyle === 'outline'
									? 'border border-(--pt-l-line) dark:border-(--pt-d-line)'
									: '',
						)}
					/>
					<span
						style={{ borderRadius: `calc(${radius} * 0.5)` }}
						className="h-3.5 w-10 bg-(--pt-l-btn) dark:bg-(--pt-d-btn)"
					/>
				</span>
			</span>
		</span>
	);
}

interface ControlProps {
	label: string;
	htmlFor?: string;
	wide?: boolean;
	children: React.ReactNode;
}

function Control({ label, htmlFor, wide, children }: ControlProps) {
	const labelId = React.useId();
	const labelClass = 'text-xs font-medium text-muted-foreground';
	if (htmlFor) {
		return (
			<div className={cn('flex min-w-0 flex-1 flex-col gap-1.5', wide ? 'basis-full' : 'basis-40')}>
				<label htmlFor={htmlFor} className={labelClass}>
					{label}
				</label>
				{children}
			</div>
		);
	}
	return (
		<div
			role="group"
			aria-labelledby={labelId}
			className={cn('flex min-w-0 flex-1 flex-col gap-1.5', wide ? 'basis-full' : 'basis-40')}
		>
			<span id={labelId} className={labelClass}>
				{label}
			</span>
			{children}
		</div>
	);
}

/** Pick a style preset, then customize colors, surfaces, typography, and header with a live form preview. */
export function ColorThemePickerField({
	id,
	value: valueProp,
	defaultValue = null,
	onChange,
	presets = DEFAULT_FORM_THEME_PRESETS,
	customizable = true,
	showPreview = true,
	boundTokens,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: ColorThemePickerFieldProps) {
	const [value, setValue] = useControllableState<Partial<FormTheme> | null>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange: (next) => next && onChange?.(next as FormTheme),
	});
	const [activeTab, setActiveTab] = React.useState<ThemeTab>('style');
	const [logoDraft, setLogoDraft] = React.useState(value?.headerLogoUrl ?? '');
	const lastEmittedLogoRef = React.useRef<string | undefined>(value?.headerLogoUrl);
	React.useEffect(() => {
		if (value?.headerLogoUrl !== lastEmittedLogoRef.current) {
			lastEmittedLogoRef.current = value?.headerLogoUrl;
			setLogoDraft(value?.headerLogoUrl ?? '');
		}
	}, [value?.headerLogoUrl]);

	const primaryId = React.useId();
	const accentId = React.useId();
	const headerTitleId = React.useId();
	const headerSubtitleId = React.useId();
	const headerLogoId = React.useId();

	const inert = disabled || readOnly;
	const selected = findFormThemePreset(value, presets);
	const base =
		selected ??
		(value?.preset ? presets.find((entry) => entry.id === value.preset) : undefined) ??
		presets[0] ??
		DEFAULT_FORM_THEME_PRESETS[0]!;
	const resolvedPreview = completeFormTheme(value, base);
	const isDefaultPreview = !value || Object.values(value).every((entry) => entry === undefined || entry === null || entry === '');

	const sanitizeHeaderCopy = (source: Partial<FormTheme> | null | undefined) => {
		const copy: Pick<FormTheme, 'headerTitle' | 'headerSubtitle' | 'headerLogoUrl'> = {};
		const title = source?.headerTitle ? source.headerTitle.slice(0, 160) : '';
		const subtitle = source?.headerSubtitle ? source.headerSubtitle.slice(0, 320) : '';
		const logo = source?.headerLogoUrl ? source.headerLogoUrl.trim() : '';
		if (title.trim()) copy.headerTitle = title;
		if (subtitle.trim()) copy.headerSubtitle = subtitle;
		if (logo && isSafeThemeLogoUrl(logo)) copy.headerLogoUrl = logo;
		return copy;
	};

	const emit = (next: FormTheme) => {
		const cleaned: FormTheme = {
			preset: findFormThemePreset(next, presets)?.id ?? null,
			mode: next.mode,
			surface: next.surface,
			inputStyle: next.inputStyle,
			primary: next.primary,
			accent: next.accent,
			neutral: next.neutral,
			radius: next.radius,
			fontFamily: next.fontFamily,
			fontScale: next.fontScale,
			headingWeight: next.headingWeight,
			headerLayout: next.headerLayout,
			headerCoverTone: next.headerCoverTone,
			...sanitizeHeaderCopy(next),
		};
		setValue(cleaned);
	};

	const override = (tokens: Partial<FormTheme>) => {
		const merged = { ...completeFormTheme(value, base), ...tokens };
		emit(merged);
	};

	const selectPreset = (preset: FormThemePreset) => {
		const next: FormTheme = {
			preset: preset.id,
			mode: preset.mode,
			surface: preset.surface,
			inputStyle: preset.inputStyle,
			primary: preset.primary,
			accent: preset.accent,
			neutral: preset.neutral,
			radius: preset.radius,
			fontFamily: preset.fontFamily,
			fontScale: preset.fontScale,
			headingWeight: preset.headingWeight,
			headerLayout: preset.headerLayout,
			headerCoverTone: preset.headerCoverTone,
			...sanitizeHeaderCopy(value),
		};
		setValue(next);
	};

	const focusable = selected ?? presets[0];
	const onPresetKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		if (!step || inert) return;
		const cards = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
		const index = cards.indexOf(event.target as HTMLButtonElement);
		if (index < 0) return;
		event.preventDefault();
		const next = (index + step + cards.length) % cards.length;
		cards[next]?.focus();
		selectPreset(presets[next]!);
	};

	const trimmedLogo = logoDraft.trim();
	const logoInvalid = Boolean(trimmedLogo) && !isSafeThemeLogoUrl(trimmedLogo);
	const headerHidden = (value?.headerLayout ?? resolvedPreview.headerLayout) === 'none';

	const boundSet = boundTokens ? new Set<keyof FormTheme>(boundTokens) : null;
	const canEdit = (token: keyof FormTheme) => !boundSet || boundSet.has(token);
	const hasStyleControls = (['primary', 'accent', 'mode', 'neutral', 'surface', 'inputStyle', 'radius'] as const).some(
		canEdit,
	);
	const hasTypographyControls = (['fontFamily', 'fontScale', 'headingWeight'] as const).some(canEdit);
	const hasHeaderLayoutControls = (['headerLayout', 'headerCoverTone'] as const).some(canEdit);
	const hasHeaderCopyControls = (['headerTitle', 'headerSubtitle', 'headerLogoUrl'] as const).some(canEdit);
	const hasHeaderControls = hasHeaderLayoutControls || hasHeaderCopyControls;
	const visibleTabs = TABS.filter((tab) => {
		if (tab.id === 'style') return true;
		if (tab.id === 'typography') return hasTypographyControls;
		return hasHeaderControls;
	});
	const currentTab = visibleTabs.some((tab) => tab.id === activeTab) ? activeTab : (visibleTabs[0]?.id ?? 'style');

	return (
		<div
			data-slot="color-theme-picker-field"
			className={cn(
				'w-full min-w-0 rounded-xl border border-input bg-background p-3.5 shadow-2xs dark:bg-input/32',
				invalid && 'border-destructive/80 dark:border-destructive/80',
				readOnly && !disabled && 'bg-muted/55 dark:bg-muted/30',
				disabled && 'opacity-64',
				className,
			)}
		>
			<div
				className={cn(
					'grid min-w-0 gap-4',
					showPreview && 'lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start',
				)}
			>
				<div className="flex min-w-0 flex-col gap-4">
					{customizable && visibleTabs.length > 1 && (
						<div
							role="tablist"
							aria-label="Theme sections"
							className="inline-flex w-full rounded-lg border border-border bg-muted/50 p-0.5"
						>
							{visibleTabs.map(({ id: tabId, label, icon: Icon }) => {
								const isActive = currentTab === tabId;
								return (
									<button
										key={tabId}
										type="button"
										role="tab"
										aria-selected={isActive}
										onClick={() => setActiveTab(tabId)}
										className={cn(
											'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
											isActive
												? 'bg-background text-foreground shadow-2xs'
												: 'text-muted-foreground hover:text-foreground',
										)}
									>
										<Icon className="size-3.5 shrink-0" />
										<span>{label}</span>
									</button>
								);
							})}
						</div>
					)}

					{(!customizable || currentTab === 'style') && (
						<div className="flex flex-col gap-4">
							<div
								id={id}
								role="radiogroup"
								aria-label="Theme preset"
								aria-invalid={invalid || undefined}
								onKeyDown={onPresetKeyDown}
								className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2"
							>
								{presets.map((preset) => {
									const active = preset === selected;
									return (
										<button
											key={preset.id}
											type="button"
											role="radio"
											aria-checked={active}
											aria-label={preset.label}
											tabIndex={preset === focusable ? 0 : -1}
											disabled={inert}
											onClick={() => selectPreset(preset)}
											className={cn(
												'flex min-w-0 flex-col gap-1.5 rounded-xl border p-1.5 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed',
												active
													? 'border-foreground bg-accent/60'
													: 'border-border not-disabled:hover:border-foreground/30',
											)}
										>
											<PresetThumbnail preset={preset} />
											<span className="flex h-4 items-center justify-between gap-1.5 px-1 text-xs font-medium text-foreground">
												<span className="truncate">{preset.label}</span>
												{active && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
											</span>
										</button>
									);
								})}
							</div>

							{customizable && hasStyleControls && (
								<div className="flex flex-wrap gap-3 border-t border-border/70 pt-3.5">
									{canEdit('primary') && (
										<Control label="Primary" htmlFor={primaryId}>
											<ColorPickerField
												id={primaryId}
												value={value?.primary ?? ''}
												onChange={(primary) => override({ primary })}
												clearable={false}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('accent') && (
										<Control label="Accent" htmlFor={accentId}>
											<ColorPickerField
												id={accentId}
												value={value?.accent ?? ''}
												onChange={(accent) => override({ accent })}
												clearable={false}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('mode') && (
										<Control label="Mode">
											<SegmentedControl
												value={value?.mode ?? ''}
												onChange={(mode) => override({ mode: mode as FormTheme['mode'] })}
												options={toOptions(FORM_THEME_MODES)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('neutral') && (
										<Control label="Neutral">
											<SegmentedControl
												value={value?.neutral ?? ''}
												onChange={(neutral) => override({ neutral: neutral as FormTheme['neutral'] })}
												options={toOptions(FORM_THEME_NEUTRALS)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('surface') && (
										<Control label="Surface" wide>
											<SegmentedControl
												value={value?.surface ?? ''}
												onChange={(surface) => override({ surface: surface as FormTheme['surface'] })}
												options={toOptions(FORM_THEME_SURFACES)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('inputStyle') && (
										<Control label="Inputs">
											<SegmentedControl
												value={value?.inputStyle ?? ''}
												onChange={(inputStyle) => override({ inputStyle: inputStyle as FormTheme['inputStyle'] })}
												options={toOptions(FORM_THEME_INPUT_STYLES)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('radius') && (
										<Control label="Radius" wide>
											<SegmentedControl
												value={value?.radius ?? ''}
												onChange={(radius) => override({ radius: radius as FormTheme['radius'] })}
												options={toOptions(FORM_THEME_RADII)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
								</div>
							)}
						</div>
					)}

					{customizable && currentTab === 'typography' && hasTypographyControls && (
						<div className="flex flex-col gap-4">
							{canEdit('fontFamily') && (
								<div className="flex flex-col gap-1.5">
									<span className="text-xs font-medium text-muted-foreground">Font family</span>
									<div
										role="radiogroup"
										aria-label="Font family"
										className="grid grid-cols-2 gap-2 sm:grid-cols-4"
									>
										{FORM_THEME_FONT_FAMILIES.map((family) => {
											const active = value?.fontFamily === family;
											return (
												<button
													key={family}
													type="button"
													role="radio"
													aria-checked={active}
													disabled={inert}
													onClick={() => override({ fontFamily: family as FormThemeFontFamily })}
													className={cn(
														'flex flex-col items-start gap-1 rounded-xl border p-2.5 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed',
														active
															? 'border-foreground bg-accent/60'
															: 'border-border not-disabled:hover:border-foreground/30',
													)}
												>
													<span
														style={{ fontFamily: FONT_FAMILY_STACKS[family] }}
														className="text-lg leading-none font-semibold text-foreground"
													>
														Aa
													</span>
													<span className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground">
														<span>{LABELS[family] ?? family}</span>
														{active && <Check aria-hidden="true" className="size-3.5 text-foreground" />}
													</span>
												</button>
											);
										})}
									</div>
								</div>
							)}

							{(canEdit('fontScale') || canEdit('headingWeight')) && (
								<div className="flex flex-wrap gap-3">
									{canEdit('fontScale') && (
										<Control label="Text scale">
											<SegmentedControl
												value={value?.fontScale ?? ''}
												onChange={(fontScale) => override({ fontScale: fontScale as FormTheme['fontScale'] })}
												options={toOptions(FORM_THEME_FONT_SCALES, SCALE_LABELS)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('headingWeight') && (
										<Control label="Heading weight" wide>
											<SegmentedControl
												value={value?.headingWeight ?? ''}
												onChange={(headingWeight) =>
													override({ headingWeight: headingWeight as FormTheme['headingWeight'] })
												}
												options={toOptions(FORM_THEME_HEADING_WEIGHTS)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
								</div>
							)}
						</div>
					)}

					{customizable && currentTab === 'header' && hasHeaderControls && (
						<div className="flex flex-col gap-3.5">
							{hasHeaderLayoutControls && (
								<div className="flex flex-wrap gap-3">
									{canEdit('headerLayout') && (
										<Control label="Header layout" wide>
											<SegmentedControl
												value={value?.headerLayout ?? ''}
												onChange={(headerLayout) =>
													override({ headerLayout: headerLayout as FormTheme['headerLayout'] })
												}
												options={toOptions(FORM_THEME_HEADER_LAYOUTS)}
												disabled={disabled}
												readOnly={readOnly}
											/>
										</Control>
									)}
									{canEdit('headerCoverTone') && (
										<Control label="Cover tone" wide>
											<SegmentedControl
												value={value?.headerCoverTone ?? ''}
												onChange={(headerCoverTone) =>
													override({ headerCoverTone: headerCoverTone as FormTheme['headerCoverTone'] })
												}
												options={toOptions(FORM_THEME_HEADER_COVER_TONES)}
												disabled={disabled || headerHidden}
												readOnly={readOnly}
											/>
										</Control>
									)}
								</div>
							)}

							{hasHeaderCopyControls && (
								<div className="grid gap-3 border-t border-border/70 pt-3.5">
									{canEdit('headerTitle') && (
										<Control label="Header title" htmlFor={headerTitleId} wide>
											<Input
												id={headerTitleId}
												value={value?.headerTitle ?? ''}
												maxLength={160}
												placeholder="Form title"
												disabled={disabled || headerHidden}
												readOnly={readOnly}
												onChange={(event) => override({ headerTitle: event.target.value })}
											/>
										</Control>
									)}
									{canEdit('headerSubtitle') && (
										<Control label="Header subtitle" htmlFor={headerSubtitleId} wide>
											<Input
												id={headerSubtitleId}
												value={value?.headerSubtitle ?? ''}
												maxLength={320}
												placeholder="Short description shown under the title"
												disabled={disabled || headerHidden}
												readOnly={readOnly}
												onChange={(event) => override({ headerSubtitle: event.target.value })}
											/>
										</Control>
									)}
									{canEdit('headerLogoUrl') && (
										<Control label="Logo URL" htmlFor={headerLogoId} wide>
											<Input
												id={headerLogoId}
												type="url"
												value={logoDraft}
												placeholder="https://example.com/logo.svg"
												disabled={disabled || headerHidden}
												readOnly={readOnly}
												aria-invalid={logoInvalid || undefined}
												onChange={(event) => {
													const nextUrl = event.target.value;
													setLogoDraft(nextUrl);
													const trimmed = nextUrl.trim();
													if (!trimmed) {
														lastEmittedLogoRef.current = undefined;
														override({ headerLogoUrl: undefined });
													} else if (isSafeThemeLogoUrl(trimmed)) {
														lastEmittedLogoRef.current = trimmed;
														override({ headerLogoUrl: trimmed });
													} else if (value?.headerLogoUrl) {
														lastEmittedLogoRef.current = undefined;
														override({ headerLogoUrl: undefined });
													}
												}}
											/>
											{logoInvalid && (
												<span className="text-[11px] text-destructive">
													Use an https://, http://, or root-relative / path.
												</span>
											)}
										</Control>
									)}
								</div>
							)}
						</div>
					)}
				</div>

				{showPreview && (
					<ThemeLivePreview
						theme={resolvedPreview}
						presetLabel={selected?.label ?? null}
						isDefaultPreview={isDefaultPreview}
						className="lg:sticky lg:top-4"
					/>
				)}
			</div>
		</div>
	);
}
