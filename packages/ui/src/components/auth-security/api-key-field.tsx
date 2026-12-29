'use client';

import * as React from 'react';
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon, KeyIcon, RefreshCwIcon } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Button } from '../button';
import { Input } from '../input';

export interface ApiKeyScopeOption {
	id: string;
	label: string;
}

export interface ApiKeyFieldProps {
	/** Controlled API key / secret value. */
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Available permission scopes rendered as chips. */
	scopes?: readonly (string | ApiKeyScopeOption)[];
	/** Controlled selected scope IDs. When omitted, all provided scopes display as active badges. */
	selectedScopes?: readonly string[];
	defaultSelectedScopes?: readonly string[];
	onScopesChange?: (scopes: string[]) => void;
	/** Async rotate handler. Return the newly issued key string to update the field automatically. */
	onRotate?: () => string | void | Promise<string | void>;
	onCopy?: (value: string) => void;
	/** Allow typing/editing the key directly. Defaults to `false` (read-only secret). */
	editable?: boolean;
	/** Number of leading prefix characters to keep visible when masked. Defaults to 8. */
	visiblePrefixLength?: number;
	/** Number of trailing characters to keep visible when masked. Defaults to 4. */
	visibleSuffixLength?: number;
	placeholder?: string;
	disabled?: boolean;
	id?: string;
	name?: string;
	className?: string;
}

function normalizeScope(scope: string | ApiKeyScopeOption): ApiKeyScopeOption {
	return typeof scope === 'string' ? { id: scope, label: scope } : scope;
}

export function maskApiKey(raw: string, prefixLen = 8, suffixLen = 4): string {
	if (!raw) return '';
	if (raw.length <= prefixLen + suffixLen) {
		return '•'.repeat(Math.max(8, raw.length));
	}
	const prefix = raw.slice(0, prefixLen);
	const suffix = raw.slice(-suffixLen);
	return `${prefix}${'•'.repeat(12)}${suffix}`;
}

function generateRotatedKey(current: string): string {
	const prefixMatch = /^([a-z]+_[a-z]+_)/i.exec(current);
	const prefix = prefixMatch ? prefixMatch[1] : 'sk_live_';
	const random = Array.from({ length: 24 }, () =>
		Math.floor(Math.random() * 36).toString(36),
	).join('');
	return `${prefix}${random}`;
}

async function copySecret(text: string): Promise<void> {
	if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(text);
	}
}

export function ApiKeyField({
	value,
	defaultValue = '',
	onChange,
	scopes = [],
	selectedScopes,
	defaultSelectedScopes,
	onScopesChange,
	onRotate,
	onCopy,
	editable = false,
	visiblePrefixLength = 8,
	visibleSuffixLength = 4,
	placeholder = 'No API key issued',
	disabled = false,
	id,
	name,
	className,
}: ApiKeyFieldProps) {
	const normalizedScopes = React.useMemo(() => scopes.map(normalizeScope), [scopes]);
	const [secret, setSecret] = useControllableState<string>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [activeScopes, setActiveScopes] = useControllableState<string[]>({
		prop: selectedScopes ? [...selectedScopes] : undefined,
		defaultProp: defaultSelectedScopes
			? [...defaultSelectedScopes]
			: normalizedScopes.map((s) => s.id),
		onChange: onScopesChange,
	});

	const [revealed, setRevealed] = React.useState(false);
	const [copied, setCopied] = React.useState(false);
	const [rotating, setRotating] = React.useState(false);

	const interactiveScopes = Boolean(onScopesChange) || selectedScopes !== undefined || defaultSelectedScopes !== undefined;
	const displayValue = revealed || editable ? secret : maskApiKey(secret, visiblePrefixLength, visibleSuffixLength);

	const handleCopy = async () => {
		if (!secret || disabled) return;
		try {
			await copySecret(secret);
		} catch {
			// Clipboard API may be unavailable in non-secure contexts.
		}
		onCopy?.(secret);
		setCopied(true);
		setTimeout(() => setCopied(false), 1800);
	};

	const handleRotate = async () => {
		if (disabled || rotating) return;
		setRotating(true);
		try {
			const rotated = onRotate ? await onRotate() : generateRotatedKey(secret);
			if (typeof rotated === 'string') {
				setSecret(rotated);
				setRevealed(true);
			}
		} finally {
			setRotating(false);
		}
	};

	const toggleScope = (scopeId: string) => {
		if (disabled || !interactiveScopes) return;
		const exists = activeScopes.includes(scopeId);
		const next = exists
			? activeScopes.filter((item) => item !== scopeId)
			: [...activeScopes, scopeId];
		setActiveScopes(next);
	};

	return (
		<div data-slot="api-key-field" className={cn('grid gap-2.5', className)}>
			{name ? <input type="hidden" name={name} value={secret} /> : null}

			<div className="flex items-center gap-2">
				<div className="relative min-w-0 flex-1">
					<Input
						id={id}
						type={editable && !revealed ? 'password' : 'text'}
						readOnly={!editable}
						value={displayValue}
						onChange={(event) => {
							if (editable) setSecret(event.target.value);
						}}
						placeholder={placeholder}
						disabled={disabled}
						spellCheck={false}
						autoComplete="off"
						className="font-mono text-xs"
					/>
				</div>

				<Button
					type="button"
					size="icon"
					variant="outline"
					disabled={disabled || !secret}
					onClick={() => setRevealed((prev) => !prev)}
					aria-label={revealed ? 'Hide API key' : 'Reveal API key'}
					className="h-10 w-10 shrink-0 rounded-lg border-input"
				>
					{revealed ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
				</Button>

				<Button
					type="button"
					size="icon"
					variant="outline"
					disabled={disabled || !secret}
					onClick={() => void handleCopy()}
					aria-label={copied ? 'Copied API key' : 'Copy API key'}
					className="h-10 w-10 shrink-0 rounded-lg border-input"
				>
					{copied ? <CheckIcon className="size-4 text-success" /> : <CopyIcon className="size-4" />}
				</Button>

				<Button
					type="button"
					variant="outline"
					disabled={disabled || rotating}
					onClick={() => void handleRotate()}
					className="h-10 shrink-0 rounded-lg border-input px-3"
				>
					<RefreshCwIcon className={cn('size-3.5', rotating && 'animate-spin')} />
					<span>{rotating ? 'Rotating…' : 'Rotate'}</span>
				</Button>
			</div>

			{normalizedScopes.length > 0 ? (
				<div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="API key permissions">
					<span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
						<KeyIcon className="size-3" aria-hidden="true" />
						Scopes
					</span>
					{normalizedScopes.map((scope) => {
						const isActive = activeScopes.includes(scope.id);
						if (interactiveScopes) {
							return (
								<button
									key={scope.id}
									type="button"
									aria-pressed={isActive}
									disabled={disabled}
									onClick={() => toggleScope(scope.id)}
									className={cn(
										'inline-flex h-6 cursor-pointer items-center rounded-md border px-2 font-mono text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
										isActive
											? 'border-foreground/25 bg-foreground text-background'
											: 'border-input bg-background text-muted-foreground hover:text-foreground dark:bg-input/32',
									)}
								>
									{scope.label}
								</button>
							);
						}

						return (
							<span
								key={scope.id}
								className="inline-flex h-6 items-center rounded-md border border-border bg-muted/45 px-2 font-mono text-[11px] font-medium text-foreground"
							>
								{scope.label}
							</span>
						);
					})}
				</div>
			) : null}
		</div>
	);
}
