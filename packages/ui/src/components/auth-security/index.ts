'use client';

export {
	BotChallengeField,
	TurnstileField,
	type BotChallengeFieldProps,
	type CaptchaProvider,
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
	type AuthGatePhoneCredentials,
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
export {
	ContactVerification,
	type ContactVerificationChannel,
	type ContactVerificationProps,
	type ContactVerificationStatus,
	type ContactVerificationValue,
} from './contact-verification';
export {
	StepUpGate,
	type StepUpGateProps,
	type StepUpMethod,
	type StepUpProof,
} from './step-up-gate';
