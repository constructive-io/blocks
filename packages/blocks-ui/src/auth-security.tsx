'use client';

/**
 * Composable authentication and security nodes → `@constructive-io/ui` auth-security components.
 *
 * Kept in its own module so auth/security blocks stay modular and independently
 * overridable in any host registry.
 */

import {
	AccessControlField,
	ApiKeyField,
	AuthGate,
	ContactVerification,
	StepUpGate,
	DEFAULT_ACCESS_CONTROL_VALUE,
	MagicLinkCard,
	OtpInput,
	TotpSetupCard,
	TurnstileField,
	type AccessControlValue,
	type ApiKeyScopeOption,
	type AuthProviderOption,
	type CaptchaProvider,
	type ContactVerificationStatus,
	type ContactVerificationValue,
	type StepUpMethod,
	type OtpChannel,
	type TurnstileStatus,
	type VerificationGateKey,
} from '@constructive-io/ui';
import { useRenderer } from 'blocks-renderer';
import * as React from 'react';
import type { BlockProps } from 'blocks-renderer';
import type { UINodeProps } from 'blocks-schema';

import { FieldShell, textValue, useNodeField } from './field';

function str(props: UINodeProps, ...keys: string[]): string | undefined {
	for (const key of keys) {
		const value = props[key];
		if (typeof value === 'string') return value;
	}
	return undefined;
}

