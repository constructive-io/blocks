'use client';

import * as React from 'react';
import { ArrowRightIcon, EyeIcon, EyeOffIcon, KeyRoundIcon, LockIcon } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Alert, AlertDescription } from '../alert';
import { Button } from '../button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../card';
import { Input } from '../input';
import { Label } from '../label';
import { Separator } from '../separator';
import { Spinner } from '../spinner';
import { ContactVerification } from './contact-verification';

export type AuthProviderId = 'google' | 'github' | 'apple' | (string & {});

export interface AuthProviderOption {
	id: AuthProviderId;
	label: string;
}

export interface AuthGateCredentials {
	email: string;
	password: string;
}

export interface AuthGatePhoneCredentials {
	/** E.164 phone number. */
	phone: string;
	code: string;
}

export interface AuthGateProps {
	/** When `true`, renders `children` directly instead of the sign-in wall. */
	authenticated?: boolean;
	title?: string;
	description?: string;
	/** Base login route. Defaults to `/login`. */
	loginPath?: string;
	/** Return path appended as `?next=<encodedPath>`. */
	nextPath?: string;
	/** OAuth providers shown as one-click buttons. Defaults to Google and GitHub. */
	providers?: readonly AuthProviderOption[];
	/** Show inline email + password form. Defaults to `true`. */
	showEmailPassword?: boolean;
	/** Show direct link to `/login?next=<path>`. Defaults to `true`. */
	showLoginLink?: boolean;
	loginLinkLabel?: string;
	submitLabel?: string;
	onProviderClick?: (providerId: AuthProviderId) => void | Promise<void>;
	onSignIn?: (credentials: AuthGateCredentials) => void | Promise<void>;
	/** Show a passkey button. Defaults to `false`. */
	showPasskey?: boolean;
	passkeyLabel?: string;
	/** Starts the host's WebAuthn ceremony. */
	onPasskey?: () => void | Promise<void>;
	/** Show phone sign-up or sign-in with a texted code. Defaults to `false`. */
	showPhone?: boolean;
	/** Asks the host to text a code to the phone number. */
	onPhoneSendCode?: (phone: string) => void | Promise<void>;
	/** Signs the visitor up or in once the texted code is entered. */
	onPhoneVerify?: (credentials: AuthGatePhoneCredentials) => void | Promise<void>;
	pending?: boolean;
	error?: string | null;
	disabled?: boolean;
	children?: React.ReactNode;
	className?: string;
}

const DEFAULT_PROVIDERS: readonly AuthProviderOption[] = [
	{ id: 'google', label: 'Continue with Google' },
	{ id: 'github', label: 'Continue with GitHub' },
];

function ProviderLogo({ id, className }: { id: string; className?: string }) {
	switch (id) {
		case 'google':
			return (
				<svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
					<path
						fill="#4285F4"
						d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
					/>
					<path
						fill="#34A853"
						d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
					/>
					<path
						fill="#FBBC05"
						d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
					/>
					<path
						fill="#EA4335"
						d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
					/>
				</svg>
			);
		case 'github':
			return (
				<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
					<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
				</svg>
			);
		case 'apple':
			return (
				<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
					<path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
				</svg>
			);
		default:
			return <LockIcon className={className} aria-hidden="true" />;
	}
}

export function buildLoginHref(loginPath = '/login', nextPath?: string): string {
	if (!nextPath) return loginPath;
	const separator = loginPath.includes('?') ? '&' : '?';
	return `${loginPath}${separator}next=${encodeURIComponent(nextPath)}`;
}

