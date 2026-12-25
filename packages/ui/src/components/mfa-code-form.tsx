'use client';

import { useId } from 'react';

import { cn } from '../lib/utils';
import { Alert, AlertDescription } from './alert';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { Field, FieldDescription, FieldLabel, FieldTitle } from './field';
import { Input } from './input';
import { InputOtp } from './input-otp';

export type MfaCodeMode = 'totp' | 'backup' | 'code';
export type MfaDeliveryMethod = 'email' | 'sms';

const LABELS = { totp: 'Authenticator code', code: 'Verification code', backup: 'Recovery code' };
const DELIVERY_LABELS = { email: 'Email me a code', sms: 'Text me a code' };
const RECOVERY_CODE = /^(?:[a-f0-9]{8}|[a-f0-9]{32})$/i;

export interface MfaCodeFormProps {
	mode: MfaCodeMode;
	value: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	onCancel?: () => void;
	onModeChange?: (mode: 'totp' | 'backup') => void;
	pending?: boolean;
	sending?: boolean;
	error?: string | null;
	notice?: string | null;
	submitLabel?: string;
	pendingLabel?: string;
	cancelLabel?: string;
	label?: string;
	accountLabel?: string;
	description?: string;
	codeLength?: number;
	align?: 'start' | 'center';
	layout?: 'default' | 'stack';
	trustDevice?: boolean;
	onTrustDeviceChange?: (checked: boolean) => void;
	trustDeviceLabel?: string;
	deliveryMethods?: readonly MfaDeliveryMethod[];
	onSendCode?: (method: MfaDeliveryMethod) => void;
	onResend?: () => void;
	resendLabel?: string;
	secondaryAction?: { label: string; onClick: () => void };
	className?: string;
}

export function MfaCodeForm({
	mode,
	value,
	onChange,
	onSubmit,
	onCancel,
	onModeChange,
	pending = false,
	sending = false,
	error,
	notice,
	submitLabel = 'Verify',
	pendingLabel = 'Verifying…',
	cancelLabel = 'Cancel',
	label = LABELS[mode],
	accountLabel,
	description,
	codeLength = 6,
	align = 'start',
	layout = 'default',
	trustDevice = false,
	onTrustDeviceChange,
	trustDeviceLabel = 'Trust this device',
	deliveryMethods,
	onSendCode,
	onResend,
	resendLabel = 'Resend',
	secondaryAction,
	className,
}: MfaCodeFormProps) {
	const id = useId();
	const descriptionId = `${id}-description`;
	const errorId = `${id}-error`;
	const trustId = `${id}-trust`;
	const isRecovery = mode === 'backup';
	const isCentered = align === 'center';
	const isStack = layout === 'stack';
	const isBusy = pending || sending;
	const statusMessage = !error ? (sending ? 'Sending a code…' : notice) : null;
	const isValid = isRecovery
		? RECOVERY_CODE.test(value.trim())
		: value.length === codeLength && /^\d+$/.test(value);
	const defaultDescription = isRecovery
		? 'Enter one unused recovery code. Each code works once.'
		: `Enter the ${codeLength}-digit code ${mode === 'totp' ? 'from your authenticator app' : 'we sent you'}.`;
	const describedBy = error ? `${descriptionId} ${errorId}` : descriptionId;
	const cancel = onCancel && (
		<Button type='button' variant={isStack ? 'outline' : 'ghost'} onClick={onCancel} disabled={isBusy}>
			{cancelLabel}
		</Button>
	);
	const nextMode = mode === 'totp' ? 'backup' : 'totp';
	const canSend = !isRecovery && onSendCode && Boolean(deliveryMethods?.length);

	return (
		<form
			className={cn('flex flex-col gap-5', isCentered && 'gap-6 text-center', isStack && 'gap-6', className)}
			onSubmit={(event) => {
				event.preventDefault();
				if (isValid && !isBusy) onSubmit();
			}}
		>
			<Field data-invalid={Boolean(error)} data-disabled={isBusy}>
				{isRecovery ? (
					<FieldLabel className={cn(isCentered && 'mx-auto')} htmlFor={id}>{label}</FieldLabel>
				) : (
					<FieldTitle className={cn(isCentered && 'mx-auto')}>{label}</FieldTitle>
				)}
				<FieldDescription id={descriptionId} className={cn(isCentered && 'mx-auto max-w-sm text-center')}>
					{accountLabel ? `Verify access to ${accountLabel}. ` : ''}
					{description ?? defaultDescription}
				</FieldDescription>
				{isRecovery ? (
					<Input
						id={id}
						className={cn(isCentered && 'mx-auto max-w-sm text-center')}
						value={value}
						onChange={(event) => onChange(event.target.value)}
						disabled={isBusy}
						aria-invalid={Boolean(error)}
						aria-describedby={describedBy}
						autoComplete='off'
						autoCapitalize='none'
						spellCheck={false}
						placeholder='Enter your recovery code'
					/>
				) : (
					<InputOtp
						className={cn(isCentered && 'mx-auto justify-center', isStack && 'max-w-none sm:[&>div]:max-w-none')}
						length={codeLength}
						value={value}
						onChange={onChange}
						isDisabled={isBusy}
						isInvalid={Boolean(error)}
						groupEvery={codeLength === 6 ? 3 : undefined}
						aria-label={label}
						aria-describedby={describedBy}
					/>
				)}
			</Field>
			<div role='status' aria-live='polite' className='empty:absolute'>
				{statusMessage && (
					<Alert role='none' variant='info'>
						<AlertDescription>{statusMessage}</AlertDescription>
					</Alert>
				)}
			</div>
			{error && (
				<Alert variant='destructive'>
					<AlertDescription id={errorId}>{error}</AlertDescription>
				</Alert>
			)}
			{!isRecovery && onTrustDeviceChange && (
				<FieldLabel className={cn('items-center', isCentered && 'mx-auto')} htmlFor={trustId}>
					<Checkbox
						id={trustId}
						checked={trustDevice}
						onCheckedChange={onTrustDeviceChange}
						disabled={isBusy}
					/>
					{trustDeviceLabel}
				</FieldLabel>
			)}
			<div className={cn('flex flex-wrap items-center gap-2', isStack ? 'justify-end' : isCentered && 'justify-center')}>
				{isStack && cancel}
				<Button type='submit' disabled={!isValid || isBusy}>
					{pending ? pendingLabel : submitLabel}
				</Button>
				{!isStack && cancel}
			</div>
			{(canSend || (!isRecovery && onResend) || secondaryAction || onModeChange) && (
				<div className={cn('flex flex-wrap items-center gap-2', isCentered && 'justify-center')}>
					{canSend && deliveryMethods?.map((method) => (
						<Button key={method} type='button' variant='outline' size='sm' onClick={() => onSendCode(method)} disabled={isBusy}>
							{DELIVERY_LABELS[method]}
						</Button>
					))}
					{!isRecovery && onResend && (
						<Button type='button' variant='link' size='sm' onClick={onResend} disabled={isBusy}>{resendLabel}</Button>
					)}
					{secondaryAction && (
						<Button type='button' variant='link' size='sm' onClick={secondaryAction.onClick} disabled={isBusy}>
							{secondaryAction.label}
						</Button>
					)}
					{onModeChange && (
						<Button type='button' variant='link' size='sm' onClick={() => onModeChange(nextMode)} disabled={isBusy}>
							{nextMode === 'backup' ? 'Use a recovery code' : 'Use an authenticator code'}
						</Button>
					)}
				</div>
			)}
		</form>
	);
}
