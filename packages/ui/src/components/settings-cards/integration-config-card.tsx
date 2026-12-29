'use client';

import { useRef } from 'react';
import { RiPlugLine } from '@remixicon/react';

import { Badge } from '../badge';
import { Button } from '../button';
import { Input } from '../input';
import { Separator } from '../separator';

import { IntegrationIconBadge } from './integration-icons';
import { SettingsError, SettingsField, useSettingsAction } from './settings-card-parts';
import type { IntegrationConfigValues, IntegrationProvider, SettingsActionResult } from './types';

export interface IntegrationConfigCardProps {
	provider: IntegrationProvider;
	connected?: boolean;
	onConnect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	onDisconnect?: (providerId: string) => SettingsActionResult;
	onComplete?: () => void;
}

export function IntegrationConfigCard({
	provider,
	connected = false,
	onConnect,
	onDisconnect,
	onComplete,
}: IntegrationConfigCardProps) {
	const formRef = useRef<HTMLFormElement>(null);
	const { pending, error, saved, run } = useSettingsAction();

	return (
		<form
			ref={formRef}
			className="grid gap-6 p-5 sm:p-6"
			onSubmit={async (event) => {
				event.preventDefault();
				if (!onConnect || pending) return;
				const values = Object.fromEntries(
					Array.from(new FormData(event.currentTarget), ([id, value]) => [id, String(value)] as const)
						.filter(([, value]) => value !== ''),
				);
				if (await run(() => onConnect(provider.id, values), 'Could not save the integration.')) {
					formRef.current?.reset();
					onComplete?.();
				}
			}}
		>
			<div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4">
				<IntegrationIconBadge provider={provider} />
				<div className="min-w-0 space-y-1">
					<div className="flex flex-wrap items-center gap-2">
						<h3 className="font-semibold">{provider.name}</h3>
						{connected && <Badge variant="secondary">Connected</Badge>}
					</div>
					<p className="text-sm text-muted-foreground">{provider.description}</p>
				</div>
			</div>
			{provider.fields?.map((field) => (
				<SettingsField key={field.id} label={field.label}>
					{(id) => (
						<Input
							id={id}
							name={field.id}
							size="lg"
							type={field.type ?? 'text'}
							autoComplete={field.type === 'password' ? 'new-password' : undefined}
							placeholder={connected ? 'Leave blank to keep current value' : field.placeholder}
							required={field.required && !connected}
							disabled={pending || !onConnect}
						/>
					)}
				</SettingsField>
			))}
			<Separator />
			<SettingsError message={error} />
			{saved && !onComplete && <p role="status" className="text-sm text-muted-foreground">Integration updated.</p>}
			<div className="flex flex-wrap justify-between gap-2">
				<Button size="lg" type="submit" disabled={pending || !onConnect}>
					<RiPlugLine aria-hidden="true" /> {connected ? 'Save' : 'Connect'}
				</Button>
				{connected && onDisconnect && (
					<Button
						size="lg"
						variant="destructive-outline"
						disabled={pending}
						onClick={async () => {
							if (await run(() => onDisconnect(provider.id), 'Could not disconnect the integration.')) {
								formRef.current?.reset();
								onComplete?.();
							}
						}}
					>
						Disconnect
					</Button>
				)}
			</div>
		</form>
	);
}
