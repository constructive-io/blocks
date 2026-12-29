'use client';

import * as React from 'react';
import { AlertCircleIcon, CheckIcon, RefreshCwIcon, ShieldCheckIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Spinner } from '../spinner';

export type TurnstileStatus = 'idle' | 'pending' | 'verified' | 'error' | 'expired';
export type CaptchaProvider = 'turnstile' | 'hcaptcha' | 'recaptcha';

const PROVIDER_NAMES: Record<CaptchaProvider, string> = {
	turnstile: 'Turnstile',
	hcaptcha: 'hCaptcha',
	recaptcha: 'reCAPTCHA',
};

export interface TurnstileFieldProps {
	/** Challenge provider shown in the widget. Defaults to `turnstile`. */
	provider?: CaptchaProvider;
	/** Cloudflare Turnstile site key (passed to a host adapter or displayed in diagnostics). */
	siteKey?: string;
	/** Optional Turnstile action identifier (e.g. "submit-form", "login"). */
	action?: string;
	/** Controlled verification token output. */
	value?: string | null;
	/** Initial token for uncontrolled usage. */
	defaultValue?: string | null;
	/** Fires with the issued token on verification, or `null` when reset/cleared. */
	onChange?: (token: string | null) => void;
	/** Controlled challenge status. When omitted, status is derived from `value` and user interaction. */
	status?: TurnstileStatus;
	/** Optional async verifier. Resolves to a token string (or void when updating controlled state externally), or throws an Error to enter the error state. */
	onVerify?: () => string | void | Promise<string | void>;
	/** Error message shown when `status === 'error'` or verification rejects. */
	error?: string | null;
	/** Label inside the challenge widget. */
	label?: string;
	/** Compact single-row layout for dense forms. */
	compact?: boolean;
	disabled?: boolean;
	id?: string;
	name?: string;
	className?: string;
}

function CloudflareMark({ className }: { className?: string }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 32 20" fill="none" className={className}>
			<path
				d="M22.4 15.2H7.1c-2.3 0-4.1-1.8-4.1-4 0-2 1.4-3.7 3.4-4 .5-2.6 2.8-4.6 5.6-4.6 2.6 0 4.8 1.7 5.5 4.1.6-.3 1.3-.5 2-.5 2.4 0 4.4 1.9 4.5 4.3 1.7.3 3 1.8 3 3.5 0 2-1.6 3.6-3.6 3.6h-1z"
				fill="#F38020"
			/>
			<path
				d="M24.2 10.6c-.4 0-.8.1-1.1.2.4 1.1.1 2.4-.7 3.3-.6.7-1.4 1.1-2.3 1.1h4.1c1.3 0 2.3-1 2.3-2.3s-1-2.3-2.3-2.3z"
				fill="#FAAE40"
			/>
		</svg>
	);
}

