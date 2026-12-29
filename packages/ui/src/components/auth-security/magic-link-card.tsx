'use client';

import * as React from 'react';
import { ArrowLeftIcon, CheckCircle2Icon, MailIcon, RefreshCwIcon, SparklesIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Alert, AlertDescription } from '../alert';
import { Button } from '../button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card';
import { Input } from '../input';
import { Label } from '../label';
import { Spinner } from '../spinner';

export type MagicLinkStatus = 'idle' | 'sending' | 'sent' | 'error';

export interface MagicLinkCardProps {
	title?: string;
	description?: string;
	sentTitle?: string;
	sentDescription?: string;
	emailLabel?: string;
	emailPlaceholder?: string;
	submitLabel?: string;
	resendCooldownSeconds?: number;
	/** Controlled email address. */
	email?: string;
	defaultEmail?: string;
	onEmailChange?: (email: string) => void;
	/** Controlled status (`idle`, `sending`, `sent`, `error`). */
	status?: MagicLinkStatus;
	defaultStatus?: MagicLinkStatus;
	/** Async callback invoked when the user requests a magic link. */
	onSend?: (email: string) => void | Promise<void>;
	/** Optional reset handler invoked when clicking "Use another email" in controlled status mode. */
	onReset?: () => void;
	error?: string | null;
	disabled?: boolean;
	className?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function MagicLinkCard({
	title = 'Sign in with a magic link',
	description = 'Enter your email and we will send a one-time sign-in link.',
	sentTitle = 'Check your inbox',
	sentDescription = 'Open the link we sent to finish signing in. It expires in 15 minutes.',
	emailLabel = 'Email address',
	emailPlaceholder = 'you@company.com',
	submitLabel = 'Send magic link',
	resendCooldownSeconds = 30,
	email: controlledEmail,
	defaultEmail = '',
	onEmailChange,
	status: controlledStatus,
	defaultStatus = 'idle',
	onSend,
	onReset,
	error: controlledError,
	disabled = false,
	className,
}: MagicLinkCardProps) {
	const inputId = React.useId();
	const [email, setEmail] = useControllableState<string>({
		prop: controlledEmail,
		defaultProp: defaultEmail,
		onChange: onEmailChange,
	});
	const [internalStatus, setInternalStatus] = React.useState<MagicLinkStatus>(defaultStatus);
	const [internalError, setInternalError] = React.useState<string | null>(null);
	const [cooldown, setCooldown] = React.useState(0);

	const status = controlledStatus ?? internalStatus;
	const errorMessage = controlledError ?? internalError;

	React.useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setInterval(() => {
			setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
		}, 1000);
		return () => clearInterval(timer);
	}, [cooldown]);

	const triggerSend = async (targetEmail: string) => {
		const trimmed = targetEmail.trim();
		if (!EMAIL_PATTERN.test(trimmed)) {
			setInternalError('Enter a valid email address.');
			setInternalStatus('error');
			return;
		}
		if (!onSend) {
			setInternalError('Magic link handler is not configured.');
			setInternalStatus('error');
			return;
		}
		setInternalError(null);
		setInternalStatus('sending');
		try {
			await onSend(trimmed);
			setInternalStatus('sent');
			setCooldown(resendCooldownSeconds);
		} catch (err) {
			setInternalStatus('error');
			setInternalError(err instanceof Error ? err.message : 'Unable to send magic link.');
		}
	};

	const handleSubmit = () => {
		if (disabled || status === 'sending') return;
		void triggerSend(email);
	};

	const handleReset = () => {
		setInternalError(null);
		setInternalStatus('idle');
		setCooldown(0);
		onReset?.();
	};

	const canReset = controlledStatus === undefined || Boolean(onReset);

	const isSent = status === 'sent';

	return (
		<Card
			data-slot="magic-link-card"
			data-status={status}
			variant="flat"
			size="sm"
			className={cn('w-full border-border bg-card shadow-2xs', className)}
		>
			<CardHeader className="gap-1.5">
				<div className="mb-1 flex items-center gap-3">
					<div
						className={cn(
							'grid size-10 shrink-0 place-items-center rounded-xl border',
							isSent
								? 'border-success/30 bg-success/12 text-success'
								: 'border-border bg-muted/50 text-foreground',
						)}
					>
						{isSent ? (
							<CheckCircle2Icon className="size-5" aria-hidden="true" />
						) : (
							<SparklesIcon className="size-5" aria-hidden="true" />
						)}
					</div>
					<div className="min-w-0">
						<CardTitle className="text-base">{isSent ? sentTitle : title}</CardTitle>
						<CardDescription className="mt-0.5 text-xs">
							{isSent ? sentDescription : description}
						</CardDescription>
					</div>
				</div>
			</CardHeader>

			<CardContent>
				{isSent ? (
					<div className="grid gap-3">
						<div className="flex items-center gap-2.5 rounded-lg border border-input bg-muted/35 px-3 py-2.5 text-sm">
							<MailIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							<span className="truncate font-medium text-foreground">{email}</span>
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={disabled || cooldown > 0}
								onClick={() => void triggerSend(email)}
							>
								<RefreshCwIcon className="size-3.5" />
								{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend link'}
							</Button>

							{canReset ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={disabled}
									onClick={handleReset}
									className="text-muted-foreground hover:text-foreground"
								>
									<ArrowLeftIcon className="size-3.5" />
									Use another email
								</Button>
							) : null}
						</div>
					</div>
				) : (
					<div
						className="grid gap-3"
						onKeyDown={(event) => {
							if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
								event.preventDefault();
								event.stopPropagation();
								handleSubmit();
							}
						}}
					>
						<div className="grid gap-1.5">
							<Label htmlFor={inputId} className="text-xs font-medium text-foreground/85">
								{emailLabel}
							</Label>
							<Input
								id={inputId}
								type="email"
								autoComplete="email"
								value={email}
								onChange={(event) => {
									setEmail(event.target.value);
									if (internalError) setInternalError(null);
								}}
								placeholder={emailPlaceholder}
								disabled={disabled || status === 'sending'}
								aria-invalid={Boolean(errorMessage)}
							/>
						</div>

						{errorMessage ? (
							<Alert variant="destructive">
								<AlertDescription>{errorMessage}</AlertDescription>
							</Alert>
						) : null}

						<Button
							type="button"
							disabled={disabled || status === 'sending' || !email.trim()}
							onClick={handleSubmit}
							className="h-10 w-full border-transparent bg-foreground text-background shadow-none hover:bg-foreground/90"
						>
							{status === 'sending' ? (
								<>
									<Spinner className="size-4" decorative />
									Sending link…
								</>
							) : (
								<>
									<MailIcon className="size-4" />
									{submitLabel}
								</>
							)}
						</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
