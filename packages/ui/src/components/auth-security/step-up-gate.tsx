'use client';

import * as React from 'react';
import { ShieldCheckIcon } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Alert, AlertDescription } from '../alert';
import { Button } from '../button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card';
import { Input } from '../input';
import { Spinner } from '../spinner';
import { OtpInput } from './otp-input';

export type StepUpMethod = 'totp' | 'sms' | 'email' | 'backup';

export interface StepUpProof {
	method: StepUpMethod;
	code: string;
}

export interface StepUpGateProps {
	/** When `true`, renders `children` instead of the re-verification prompt. */
	verified?: boolean;
	title?: string;
	description?: string;
	/** Allowed factors, in display order. Defaults to `['totp']`. */
	methods?: readonly StepUpMethod[];
	/** Masked destination for delivered codes, e.g. "+1 ••• 4812". */
	destination?: string;
	codeLength?: number;
	/** Asks the host to deliver a code for `sms` or `email`. */
	onSendCode?: (method: 'sms' | 'email') => void | Promise<void>;
	/** Submits the proof. Throw to show an error. */
	onVerify?: (proof: StepUpProof) => void | Promise<void>;
	onCancel?: () => void;
	submitLabel?: string;
	pending?: boolean;
	error?: string | null;
	disabled?: boolean;
	children?: React.ReactNode;
	className?: string;
}

const METHOD_LABELS: Record<StepUpMethod, string> = {
	totp: 'Authenticator app',
	sms: 'Text message',
	email: 'Email',
	backup: 'Recovery code',
};

const DEFAULT_METHODS: readonly StepUpMethod[] = ['totp'];

export function StepUpGate({
	verified = false,
	title = 'Confirm it’s you',
	description = 'This action needs a fresh verification.',
	methods = DEFAULT_METHODS,
	destination,
	codeLength = 6,
	onSendCode,
	onVerify,
	onCancel,
	submitLabel = 'Verify',
	pending: controlledPending = false,
	error: controlledError,
	disabled = false,
	children,
	className,
}: StepUpGateProps) {
	const backupId = React.useId();
	const [method, setMethod] = React.useState<StepUpMethod>(methods[0] ?? 'totp');
	const [code, setCode] = React.useState('');
	const [sentMethod, setSentMethod] = React.useState<StepUpMethod | null>(null);
	const [working, setWorking] = React.useState(false);
	const [internalError, setInternalError] = React.useState<string | null>(null);

	if (verified) {
		return <>{children}</>;
	}

	const active = methods.includes(method) ? method : (methods[0] ?? 'totp');
	const delivered = active === 'sms' || active === 'email';
	const awaitingSend = delivered && sentMethod !== active;
	const busy = disabled || controlledPending || working;
	const errorMessage = controlledError ?? internalError;
	const complete = active === 'backup' ? code.trim().length > 0 : code.length === codeLength;

	const run = async (task: () => void | Promise<void>, fallback: string) => {
		setInternalError(null);
		setWorking(true);
		try {
			await task();
			return true;
		} catch (err) {
			setInternalError(err instanceof Error ? err.message : fallback);
			return false;
		} finally {
			setWorking(false);
		}
	};

	const send = async () => {
		if (busy || !delivered) return;
		if (!onSendCode) {
			setInternalError('Sending codes is not configured.');
			return;
		}
		if (await run(() => onSendCode(active), 'Could not send a code. Try again.')) {
			setSentMethod(active);
		}
	};

	const submit = async (value = code) => {
		if (busy) return;
		if (!onVerify) {
			setInternalError('Verification is not configured.');
			return;
		}
		await run(() => onVerify({ method: active, code: value.trim() }), 'Verification failed. Try again.');
	};

	const select = (next: StepUpMethod) => {
		setMethod(next);
		setCode('');
		setInternalError(null);
	};

	return (
		<Card
			data-slot="step-up-gate"
			data-method={active}
			variant="flat"
			size="sm"
			className={cn('w-full border-border bg-card shadow-2xs', className)}
		>
			<CardHeader className="gap-1.5">
				<div className="flex items-center gap-3">
					<div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-muted/50 text-foreground">
						<ShieldCheckIcon className="size-5" aria-hidden="true" />
					</div>
					<div className="min-w-0">
						<CardTitle className="text-base">{title}</CardTitle>
						<CardDescription className="mt-0.5 text-xs">{description}</CardDescription>
					</div>
				</div>
			</CardHeader>

			<CardContent className="grid grid-cols-1 gap-4">
				{methods.length > 1 ? (
					<div role="radiogroup" aria-label="Verification method" className="flex flex-wrap gap-1.5">
						{methods.map((option) => (
							<Button
								key={option}
								type="button"
								role="radio"
								aria-checked={option === active}
								variant={option === active ? 'secondary' : 'ghost'}
								size="sm"
								disabled={busy}
								onClick={() => select(option)}
							>
								{METHOD_LABELS[option]}
							</Button>
						))}
					</div>
				) : null}

				{awaitingSend ? (
					<Button type="button" variant="outline" disabled={busy} onClick={() => void send()}>
						{working ? <Spinner className="size-4" decorative /> : null}
						{active === 'sms' ? 'Text me a code' : 'Email me a code'}
					</Button>
				) : active === 'backup' ? (
					<Input
						id={backupId}
						aria-label="Recovery code"
						placeholder="Enter your recovery code"
						autoComplete="off"
						autoCapitalize="none"
						spellCheck={false}
						value={code}
						onChange={(event) => setCode(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === 'Enter') {
								event.preventDefault();
								event.stopPropagation();
								if (complete) void submit();
							}
						}}
						disabled={busy}
						aria-invalid={Boolean(errorMessage)}
					/>
				) : (
					<OtpInput
						channel={active}
						length={codeLength}
						destination={delivered ? destination : undefined}
						value={code}
						onChange={(next) => {
							setCode(next);
							if (internalError) setInternalError(null);
						}}
						onComplete={(value) => void submit(value)}
						onResend={delivered && onSendCode ? () => onSendCode(active) : undefined}
						disabled={busy}
						invalid={Boolean(errorMessage)}
					/>
				)}

				{errorMessage ? (
					<Alert variant="destructive">
						<AlertDescription>{errorMessage}</AlertDescription>
					</Alert>
				) : null}

				{!awaitingSend ? (
					<div className="flex flex-wrap justify-end gap-2">
						{onCancel ? (
							<Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
								Cancel
							</Button>
						) : null}
						<Button type="button" disabled={busy || !complete} onClick={() => void submit()}>
							{controlledPending || working ? 'Verifying…' : submitLabel}
						</Button>
					</div>
				) : null}
			</CardContent>
		</Card>
	);
}