function num(props: UINodeProps, key: string): number | undefined {
	const value = props[key];
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stringList(props: UINodeProps, key: string): string[] | undefined {
	const value = props[key];
	if (!Array.isArray(value)) return undefined;
	return value.filter((item): item is string => typeof item === 'string');
}

function readProviders(props: UINodeProps): AuthProviderOption[] | undefined {
	const raw = props.providers;
	if (!Array.isArray(raw)) return undefined;
	const result: AuthProviderOption[] = [];
	for (const entry of raw) {
		if (typeof entry === 'string') {
			result.push({ id: entry, label: `Continue with ${entry[0]?.toUpperCase() ?? ''}${entry.slice(1)}` });
		} else if (entry && typeof entry === 'object') {
			const record = entry as { id?: unknown; label?: unknown };
			if (typeof record.id === 'string') {
				result.push({
					id: record.id,
					label: typeof record.label === 'string' ? record.label : `Continue with ${record.id}`,
				});
			}
		}
	}
	return result;
}

function readScopes(props: UINodeProps): Array<string | ApiKeyScopeOption> | undefined {
	const raw = props.scopes;
	if (!Array.isArray(raw)) return undefined;
	const result: Array<string | ApiKeyScopeOption> = [];
	for (const entry of raw) {
		if (typeof entry === 'string') {
			result.push(entry);
		} else if (entry && typeof entry === 'object') {
			const record = entry as { id?: unknown; label?: unknown };
			if (typeof record.id === 'string') {
				result.push({
					id: record.id,
					label: typeof record.label === 'string' ? record.label : record.id,
				});
			}
		}
	}
	return result;
}

const VALID_CHANNELS = new Set<OtpChannel>(['email', 'sms', 'totp']);
const VALID_TURNSTILE_STATUSES = new Set<TurnstileStatus>(['idle', 'pending', 'verified', 'error', 'expired']);
const VALID_CAPTCHA_PROVIDERS = new Set<CaptchaProvider>(['turnstile', 'hcaptcha', 'recaptcha']);
const VALID_CONTACT_STATUSES = new Set<ContactVerificationStatus>(['idle', 'sending', 'sent', 'verifying', 'verified']);
const VALID_STEP_UP_METHODS = new Set<StepUpMethod>(['totp', 'sms', 'email', 'backup']);
const VALID_GATES = new Set<VerificationGateKey>(['turnstile', 'emailOtp', 'smsOtp', 'magicLink', 'totp']);

function isAccessControlValue(value: unknown): value is AccessControlValue {
	if (!value || typeof value !== 'object') return false;
	const candidate = value as { audience?: unknown; gates?: unknown };
	return (
		(candidate.audience === 'authenticated' || candidate.audience === 'anonymous') &&
		typeof candidate.gates === 'object' &&
		candidate.gates !== null
	);
}

export function TurnstileFieldBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const verifyAction = node.actions?.verify;
	const siteKey = str(props, 'siteKey');
	const turnstileAction = str(props, 'action');
	const rawProvider = str(props, 'provider');
	const provider =
		rawProvider && VALID_CAPTCHA_PROVIDERS.has(rawProvider as CaptchaProvider)
			? (rawProvider as CaptchaProvider)
			: 'turnstile';
	const rawStatus = str(props, 'status');
	const status = rawStatus && VALID_TURNSTILE_STATUSES.has(rawStatus as TurnstileStatus)
		? (rawStatus as TurnstileStatus)
		: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TurnstileField
				id={field.id}
				name={field.name}
				siteKey={siteKey}
				provider={provider}
				action={turnstileAction}
				label={str(props, 'challengeLabel') ?? 'Verify you are human'}
				compact={Boolean(props.compact)}
				status={status}
				value={typeof field.value === 'string' ? field.value : null}
				onChange={(token) => field.setValue(token)}
				onVerify={
					verifyAction && onAction
						? () => {
								onAction(
									{
										...verifyAction,
										params: {
											...verifyAction.params,
											siteKey,
											provider,
											action: turnstileAction,
											field: field.name,
										},
									},
									'verify',
								);
							}
						: undefined
				}
				error={field.error}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function OtpInputBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const rawChannel = str(props, 'channel');
	const channel: OtpChannel = rawChannel && VALID_CHANNELS.has(rawChannel as OtpChannel)
		? (rawChannel as OtpChannel)
		: 'email';
	const resendAction = node.actions?.resend;
	const completeAction = node.actions?.complete;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<OtpInput
				id={field.id}
				name={field.name}
				length={num(props, 'length') ?? 6}
				channel={channel}
				destination={str(props, 'destination')}
				value={textValue(field.value)}
				onChange={(code) => field.setValue(code)}
				onComplete={
					completeAction && onAction
						? (code) =>
								onAction(
									{ ...completeAction, params: { ...completeAction.params, code, channel } },
									'complete',
								)
						: undefined
				}
				onResend={resendAction ? () => onAction?.(resendAction, 'resend') : undefined}
				initialCooldownSeconds={num(props, 'initialCooldownSeconds') ?? 0}
				resendCooldownSeconds={num(props, 'resendCooldownSeconds') ?? 30}
				resendLabel={str(props, 'resendLabel')}
				disabled={field.disabled}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function AccessControlFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const { mode } = useRenderer();
	const rawGates = stringList(props, 'availableGates');
	const availableGates = rawGates
		? (rawGates.filter((gate) => VALID_GATES.has(gate as VerificationGateKey)) as VerificationGateKey[])
		: undefined;
	const value = isAccessControlValue(field.value) ? field.value : DEFAULT_ACCESS_CONTROL_VALUE;

	React.useEffect(() => {
		if (mode !== 'edit' && field.value === undefined && field.name) {
			field.setValue(DEFAULT_ACCESS_CONTROL_VALUE);
		}
	}, [field.name, field.setValue, field.value, mode]);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AccessControlField
				id={field.id}
				name={field.name}
				value={value}
				onChange={(next) => field.setValue(next)}
				availableGates={availableGates}
				hideGates={Boolean(props.hideGates)}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function ApiKeyFieldBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const rotateAction = node.actions?.rotate;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ApiKeyField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				scopes={readScopes(props)}
				selectedScopes={stringList(props, 'selectedScopes')}
				editable={Boolean(props.editable)}
				placeholder={field.placeholder}
				disabled={field.disabled}
				onRotate={
					rotateAction
						? () => {
								onAction?.(rotateAction, 'rotate');
							}
						: undefined
				}
			/>
		</FieldShell>
	);
}

