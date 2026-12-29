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
	/** Optional custom QR code node (e.g. from a QR plugin/renderer). Falls back to a deterministic SVG pattern. */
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

/** Deterministic 21x21 finder + data matrix SVG so the QR slot looks crisp with zero external dependencies. */
function DeterministicQrSvg({ seed }: { seed: string }) {
	const size = 21;
	const cells: Array<{ x: number; y: number }> = [];

	const inFinder = (x: number, y: number, ox: number, oy: number) => {
		const dx = x - ox;
		const dy = y - oy;
		if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return false;
		if (dx === 0 || dx === 6 || dy === 0 || dy === 6) return true;
		if (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) return true;
		return false;
	};

	const inFinderQuiet = (x: number, y: number) =>
		(x <= 7 && y <= 7) || (x >= size - 8 && y <= 7) || (x <= 7 && y >= size - 8);

	let hash = 2166136261;
	for (let i = 0; i < seed.length; i += 1) {
		hash ^= seed.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}

	for (let y = 0; y < size; y += 1) {
		for (let x = 0; x < size; x += 1) {
			const isFinder =
				inFinder(x, y, 0, 0) ||
				inFinder(x, y, size - 7, 0) ||
				inFinder(x, y, 0, size - 7);
			if (isFinder) {
				cells.push({ x, y });
				continue;
			}
			if (inFinderQuiet(x, y)) continue;
			const bitHash = Math.imul(hash ^ (x * 374761393 + y * 668265263), 1274126177);
			if ((bitHash >>> 28) % 2 === 0) {
				cells.push({ x, y });
			}
		}
	}

	return (
		<svg
			role="img"
			aria-label="Authenticator QR code"
			viewBox={`0 0 ${size + 2} ${size + 2}`}
			className="size-28 rounded-md bg-white p-1.5 text-neutral-950"
		>
			{cells.map((cell) => (
				<rect
					key={`${cell.x}-${cell.y}`}
					x={cell.x + 1}
					y={cell.y + 1}
					width={1}
					height={1}
					rx={0.15}
					fill="currentColor"
				/>
			))}
		</svg>
	);
}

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
	description = 'Scan the QR code with 1Password, Google Authenticator, or Authy, then verify with a 6-digit code.',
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
	const qrSeed = `${issuer}:${accountName ?? 'user'}:${secret}`;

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

	const handleVerify = async (event: React.FormEvent) => {
		event.preventDefault();
		if (disabled || verifying || code.length !== 6) return;
		setInternalError(null);
		setVerifying(true);
		try {
			await onVerify?.(code);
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
							<CardDescription className="mt-0.5 text-xs">{description}</CardDescription>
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
				{/* Step 1: QR code + manual secret */}
				<div className="flex flex-col gap-3 rounded-lg border border-input bg-muted/30 p-3 sm:flex-row sm:items-center">
					<div
						data-slot="totp-qr-slot"
						className="grid shrink-0 place-items-center self-center rounded-lg border border-border bg-white p-1.5 shadow-2xs"
					>
						{qrSlot ?? <DeterministicQrSvg seed={qrSeed} />}
					</div>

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
					<form onSubmit={handleVerify} className="grid gap-3">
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
									type="submit"
									disabled={disabled || verifying || code.length !== 6}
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
					</form>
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
