'use client';

import * as React from 'react';
import { Check, Layers } from 'lucide-react';

import { cn } from '../../lib/utils';
import {
	FONT_FAMILY_STACKS,
	FONT_SCALE_TOKENS,
	HEADING_WEIGHT_VALUES,
	isSafeThemeLogoUrl,
	NEUTRAL_PALETTES,
	RADIUS_SIZES,
	resolveButtonColors,
	resolveContrastInk,
	type FormTheme,
	type NeutralPalette,
} from './form-theme';

export interface ThemeLivePreviewProps {
	theme: FormTheme;
	presetLabel?: string | null;
	/** True when no theme has been chosen yet and the preview shows the default baseline. */
	isDefaultPreview?: boolean;
	className?: string;
}

const PREVIEW_PRIORITIES = ['Standard', 'Priority', 'Urgent'] as const;

function surfaceColors(theme: FormTheme, palette: NeutralPalette, darkSurface: boolean) {
	const btn = resolveButtonColors(theme.primary, darkSurface);
	const accentInk = resolveContrastInk(theme.accent);

	let cardBg = palette.surface;
	let cardBorder = palette.border;
	let cardShadow = 'none';

	switch (theme.surface) {
		case 'plain':
			cardBg = 'transparent';
			cardBorder = 'transparent';
			break;
		case 'tinted':
			cardBg = palette.tinted;
			cardBorder = palette.border;
			break;
		case 'outlined':
			cardBg = palette.surface;
			cardBorder = palette.strongBorder;
			break;
		case 'elevated':
			cardBg = palette.surface;
			cardBorder = palette.border;
			cardShadow = darkSurface
				? '0 12px 28px -8px rgba(0, 0, 0, 0.55), 0 2px 8px -2px rgba(0, 0, 0, 0.35)'
				: '0 12px 28px -8px rgba(15, 23, 42, 0.14), 0 2px 8px -2px rgba(15, 23, 42, 0.06)';
			break;
		case 'card':
		default:
			cardBg = palette.surface;
			cardBorder = palette.border;
			cardShadow = darkSurface ? '0 1px 2px rgba(0, 0, 0, 0.3)' : '0 1px 2px rgba(15, 23, 42, 0.05)';
			break;
	}

	let coverBg = 'transparent';
	let coverHeading = palette.heading;
	let coverSubtitle = palette.muted;
	if (theme.headerCoverTone === 'subtle') {
		coverBg = palette.tinted;
	} else if (theme.headerCoverTone === 'primary') {
		coverBg = btn.bg;
		coverHeading = btn.fg;
		coverSubtitle = btn.fg === '#FFFFFF' ? 'rgba(255,255,255,0.82)' : 'rgba(9,9,11,0.72)';
	} else if (theme.headerCoverTone === 'accent') {
		coverBg = theme.accent;
		coverHeading = accentInk;
		coverSubtitle = accentInk === '#FFFFFF' ? 'rgba(255,255,255,0.84)' : 'rgba(9,9,11,0.72)';
	} else if (theme.headerLayout === 'banner') {
		coverBg = palette.tinted;
	}

	return {
		canvas: theme.surface === 'plain' ? palette.surface : palette.canvas,
		cardBg,
		cardBorder,
		cardShadow,
		inputBg: theme.inputStyle === 'filled' ? palette.inputBg : 'transparent',
		inputBorder: theme.inputStyle === 'filled' ? 'transparent' : palette.strongBorder,
		heading: palette.heading,
		text: palette.text,
		muted: palette.muted,
		divider: palette.border,
		btnBg: btn.bg,
		btnFg: btn.fg,
		accent: theme.accent,
		accentInk,
		coverBg,
		coverHeading,
		coverSubtitle,
	};
}