export function TurnstileField({
	siteKey,
	action: _action,
	value,
	defaultValue = null,
	onChange,
	status: controlledStatus,
	onVerify,
	error: controlledError,
	label = 'Verify you are human',
	compact = false,
	disabled = false,
	id,
	name,
	className,
	provider = 'turnstile',
}: TurnstileFieldProps) {
	const [token, setToken] = useControllableState<string | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [internalStatus, setInternalStatus] = React.useState<TurnstileStatus>(() =>
		(value ?? defaultValue) ? 'verified' : 'idle',
	);
	const [internalError, setInternalError] = React.useState<string | null>(null);

	const status: TurnstileStatus =
		controlledStatus ??
		(controlledError ? 'error' : token ? 'verified' : internalStatus);
	const errorMessage = controlledError ?? internalError;

	const runVerification = React.useCallback(async () => {
		if (disabled || status === 'pending') return;
		if (!onVerify) {
			setToken(null);
			setInternalStatus('error');
			setInternalError('Verification handler is not configured.');
			return;
		}
		setInternalError(null);
		setInternalStatus('pending');
		try {
			const issued = await onVerify();
			if (typeof issued === 'string' && issued.length > 0) {
				setToken(issued);
				setInternalStatus('verified');
			}
		} catch (err) {
			setToken(null);
			setInternalStatus('error');
			setInternalError(err instanceof Error ? err.message : 'Verification failed. Please retry.');
		}
	}, [disabled, onVerify, setToken, status]);

	const reset = React.useCallback(() => {
		if (disabled) return;
		setToken(null);
		setInternalError(null);
		setInternalStatus('idle');
	}, [disabled, setToken]);

	const statusCopy =
		status === 'verified'
			? 'Success!'
			: status === 'pending'
				? 'Verifying…'
				: status === 'expired'
					? 'Challenge expired'
					: status === 'error'
						? (errorMessage ?? 'Verification failed')
						: label;

	return (
		<div
			data-slot="turnstile-field"
			data-status={status}
			data-provider={provider}
			data-site-key={siteKey}
			className={cn(
				'flex w-full items-center justify-between gap-3 rounded-lg border bg-background px-3.5 shadow-2xs transition-colors dark:bg-input/32',
				compact ? 'min-h-12 py-2' : 'min-h-16 py-3',
				status === 'error'
					? 'border-destructive/60'
					: status === 'verified'
						? 'border-success/50'
						: 'border-input',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={token ?? ''} /> : null}

			<div className="flex min-w-0 items-center gap-3">
				{status === 'verified' ? (
					<span
						className="grid size-7 shrink-0 place-items-center rounded-md bg-success/14 text-success"
						aria-hidden="true"
					>
						<CheckIcon className="size-4 stroke-[2.5]" />
					</span>
				) : status === 'pending' ? (
					<span
						className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-muted/40 text-muted-foreground"
						aria-hidden="true"
					>
						<Spinner className="size-4" decorative />
					</span>
				) : status === 'error' || status === 'expired' ? (
					<span
						className="grid size-7 shrink-0 place-items-center rounded-md bg-destructive/12 text-destructive"
						aria-hidden="true"
					>
						<AlertCircleIcon className="size-4" />
					</span>
				) : (
					<button
						id={id}
						type="button"
						disabled={disabled}
						onClick={runVerification}
						aria-label={label}
						className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md border border-input bg-background shadow-2xs transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 dark:bg-input/40"
					>
						<span className="sr-only">{label}</span>
					</button>
				)}

				<div className="min-w-0">
					<div className="flex items-center gap-2">
						{status === 'idle' ? (
							<button
								type="button"
								disabled={disabled}
								onClick={runVerification}
								className="cursor-pointer text-left text-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:underline"
							>
								{statusCopy}
							</button>
						) : (
							<span
								role={status === 'error' ? 'alert' : 'status'}
								className={cn(
									'truncate text-sm font-medium',
									status === 'verified' && 'text-success',
									status === 'error' && 'text-destructive',
									status === 'expired' && 'text-warning-foreground',
									status === 'pending' && 'text-muted-foreground',
								)}
							>
								{statusCopy}
							</span>
						)}
					</div>

					{status === 'verified' && token ? (
						<p className="truncate font-mono text-[11px] text-muted-foreground" title={token}>
							Token: {token.slice(0, 18)}…
						</p>
					) : status === 'error' || status === 'expired' ? (
						<Button
							type="button"
							variant="link"
							size="xs"
							onClick={runVerification}
							disabled={disabled}
							className="h-auto p-0 text-xs text-foreground"
						>
							<RefreshCwIcon className="size-3" />
							Retry challenge
						</Button>
					) : null}
				</div>
			</div>

			<div className="flex shrink-0 items-center gap-2">
				{status === 'verified' && !controlledStatus ? (
					<Button
						type="button"
						variant="ghost"
						size="icon-xs"
						aria-label="Reset verification"
						onClick={reset}
						disabled={disabled}
						className="text-muted-foreground hover:text-foreground"
					>
						<RefreshCwIcon className="size-3.5" />
					</Button>
				) : null}

				<div className="flex flex-col items-end text-right leading-none">
					<div className="flex items-center gap-1">
						{provider === 'turnstile' ? <CloudflareMark className="h-3.5 w-5" /> : null}
						<span className="text-[11px] font-semibold tracking-tight text-foreground">
							{PROVIDER_NAMES[provider]}
						</span>
					</div>
					{!compact ? (
						<span className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
							<ShieldCheckIcon className="size-2.5" aria-hidden="true" />
							Privacy · Terms
						</span>
					) : null}
				</div>
			</div>
		</div>
	);
}

/** Provider-neutral name for the bot challenge widget. */
export const BotChallengeField = TurnstileField;
export type BotChallengeFieldProps = TurnstileFieldProps;
