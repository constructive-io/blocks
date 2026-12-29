'use client';

import * as React from 'react';
import { GlobeIcon, LockIcon, MailIcon, ShieldCheckIcon, SmartphoneIcon, SparklesIcon, UsersIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Badge } from '../badge';
import { Label } from '../label';
import { Switch } from '../switch';

export type AccessAudience = 'authenticated' | 'anonymous';

export type VerificationGateKey = 'turnstile' | 'emailOtp' | 'smsOtp' | 'magicLink' | 'totp';

export interface AccessVerificationGates {
	turnstile: boolean;
	emailOtp: boolean;
	smsOtp: boolean;
	magicLink: boolean;
	totp: boolean;
}

export interface AccessControlValue {
	audience: AccessAudience;
	gates: AccessVerificationGates;
}

export const DEFAULT_ACCESS_CONTROL_VALUE: AccessControlValue = {
	audience: 'authenticated',
	gates: {
		turnstile: false,
		emailOtp: false,
		smsOtp: false,
		magicLink: false,
		totp: false,
	},
};

export interface AccessControlFieldProps {
	value?: AccessControlValue;
	defaultValue?: AccessControlValue;
	onChange?: (value: AccessControlValue) => void;
	/** Restrict which verification gate switches are displayed. Defaults to all 5 gates. */
	availableGates?: readonly VerificationGateKey[];
	/** Hide the verification gate switches section. */
	hideGates?: boolean;
	disabled?: boolean;
	id?: string;
	name?: string;
	className?: string;
}

const ALL_GATES: readonly VerificationGateKey[] = [
	'turnstile',
	'emailOtp',
	'smsOtp',
	'magicLink',
	'totp',
];

const GATE_META: Record<
	VerificationGateKey,
	{
		label: string;
		description: string;
		icon: React.ComponentType<{ className?: string }>;
	}
> = {
	turnstile: {
		label: 'Cloudflare Turnstile',
		description: 'Require a bot-protection challenge before submission.',
		icon: ShieldCheckIcon,
	},
	emailOtp: {
		label: 'Email OTP',
		description: 'Verify a 6-digit code sent to the visitor’s email.',
		icon: MailIcon,
	},
	smsOtp: {
		label: 'SMS OTP',
		description: 'Verify a 6-digit code sent via text message.',
		icon: SmartphoneIcon,
	},
	magicLink: {
		label: 'Magic Link',
		description: 'Confirm identity via a one-time emailed sign-in link.',
		icon: SparklesIcon,
	},
	totp: {
		label: 'Authenticator TOTP',
		description: 'Require a 6-digit authenticator app code.',
		icon: LockIcon,
	},
};

function normalizeAccessValue(raw?: Partial<AccessControlValue> | null): AccessControlValue {
	return {
		audience: raw?.audience === 'anonymous' ? 'anonymous' : 'authenticated',
		gates: {
			turnstile: Boolean(raw?.gates?.turnstile),
			emailOtp: Boolean(raw?.gates?.emailOtp),
			smsOtp: Boolean(raw?.gates?.smsOtp),
			magicLink: Boolean(raw?.gates?.magicLink),
			totp: Boolean(raw?.gates?.totp),
		},
	};
}

export function AccessControlField({
	value,
	defaultValue = DEFAULT_ACCESS_CONTROL_VALUE,
	onChange,
	availableGates = ALL_GATES,
	hideGates = false,
	disabled = false,
	id,
	name,
	className,
}: AccessControlFieldProps) {
	const groupId = React.useId();
	const [current, setCurrent] = useControllableState<AccessControlValue>({
		prop: value ? normalizeAccessValue(value) : undefined,
		defaultProp: normalizeAccessValue(defaultValue),
		onChange,
	});

	const activeGateCount = availableGates.filter((key) => current.gates[key]).length;

	const setAudience = (audience: AccessAudience) => {
		if (disabled || audience === current.audience) return;
		setCurrent({ ...current, audience });
	};

	const toggleGate = (gate: VerificationGateKey, checked: boolean) => {
		if (disabled) return;
		setCurrent({
			...current,
			gates: {
				...current.gates,
				[gate]: checked,
			},
		});
	};

	return (
		<div
			id={id}
			data-slot="access-control-field"
			data-audience={current.audience}
			className={cn(
				'grid gap-3 rounded-lg border border-input bg-card p-3.5 shadow-2xs',
				disabled && 'pointer-events-none opacity-64',
				className,
			)}
		>
			{name ? <input type="hidden" name={name} value={JSON.stringify(current)} /> : null}

			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-xs font-medium text-foreground/85">Who can access</span>
				<Badge variant="outline" className="font-normal text-muted-foreground">
					{current.audience === 'authenticated' ? 'Signed-in only' : 'Public'}
					{!hideGates && activeGateCount > 0
						? ` · ${activeGateCount} ${activeGateCount === 1 ? 'gate' : 'gates'}`
						: ''}
				</Badge>
			</div>

			<div
				role="radiogroup"
				aria-label="Access audience"
				className="grid grid-cols-2 gap-1 rounded-lg border border-input bg-muted/40 p-1"
			>
				<button
					type="button"
					role="radio"
					aria-checked={current.audience === 'authenticated'}
					disabled={disabled}
					onClick={() => setAudience('authenticated')}
					className={cn(
						'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
						current.audience === 'authenticated'
							? 'bg-background text-foreground shadow-2xs ring-1 ring-border dark:bg-card'
							: 'text-muted-foreground hover:text-foreground',
					)}
				>
					<UsersIcon className="size-4 shrink-0" aria-hidden="true" />
					<span className="truncate">Signed-in users</span>
				</button>

				<button
					type="button"
					role="radio"
					aria-checked={current.audience === 'anonymous'}
					disabled={disabled}
					onClick={() => setAudience('anonymous')}
					className={cn(
						'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
						current.audience === 'anonymous'
							? 'bg-background text-foreground shadow-2xs ring-1 ring-border dark:bg-card'
							: 'text-muted-foreground hover:text-foreground',
					)}
				>
					<GlobeIcon className="size-4 shrink-0" aria-hidden="true" />
					<span className="truncate">Anyone (anonymous)</span>
				</button>
			</div>

			{!hideGates && availableGates.length > 0 ? (
				<div className="grid gap-1.5 border-t border-border/70 pt-3">
					<span className="text-xs font-medium text-foreground/85">Verification gates</span>
					<div className="grid gap-1.5">
						{availableGates.map((gateKey) => {
							const meta = GATE_META[gateKey];
							const Icon = meta.icon;
							const switchId = `${groupId}-${gateKey}`;
							const checked = current.gates[gateKey];
							return (
								<Label
									key={gateKey}
									htmlFor={switchId}
									className={cn(
										'flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2.5 font-normal transition-colors',
										checked
											? 'border-foreground/20 bg-muted/45 dark:bg-input/40'
											: 'border-border/70 bg-background hover:bg-muted/30 dark:bg-input/20',
									)}
								>
									<span className="flex min-w-0 items-center gap-2.5">
										<Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
										<span className="grid min-w-0 gap-0.5">
											<span className="truncate text-sm font-medium text-foreground">{meta.label}</span>
											<span className="truncate text-xs text-muted-foreground">{meta.description}</span>
										</span>
									</span>
									<Switch
										id={switchId}
										checked={checked}
										disabled={disabled}
										onCheckedChange={(next) => toggleGate(gateKey, next)}
									/>
								</Label>
							);
						})}
					</div>
				</div>
			) : null}
		</div>
	);
}
