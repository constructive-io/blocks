'use client';

import * as React from 'react';
import { CheckCircle2Icon, PencilIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Input } from '../input';
import type { PhoneCountry } from '../phone-input';
import { Spinner } from '../spinner';
import { OtpInput } from './otp-input';

// Loaded on demand so email-only hosts never need the optional `react-phone-number-input` peer.
const PhoneInput = React.lazy(() => import('../phone-input').then((module) => ({ default: module.PhoneInput })));

export type ContactVerificationChannel = 'sms' | 'email';
export type ContactVerificationStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'verified';

/** The proof a form submits: the server gate checks `code` against `destination`. */
export interface ContactVerificationValue {
	channel: ContactVerificationChannel;
	/** E.164 phone number for `sms`, an email address for `email`. */
	destination: string;
	code: string;
}

export interface ContactVerificationProps {
	/** `sms` collects a phone number, `email` an email address. Defaults to `sms`. */
	channel?: ContactVerificationChannel;
	value?: ContactVerificationValue | null;
	defaultValue?: ContactVerificationValue | null;
	onChange?: (value: ContactVerificationValue) => void;
	/** Controlled step. When omitted the step follows `onSendCode` and `onVerify`. */
	status?: ContactVerificationStatus;
	/** Asks the host to deliver a code. Throw to show an error and stay on the entry step. */
	onSendCode?: (destination: string, channel: ContactVerificationChannel) => void | Promise<void>;
	/**
	 * Optional early check once the code is complete; the server gate still
	 * verifies on submit. Return a promise to show the verified state when it
	 * resolves, or return nothing and drive `status` yourself.
	 */
	onVerify?: (value: ContactVerificationValue) => void | Promise<void>;
	codeLength?: number;
	resendCooldownSeconds?: number;
	defaultCountry?: PhoneCountry;
	placeholder?: string;
	sendLabel?: string;
	verifiedLabel?: string;
	error?: string | null;
	disabled?: boolean;
	id?: string;
	name?: string;
	className?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164 = /^\+[1-9]\d{6,14}$/;

function isDestinationValid(channel: ContactVerificationChannel, destination: string): boolean {
	return channel === 'sms' ? E164.test(destination) : EMAIL.test(destination.trim());
}

export function ContactVerification({
	channel = 'sms',
	value,
	defaultValue = null,
	onChange,
	status: controlledStatus,
	onSendCode,
	onVerify,
	codeLength = 6,
	resendCooldownSeconds = 30,
	defaultCountry,
	placeholder,
	sendLabel,
	verifiedLabel,
	error: controlledError,
	disabled = false,
	id,
	name,
	className,
}: ContactVerificationProps) {
	const [current, setCurrent] = useControllableState<ContactVerificationValue | null>({
		prop: value,
		defaultProp: defaultValue,
		onChange: (next) => {
			if (next) onChange?.(next);
		},
	});
	const [internalStatus, setInternalStatus] = React.useState<ContactVerificationStatus>('idle');
	const [internalError, setInternalError] = React.useState<string | null>(null);

	const status = controlledStatus ?? internalStatus;
	const errorMessage = controlledError ?? internalError;
	const destination = current?.channel === channel ? current.destination : '';
	const code = current?.channel === channel ? current.code : '';
	const busy = disabled || status === 'sending' || status === 'verifying';
	const noun = channel === 'sms' ? 'phone number' : 'email address';

	const update = (patch: Partial<ContactVerificationValue>) => {
		setCurrent({ channel, destination, code, ...patch });
	};

	const send = async () => {
		if (busy) return;
		const target = channel === 'email' ? destination.trim() : destination;
		if (!isDestinationValid(channel, target)) {
			setInternalError(`Enter a valid ${noun}.`);
			return;
		}
		if (!onSendCode) {
			setInternalError('Sending codes is not configured.');
			return;
		}
		setInternalError(null);
		setInternalStatus('sending');
		try {
			await onSendCode(target, channel);
			update({ destination: target, code: '' });
			setInternalStatus('sent');
		} catch (err) {
			setInternalStatus('idle');
			setInternalError(err instanceof Error ? err.message : 'Could not send a code. Try again.');
		}
	};

	const verify = async (complete: string) => {
		if (!onVerify) return;
		setInternalError(null);
		try {
			const result = onVerify({ channel, destination, code: complete });
			// A host that answers synchronously reports the outcome through `status`.
			if (!result) return;
			setInternalStatus('verifying');
			await result;
			setInternalStatus('verified');
		} catch (err) {
			setInternalStatus('sent');
			setInternalError(err instanceof Error ? err.message : 'That code did not match. Try again.');
		}
	};

	const changeDestination = () => {
		if (busy) return;
		setInternalError(null);
		setInternalStatus('idle');
		update({ code: '' });
	};

	return (
		<div
			data-slot="contact-verification"
			data-channel={channel}
			data-status={status}
			className={cn('grid gap-3', className)}
		>
			{name ? <input type="hidden" name={name} value={current ? JSON.stringify(current) : ''} /> : null}

			{status === 'idle' || status === 'sending' ? (
				<div
					className="flex flex-wrap items-start gap-2"
					onKeyDown={(event) => {
						if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
							event.preventDefault();
							event.stopPropagation();
							void send();
						}
					}}
				>
					<div className="min-w-48 flex-1">
						{channel === 'sms' ? (
							<React.Suspense fallback={<Input id={id} type="tel" disabled placeholder={placeholder} />}>
								<PhoneInput
								id={id}
								value={destination}
								onChange={(next) => {
									update({ destination: next });
									if (internalError) setInternalError(null);
								}}
								defaultCountry={defaultCountry}
								placeholder={placeholder}
								disabled={busy}
								invalid={Boolean(errorMessage)}
								/>
							</React.Suspense>
						) : (
							<Input
								id={id}
								type="email"
								autoComplete="email"
								placeholder={placeholder ?? 'you@company.com'}
								value={destination}
								onChange={(event) => {
									update({ destination: event.target.value });
									if (internalError) setInternalError(null);
								}}
								disabled={busy}
								aria-invalid={Boolean(errorMessage)}
							/>
						)}
					</div>
					<Button type="button" variant="outline" disabled={busy} onClick={() => void send()} className="h-10">
						{status === 'sending' ? (
							<>
								<Spinner className="size-4" decorative />
								Sending…
							</>
						) : (
							(sendLabel ?? (channel === 'sms' ? 'Text me a code' : 'Email me a code'))
						)}
					</Button>
				</div>
			) : (
				<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-input bg-muted/40 px-3 py-2 text-sm">
					<span className="flex min-w-0 items-center gap-2">
						{status === 'verified' ? (
							<CheckCircle2Icon className="size-4 shrink-0 text-success" aria-hidden="true" />
						) : null}
						<span className="truncate font-medium text-foreground">{destination}</span>
						{status === 'verified' ? (
							<span role="status" className="text-xs text-success">
								{verifiedLabel ?? 'Verified'}
							</span>
						) : null}
					</span>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						disabled={busy}
						onClick={changeDestination}
						className="h-7 px-2 text-xs"
					>
						<PencilIcon className="size-3" />
						Change
					</Button>
				</div>
			)}

			{status === 'sent' || status === 'verifying' ? (
				<OtpInput
					channel={channel}
					length={codeLength}
					destination={destination}
					value={code}
					onChange={(next) => {
						update({ code: next });
						if (internalError) setInternalError(null);
					}}
					onComplete={(complete) => void verify(complete)}
					onResend={onSendCode ? () => onSendCode(destination, channel) : undefined}
					initialCooldownSeconds={resendCooldownSeconds}
					resendCooldownSeconds={resendCooldownSeconds}
					disabled={busy}
					invalid={Boolean(errorMessage)}
				/>
			) : null}

			{errorMessage ? (
				<p role="alert" className="text-xs text-destructive">
					{errorMessage}
				</p>
			) : null}
		</div>
	);
}
