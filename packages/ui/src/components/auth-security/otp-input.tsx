'use client';

import * as React from 'react';
import { MailIcon, RefreshCwIcon, ShieldIcon, SmartphoneIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Button } from '../button';
import { InputOtp } from '../input-otp';

export type OtpChannel = 'email' | 'sms' | 'totp';

export interface OtpInputProps {
	/** Number of digits in the one-time code. Defaults to 6. */
	length?: number;
	/** Delivery channel for contextual copy and icon. */
	channel?: OtpChannel;
	/** Optional masked destination, e.g. "a***@studio.example" or "+1 ••• 4812". */
	destination?: string;
	/** Controlled code value. */
	value?: string;
	/** Initial value for uncontrolled usage. */
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Fires when all slots are filled with a complete code. */
	onComplete?: (value: string) => void;
	/** Resend handler. When provided (or when `resendCooldownSeconds > 0`), renders the resend control. */
	onResend?: () => void | Promise<void>;
	/** Initial cooldown in seconds before the resend button becomes active. Defaults to 0. */
	initialCooldownSeconds?: number;
	/** Cooldown duration started after each resend click. Defaults to 30. */
	resendCooldownSeconds?: number;
	resendLabel?: string;
	disabled?: boolean;
	invalid?: boolean;
	error?: string | null;
	groupEvery?: number;
	size?: 'default' | 'sm';
	id?: string;
	name?: string;
	'aria-label'?: string;
	className?: string;
}

const CHANNEL_META: Record<OtpChannel, { label: string; hint: string; icon: React.ComponentType<{ className?: string }> }> = {
	email: {
		label: 'Email verification code',
		hint: 'Enter the code sent to your email.',
		icon: MailIcon,
	},
	sms: {
		label: 'SMS verification code',
		hint: 'Enter the code texted to your phone.',
		icon: SmartphoneIcon,
	},
	totp: {
		label: 'Authenticator code',
		hint: 'Enter the 6-digit code from your authenticator app.',
		icon: ShieldIcon,
	},
};

export function OtpInput({
	length = 6,
	channel = 'email',
	destination,
	value,
	defaultValue = '',
	onChange,
	onComplete,
	onResend,
	initialCooldownSeconds = 0,
	resendCooldownSeconds = 30,
	resendLabel = 'Resend code',
	disabled = false,
	invalid = false,
	error,
	groupEvery,
	size = 'default',
	id,
	name,
	'aria-label': ariaLabel,
	className,
}: OtpInputProps) {
	const [code, setCode] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [cooldown, setCooldown] = React.useState(initialCooldownSeconds);
	const [resending, setResending] = React.useState(false);

	React.useEffect(() => {
		if (cooldown <= 0) return;
		const timer = setInterval(() => {
			setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
		}, 1000);
		return () => clearInterval(timer);
	}, [cooldown]);

	const meta = CHANNEL_META[channel];
	const ChannelIcon = meta.icon;
	const showResend = channel !== 'totp' && (Boolean(onResend) || initialCooldownSeconds > 0);
	const effectiveGroupEvery = groupEvery ?? (length === 6 ? 3 : undefined);
	const isInvalid = invalid || Boolean(error);

	const handleResend = async () => {
		if (disabled || resending || cooldown > 0) return;
		setResending(true);
		try {
			await onResend?.();
			setCooldown(resendCooldownSeconds);
		} finally {
			setResending(false);
		}
	};

	return (
		<div data-slot="otp-input" data-channel={channel} id={id} className={cn('grid grid-cols-1 gap-2.5', className)}>
			{name ? <input type="hidden" name={name} value={code} /> : null}

			<div className="flex items-center gap-1.5 text-xs text-muted-foreground">
				<ChannelIcon className="size-3.5 shrink-0" aria-hidden="true" />
				<span className="min-w-0 truncate">
					{destination ? `Sent to ${destination}` : meta.hint}
				</span>
			</div>

			<InputOtp
				length={length}
				value={code}
				onChange={setCode}
				onComplete={onComplete}
				isDisabled={disabled}
				isInvalid={isInvalid}
				groupEvery={effectiveGroupEvery}
				size={size}
				aria-label={ariaLabel ?? meta.label}
			/>

			<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
				<span className="text-muted-foreground">
					{code.length}/{length} digits · paste supported
				</span>

				{showResend ? (
					<Button
						type="button"
						variant="ghost"
						size="xs"
						disabled={disabled || resending || cooldown > 0}
						onClick={handleResend}
						className="h-7 px-2 text-xs text-foreground"
					>
						<RefreshCwIcon className={cn('size-3', resending && 'animate-spin')} />
						{cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : resendLabel}
					</Button>
				) : null}
			</div>

			{error ? (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			) : null}
		</div>
	);
}
