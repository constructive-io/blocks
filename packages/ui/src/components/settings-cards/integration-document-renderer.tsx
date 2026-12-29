'use client';

import {
	createContext,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
	type ComponentType,
	type ReactNode,
} from 'react';
import {
	RiCheckLine,
	RiExternalLinkLine,
	RiEyeLine,
	RiEyeOffLine,
	RiFileCopyLine,
	RiLinkUnlinkM,
	RiLockLine,
	RiShieldKeyholeLine,
} from '@remixicon/react';
import {
	composeRegistry,
	UnknownBlock,
	useBlockField,
	useRenderer,
	type BlockProps,
	type BlockRegistry,
} from 'blocks-renderer';
import { walkNodes, type UINode, type UINodeConstraints, type UINodeProps } from 'blocks-schema';

import { Badge } from '../badge';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Input } from '../input';
import { Label } from '../label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';
import { Switch } from '../switch';
import { Textarea } from '../textarea';

import {
	GoogleFontsIntegrationCard,
	type GoogleFontsIntegrationCardProps,
} from './google-fonts-integration-card';
import { IntegrationIconBadge } from './integration-icons';
import { SettingsError } from './settings-card-parts';
import type {
	IntegrationConfigValues,
	IntegrationOAuthScope,
	IntegrationProvider,
	IntegrationWebhookEvent,
	SettingsActionResult,
} from './types';

export interface IntegrationCustomBlockProps {
	provider: IntegrationProvider;
	connected: boolean;
	compactHeader: boolean;
	node: UINode;
	props: UINodeProps;
	onConnect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	onDisconnect?: (providerId: string) => SettingsActionResult;
	onComplete?: () => void;
}

export type IntegrationCustomBlockRegistry = Record<string, ComponentType<IntegrationCustomBlockProps>>;

export interface IntegrationCardContextValue {
	provider: IntegrationProvider;
	connected: boolean;
	connectedAccount?: string;
	compactHeader: boolean;
	pending: boolean;
	error: string;
	saved: boolean;
	canConnect: boolean;
	onConnect?: (providerId: string, values: IntegrationConfigValues) => SettingsActionResult;
	onDisconnect?: () => Promise<void>;
	onCancel?: () => void;
	onComplete?: () => void;
	customBlocks?: IntegrationCustomBlockRegistry;
	googleFonts?: Omit<GoogleFontsIntegrationCardProps, 'compactHeader' | 'provider'>;
}

export const IntegrationCardContext = createContext<IntegrationCardContextValue | null>(null);

function useIntegrationCardContext(): IntegrationCardContextValue {
	const value = useContext(IntegrationCardContext);
	if (!value) {
		throw new Error('Integration document blocks must render inside IntegrationConfigCard.');
	}
	return value;
}

function textValue(value: unknown): string {
	if (value === undefined || value === null) return '';
	return typeof value === 'string' ? value : String(value);
}

function numberValue(raw: string): number | string | null {
	if (raw === '') return null;
	const parsed = Number(raw);
	return Number.isFinite(parsed) ? parsed : raw;
}

function inputConstraints(props: UINodeProps) {
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	return {
		...(constraints.minLength != null ? { minLength: constraints.minLength } : {}),
		...(constraints.maxLength != null ? { maxLength: constraints.maxLength } : {}),
		...(constraints.pattern ? { pattern: constraints.pattern } : {}),
	};
}

function numericConstraints(props: UINodeProps) {
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	return {
		...(constraints.minValue != null ? { min: constraints.minValue } : {}),
		...(constraints.maxValue != null ? { max: constraints.maxValue } : {}),
		...(typeof props.step === 'number' ? { step: props.step } : {}),
	};
}

function readOptions(props: UINodeProps): Array<{ label: string; value: string; rawValue: unknown }> {
	const options = props.options;
	if (!Array.isArray(options)) return [];
	return options.map((option) => {
		if (option !== null && typeof option === 'object') {
			const entry = option as { label?: unknown; value?: unknown };
			const rawValue = entry.value ?? '';
			const value = String(rawValue);
			return { label: String(entry.label ?? value), value, rawValue };
		}
		const rawValue = option ?? '';
		const value = String(rawValue);
		return { label: value, value, rawValue };
	});
}

const MONOCHROME_SWITCH_CLASS =
	'data-[checked]:before:bg-foreground! data-[checked]:[&_[data-slot=switch-thumb]]:bg-background!';

