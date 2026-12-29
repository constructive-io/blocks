import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import {
	AccessControlField,
	ApiKeyField,
	AuthGate,
	MagicLinkCard,
	OtpInput,
	TotpSetupCard,
	TurnstileField,
	type AccessControlValue,
} from '../components/auth-security';
import { ConstructiveIcon } from '../components/constructive-icon';

const meta: Meta = {
	title: 'Blocks/Auth & Security',
	parameters: {
		layout: 'fullscreen',
	},
};

export default meta;
type Story = StoryObj;

function ShowcaseTile({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xs">
			<div className="flex items-baseline justify-between gap-2">
				<h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
				{subtitle ? <span className="text-xs text-muted-foreground">{subtitle}</span> : null}
			</div>
			<div className="min-w-0">{children}</div>
		</section>
	);
}

function AuthSecurityShowcase() {
	const [turnstileToken, setTurnstileToken] = useState<string | null>('0.ts_intake_9f4a2e8c1b7d');
	const [otpCode, setOtpCode] = useState('4829');
	const [access, setAccess] = useState<AccessControlValue>({
		audience: 'anonymous',
		gates: {
			turnstile: true,
			emailOtp: true,
			smsOtp: false,
			magicLink: false,
			totp: false,
		},
	});
	const [apiKey, setApiKey] = useState('sk_live_4f9e2b8c7d1a603e5f8b3f9a');
	const [scopes, setScopes] = useState<string[]>(['read:records', 'write:records', 'storage:upload']);

	return (
		<div className="min-h-dvh bg-background px-6 py-8 text-foreground sm:px-10">
			<div className="mx-auto max-w-6xl space-y-6">
				<header className="flex items-center justify-between border-b border-border/70 pb-4">
					<div className="flex items-center gap-2.5">
						<ConstructiveIcon className="size-6 text-foreground" />
						<span className="text-base font-semibold tracking-tight">Constructive</span>
					</div>
					<span className="font-mono text-xs text-muted-foreground">04 / Auth &amp; Security</span>
				</header>

				<div className="space-y-1">
					<h1 className="text-2xl font-semibold tracking-tight">Authentication &amp; security</h1>
					<p className="text-sm text-muted-foreground">
						Composable UI components and blocks-schema nodes for gating forms, pages, and API credentials.
					</p>
				</div>

				<div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
					<ShowcaseTile title="Turnstile verification" subtitle="TurnstileField">
						<div className="grid gap-2.5">
							<TurnstileField
								siteKey="0x4AAAAAA_demo"
								action="form-submit"
								value={turnstileToken}
								onChange={setTurnstileToken}
								onVerify={async () => '0.ts_intake_9f4a2e8c7b1d'}
							/>
							<TurnstileField
								siteKey="0x4AAAAAA_demo"
								status="idle"
								compact
								label="Click to run bot challenge"
								onVerify={async () => '0.ts_compact_verified'}
							/>
							<TurnstileField
								siteKey="0x4AAAAAA_demo"
								status="error"
								compact
								error="Challenge expired — please retry"
								onVerify={async () => '0.ts_retry_verified'}
							/>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="One-time code" subtitle="OtpInput">
						<div className="grid gap-4">
							<OtpInput
								channel="email"
								destination="dan@constructive.io"
								value={otpCode}
								onChange={setOtpCode}
								initialCooldownSeconds={24}
								onResend={() => {}}
							/>
							<OtpInput
								channel="sms"
								destination="+1 ••• 4812"
								defaultValue="910426"
								size="sm"
								onResend={() => {}}
							/>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Access control & gates" subtitle="AccessControlField">
						<AccessControlField value={access} onChange={setAccess} />
					</ShowcaseTile>

					<ShowcaseTile title="API key & scopes" subtitle="ApiKeyField">
						<div className="grid gap-4">
							<ApiKeyField
								value={apiKey}
								onChange={setApiKey}
								onRotate={async () => 'sk_live_rotated_9e2b8c7d1a603e5f'}
								scopes={[
									'read:records',
									'write:records',
									'storage:upload',
									'webhooks:manage',
								]}
								selectedScopes={scopes}
								onScopesChange={setScopes}
							/>
							<div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
								Keys stay masked by default (`sk_live_••••••••••••3f9a`), reveal on demand, copy in one click, and rotate without leaving the form.
							</div>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Magic link" subtitle="MagicLinkCard">
						<div className="grid gap-3">
							<MagicLinkCard defaultEmail="dan@constructive.io" onSend={async () => {}} />
							<MagicLinkCard
								defaultEmail="dan@constructive.io"
								status="sent"
								onSend={async () => {}}
							/>
						</div>
					</ShowcaseTile>

					<ShowcaseTile title="Sign-in wall" subtitle="AuthGate / SignInPrompt">
						<AuthGate
							authenticated={false}
							loginPath="/login"
							nextPath="/forms/customer-intake"
							description="Sign in to view or submit this workspace form."
						/>
					</ShowcaseTile>

					<div className="lg:col-span-2">
						<ShowcaseTile title="Authenticator TOTP setup" subtitle="TotpSetupCard">
							<TotpSetupCard
								issuer="Constructive"
								accountName="dan@constructive.io"
								secret="JBSWY3DPEHPK3PXP"
								showRecoveryCodes
							/>
						</ShowcaseTile>
					</div>
				</div>
			</div>
		</div>
	);
}

export const Showcase: Story = {
	render: () => <AuthSecurityShowcase />,
};
