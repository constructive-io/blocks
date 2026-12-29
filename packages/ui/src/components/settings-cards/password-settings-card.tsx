'use client';

import { useState } from 'react';
import { RiEyeLine, RiEyeOffLine } from '@remixicon/react';

import { Button } from '../button';
import { Input } from '../input';
import { Label } from '../label';
import { Switch } from '../switch';
import { Textarea } from '../textarea';

import { SettingsError, SettingsField, useSettingsAction } from './settings-card-parts';
import type { PasswordSettingsUpdate, PasswordSettingsValue, SettingsActionResult } from './types';

export interface PasswordSettingsCardProps {
	value: PasswordSettingsValue;
	onChange?: (value: PasswordSettingsValue) => void;
	onSave?: (value: PasswordSettingsUpdate) => SettingsActionResult;
	passwordConfigured?: boolean;
}

export function PasswordSettingsCard({ value, onChange, onSave, passwordConfigured = false }: PasswordSettingsCardProps) {
	const [password, setPassword] = useState('');
	const [visible, setVisible] = useState(false);
	const { pending, error, saved, run } = useSettingsAction();

	return (
		<form
			className="grid gap-6 p-5 sm:p-6"
			onSubmit={async (event) => {
				event.preventDefault();
				if (!onSave || pending) return;
				const next = value.enabled && password ? { ...value, password } : value;
				if (await run(() => onSave(next), 'Could not save password settings.')) {
					setPassword('');
					setVisible(false);
				}
			}}
		>
			<Label className="flex cursor-pointer items-center gap-3 rounded-xl border bg-muted/30 p-4">
				<Switch checked={value.enabled} disabled={pending || !onChange} onCheckedChange={(enabled) => {
					onChange?.({ ...value, enabled });
					if (!enabled) {
						setPassword('');
						setVisible(false);
					}
				}} />
				<span className="grid gap-1">
					<span>Password protection</span>
					<span className="text-xs font-normal text-muted-foreground">Require a password before visitors can access your site.</span>
				</span>
			</Label>
			{value.enabled && (
				<SettingsField label="Site password">
					{(id) => (
						<div className="flex gap-2">
							<Input
								id={id}
								size="lg"
								type={visible ? 'text' : 'password'}
								value={password}
								autoComplete="new-password"
								placeholder={passwordConfigured ? 'Leave blank to keep current password' : undefined}
								required={!passwordConfigured}
								disabled={pending || !onSave}
								onChange={(event) => setPassword(event.currentTarget.value)}
							/>
							<Button size="icon-lg" variant="outline" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)} disabled={pending || !onSave}>
								{visible ? <RiEyeOffLine aria-hidden="true" /> : <RiEyeLine aria-hidden="true" />}
							</Button>
						</div>
					)}
				</SettingsField>
			)}
			<SettingsField label="Access message (optional)">
				{(id) => <Textarea id={id} rows={3} value={value.message} disabled={pending || !onChange} onChange={(event) => onChange?.({ ...value, message: event.currentTarget.value })} />}
			</SettingsField>
			<SettingsError message={error} />
			{saved && <p role="status" className="text-sm text-muted-foreground">Password settings saved.</p>}
			<Button size="lg" type="submit" className="justify-self-start border-transparent bg-foreground text-background shadow-none hover:bg-foreground/90" disabled={pending || !onSave}>Save</Button>
		</form>
	);
}