export function MagicLinkCardBlock({ node, props }: BlockProps) {
	const { onAction, mode } = useRenderer();
	const sendAction = node.actions?.send;
	const resetAction = node.actions?.reset;
	const rawStatus = str(props, 'status');
	const status =
		rawStatus === 'idle' || rawStatus === 'sending' || rawStatus === 'sent' || rawStatus === 'error'
			? rawStatus
			: undefined;

	return (
		<MagicLinkCard
			title={str(props, 'title')}
			description={str(props, 'description')}
			sentTitle={str(props, 'sentTitle')}
			sentDescription={str(props, 'sentDescription')}
			emailLabel={str(props, 'emailLabel')}
			emailPlaceholder={str(props, 'emailPlaceholder', 'placeholder')}
			submitLabel={str(props, 'submitLabel')}
			defaultEmail={str(props, 'defaultEmail', 'email') ?? ''}
			status={status ?? 'idle'}
			resendCooldownSeconds={num(props, 'resendCooldownSeconds')}
			error={str(props, 'error')}
			disabled={Boolean(props.disabled) || mode === 'edit'}
			onSend={
				sendAction && onAction
					? (email) => {
							onAction({ ...sendAction, params: { ...sendAction.params, email } }, 'send');
						}
					: undefined
			}
			onReset={
				resetAction && onAction
					? () => {
							onAction(resetAction, 'reset');
						}
					: undefined
			}
		/>
	);
}

export function AuthGateBlock({ node, props, children }: BlockProps) {
	const { onAction, mode } = useRenderer();
	const signInAction = node.actions?.signIn;
	const providerAction = node.actions?.provider;
	const passkeyAction = node.actions?.passkey;
	const phoneSendAction = node.actions?.phoneSendCode;
	const phoneVerifyAction = node.actions?.phoneVerify;

	return (
		<AuthGate
			authenticated={Boolean(props.authenticated)}
			title={str(props, 'title')}
			description={str(props, 'description')}
			loginPath={str(props, 'loginPath')}
			nextPath={str(props, 'nextPath')}
			providers={readProviders(props)}
			showEmailPassword={props.showEmailPassword !== false}
			showLoginLink={props.showLoginLink !== false}
			showPasskey={props.showPasskey === true}
			passkeyLabel={str(props, 'passkeyLabel')}
			onPasskey={passkeyAction ? () => onAction?.(passkeyAction, 'passkey') : undefined}
			showPhone={props.showPhone === true}
			onPhoneSendCode={
				phoneSendAction
					? (phone) =>
							onAction?.({ ...phoneSendAction, params: { ...phoneSendAction.params, phone } }, 'phoneSendCode')
					: undefined
			}
			onPhoneVerify={
				phoneVerifyAction
					? (credentials) =>
							onAction?.(
								{ ...phoneVerifyAction, params: { ...phoneVerifyAction.params, ...credentials } },
								'phoneVerify',
							)
					: undefined
			}
			loginLinkLabel={str(props, 'loginLinkLabel')}
			submitLabel={str(props, 'submitLabel')}
			error={str(props, 'error')}
			disabled={Boolean(props.disabled) || mode === 'edit'}
			onSignIn={
				signInAction && onAction
					? (credentials) => {
							onAction(
								{ ...signInAction, params: { ...signInAction.params, ...credentials } },
								'signIn',
							);
						}
					: undefined
			}
			onProviderClick={
				providerAction && onAction
					? (providerId) => {
							onAction(
								{ ...providerAction, params: { ...providerAction.params, providerId } },
								'provider',
							);
						}
					: undefined
			}
		>
			{children}
		</AuthGate>
	);
}

export const SignInPromptBlock = AuthGateBlock;

/** Provider-neutral captcha node; `TurnstileField` stays as the Cloudflare-named alias. */
export const BotChallengeBlock = TurnstileFieldBlock;

function readContactValue(value: unknown): ContactVerificationValue | null {
	if (!value || typeof value !== 'object') return null;
	const record = value as Record<string, unknown>;
	if (record.channel !== 'sms' && record.channel !== 'email') return null;
	return {
		channel: record.channel,
		destination: typeof record.destination === 'string' ? record.destination : '',
		code: typeof record.code === 'string' ? record.code : '',
	};
}

