'use client';

export {
	TurnstileField,
	type TurnstileFieldProps,
	type TurnstileStatus,
} from './turnstile-field';
export {
	OtpInput,
	type OtpChannel,
	type OtpInputProps,
} from './otp-input';
export {
	MagicLinkCard,
	type MagicLinkCardProps,
	type MagicLinkStatus,
} from './magic-link-card';
export {
	AuthGate,
	SignInPrompt,
	buildLoginHref,
	type AuthGateCredentials,
	type AuthGateProps,
	type AuthProviderId,
	type AuthProviderOption,
	type SignInPromptProps,
} from './auth-gate';
export {
	AccessControlField,
	DEFAULT_ACCESS_CONTROL_VALUE,
	type AccessAudience,
	type AccessControlFieldProps,
	type AccessControlValue,
	type AccessVerificationGates,
	type VerificationGateKey,
} from './access-control-field';
export {
	TotpSetupCard,
	type TotpSetupCardProps,
} from './totp-setup-card';
export {
	ApiKeyField,
	maskApiKey,
	type ApiKeyFieldProps,
	type ApiKeyScopeOption,
} from './api-key-field';
