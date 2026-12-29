'use client';

import * as React from 'react';
import { CheckCircle2Icon, CheckIcon, CopyIcon, KeyRoundIcon, QrCodeIcon, ShieldCheckIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Alert, AlertDescription } from '../alert';
import { Badge } from '../badge';
import { Button } from '../button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card';
import { Input } from '../input';
import { InputOtp } from '../input-otp';
import { Label } from '../label';
import { Spinner } from '../spinner';

export interface TotpSetupCardProps {
	title?: string;
	description?: string;
	/** Issuer name shown in the authenticator setup context (e.g. "Constructive"). */
	issuer?: string;
	/** Account email or identifier (e.g. "dan@constructive.io"). */
	accountName?: string;
	/** Base32 secret key to display and copy. */
	secret: string;
	/** Optional custom QR code node (e.g. from a QR plugin/renderer). When omitted, manual setup key mode is shown. */
	qrSlot?: React.ReactNode;
	/** Recovery codes shown after verification (or when `showRecoveryCodes` is true). */
	recoveryCodes?: readonly string[];
	/** Controlled verified state. */
	verified?: boolean;
	defaultVerified?: boolean;
	onVerifiedChange?: (verified: boolean) => void;
	/** Async verification handler invoked with the 6-digit code. Throw an Error to show an error message. */
	onVerify?: (code: string) => void | Promise<void>;
	onCopySecret?: (secret: string) => void;
	onCopyRecoveryCodes?: (codes: readonly string[]) => void;
	/** Show recovery codes immediately even before verification. */
	showRecoveryCodes?: boolean;
	error?: string | null;
	disabled?: boolean;
	className?: string;
}

const DEFAULT_RECOVERY_CODES = [
	'A4F9-2K8M',
	'C7P2-9X4L',
	'D3N8-6V1R',
	'F9Q5-3W7T',
	'H2M6-8Y4B',
	'J5K1-7Z9C',
];

function formatSecret(secret: string): string {
	return secret.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();
}

async function copyText(text: string): Promise<void> {
	if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(text);
	}
}