/** Interactive form preview rendered purely from canonical `FormTheme` tokens. */
export function ThemeLivePreview({
	theme,
	presetLabel,
	isDefaultPreview = false,
	className,
}: ThemeLivePreviewProps) {
	const [selectedPriority, setSelectedPriority] = React.useState<(typeof PREVIEW_PRIORITIES)[number]>('Priority');
	const [subscribed, setSubscribed] = React.useState(true);
	const [logoBroken, setLogoBroken] = React.useState(false);

	const safeLogoUrl = theme.headerLogoUrl && isSafeThemeLogoUrl(theme.headerLogoUrl) ? theme.headerLogoUrl.trim() : null;
	React.useEffect(() => {
		setLogoBroken(false);
	}, [safeLogoUrl]);

	const palettes = NEUTRAL_PALETTES[theme.neutral];
	const lightSide = surfaceColors(
		theme,
		theme.mode === 'dark' ? palettes.dark : palettes.light,
		theme.mode === 'dark',
	);
	const darkSide = surfaceColors(
		theme,
		theme.mode === 'light' ? palettes.light : palettes.dark,
		theme.mode !== 'light',
	);

	const radius = RADIUS_SIZES[theme.radius];
	const controlRadius = theme.inputStyle === 'underline' ? '0px' : `calc(${radius} * 0.75)`;
	const fontFamily = FONT_FAMILY_STACKS[theme.fontFamily];
	const scale = FONT_SCALE_TOKENS[theme.fontScale];
	const headingWeight = HEADING_WEIGHT_VALUES[theme.headingWeight];

	const cssVars = {
		'--tp-l-canvas': lightSide.canvas,
		'--tp-d-canvas': darkSide.canvas,
		'--tp-l-card-bg': lightSide.cardBg,
		'--tp-d-card-bg': darkSide.cardBg,
		'--tp-l-card-border': lightSide.cardBorder,
		'--tp-d-card-border': darkSide.cardBorder,
		'--tp-l-card-shadow': lightSide.cardShadow,
		'--tp-d-card-shadow': darkSide.cardShadow,
		'--tp-l-input-bg': lightSide.inputBg,
		'--tp-d-input-bg': darkSide.inputBg,
		'--tp-l-input-border': lightSide.inputBorder,
		'--tp-d-input-border': darkSide.inputBorder,
		'--tp-l-heading': lightSide.heading,
		'--tp-d-heading': darkSide.heading,
		'--tp-l-text': lightSide.text,
		'--tp-d-text': darkSide.text,
		'--tp-l-muted': lightSide.muted,
		'--tp-d-muted': darkSide.muted,
		'--tp-l-divider': lightSide.divider,
		'--tp-d-divider': darkSide.divider,
		'--tp-l-btn-bg': lightSide.btnBg,
		'--tp-d-btn-bg': darkSide.btnBg,
		'--tp-l-btn-fg': lightSide.btnFg,
		'--tp-d-btn-fg': darkSide.btnFg,
		'--tp-l-cover-bg': lightSide.coverBg,
		'--tp-d-cover-bg': darkSide.coverBg,
		'--tp-l-cover-heading': lightSide.coverHeading,
		'--tp-d-cover-heading': darkSide.coverHeading,
		'--tp-l-cover-subtitle': lightSide.coverSubtitle,
		'--tp-d-cover-subtitle': darkSide.coverSubtitle,
		fontFamily,
	} as React.CSSProperties;

	const inputClass = cn(
		'w-full bg-(--tp-l-input-bg) text-(--tp-l-text) placeholder:text-(--tp-l-muted)/70 outline-none transition-colors dark:bg-(--tp-d-input-bg) dark:text-(--tp-d-text) dark:placeholder:text-(--tp-d-muted)/70',
		theme.inputStyle === 'underline'
			? 'border-0 border-b border-(--tp-l-input-border) px-0.5 py-1.5 dark:border-(--tp-d-input-border)'
			: theme.inputStyle === 'filled'
				? 'border border-transparent px-2.5 py-1.5'
				: 'border border-(--tp-l-input-border) px-2.5 py-1.5 dark:border-(--tp-d-input-border)',
	);

	const showHeader = theme.headerLayout !== 'none';
	const centered = theme.headerLayout === 'center';
	const isBanner = theme.headerLayout === 'banner' || theme.headerCoverTone !== 'none';
	const displayTitle = theme.headerTitle || 'Workspace Intake';
	const displaySubtitle =
		theme.headerSubtitle || 'Preview how your theme tokens style headings, inputs, and actions.';
	const badgeText = isDefaultPreview ? 'Default preview' : presetLabel ?? 'Custom';
	const modeText = theme.mode === 'system' ? 'System' : theme.mode === 'dark' ? 'Dark' : 'Light';

	return (
		<div
			data-slot="theme-live-preview"
			data-mode={theme.mode}
			data-surface={theme.surface}
			data-input-style={theme.inputStyle}
			data-font-family={theme.fontFamily}
			data-font-scale={theme.fontScale}
			data-header-layout={theme.headerLayout}
			className={cn(
				'flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-muted/30',
				className,
			)}
		>
			<div className="flex items-center justify-between gap-2 border-b border-border/80 bg-background/80 px-3 py-2 text-xs">
				<span className="font-medium text-foreground">Live preview</span>
				<div className="flex items-center gap-1.5">
					<span className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
						{badgeText}
					</span>
					<span className="rounded-md border border-border/70 px-1.5 py-0.5 text-[11px] text-muted-foreground">
						{modeText}
					</span>
				</div>
			</div>

			<div
				style={cssVars}
				className="flex flex-1 items-center justify-center bg-(--tp-l-canvas) p-4 transition-colors sm:p-5 dark:bg-(--tp-d-canvas)"
			>
				<div
					style={{
						borderRadius: radius,
						boxShadow: 'var(--tp-l-card-shadow)',
					}}
					className={cn(
						'w-full max-w-md overflow-hidden border border-(--tp-l-card-border) bg-(--tp-l-card-bg) transition-all dark:border-(--tp-d-card-border) dark:bg-(--tp-d-card-bg) dark:[box-shadow:var(--tp-d-card-shadow)]',
						theme.surface === 'outlined' && 'border-[1.5px]',
					)}
				>
					{showHeader && (
						<div
							className={cn(
								'flex flex-col gap-1.5 transition-colors',
								isBanner
									? 'bg-(--tp-l-cover-bg) px-4 py-3.5 dark:bg-(--tp-d-cover-bg)'
									: 'px-4 pt-4 pb-1',
								centered && 'items-center text-center',
							)}
						>
							{safeLogoUrl && !logoBroken ? (
								<img
									src={safeLogoUrl}
									alt=""
									onError={() => setLogoBroken(true)}
									className="mb-0.5 h-6 w-auto max-w-28 object-contain"
								/>
							) : (
								<span
									aria-hidden="true"
									style={{
										borderRadius: `calc(${radius} * 0.65)`,
										background: theme.headerCoverTone === 'primary' || theme.headerCoverTone === 'accent'
											? 'rgba(255,255,255,0.18)'
											: theme.accent,
										color: theme.headerCoverTone === 'primary' || theme.headerCoverTone === 'accent'
											? 'currentColor'
											: lightSide.accentInk,
									}}
									className="mb-0.5 inline-flex size-6 items-center justify-center"
								>
									<Layers className="size-3.5" />
								</span>
							)}
							<h3
								style={{ fontSize: scale.heading, fontWeight: headingWeight }}
								className={cn(
									'leading-tight tracking-tight',
									isBanner
										? 'text-(--tp-l-cover-heading) dark:text-(--tp-d-cover-heading)'
										: 'text-(--tp-l-heading) dark:text-(--tp-d-heading)',
								)}
							>
								{displayTitle}
							</h3>
							<p
								style={{ fontSize: scale.subtitle }}
								className={cn(
									'leading-snug',
									isBanner
										? 'text-(--tp-l-cover-subtitle) dark:text-(--tp-d-cover-subtitle)'
										: 'text-(--tp-l-muted) dark:text-(--tp-d-muted)',
								)}
							>
								{displaySubtitle}
							</p>
						</div>
					)}

					<div className={cn('flex flex-col gap-3 p-4', showHeader && !isBanner && 'pt-3')}>
						<div className="flex flex-col gap-1">
							<span
								style={{ fontSize: scale.label }}
								className="font-medium text-(--tp-l-heading) dark:text-(--tp-d-heading)"
							>
								Full name
							</span>
							<input
								type="text"
								aria-label="Preview full name"
								placeholder="Enter your name"
								onKeyDown={(event) => {
									if (event.key === 'Enter') event.preventDefault();
								}}
								style={{ fontSize: scale.body, borderRadius: controlRadius }}
								className={inputClass}
							/>
						</div>

						<div className="flex flex-col gap-1">
							<span
								style={{ fontSize: scale.label }}
								className="font-medium text-(--tp-l-heading) dark:text-(--tp-d-heading)"
							>
								Work email
							</span>
							<input
								type="email"
								aria-label="Preview work email"
								placeholder="name@company.com"
								onKeyDown={(event) => {
									if (event.key === 'Enter') event.preventDefault();
								}}
								style={{ fontSize: scale.body, borderRadius: controlRadius }}
								className={inputClass}
							/>
						</div>

						<div className="flex flex-col gap-1.5">
							<span
								style={{ fontSize: scale.label }}
								className="font-medium text-(--tp-l-heading) dark:text-(--tp-d-heading)"
							>
								Priority
							</span>
							<div className="flex flex-wrap gap-1.5">
								{PREVIEW_PRIORITIES.map((option) => {
									const active = option === selectedPriority;
									return (
										<button
											key={option}
											type="button"
											onClick={() => setSelectedPriority(option)}
											style={{
												fontSize: scale.label,
												borderRadius: `calc(${radius} * 0.65)`,
												...(active
													? {
															background: theme.accent,
															color: lightSide.accentInk,
															borderColor: theme.accent,
														}
													: {}),
											}}
											className={cn(
												'border px-2.5 py-1 font-medium transition-colors',
												!active &&
													'border-(--tp-l-divider) text-(--tp-l-text) dark:border-(--tp-d-divider) dark:text-(--tp-d-text)',
											)}
										>
											{option}
										</button>
									);
								})}
							</div>
						</div>

						<button
							type="button"
							onClick={() => setSubscribed((current) => !current)}
							className="flex items-center gap-2 pt-0.5 text-start"
						>
							<span
								aria-hidden="true"
								style={{
									borderRadius: `calc(${radius} * 0.45)`,
									...(subscribed
										? { background: theme.accent, borderColor: theme.accent, color: lightSide.accentInk }
										: {}),
								}}
								className={cn(
									'inline-flex size-4 shrink-0 items-center justify-center border transition-colors',
									!subscribed && 'border-(--tp-l-input-border) dark:border-(--tp-d-input-border)',
								)}
							>
								{subscribed && <Check className="size-3" />}
							</span>
							<span
								style={{ fontSize: scale.label }}
								className="text-(--tp-l-muted) dark:text-(--tp-d-muted)"
							>
								Send a confirmation copy
							</span>
						</button>

						<div className="flex items-center justify-end gap-2 border-t border-(--tp-l-divider) pt-3 dark:border-(--tp-d-divider)">
							<button
								type="button"
								style={{
									fontSize: scale.body,
									borderRadius: `calc(${radius} * 0.75)`,
								}}
								className="border border-(--tp-l-divider) px-3 py-1.5 font-medium text-(--tp-l-text) transition-colors dark:border-(--tp-d-divider) dark:text-(--tp-d-text)"
							>
								Cancel
							</button>
							<button
								type="button"
								style={{
									fontSize: scale.body,
									borderRadius: `calc(${radius} * 0.75)`,
								}}
								className="bg-(--tp-l-btn-bg) px-3.5 py-1.5 font-medium text-(--tp-l-btn-fg) transition-opacity hover:opacity-90 dark:bg-(--tp-d-btn-bg) dark:text-(--tp-d-btn-fg)"
							>
								Submit
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
