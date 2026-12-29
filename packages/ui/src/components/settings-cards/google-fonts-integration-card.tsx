'use client';

import { useEffect, useId, useState } from 'react';
import { RiCheckLine, RiDeleteBinLine, RiExternalLinkLine } from '@remixicon/react';

import { Button } from '../button';
import { Label } from '../label';
import { Textarea } from '../textarea';

import { DEFAULT_INTEGRATIONS } from './default-integrations';
import {
	buildGoogleFontsStylesheetUrl,
	mergeGoogleFonts,
	parseGoogleFontsSnippet,
	syncGoogleFontsStylesheetLink,
} from './google-fonts';
import { IntegrationIconBadge } from './integration-icons';
import { SettingsError } from './settings-card-parts';
import type { GoogleFontItem, GoogleFontsValue, IntegrationProvider } from './types';

export interface GoogleFontsIntegrationCardProps {
	provider?: IntegrationProvider;
	value?: GoogleFontsValue;
	defaultValue?: GoogleFontsValue;
	onChange?: (value: GoogleFontsValue) => void;
	/** Omit the duplicate brand tile and service title when the enclosing StackHeader already displays them. */
	compactHeader?: boolean;
	/** Attribute key used for the managed `<link data-constructive-google-fonts="...">` element. */
	stylesheetKey?: string;
}

const defaultGoogleFontsProvider: IntegrationProvider =
	DEFAULT_INTEGRATIONS.find((item) => item.id === 'google-fonts') ?? {
		id: 'google-fonts',
		name: 'Google Fonts',
		description: 'Use fonts from Google’s open font library.',
		category: 'Analytics & Site',
		docsUrl: 'https://fonts.google.com',
	};

const emptyGoogleFontsValue: GoogleFontsValue = {
	enabled: true,
	fonts: [],
};

function MonochromeCheckToggle({
	checked,
	label,
	ariaLabel,
	onToggle,
	size = 'default',
}: {
	checked: boolean;
	label: string;
	ariaLabel?: string;
	onToggle: () => void;
	size?: 'default' | 'sm';
}) {
	return (
		<button
			type="button"
			role="checkbox"
			aria-checked={checked}
			aria-label={ariaLabel}
			onClick={onToggle}
			className={[
				'inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md border border-border bg-background font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:border-white/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]',
				size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
			].join(' ')}
		>
			<span
				aria-hidden="true"
				className={[
					'flex size-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
					checked
						? 'border-foreground bg-foreground text-background'
						: 'border-muted-foreground/50 bg-transparent text-transparent',
				].join(' ')}
			>
				<RiCheckLine className="size-3" />
			</span>
			<span>{label}</span>
		</button>
	);
}