export function TotpSetupCard({
	title = 'Set up authenticator app',
	description,
	issuer = 'Constructive',
	accountName,
	secret,
	qrSlot,
	recoveryCodes = DEFAULT_RECOVERY_CODES,
	verified: controlledVerified,
	defaultVerified = false,
	onVerifiedChange,
	onVerify,
	onCopySecret,
	onCopyRecoveryCodes,
	showRecoveryCodes = false,
	error: controlledError,
	disabled = false,
	className,
}: TotpSetupCardProps) {
	const secretId = React.useId();
	const [verified, setVerified] = useControllableState<boolean>({
		prop: controlledVerified,
		defaultProp: defaultVerified,
		onChange: onVerifiedChange,
	});
	const [code, setCode] = React.useState('');
	const [verifying, setVerifying] = React.useState(false);
	const [internalError, setInternalError] = React.useState<string | null>(null);
	const [copiedSecret, setCopiedSecret] = React.useState(false);
	const [copiedCodes, setCopiedCodes] = React.useState(false);

	const errorMessage = controlledError ?? internalError;
	const formattedSecret = formatSecret(secret);
	const resolvedDescription =
		description ??
		(qrSlot
			? 'Scan the QR code with 1Password, Google Authenticator, or Authy, then verify with a 6-digit code.'
			: 'Enter the manual setup key in 1Password, Google Authenticator, or Authy, then verify with a 6-digit code.');

	const handleCopySecret = async () => {
		try {
			await copyText(secret);
		} catch {
			// Clipboard API may be unavailable in non-secure contexts.
		}
		onCopySecret?.(secret);
		setCopiedSecret(true);
		setTimeout(() => setCopiedSecret(false), 1800);
	};

	const handleCopyRecoveryCodes = async () => {
		try {
			await copyText(recoveryCodes.join('\n'));
		} catch {
			// Clipboard API may be unavailable in non-secure contexts.
		}
		onCopyRecoveryCodes?.(recoveryCodes);
		setCopiedCodes(true);
		setTimeout(() => setCopiedCodes(false), 1800);
	};

	const handleVerify = async () => {
		if (disabled || verifying || code.length !== 6) return;
		if (!onVerify) {
			setInternalError('Verification handler is not configured.');
			return;
		}
		setInternalError(null);
		setVerifying(true);
		try {
			await onVerify(code);
			setVerified(true);
		} catch (err) {
			setInternalError(err instanceof Error ? err.message : 'Invalid verification code.');
		} finally {
			setVerifying(false);
		}
	};

	return (
		<Card
			data-slot="totp-setup-card"
			data-verified={verified ? 'true' : 'false'}
			variant="flat"
			size="sm"
			className={cn('w-full border-border bg-card shadow-2xs', className)}
		>
			<CardHeader className="gap-1.5">
				<div className="flex items-start justify-between gap-3">
					<div className="flex min-w-0 items-center gap-3">
						<div
							className={cn(
								'grid size-10 shrink-0 place-items-center rounded-xl border',
								verified
									? 'border-success/30 bg-success/12 text-success'
									: 'border-border bg-muted/50 text-foreground',
							)}
						>
							{verified ? (
								<CheckCircle2Icon className="size-5" aria-hidden="true" />
							) : (
								<ShieldCheckIcon className="size-5" aria-hidden="true" />
							)}
						</div>
						<div className="min-w-0">
							<CardTitle className="text-base">{title}</CardTitle>
							<CardDescription className="mt-0.5 text-xs">{resolvedDescription}</CardDescription>
						</div>
					</div>
					{verified ? (
						<Badge variant="success" className="shrink-0">
							Enabled
						</Badge>
					) : null}
				</div>
			</CardHeader>

			<CardContent className="grid gap-4">
				{/* Step 1: Optional QR code + manual secret */}
				<div className="flex flex-col gap-3 rounded-lg border border-input bg-muted/30 p-3 sm:flex-row sm:items-center">
					{qrSlot ? (
						<div
							data-slot="totp-qr-slot"
							className="grid shrink-0 place-items-center self-center rounded-lg border border-border bg-white p-1.5 shadow-2xs"
						>
							{qrSlot}
						</div>
					) : null}

					<div className="grid min-w-0 flex-1 gap-2">
						<div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
							<QrCodeIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
							<span>{issuer}</span>
							{accountName ? (
								<span className="truncate font-normal text-muted-foreground">· {accountName}</span>
							) : null}
						</div>

						<div className="grid gap-1">
							<Label htmlFor={secretId} className="text-xs font-medium text-muted-foreground">
								Manual setup key
							</Label>
							<div className="flex gap-2">
								<Input
									id={secretId}
									readOnly
									value={formattedSecret}
									disabled={disabled}
									className="font-mono text-xs tracking-wider"
									aria-label="Authenticator secret key"
								/>
								<Button
									type="button"
									size="icon"
									variant="outline"
									disabled={disabled}
									onClick={() => void handleCopySecret()}
									aria-label={copiedSecret ? 'Copied secret key' : 'Copy secret key'}
									className="h-10 w-10 shrink-0 rounded-lg border-input"
								>
									{copiedSecret ? (
										<CheckIcon className="size-4 text-success" />
									) : (
										<CopyIcon className="size-4" />
									)}
								</Button>
							</div>
						</div>
					</div>
				</div>

				{/* Step 2: 6-digit verify step */}
				{!verified ? (
					<div
						className="grid gap-3"
						onKeyDown={(event) => {
							if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
								event.preventDefault();
								event.stopPropagation();
								void handleVerify();
							}
						}}
					>
						<div className="grid gap-1.5">
							<Label className="text-xs font-medium text-foreground/85">
								Verify 6-digit code
							</Label>
							<div className="flex flex-wrap items-center gap-2.5">
								<InputOtp
									length={6}
									groupEvery={3}
									size="sm"
									value={code}
									onChange={(next) => {
										setCode(next);
										if (internalError) setInternalError(null);
									}}
									isDisabled={disabled || verifying}
									isInvalid={Boolean(errorMessage)}
									aria-label="Authenticator verification code"
								/>
								<Button
									type="button"
									disabled={disabled || verifying || code.length !== 6}
									onClick={() => void handleVerify()}
									className="h-10 rounded-lg border-transparent bg-foreground px-4 text-background shadow-none hover:bg-foreground/90"
								>
									{verifying ? (
										<>
											<Spinner className="size-4" decorative />
											Verifying…
										</>
									) : (
										'Verify & enable'
									)}
								</Button>
							</div>
						</div>

						{errorMessage ? (
							<Alert variant="destructive">
								<AlertDescription>{errorMessage}</AlertDescription>
							</Alert>
						) : null}
					</div>
				) : null}

				{/* Step 3: Recovery codes */}
				{(verified || showRecoveryCodes) && recoveryCodes.length > 0 ? (
					<div className="grid gap-2 border-t border-border/70 pt-3">
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-1.5 text-xs font-medium text-foreground/85">
								<KeyRoundIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
								<span>Recovery codes</span>
							</div>
							<Button
								type="button"
								variant="outline"
								size="xs"
								disabled={disabled}
								onClick={() => void handleCopyRecoveryCodes()}
							>
								{copiedCodes ? (
									<>
										<CheckIcon className="size-3 text-success" />
										Copied
									</>
								) : (
									<>
										<CopyIcon className="size-3" />
										Copy all
									</>
								)}
							</Button>
						</div>

						<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
							{recoveryCodes.map((rc) => (
								<code
									key={rc}
									className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-1.5 text-center font-mono text-xs tracking-wider text-foreground"
								>
									{rc}
								</code>
							))}
						</div>
					</div>
				) : null}
			</CardContent>
		</Card>
	);
}