/**
 * Collects a phone number or email address and the code sent to it. The field
 * value is the proof `{ channel, destination, code }` that the server's
 * `VerifyOtp` gate checks on submit.
 */
export function ContactVerificationBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const channel = str(props, 'channel') === 'email' ? 'email' : 'sms';
	const rawStatus = str(props, 'status');
	const status =
		rawStatus && VALID_CONTACT_STATUSES.has(rawStatus as ContactVerificationStatus)
			? (rawStatus as ContactVerificationStatus)
			: undefined;
	const sendAction = node.actions?.sendCode;
	const verifyAction = node.actions?.verify;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ContactVerification
				id={field.id}
				channel={channel}
				value={readContactValue(field.value)}
				onChange={(next) => field.setValue(next)}
				status={status}
				codeLength={num(props, 'length') ?? 6}
				resendCooldownSeconds={num(props, 'resendCooldownSeconds') ?? 30}
				placeholder={field.placeholder}
				sendLabel={str(props, 'sendLabel')}
				onSendCode={
					sendAction
						? (destination) =>
								onAction?.(
									{ ...sendAction, params: { ...sendAction.params, channel, destination, field: field.name } },
									'sendCode',
								)
						: undefined
				}
				onVerify={
					verifyAction
						? (proof) =>
								onAction?.(
									{ ...verifyAction, params: { ...verifyAction.params, ...proof, field: field.name } },
									'verify',
								)
						: undefined
				}
				error={field.error}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

/**
 * Hides its children until the host reports a fresh second-factor check. The
 * host sets `verified` from the server's `VerifyStepUp` gate; the node only
 * collects the code.
 */
export function StepUpGateBlock({ node, props, children }: BlockProps) {
	const { onAction, mode } = useRenderer();
	const methods = stringList(props, 'methods')?.filter((method): method is StepUpMethod =>
		VALID_STEP_UP_METHODS.has(method as StepUpMethod),
	);
	const sendAction = node.actions?.sendCode;
	const verifyAction = node.actions?.verify;

	return (
		<StepUpGate
			verified={props.verified === true}
			title={str(props, 'title')}
			description={str(props, 'description')}
			methods={methods && methods.length > 0 ? methods : undefined}
			destination={str(props, 'destination')}
			codeLength={num(props, 'length') ?? 6}
			submitLabel={str(props, 'submitLabel')}
			error={str(props, 'error')}
			disabled={Boolean(props.disabled) || mode === 'edit'}
			onSendCode={
				sendAction
					? (method) => onAction?.({ ...sendAction, params: { ...sendAction.params, method } }, 'sendCode')
					: undefined
			}
			onVerify={
				verifyAction
					? (proof) => onAction?.({ ...verifyAction, params: { ...verifyAction.params, ...proof } }, 'verify')
					: undefined
			}
		>
			{children}
		</StepUpGate>
	);
}

export function TotpSetupCardBlock({ node, props }: BlockProps) {
	const { onAction, mode } = useRenderer();
	const verifyAction = node.actions?.verify;

	return (
		<TotpSetupCard
			title={str(props, 'title')}
			description={str(props, 'description')}
			issuer={str(props, 'issuer')}
			accountName={str(props, 'accountName')}
			secret={str(props, 'secret') ?? 'JBSWY3DPEHPK3PXP'}
			recoveryCodes={stringList(props, 'recoveryCodes')}
			verified={Boolean(props.verified)}
			showRecoveryCodes={Boolean(props.showRecoveryCodes)}
			error={str(props, 'error')}
			disabled={Boolean(props.disabled) || mode === 'edit'}
			onVerify={
				verifyAction && onAction
					? (code) => {
							onAction({ ...verifyAction, params: { ...verifyAction.params, code } }, 'verify');
						}
					: undefined
			}
		/>
	);
}