export function GoogleFontsIntegrationCard({
	provider = defaultGoogleFontsProvider,
	value,
	defaultValue = emptyGoogleFontsValue,
	onChange,
	compactHeader = false,
	stylesheetKey = 'active',
}: GoogleFontsIntegrationCardProps) {
	const textareaId = useId();
	const [internalValue, setInternalValue] = useState<GoogleFontsValue>(defaultValue);
	const [snippet, setSnippet] = useState('');
	const [error, setError] = useState('');

	const current = value ?? internalValue;

	function updateValue(next: GoogleFontsValue) {
		if (value === undefined) {
			setInternalValue(next);
		}
		onChange?.(next);
	}

	useEffect(() => {
		const activeFonts = current.enabled
			? current.fonts.filter((font) => font.enabled)
			: [];
		const previewOnlyFonts = current.fonts.filter(
			(font) => !current.enabled || !font.enabled,
		);

		syncGoogleFontsStylesheetLink(
			stylesheetKey,
			buildGoogleFontsStylesheetUrl(activeFonts),
		);
		syncGoogleFontsStylesheetLink(
			`${stylesheetKey}-preview`,
			buildGoogleFontsStylesheetUrl(previewOnlyFonts),
		);
	}, [current.enabled, current.fonts, stylesheetKey]);

	useEffect(() => {
		return () => {
			syncGoogleFontsStylesheetLink(`${stylesheetKey}-preview`, null);
		};
	}, [stylesheetKey]);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const parsed = parseGoogleFontsSnippet(snippet);
		if (parsed.length === 0) {
			setError('Paste a valid Google Fonts <link>, @import, URL, or font family name.');
			return;
		}
		const merged = mergeGoogleFonts(current.fonts, parsed, true);
		setError('');
		setSnippet('');
		updateValue({
			enabled: current.enabled,
			fonts: merged,
		});
	}

	function handleToggleMaster() {
		updateValue({
			...current,
			enabled: !current.enabled,
		});
	}

	function handleToggleFont(family: string) {
		const nextFonts: GoogleFontItem[] = current.fonts.map((font) =>
			font.family === family ? { ...font, enabled: !font.enabled } : font,
		);
		updateValue({
			...current,
			fonts: nextFonts,
		});
	}

	function handleRemoveFont(family: string) {
		const nextFonts = current.fonts.filter((font) => font.family !== family);
		updateValue({
			...current,
			fonts: nextFonts,
		});
	}

	return (
		<div className="flex min-h-full flex-col">
			{!compactHeader && (
				<div className="border-b border-border bg-muted/40 px-6 py-4 dark:border-white/10 dark:bg-white/[0.03]">
					<div className="flex items-center gap-3.5">
						<IntegrationIconBadge provider={provider} size="lg" />
						<div className="min-w-0 flex-1">
							<h3 className="text-base font-semibold tracking-tight text-foreground">{provider.name}</h3>
							<p className="text-xs text-muted-foreground">Free fonts library</p>
						</div>
					</div>
				</div>
			)}

			<form onSubmit={handleSubmit} className="grid gap-3 border-b border-border px-6 py-5 dark:border-white/10">
				<Label htmlFor={textareaId} className="text-sm font-medium text-foreground">
					Enter New Google Font Snippet
				</Label>
				<Textarea
					id={textareaId}
					rows={3}
					value={snippet}
					onChange={(event) => {
						setSnippet(event.currentTarget.value);
						if (error) setError('');
					}}
					placeholder={'e.g. <link href="https://fonts.googleapis.com/css2?family=Vollkorn" rel="stylesheet">'}
					className="font-mono text-xs"
				/>
				<SettingsError message={error} />
				<div className="flex flex-wrap items-center gap-2.5 pt-0.5">
					<Button
						type="submit"
						size="default"
						className="h-9 border-transparent bg-foreground px-5 text-background shadow-none hover:bg-foreground/90"
					>
						Submit
					</Button>
					<MonochromeCheckToggle
						checked={current.enabled}
						label="Enable fonts"
						onToggle={handleToggleMaster}
					/>
				</div>
			</form>

			<div className="space-y-5 border-b border-border px-6 py-5 dark:border-white/10">
				<ol className="list-decimal space-y-1.5 ps-4 text-[13px] leading-relaxed text-muted-foreground">
					<li>
						Choose fonts to use from{' '}
						<a
							href="https://fonts.google.com"
							target="_blank"
							rel="noopener noreferrer"
							className="font-medium text-foreground underline underline-offset-2 transition-colors hover:text-foreground/80"
						>
							Google Fonts
						</a>
					</li>
					<li>Copy the embed code from the &ldquo;Use&rdquo; page</li>
					<li>Paste the embed code above (your existing Google fonts will be preserved)</li>
				</ol>

				<div className="space-y-2.5">
					<h4 className="text-sm font-semibold text-foreground">Google Fonts</h4>
					<p className="text-[13px] leading-relaxed text-muted-foreground">
						Google Fonts is a library of open source fonts that are free to add to your site. By enabling fonts from the Google Fonts library, you can use typography to create a distinctive look for your site.
					</p>
					<div className="pt-0.5">
						<Button asChild variant="outline" size="sm" className="h-8 px-3.5 text-xs font-medium">
							<a href="https://fonts.google.com/about" target="_blank" rel="noopener noreferrer">
								Learn More
								<RiExternalLinkLine aria-hidden="true" className="size-3.5" />
							</a>
						</Button>
					</div>
				</div>
			</div>

			<div className="flex-1 px-6 py-5">
				{current.fonts.length > 0 ? (
					<ul
						aria-label="Installed Google Fonts"
						className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.025]"
					>
						{current.fonts.map((font) => (
							<li
								key={font.family}
								className="flex items-center justify-between gap-3 px-4 py-3.5"
							>
								<div className="min-w-0 flex-1">
									<p
										className="truncate text-xl leading-snug text-foreground"
										style={{ fontFamily: `"${font.family}", sans-serif` }}
										title={font.family}
									>
										{font.family}
									</p>
									<p className="mt-0.5 text-xs text-muted-foreground">
										{font.stylesCount} {font.stylesCount === 1 ? 'style' : 'styles'}
									</p>
								</div>
								<div className="flex shrink-0 items-center gap-1.5">
									<MonochromeCheckToggle
										checked={font.enabled}
										label="Enabled"
										ariaLabel={`Enable ${font.family}`}
										size="sm"
										onToggle={() => handleToggleFont(font.family)}
									/>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={`Remove ${font.family}`}
										onClick={() => handleRemoveFont(font.family)}
										className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
									>
										<RiDeleteBinLine aria-hidden="true" className="size-4" />
									</Button>
								</div>
							</li>
						))}
					</ul>
				) : (
					<div
						role="status"
						className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground"
					>
						No Google Fonts added yet. Paste a snippet above to add fonts.
					</div>
				)}
			</div>
		</div>
	);
}