export function AuthGate({
	authenticated = false,
	title = 'Sign in to continue',
	description = 'This page requires an authenticated workspace account.',
	loginPath = '/login',
	nextPath,
	providers = DEFAULT_PROVIDERS,
	showEmailPassword = true,
	showLoginLink = true,
	loginLinkLabel = 'Open full sign-in page',
	submitLabel = 'Sign in',
	onProviderClick,
	onSignIn,
	showPasskey = false,
	passkeyLabel = 'Continue with a passkey',
	onPasskey,
	showPhone = false,
	onPhoneSendCode,
	onPhoneVerify,
	pending: controlledPending = false,
	error: controlledError,
	disabled = false,
	children,
	className,
}: AuthGateProps) {
	const emailId = React.useId();
	const passwordId = React.useId();
	const [email, setEmail] = React.useState('');
	const [password, setPassword] = React.useState('');
	const [showPassword, setShowPassword] = React.useState(false);
	const [submitting, setSubmitting] = React.useState(false);
	const [internalError, setInternalError] = React.useState<string | null>(null);

	if (authenticated) {
		return <>{children}</>;
	}

	const isBusy = disabled || controlledPending || submitting;
	const errorMessage = controlledError ?? internalError;
	const loginHref = buildLoginHref(loginPath, nextPath);

	const runPasskey = async () => {
		if (isBusy) return;
		setInternalError(null);
		setSubmitting(true);
		try {
			await onPasskey?.();
		} catch (err) {
			setInternalError(err instanceof Error ? err.message : 'Passkey sign-in failed.');
		} finally {
			setSubmitting(false);
		}
	};

	const handleSubmit = async () => {
		if (isBusy) return;
		if (!email.trim() || !password) {
			setInternalError('Enter your email and password.');
			return;
		}
		setInternalError(null);
		setSubmitting(true);
		try {
			await onSignIn?.({ email: email.trim(), password });
		} catch (err) {
			setInternalError(err instanceof Error ? err.message : 'Sign-in failed.');
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Card
			data-slot="auth-gate"
			variant="flat"
			size="sm"
			className={cn('w-full border-border bg-card shadow-2xs', className)}
		>
			<CardHeader className="gap-1.5">
				<div className="mb-1 flex items-center gap-3">
					<div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-muted/50 text-foreground">
						<LockIcon className="size-5" aria-hidden="true" />
					</div>
					<div className="min-w-0">
						<CardTitle className="text-base">{title}</CardTitle>
						<CardDescription className="mt-0.5 text-xs">{description}</CardDescription>
					</div>
				</div>
			</CardHeader>

			<CardContent className="grid gap-4">
				{providers.length > 0 || showPasskey ? (
					<div className="grid gap-2">
						{showPasskey ? (
							<Button
								type="button"
								variant="outline"
								disabled={isBusy}
								onClick={() => void runPasskey()}
								className="h-10 w-full justify-center gap-2.5 rounded-lg border-input bg-background text-foreground shadow-2xs hover:bg-muted/50 dark:bg-input/32 dark:hover:bg-input/56"
							>
								<KeyRoundIcon className="size-4 shrink-0" aria-hidden="true" />
								<span>{passkeyLabel}</span>
							</Button>
						) : null}
						{providers.map((provider) => (
							<Button
								key={provider.id}
								type="button"
								variant="outline"
								disabled={isBusy}
								onClick={() => void onProviderClick?.(provider.id)}
								className="h-10 w-full justify-center gap-2.5 rounded-lg border-input bg-background text-foreground shadow-2xs hover:bg-muted/50 dark:bg-input/32 dark:hover:bg-input/56"
							>
								<ProviderLogo id={provider.id} className="size-4 shrink-0" />
								<span>{provider.label}</span>
							</Button>
						))}
					</div>
				) : null}

				{(providers.length > 0 || showPasskey) && showEmailPassword ? (
					<div className="relative flex items-center">
						<Separator className="flex-1" />
						<span className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
							or email
						</span>
						<Separator className="flex-1" />
					</div>
				) : null}

				{showEmailPassword ? (
					<div
						className="grid gap-3"
						onKeyDown={(event) => {
							if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
								event.preventDefault();
								event.stopPropagation();
								void handleSubmit();
							}
						}}
					>
						<div className="grid gap-1.5">
							<Label htmlFor={emailId} className="text-xs font-medium text-foreground/85">
								Email
							</Label>
							<Input
								id={emailId}
								type="email"
								autoComplete="email"
								placeholder="you@company.com"
								value={email}
								onChange={(event) => {
									setEmail(event.target.value);
									if (internalError) setInternalError(null);
								}}
								disabled={isBusy}
							/>
						</div>

						<div className="grid gap-1.5">
							<Label htmlFor={passwordId} className="text-xs font-medium text-foreground/85">
								Password
							</Label>
							<div className="flex gap-2">
								<Input
									id={passwordId}
									type={showPassword ? 'text' : 'password'}
									autoComplete="current-password"
									placeholder="Enter your password"
									value={password}
									onChange={(event) => {
										setPassword(event.target.value);
										if (internalError) setInternalError(null);
									}}
									disabled={isBusy}
								/>
								<Button
									type="button"
									size="icon"
									variant="outline"
									aria-label={showPassword ? 'Hide password' : 'Show password'}
									onClick={() => setShowPassword((prev) => !prev)}
									disabled={isBusy}
									className="h-10 w-10 shrink-0 rounded-lg border-input"
								>
									{showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
								</Button>
							</div>
						</div>

						{errorMessage ? (
							<Alert variant="destructive">
								<AlertDescription>{errorMessage}</AlertDescription>
							</Alert>
						) : null}

						<Button
							type="button"
							disabled={isBusy}
							onClick={() => void handleSubmit()}
							className="h-10 w-full rounded-lg border-transparent bg-foreground text-background shadow-none hover:bg-foreground/90"
						>
							{isBusy ? (
								<>
									<Spinner className="size-4" decorative />
									Signing in…
								</>
							) : (
								submitLabel
							)}
						</Button>
					</div>
				) : null}
				{showPhone ? (
					<>
						{providers.length > 0 || showPasskey || showEmailPassword ? (
							<div className="relative flex items-center">
								<Separator className="flex-1" />
								<span className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
									or phone
								</span>
								<Separator className="flex-1" />
							</div>
						) : null}
						<ContactVerification
							channel="sms"
							disabled={isBusy}
							onSendCode={onPhoneSendCode ? (phone) => onPhoneSendCode(phone) : undefined}
							onVerify={
								onPhoneVerify
									? ({ destination, code }) => onPhoneVerify({ phone: destination, code })
									: undefined
							}
						/>
					</>
				) : null}

				{!showEmailPassword && errorMessage ? (
					<Alert variant="destructive">
						<AlertDescription>{errorMessage}</AlertDescription>
					</Alert>
				) : null}
			</CardContent>

			{showLoginLink ? (
				<CardFooter className="justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
					<span>Need SSO or account recovery?</span>
					<a
						href={loginHref}
						className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
					>
						{loginLinkLabel}
						<ArrowRightIcon className="size-3.5" aria-hidden="true" />
					</a>
				</CardFooter>
			) : null}
		</Card>
	);
}

/** Alias for `AuthGate` when used as an inline sign-in prompt. */
export const SignInPrompt = AuthGate;
export type SignInPromptProps = AuthGateProps;