const MONOCHROME_CHECKBOX_CLASS =
	'mt-0.5 [&_[data-slot=checkbox-indicator]]:data-checked:bg-foreground! [&_[data-slot=checkbox-indicator]]:text-background!';

function IntegrationCardHeader() {
	const { provider, connected, compactHeader } = useIntegrationCardContext();

	return (
		<div className="border-b border-border bg-muted/40 px-6 py-4 dark:border-white/10 dark:bg-white/[0.03]">
			{compactHeader ? (
				<div className="space-y-2.5">
					<div className="flex flex-wrap items-center justify-between gap-2">
						{connected ? (
							<Badge variant="success" className="gap-1.5 rounded-full px-2 py-0.5 text-xs">
								<span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
								Connected
							</Badge>
						) : (
							<Badge variant="outline" className="gap-1.5 rounded-full px-2 py-0.5 text-xs text-muted-foreground">
								<span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/50" />
								Not connected
							</Badge>
						)}
						{provider.docsUrl && (
							<a
								href={provider.docsUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1 text-xs font-medium text-foreground/80 transition-colors hover:text-foreground hover:underline"
							>
								Setup guide
								<RiExternalLinkLine aria-hidden="true" className="size-3" />
							</a>
						)}
					</div>
					<p className="text-sm leading-relaxed text-muted-foreground">{provider.description}</p>
				</div>
			) : (
				<div className="flex items-start gap-4 py-1">
					<IntegrationIconBadge provider={provider} size="lg" />
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<h3 className="text-base font-semibold tracking-tight text-foreground">{provider.name}</h3>
							{connected ? (
								<Badge variant="success" className="gap-1.5 rounded-full px-2 py-0.5 text-xs">
									<span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
									Connected
								</Badge>
							) : (
								<Badge variant="outline" className="gap-1.5 rounded-full px-2 py-0.5 text-xs text-muted-foreground">
									<span aria-hidden="true" className="size-1.5 rounded-full bg-muted-foreground/50" />
									Not connected
								</Badge>
							)}
						</div>
						<p className="mt-1 text-sm leading-relaxed text-muted-foreground">{provider.description}</p>
						{(provider.category || provider.docsUrl) && (
							<div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
								{provider.category && <span>{provider.category}</span>}
								{provider.category && provider.docsUrl && (
									<span aria-hidden="true" className="text-muted-foreground/50">·</span>
								)}
								{provider.docsUrl && (
									<a
										href={provider.docsUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex items-center gap-1 font-medium text-foreground/80 transition-colors hover:text-foreground hover:underline"
									>
										Setup guide
										<RiExternalLinkLine aria-hidden="true" className="size-3" />
									</a>
								)}
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
}

function IntegrationCardFooter({ showSubmit }: { showSubmit: boolean }) {
	const { provider, connected, pending, canConnect, onDisconnect, onCancel } = useIntegrationCardContext();

	return (
		<div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3.5 dark:border-white/10 dark:bg-white/[0.02]">
			{connected && onDisconnect ? (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={pending}
					className="-ms-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
					onClick={() => void onDisconnect()}
				>
					<RiLinkUnlinkM aria-hidden="true" className="size-3.5" />
					Disconnect
				</Button>
			) : provider.docsUrl ? (
				<a
					href={provider.docsUrl}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
				>
					Docs
					<RiExternalLinkLine aria-hidden="true" className="size-3" />
				</a>
			) : (
				<span />
			)}
			<div className="flex items-center gap-2">
				{onCancel && (
					<Button type="button" variant="outline" size="sm" disabled={pending} onClick={onCancel}>
						Cancel
					</Button>
				)}
				{showSubmit && (
					<Button
						size="sm"
						type="submit"
						className="border-transparent bg-foreground px-4 text-background shadow-none hover:bg-foreground/90"
						disabled={pending || !canConnect}
					>
						{connected ? 'Save' : 'Connect'}
					</Button>
				)}
			</div>
		</div>
	);
}

function FieldHeader({
	id,
	label,
	hint,
}: {
	id: string;
	label: string;
	hint?: string;
}) {
	return (
		<div className="flex items-center justify-between gap-2">
			<Label htmlFor={id} className="text-xs font-medium leading-4 text-foreground/85">
				{label}
			</Label>
			{hint && <span className="text-xs text-muted-foreground">{hint}</span>}
		</div>
	);
}

function IntegrationInputBlock({ props }: BlockProps) {
	const id = useId();
	const [revealed, setRevealed] = useState(false);
	const [copied, setCopied] = useState(false);
	const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const card = useIntegrationCardContext();

	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		};
	}, []);

	if (props.hidden) return null;

	const inputType = typeof props.inputType === 'string' ? props.inputType : 'text';
	const isPassword = inputType === 'password';
	const isReadOnly = Boolean(props.readOnly);
	const isCopyable = Boolean(props.copyable);
	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const required = Boolean(props.required);
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || (!card.canConnect && !isReadOnly);

	const hint = isReadOnly
		? 'Read-only'
		: isPassword && card.connected
			? 'Configured'
			: required
				? 'Required'
				: 'Optional';

	const placeholder =
		isPassword && card.connected
			? 'Leave blank to keep current value'
			: typeof props.placeholder === 'string'
				? props.placeholder
				: undefined;

	const currentText = textValue(value);

	async function handleCopy() {
		if (!currentText) return;
		try {
			await navigator.clipboard?.writeText(currentText);
		} catch {
			// Ignore clipboard permission errors in non-secure test contexts.
		}
		setCopied(true);
		if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
		copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
	}

	return (
		<div className="grid min-w-0 gap-1.5">
			<FieldHeader id={id} label={label} hint={hint} />
			<div className="relative">
				<Input
					id={id}
					name={name}
					type={isPassword && revealed ? 'text' : inputType}
					value={currentText}
					onChange={(event) => {
						if (!isReadOnly) setValue(event.currentTarget.value);
					}}
					readOnly={isReadOnly}
					autoComplete={isPassword ? 'new-password' : undefined}
					placeholder={placeholder}
					required={required && !(isPassword && card.connected)}
					disabled={disabled}
					aria-invalid={error ? true : undefined}
					className={[
						isPassword || isCopyable ? '[&_input]:pe-10' : '',
						isReadOnly
							? 'bg-muted/40 font-mono text-xs text-foreground/80 dark:bg-white/[0.04] dark:text-foreground/85'
							: '',
					]
						.filter(Boolean)
						.join(' ') || undefined}
					{...inputConstraints(props)}
				/>
				{isPassword && (
					<button
						type="button"
						disabled={disabled}
						aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
						aria-pressed={revealed}
						onClick={() => setRevealed((current) => !current)}
						className="absolute end-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:opacity-50"
					>
						{revealed ? (
							<RiEyeOffLine aria-hidden="true" className="size-4" />
						) : (
							<RiEyeLine aria-hidden="true" className="size-4" />
						)}
					</button>
				)}
				{!isPassword && isCopyable && (
					<button
						type="button"
						aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
						onClick={() => void handleCopy()}
						className="absolute end-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
					>
						{copied ? (
							<RiCheckLine aria-hidden="true" className="size-4 text-emerald-600 dark:text-emerald-400" />
						) : (
							<RiFileCopyLine aria-hidden="true" className="size-4" />
						)}
					</button>
				)}
			</div>
			{description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
			{isPassword && (
				<p className="flex items-start gap-1.5 text-xs text-muted-foreground">
					<RiLockLine aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 opacity-75" />
					<span>
						{card.connected
							? 'Encrypted at rest. Enter a new value only to rotate credentials.'
							: 'Stored encrypted for this workspace and never exposed in client code.'}
					</span>
				</p>
			)}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationNumberInputBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const required = Boolean(props.required);
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;

	return (
		<div className="grid min-w-0 gap-1.5">
			<FieldHeader id={id} label={label} hint={required ? 'Required' : 'Optional'} />
			<Input
				id={id}
				name={name}
				type="number"
				value={textValue(value)}
				onChange={(event) => setValue(numberValue(event.currentTarget.value))}
				placeholder={typeof props.placeholder === 'string' ? props.placeholder : undefined}
				required={required}
				disabled={disabled}
				aria-invalid={error ? true : undefined}
				{...numericConstraints(props)}
			/>
			{description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationTextareaBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const required = Boolean(props.required);
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;

	return (
		<div className="grid min-w-0 gap-1.5">
			<FieldHeader id={id} label={label} hint={required ? 'Required' : 'Optional'} />
			<Textarea
				id={id}
				name={name}
				rows={typeof props.rows === 'number' ? props.rows : 3}
				value={textValue(value)}
				onChange={(event) => setValue(event.currentTarget.value)}
				placeholder={typeof props.placeholder === 'string' ? props.placeholder : undefined}
				required={required}
				disabled={disabled}
				aria-invalid={error ? true : undefined}
				{...inputConstraints(props)}
			/>
			{description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationRadioGroupBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const required = Boolean(props.required);
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;
	const options = readOptions(props);
	const current = textValue(value);
	const groupName = name ? `${id}-${name}` : id;

	return (
		<fieldset className="grid min-w-0 gap-1.5" disabled={disabled} aria-invalid={error ? true : undefined}>
			<FieldHeader id={id} label={label} hint={required ? 'Required' : 'Optional'} />
			<div className="grid gap-1.5" role="radiogroup" aria-label={label}>
				{options.map((option) => {
					const optionId = `${groupName}-${option.value}`;
					return (
						<label
							key={option.value}
							htmlFor={optionId}
							className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border/80 bg-muted/20 px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted/40 has-disabled:cursor-not-allowed has-disabled:opacity-60"
						>
							<input
								id={optionId}
								type="radio"
								name={groupName}
								value={option.value}
								checked={current === option.value}
								onChange={() => setValue(option.rawValue)}
								required={required}
								disabled={disabled}
								className="size-4 accent-foreground"
							/>
							<span>{option.label}</span>
						</label>
					);
				})}
			</div>
			{description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</fieldset>
	);
}

function IntegrationSelectBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const required = Boolean(props.required);
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;
	const options = readOptions(props);
	const current = textValue(value);

	return (
		<div className="grid min-w-0 gap-1.5">
			<FieldHeader id={id} label={label} hint={required ? 'Required' : 'Optional'} />
			<Select
				value={current || null}
				onValueChange={(next) => {
					if (next == null) {
						setValue('');
						return;
					}
					const match = options.find((option) => option.value === next);
					setValue(match ? match.rawValue : next);
				}}
				disabled={disabled}
			>
				<SelectTrigger id={id} aria-label={label}>
					<SelectValue placeholder={typeof props.placeholder === 'string' ? props.placeholder : 'Select an option'} />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationSwitchBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;
	const checked = Boolean(value);

	return (
		<div className="grid gap-1.5">
			<div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/25 px-3.5 py-3 dark:border-white/10 dark:bg-white/[0.03]">
				<div className="min-w-0 space-y-0.5">
					<Label htmlFor={id} className="text-xs font-medium leading-4 text-foreground">
						{label}
					</Label>
					{description && <p className="text-xs leading-snug text-muted-foreground">{description}</p>}
				</div>
				<Switch
					id={id}
					aria-label={label}
					checked={checked}
					onCheckedChange={(next) => setValue(Boolean(next))}
					disabled={disabled}
					className={MONOCHROME_SWITCH_CLASS}
				/>
			</div>
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationCheckboxBlock({ props }: BlockProps) {
	const id = useId();
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error, setValue, mode } = useBlockField(name);

	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (name ?? '');
	const description = typeof props.description === 'string' ? props.description : undefined;
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;
	const checked = Boolean(value);

	return (
		<div className="grid gap-1.5">
			<div className="flex items-start gap-2.5">
				<Checkbox
					id={id}
					checked={checked}
					onCheckedChange={(next) => setValue(Boolean(next))}
					disabled={disabled}
					className={MONOCHROME_CHECKBOX_CLASS}
				/>
				<div className="min-w-0 space-y-0.5">
					<Label htmlFor={id} className="text-xs font-medium leading-4 text-foreground">
						{label}
					</Label>
					{description && <p className="text-xs leading-snug text-muted-foreground">{description}</p>}
				</div>
			</div>
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}

function IntegrationOAuthBlock({ node, props }: BlockProps) {
	const card = useIntegrationCardContext();
	const { onAction } = useRenderer();

	const providerName =
		typeof props.providerName === 'string' ? props.providerName : card.provider.name;
	const rawScopes = Array.isArray(props.scopes) ? (props.scopes as IntegrationOAuthScope[]) : [];
	const connectLabel =
		typeof props.connectLabel === 'string' ? props.connectLabel : `Connect with ${providerName}`;
	const reconnectLabel =
		typeof props.reconnectLabel === 'string' ? props.reconnectLabel : `Reconnect ${providerName}`;
	const accountHint = typeof props.accountHint === 'string' ? props.accountHint : undefined;

	return (
		<div className="space-y-4">
			{card.connected && (
				<div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3.5 py-3 dark:border-white/10 dark:bg-white/[0.03]">
					<div className="min-w-0 space-y-0.5">
						<div className="flex items-center gap-2">
							<span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
							<span className="truncate text-xs font-semibold text-foreground">
								{card.connectedAccount ? card.connectedAccount : `${providerName} connected`}
							</span>
						</div>
						<p className="text-xs text-muted-foreground">
							{accountHint ?? 'Authorized via OAuth for this workspace.'}
						</p>
					</div>
					<Badge variant="success" className="shrink-0 rounded-full px-2 py-0.5 text-[11px]">
						Active
					</Badge>
				</div>
			)}

			{rawScopes.length > 0 && (
				<div className="space-y-2">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-medium text-foreground/85">Requested permissions</span>
						<span className="text-xs text-muted-foreground">
							{rawScopes.length} {rawScopes.length === 1 ? 'scope' : 'scopes'}
						</span>
					</div>
					<ul
						aria-label="Requested OAuth scopes"
						className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.025]"
					>
						{rawScopes.map((scope) => (
							<li key={scope.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
								<div className="min-w-0 space-y-0.5">
									<p className="text-xs font-medium text-foreground">{scope.label}</p>
									{scope.description && (
										<p className="text-xs leading-snug text-muted-foreground">{scope.description}</p>
									)}
								</div>
								<span className="shrink-0 rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
									{scope.id}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}

			<div className="space-y-2.5 pt-1">
				<Button
					type="button"
					size="default"
					disabled={card.pending || !card.canConnect}
					className="h-9 w-full border-transparent bg-foreground text-background shadow-none hover:bg-foreground/90"
					onClick={() => {
						onAction?.(
							node.actions?.connect ?? {
								type: 'handler',
								handler: 'oauth-connect',
								params: { scopes: rawScopes.map((scope) => scope.id) },
							},
							'oauth-connect',
						);
					}}
				>
					<RiShieldKeyholeLine aria-hidden="true" className="size-4" />
					{card.connected ? reconnectLabel : connectLabel}
				</Button>
				<p className="flex items-start gap-1.5 text-xs text-muted-foreground">
					<RiLockLine aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 opacity-75" />
					<span>You can revoke access at any time by disconnecting this integration.</span>
				</p>
			</div>
		</div>
	);
}

function IntegrationWebhookEventsBlock({ props }: BlockProps) {
	const card = useIntegrationCardContext();
	const name = typeof props.name === 'string' ? props.name : 'events';
	const { value, setValue, mode } = useBlockField(name);
	const events = Array.isArray(props.events) ? (props.events as IntegrationWebhookEvent[]) : [];
	const label = typeof props.label === 'string' ? props.label : 'Subscribed events';
	const disabled = Boolean(props.disabled) || mode === 'edit' || card.pending || !card.canConnect;

	const hasExplicitValue = Array.isArray(value);
	const defaultSelected = events
		.filter((event) => event.defaultEnabled !== false)
		.map((event) => event.id);

	const selected = hasExplicitValue
		? value.filter((item): item is string => typeof item === 'string')
		: card.connected
			? []
			: defaultSelected;

	const selectedSet = new Set(selected);

	function toggleEvent(eventId: string, nextChecked: boolean) {
		const next = nextChecked
			? [...selected.filter((id) => id !== eventId), eventId]
			: selected.filter((id) => id !== eventId);
		setValue(next);
	}

	if (events.length === 0) return null;

	return (
		<div className="grid gap-1.5">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium leading-4 text-foreground/85">{label}</span>
				<span className="text-xs text-muted-foreground tabular-nums">
					{card.connected && !hasExplicitValue
						? 'Saved in workspace'
						: `${selected.length}/${events.length} enabled`}
				</span>
			</div>
			{card.connected && !hasExplicitValue && (
				<p className="text-xs leading-relaxed text-muted-foreground">
					Leave untouched to keep existing subscriptions, or toggle events below to replace them.
				</p>
			)}
			<ul
				aria-label={label}
				className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.025]"
			>
				{events.map((event) => {
					const checked = selectedSet.has(event.id);
					return (
						<li key={event.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
							<div className="min-w-0 space-y-0.5">
								<p className="text-xs font-medium text-foreground">{event.label}</p>
								{event.description ? (
									<p className="text-xs leading-snug text-muted-foreground">{event.description}</p>
								) : (
									<p className="font-mono text-[11px] text-muted-foreground">{event.id}</p>
								)}
							</div>
							<Switch
								aria-label={`Toggle ${event.label}`}
								checked={checked}
								onCheckedChange={(next) => toggleEvent(event.id, Boolean(next))}
								disabled={disabled}
								className={MONOCHROME_SWITCH_CLASS}
							/>
						</li>
					);
				})}
			</ul>
		</div>
	);
}

const GRID_COLUMNS = ['grid-cols-1', 'grid-cols-2', 'grid-cols-3', 'grid-cols-4'] as const;
const GRID_SPANS = ['', 'col-span-2', 'col-span-3', 'col-span-4'] as const;

function IntegrationGridBlock({ props, children }: BlockProps) {
	const columns = typeof props.columns === 'number' ? Math.min(Math.max(props.columns, 1), 4) : 2;
	return <div className={`grid gap-3 ${GRID_COLUMNS[columns - 1]}`}>{children}</div>;
}

function IntegrationGridColumnBlock({ props, children }: BlockProps) {
	const span = typeof props.span === 'number' ? Math.min(Math.max(props.span, 1), 4) : 1;
	return (
		<div className={['flex min-w-0 flex-col gap-3', GRID_SPANS[span - 1]].filter(Boolean).join(' ')}>
			{children}
		</div>
	);
}

function IntegrationRowBlock({ props, children }: BlockProps) {
	const wrap = props.wrap !== false;
	return (
		<div className={['flex min-w-0 items-start gap-3', wrap ? 'flex-wrap' : 'flex-nowrap'].join(' ')}>
			{children}
		</div>
	);
}

function IntegrationSectionBlock({ props, children }: BlockProps) {
	const title = typeof props.title === 'string' ? props.title : typeof props.label === 'string' ? props.label : undefined;
	const description = typeof props.description === 'string' ? props.description : undefined;

	return (
		<section className="flex flex-col gap-3">
			{(title || description) && (
				<div className="space-y-0.5">
					{title && <h4 className="text-xs font-semibold text-foreground">{title}</h4>}
					{description && <p className="text-xs text-muted-foreground">{description}</p>}
				</div>
			)}
			<div className="flex flex-col gap-3">{children}</div>
		</section>
	);
}

function validateExtraFormConstraints(
	root: UINode,
	values: Record<string, unknown>,
	setError: (name: string, error: string | null) => void,
): boolean {
	let valid = true;
	for (const child of walkNodes(root)) {
		const name = typeof child.props.name === 'string' ? child.props.name : undefined;
		if (!name || child.props.hidden || child.props.readOnly) continue;
		const raw = values[name];
		if (raw === undefined || raw === null || raw === '') continue;

		if (child.type === 'Input' && child.props.inputType === 'url' && typeof raw === 'string') {
			let urlOk = false;
			try {
				const parsed = new URL(raw);
				urlOk = Boolean(parsed.protocol);
			} catch {
				urlOk = false;
			}
			if (!urlOk) {
				setError(name, 'Enter a valid URL.');
				valid = false;
			}
		}

		if (child.type === 'NumberInput') {
			const num = typeof raw === 'number' ? raw : Number(raw);
			const step = typeof child.props.step === 'number' && child.props.step > 0 ? child.props.step : undefined;
			if (Number.isNaN(num)) {
				setError(name, 'Enter a valid number.');
				valid = false;
			} else if (step !== undefined) {
				const remainder = Math.abs(Math.round(num / step) * step - num);
				if (remainder > 1e-9) {
					setError(name, step === 1 ? 'Enter a whole number.' : `Enter a multiple of ${step}.`);
					valid = false;
				}
			}
		}
	}
	return valid;
}

function IntegrationFormBlock({ node, children }: BlockProps) {
	const card = useIntegrationCardContext();
	const { values, setError, onAction } = useRenderer();
	const hasFields = node.children.length > 0;

	return (
		<form
			noValidate
			className="flex min-h-full flex-col"
			onSubmit={(event) => {
				event.preventDefault();
				if (!card.canConnect || card.pending) return;
				if (!validateExtraFormConstraints(node, values, setError)) return;
				onAction?.(node.actions?.submit ?? { type: 'handler', handler: 'submit' }, 'submit');
			}}
		>
			<IntegrationCardHeader />
			<div className="flex flex-1 flex-col gap-4 px-5 py-5 sm:px-6">
				{hasFields ? (
					children
				) : (
					<div className="rounded-lg border border-border/80 bg-muted/25 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
						{card.connected
							? `${card.provider.name} is active for this workspace. Save to confirm settings or disconnect at any time.`
							: `Connect ${card.provider.name} to enable it for this workspace. No additional credentials are required here.`}
					</div>
				)}
				<SettingsError message={card.error} />
				{card.saved && !card.onComplete && (
					<p role="status" className="text-sm text-muted-foreground">
						Integration updated.
					</p>
				)}
			</div>
			<IntegrationCardFooter showSubmit />
		</form>
	);
}

function IntegrationPageBlock({ node, children }: BlockProps) {
	const card = useIntegrationCardContext();
	const hasForm = node.children.some((child) => child.type === 'Form');
	const hasCustom = node.children.some((child) => child.type === 'Custom');

	if (hasForm || hasCustom) {
		return <div className="flex min-h-full flex-col">{children}</div>;
	}

	return (
		<div className="flex min-h-full flex-col">
			<IntegrationCardHeader />
			<div className="flex flex-1 flex-col gap-4 px-5 py-5 sm:px-6">
				{children}
				<SettingsError message={card.error} />
				{card.saved && !card.onComplete && (
					<p role="status" className="text-sm text-muted-foreground">
						Integration updated.
					</p>
				)}
			</div>
			<IntegrationCardFooter showSubmit={false} />
		</div>
	);
}

function BuiltInGoogleFontsBlock({ provider, compactHeader }: IntegrationCustomBlockProps) {
	const card = useIntegrationCardContext();
	return (
		<GoogleFontsIntegrationCard
			provider={provider}
			compactHeader={compactHeader}
			{...card.googleFonts}
		/>
	);
}

const BUILTIN_CUSTOM_BLOCKS: IntegrationCustomBlockRegistry = {
	'google-fonts': BuiltInGoogleFontsBlock,
};

function IntegrationCustomBlock({ node, props }: BlockProps) {
	const card = useIntegrationCardContext();
	const blockName = typeof props.block === 'string' ? props.block : undefined;
	const Component = blockName
		? (card.customBlocks?.[blockName] ?? BUILTIN_CUSTOM_BLOCKS[blockName])
		: undefined;

	if (!Component) {
		return <UnknownBlock node={node} />;
	}

	return (
		<Component
			provider={card.provider}
			connected={card.connected}
			compactHeader={card.compactHeader}
			node={node}
			props={props}
			onConnect={card.onConnect}
			onDisconnect={
				card.onDisconnect
					? () => card.onDisconnect!()
					: undefined
			}
			onComplete={card.onComplete}
		/>
	);
}

function IntegrationMarkdownBlock({ props }: BlockProps) {
	const content = typeof props.content === 'string' ? props.content : typeof props.text === 'string' ? props.text : '';
	if (!content) return null;
	return <p className="text-xs leading-relaxed text-muted-foreground">{content}</p>;
}

/** Default `blocks-renderer` registry tailored for Constructive integration configuration cards. */
export const integrationBlockRegistry: BlockRegistry = {
	Page: IntegrationPageBlock,
	Form: IntegrationFormBlock,
	Section: IntegrationSectionBlock,
	Grid: IntegrationGridBlock,
	GridColumn: IntegrationGridColumnBlock,
	Row: IntegrationRowBlock,
	Input: IntegrationInputBlock,
	NumberInput: IntegrationNumberInputBlock,
	Textarea: IntegrationTextareaBlock,
	Select: IntegrationSelectBlock,
	RadioGroup: IntegrationRadioGroupBlock,
	Switch: IntegrationSwitchBlock,
	Checkbox: IntegrationCheckboxBlock,
	Markdown: IntegrationMarkdownBlock,
	OAuthConnect: IntegrationOAuthBlock,
	WebhookEvents: IntegrationWebhookEventsBlock,
	Custom: IntegrationCustomBlock,
};

export function createIntegrationBlockRegistry(overrides?: BlockRegistry): BlockRegistry {
	return overrides ? composeRegistry(integrationBlockRegistry, overrides) : integrationBlockRegistry;
}
