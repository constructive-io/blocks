'use client';

import { Button } from '../button';
import { Input } from '../input';
import { Textarea } from '../textarea';

import { SettingsError, SettingsField, SettingsSelect, useSettingsAction } from './settings-card-parts';
import type { SettingsActionResult, SettingsChoice, SiteDefaultsValue } from './types';

const defaultLocales: readonly SettingsChoice[] = [
	{ value: 'en-US', label: 'English (United States)' },
	{ value: 'en-GB', label: 'English (United Kingdom)' },
	{ value: 'es', label: 'Spanish' },
	{ value: 'fr', label: 'French' },
	{ value: 'de', label: 'German' },
	{ value: 'ja', label: 'Japanese' },
];

const defaultTimezones: readonly SettingsChoice[] = [
	{ value: 'UTC', label: 'UTC' },
	{ value: 'America/Los_Angeles', label: 'Los Angeles' },
	{ value: 'America/New_York', label: 'New York' },
	{ value: 'Europe/London', label: 'London' },
	{ value: 'Europe/Berlin', label: 'Berlin' },
	{ value: 'Asia/Tokyo', label: 'Tokyo' },
];

export interface SiteDefaultsCardProps {
	value: SiteDefaultsValue;
	locales?: readonly SettingsChoice[];
	timezones?: readonly SettingsChoice[];
	onChange?: (value: SiteDefaultsValue) => void;
	onSave?: (value: SiteDefaultsValue) => SettingsActionResult;
}

export function SiteDefaultsCard({
	value,
	locales = defaultLocales,
	timezones = defaultTimezones,
	onChange,
	onSave,
}: SiteDefaultsCardProps) {
	const { pending, error, saved, run } = useSettingsAction();

	return (
		<form
			className="grid gap-6 p-5 sm:p-6"
			onSubmit={(event) => {
				event.preventDefault();
				if (onSave && !pending) void run(() => onSave(value), 'Could not save site defaults.');
			}}
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<SettingsField label="Default locale">
					{(id) => <SettingsSelect id={id} value={value.locale} options={locales} disabled={pending || !onChange} onChange={(locale) => onChange?.({ ...value, locale })} />}
				</SettingsField>
				<SettingsField label="Timezone">
					{(id) => <SettingsSelect id={id} value={value.timezone} options={timezones} disabled={pending || !onChange} onChange={(timezone) => onChange?.({ ...value, timezone })} />}
				</SettingsField>
			</div>
			<section className="grid gap-4 rounded-xl border bg-muted/30 p-4">
				<div className="space-y-1">
					<h3 className="text-sm font-semibold">Search metadata</h3>
					<p className="text-sm text-muted-foreground">Used when a page does not have its own title or description.</p>
				</div>
				<SettingsField label="SEO meta title">
					{(id) => <Input id={id} size="lg" value={value.metaTitle} disabled={pending || !onChange} onChange={(event) => onChange?.({ ...value, metaTitle: event.currentTarget.value })} />}
				</SettingsField>
				<SettingsField label="SEO meta description">
					{(id) => <Textarea id={id} rows={3} value={value.metaDescription} disabled={pending || !onChange} onChange={(event) => onChange?.({ ...value, metaDescription: event.currentTarget.value })} />}
				</SettingsField>
			</section>
			<SettingsError message={error} />
			{saved && <p role="status" className="text-sm text-muted-foreground">Site defaults saved.</p>}
			<Button size="lg" type="submit" className="justify-self-start border-transparent bg-foreground text-background shadow-none hover:bg-foreground/90" disabled={pending || !onSave}>Save</Button>
		</form>
	);
}
