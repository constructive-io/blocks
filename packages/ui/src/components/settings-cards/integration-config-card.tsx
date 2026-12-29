'use client';

import { useId, useRef, useState } from 'react';
import {
	RiExternalLinkLine,
	RiEyeLine,
	RiEyeOffLine,
	RiLinkUnlinkM,
	RiLockLine,
} from '@remixicon/react';

import { Badge } from '../badge';
import { Button } from '../button';
import { Input } from '../input';
import { Label } from '../label';

import { IntegrationIconBadge } from './integration-icons';
import { SettingsError, useSettingsAction } from './settings-card-parts';
import type {
	IntegrationConfigField,
	IntegrationConfigValues,
	IntegrationProvider,
	SettingsActionResult,
} from './types';

export interface IntegrationConfigCardProps {
	provider: IntegrationProvider;
	connected?: boolean;
	onConnect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	onDisconnect?: (providerId: string) => SettingsActionResult;
	onCancel?: () => void;
	onComplete?: () => void;
	/** Omit the duplicate brand tile and service title when the enclosing StackHeader already displays them. */
	compactHeader?: boolean;
}

function ConfigField({
	field,
	connected,
	disabled,
}: {
	field: IntegrationConfigField;
	connected: boolean;
	disabled: boolean;
}) {
	const id = useId();
	const [revealed, setRevealed] = useState(false);
	const isPassword = field.type === 'password';

	return (
		<div className="grid min-w-0 gap-2">
			<div className="flex items-center justify-between gap-2">
				<Label htmlFor={id} className="text-sm font-medium">
					{field.label}
				</Label>
				<span className="text-xs text-muted-foreground">
					{connected ? 'Configured' : field.required ? 'Required' : 'Optional'}
				</span>
			</div>
			<div className="relative">
				<Input
					id={id}
					name={field.id}
					size="lg"
					type={isPassword && revealed ? 'text' : (field.type ?? 'text')}
					autoComplete={isPassword ? 'new-password' : undefined}
					placeholder={connected ? 'Leave blank to keep current value' : field.placeholder}
					required={field.required && !connected}
					disabled={disabled}
					className={isPassword ? '[&_input]:pe-10' : undefined}
				/>
				{isPassword && (
					<button
						type="button"
						disabled={disabled}
						aria-label={revealed ? `Hide ${field.label}` : `Show ${field.label}`}
						aria-pressed={revealed}
						onClick={() => setRevealed((current) => !current)}
						className="absolute end-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
					>
						{revealed ? <RiEyeOffLine aria-hidden="true" className="size-4" /> : <RiEyeLine aria-hidden="true" className="size-4" />}
					</button>
				)}
			</div>
			{isPassword && (
				<p className="flex items-start gap-1.5 text-xs text-muted-foreground">
					<RiLockLine aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 opacity-75" />
					<span>
						{connected
							? 'Encrypted at rest. Enter a new value only to rotate credentials.'
							: 'Stored encrypted for this workspace and never exposed in client code.'}
					</span>
				</p>
			)}
		</div>
	);
}

export function IntegrationConfigCard({
	provider,
	connected = false,
	onConnect,
	onDisconnect,
	onCancel,
	onComplete,
	compactHeader = false,
}: IntegrationConfigCardProps) {
	const formRef = useRef<HTMLFormElement>(null);
	const { pending, error, saved, run } = useSettingsAction();
	const cancelAction = onCancel ?? onComplete;
	const fields = provider.fields ?? [];

	return (
		<form
			ref={formRef}
			className="flex min-h-full flex-col"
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
			<div className="border-b border-border bg-muted/40 px-6 py-4 dark:bg-muted/20">
				{compactHeader ? (
					<div className="space-y-2.5">
						<div className="flex flex-wrap items-center justify-between gap-2">
							{connected ? (
								<Badge variant="success" className="gap-1.5 rounded-full px-2 py-0.5 text-[11px]">
									<span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
									Connected
								</Badge>
							) : (
								<Badge variant="outline" className="gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground">
									<span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/50" />
									Not connected
								</Badge>
							)}
							{provider.docsUrl && (
								<a
									href={provider.docsUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex items-center gap-1 text-xs font-medium text-foreground/80 transition-colors hover:text-foreground hover:underline"
								>
									Setup guide
									<RiExternalLinkLine aria-hidden="true" className="size-3" />
								</a>
							)}
						</div>
						<p className="text-[13px] leading-relaxed text-muted-foreground">{provider.description}</p>
					</div>
				) : (
					<div className="flex items-start gap-4 py-1">
						<IntegrationIconBadge provider={provider} size="lg" />
						<div className="min-w-0 flex-1">
							<div className="flex flex-wrap items-center gap-2">
								<h3 className="text-base font-semibold tracking-tight text-foreground">{provider.name}</h3>
								{connected ? (
									<Badge variant="success" className="gap-1.5 rounded-full px-2 py-0.5 text-[11px]">
										<span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
										Connected
									</Badge>
								) : (
									<Badge variant="outline" className="gap-1.5 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground">
										<span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/50" />
										Not connected
									</Badge>
								)}
							</div>
							<p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{provider.description}</p>
							{(provider.category || provider.docsUrl) && (
								<div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
									{provider.category && <span>{provider.category}</span>}
									{provider.category && provider.docsUrl && (
										<span aria-hidden="true" className="text-muted-foreground/50">·</span>
									)}
									{provider.docsUrl && (
										<a
											href={provider.docsUrl}
											target="_blank"
											rel="noopener noreferrer"
											className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-colors hover:text-foreground hover:underline"
										>
											Setup guide
											<RiExternalLinkLine aria-hidden="true" className="size-3" />
										</a>
									)}
								</div>
							)}
						</div>
					</div>
				)}
			</div>

			<div className="flex-1 space-y-5 px-6 py-6">
				{fields.length > 0 ? (
					fields.map((field) => (
						<ConfigField
							key={field.id}
							field={field}
							connected={connected}
							disabled={pending || !onConnect}
						/>
					))
				) : (
					<div className="rounded-lg border border-border/80 bg-muted/25 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
						{connected
							? `${provider.name} is active for this workspace. Save to confirm settings or disconnect at any time.`
							: `Connect ${provider.name} to enable it for this workspace. No additional credentials are required here.`}
					</div>
				)}
				<SettingsError message={error} />
				{saved && !onComplete && (
					<p role="status" className="text-sm text-muted-foreground">Integration updated.</p>
				)}
			</div>

			<div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3.5">
				{connected && onDisconnect ? (
					<Button
						variant="ghost"
						size="sm"
						disabled={pending}
						className="-ms-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
						onClick={async () => {
							if (await run(() => onDisconnect(provider.id), 'Could not disconnect the integration.')) {
								formRef.current?.reset();
								onComplete?.();
							}
						}}
					>
						<RiLinkUnlinkM aria-hidden="true" className="size-3.5" />
						Disconnect
					</Button>
				) : provider.docsUrl ? (
					<a
						href={provider.docsUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
					>
						Docs
						<RiExternalLinkLine aria-hidden="true" className="size-3" />
					</a>
				) : (
					<span />
				)}
				<div className="flex items-center gap-2">
					{cancelAction && (
						<Button variant="outline" size="sm" disabled={pending} onClick={cancelAction}>
							Cancel
						</Button>
					)}
					<Button
						size="sm"
						type="submit"
						className="border-transparent bg-foreground px-4 text-background shadow-none hover:bg-foreground/90"
						disabled={pending || !onConnect}
					>
						{connected ? 'Save' : 'Connect'}
					</Button>
				</div>
			</div>
		</form>
	);
}
