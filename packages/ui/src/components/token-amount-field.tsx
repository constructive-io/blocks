'use client';

import * as React from 'react';
import { ArrowUpDown, Check, ChevronDown, Wallet } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export interface TokenOption {
	symbol: string;
	name?: string;
	/** Optional custom icon; falls back to a monochrome geometric token glyph. */
	icon?: React.ReactNode;
	/** Unit price in secondary/fiat currency (e.g. USD) for live estimates and swap conversion. */
	rateUsd?: number;
	/** Available balance in this asset for wallet display and Max quick-fill. */
	balance?: number;
	/** Decimal precision for Max fill and swap conversions. */
	decimals?: number;
}

export const DEFAULT_TOKENS: readonly TokenOption[] = [
	{ symbol: 'ETH', name: 'Ethereum', rateUsd: 3846.8, balance: 4.25, decimals: 4 },
	{ symbol: 'LINK', name: 'Chainlink', rateUsd: 11.578, balance: 5000, decimals: 4 },
	{ symbol: 'USDC', name: 'USD Coin', rateUsd: 1, balance: 18742.05, decimals: 2 },
	{ symbol: 'BTC', name: 'Bitcoin', rateUsd: 92450, balance: 0.35, decimals: 6 },
	{ symbol: 'USD', name: 'US Dollar', rateUsd: 1, balance: 18742.05, decimals: 2 },
];

export const DEFAULT_SLIPPAGE_PRESETS = [0.5, 1, 2, 3] as const;

export interface TokenAmountValue {
	amount: string;
	symbol: string;
	slippage?: number | null;
}

export interface SwapPairValue {
	fromAmount: string;
	fromSymbol: string;
	toAmount: string;
	toSymbol: string;
	slippage?: number | null;
}

function sanitizeDecimalInput(raw: string): string {
	const trimmed = raw.trim();
	const normalized =
		!trimmed.includes('.') && /^(?:0,\d*|\d+,\d{0,2})$/.test(trimmed)
			? trimmed.replace(',', '.')
			: raw;
	const cleaned = normalized.replace(/[^0-9.]/g, '');
	const dot = cleaned.indexOf('.');
	if (dot === -1) return cleaned;
	return cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '');
}

function parsePositiveNumber(raw: string): number | null {
	if (!raw || raw === '.') return null;
	const parsed = Number(raw);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function formatTrimmed(value: number, decimals: number): string {
	if (!Number.isFinite(value)) return '';
	const fixed = value.toFixed(decimals);
	return fixed.replace(/\.?0+$/, '') || '0';
}

function formatFiat(amount: number, fiatSymbol = '$'): string {
	return `~${fiatSymbol}${amount.toLocaleString('en-US', {
		minimumFractionDigits: amount < 1 ? 2 : 0,
		maximumFractionDigits: amount < 100 ? 2 : 0,
	})}`;
}

function splitBalanceParts(balance: number, decimals = 2): { whole: string; frac: string } {
	const formatted = balance.toLocaleString('en-US', {
		minimumFractionDigits: Math.min(decimals, 2),
		maximumFractionDigits: decimals,
	});
	const dotIndex = formatted.indexOf('.');
	if (dotIndex === -1) return { whole: formatted, frac: '' };
	return { whole: formatted.slice(0, dotIndex), frac: formatted.slice(dotIndex) };
}

function DefaultTokenGlyph({ symbol }: { symbol: string }) {
	const code = symbol.toUpperCase();
	if (code === 'ETH') {
		return (
			<svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-current">
				<path d="M8 1.5L3.75 8.15L8 10.65L12.25 8.15L8 1.5Z" opacity="0.9" />
				<path d="M8 11.6L3.75 9.1L8 14.5L12.25 9.1L8 11.6Z" opacity="0.55" />
			</svg>
		);
	}
	if (code === 'LINK') {
		return (
			<svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-none stroke-current" strokeWidth="1.75">
				<polygon points="8,1.8 13.2,4.8 13.2,11.2 8,14.2 2.8,11.2 2.8,4.8" />
			</svg>
		);
	}
	if (code === 'BTC') {
		return (
			<svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-none stroke-current" strokeWidth="1.5">
				<circle cx="8" cy="8" r="6" />
				<path d="M6.5 5v6M6.5 5.5h2.2a1.25 1.25 0 0 1 0 2.5H6.5m0 0h2.5a1.25 1.25 0 0 1 0 2.5H6.5" strokeLinecap="round" />
			</svg>
		);
	}
	if (code === 'USD' || code === 'USDC' || code === 'USDT') {
		return (
			<svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-none stroke-current" strokeWidth="1.5">
				<circle cx="8" cy="8" r="6" />
				<path d="M8 4.5v7M9.7 6.2c0-.7-.75-1.1-1.7-1.1s-1.7.4-1.7 1.1c0 1.4 3.4.9 3.4 2.4 0 .75-.75 1.2-1.7 1.2s-1.7-.45-1.7-1.2" strokeLinecap="round" />
			</svg>
		);
	}
	return <span className="text-[10px] font-semibold leading-none">{code.slice(0, 2)}</span>;
}

function TokenBadge({ token }: { token: TokenOption }) {
	return (
		<span
			aria-hidden="true"
			className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground/10 text-foreground dark:bg-foreground/15"
		>
			{token.icon ?? <DefaultTokenGlyph symbol={token.symbol} />}
		</span>
	);
}

interface TokenSelectorProps {
	tokens: readonly TokenOption[];
	selected: TokenOption;
	onSelect: (symbol: string) => void;
	disabled?: boolean;
	ariaLabel?: string;
}

function TokenSelector({ tokens, selected, onSelect, disabled, ariaLabel = 'Select asset' }: TokenSelectorProps) {
	const [open, setOpen] = React.useState(false);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				type="button"
				disabled={disabled}
				aria-label={ariaLabel}
				data-slot="token-selector-trigger"
				className={cn(
					'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-muted/75 px-2 text-sm font-semibold text-foreground transition-colors',
					'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
					'dark:bg-muted/50 dark:hover:bg-muted/75',
					'disabled:pointer-events-none disabled:opacity-60',
				)}
			>
				<TokenBadge token={selected} />
				<span>{selected.symbol}</span>
				<ChevronDown className="size-3.5 text-muted-foreground" />
			</PopoverTrigger>
			<PopoverContent align="start" className="w-56 p-1">
				<div role="listbox" aria-label={ariaLabel} className="flex flex-col gap-0.5">
					{tokens.map((token) => {
						const isSelected = token.symbol === selected.symbol;
						return (
							<button
								key={token.symbol}
								type="button"
								role="option"
								aria-selected={isSelected}
								onClick={() => {
									onSelect(token.symbol);
									setOpen(false);
								}}
								className={cn(
									'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
									isSelected ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60',
								)}
							>
								<span className="flex min-w-0 items-center gap-2">
									<TokenBadge token={token} />
									<span className="min-w-0">
										<span className="block font-medium leading-tight">{token.symbol}</span>
										{token.name && (
											<span className="block truncate text-[11px] text-muted-foreground">{token.name}</span>
										)}
									</span>
								</span>
								<span className="flex shrink-0 items-center gap-1.5">
									{token.balance !== undefined && (
										<span className="text-xs tabular-nums text-muted-foreground">
											{token.balance.toLocaleString('en-US', { maximumFractionDigits: token.decimals ?? 4 })}
										</span>
									)}
									{isSelected && <Check className="size-3.5 text-foreground" />}
								</span>
							</button>
						);
					})}
				</div>
			</PopoverContent>
		</Popover>
	);
}

interface SlippageBarProps {
	presets: readonly number[];
	value: number | null | undefined;
	onChange: (next: number | null) => void;
	allowCustom?: boolean;
	disabled?: boolean;
	label?: string;
}

function SlippageBar({
	presets,
	value,
	onChange,
	allowCustom = true,
	disabled,
	label = 'Slippage tolerance',
}: SlippageBarProps) {
	const isPreset = value != null && presets.includes(value);
	const [customOpen, setCustomOpen] = React.useState(Boolean(value != null && !isPreset));
	const [customDraft, setCustomDraft] = React.useState(value != null && !isPreset ? String(value) : '');

	return (
		<div data-slot="slippage-presets" className="flex flex-wrap items-center justify-between gap-2">
			<span className="text-xs text-muted-foreground">{label}</span>
			<div className="flex flex-wrap items-center gap-1.5">
				{presets.map((preset) => {
					const active = !customOpen && value === preset;
					return (
						<button
							key={preset}
							type="button"
							disabled={disabled}
							aria-pressed={active}
							onClick={() => {
								setCustomOpen(false);
								setCustomDraft('');
								onChange(preset);
							}}
							className={cn(
								'inline-flex h-7 items-center rounded-md border px-2 text-xs font-medium tabular-nums transition-colors',
								active
									? 'border-foreground bg-foreground text-background'
									: 'border-border bg-background text-foreground/80 hover:bg-muted dark:bg-input/25',
								'disabled:pointer-events-none disabled:opacity-50',
							)}
						>
							{preset}%
						</button>
					);
				})}
				{allowCustom && (
					customOpen ? (
						<span className="inline-flex h-7 items-center rounded-md border border-ring bg-background px-2 text-xs dark:bg-input/32">
							<input
								type="text"
								inputMode="decimal"
								aria-label="Custom slippage percentage"
								disabled={disabled}
								value={customDraft}
								placeholder="0.0"
								onChange={(event) => {
									const next = sanitizeDecimalInput(event.target.value);
									setCustomDraft(next);
									const parsed = parsePositiveNumber(next);
									onChange(parsed);
								}}
								className="w-10 bg-transparent text-right tabular-nums outline-none placeholder:text-subtle-foreground"
							/>
							<span className="ms-0.5 text-muted-foreground">%</span>
						</span>
					) : (
						<button
							type="button"
							disabled={disabled}
							aria-pressed={false}
							onClick={() => {
								const isPreset = value != null && presets.includes(value);
								setCustomDraft(value != null && !isPreset ? String(value) : '');
								setCustomOpen(true);
							}}
							className={cn(
								'inline-flex h-7 items-center rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground/80 transition-colors hover:bg-muted dark:bg-input/25',
								'disabled:pointer-events-none disabled:opacity-50',
							)}
						>
							Custom
						</button>
					)
				)}
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------------
// TokenAmountField
// ---------------------------------------------------------------------------

export interface TokenAmountFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	id?: string;
	name?: string;
	value?: TokenAmountValue;
	defaultValue?: TokenAmountValue;
	onChange?: (value: TokenAmountValue) => void;
	tokens?: readonly TokenOption[];
	placeholder?: string;
	/** Optional explicit balance override for the selected asset. */
	balance?: number;
	/** Show wallet balance row with wallet icon and formatted balance. */
	showBalance?: boolean;
	/** Show the Max quick-fill button when a balance is known. */
	showMax?: boolean;
	/** Show live secondary/fiat estimate (e.g. ~$57,890) when rateUsd is present. */
	showEstimate?: boolean;
	fiatSymbol?: string;
	/** Show percentage/slippage preset pills below the input. */
	showSlippage?: boolean;
	slippagePresets?: readonly number[];
	slippageLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

export function TokenAmountField({
	id,
	name,
	value,
	defaultValue,
	onChange,
	tokens = DEFAULT_TOKENS,
	placeholder = '0.00',
	balance,
	showBalance = true,
	showMax = true,
	showEstimate = true,
	fiatSymbol = '$',
	showSlippage = false,
	slippagePresets = DEFAULT_SLIPPAGE_PRESETS,
	slippageLabel,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: TokenAmountFieldProps) {
	const fallbackSymbol = tokens[0]?.symbol ?? 'USD';
	const [current, setCurrent] = useControllableState<TokenAmountValue>({
		prop: value,
		defaultProp: defaultValue ?? { amount: '', symbol: fallbackSymbol, slippage: null },
		onChange,
	});

	const selectedToken = React.useMemo(
		() => tokens.find((t) => t.symbol === current.symbol) ?? tokens[0] ?? { symbol: current.symbol || 'USD' },
		[tokens, current.symbol],
	);

	const effectiveBalance = balance ?? selectedToken.balance;
	const numericAmount = parsePositiveNumber(current.amount);
	const fiatEstimate =
		showEstimate && numericAmount != null && numericAmount > 0 && selectedToken.rateUsd != null
			? formatFiat(numericAmount * selectedToken.rateUsd, fiatSymbol)
			: null;

	const balanceParts =
		effectiveBalance !== undefined ? splitBalanceParts(effectiveBalance, selectedToken.decimals ?? 2) : null;

	const handleMax = () => {
		if (effectiveBalance === undefined || disabled || readOnly) return;
		setCurrent({
			...current,
			amount: formatTrimmed(effectiveBalance, selectedToken.decimals ?? 4),
		});
	};

	return (
		<div
			data-slot="token-amount-field"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full min-w-0 flex-col gap-2', disabled && 'opacity-64', className)}
			{...props}
		>
			<div
				className={cn(
					'flex min-h-11 w-full items-center gap-2 rounded-lg border border-input bg-background px-2 py-1.5 shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
					!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
					!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
					invalid && 'border-destructive/80 focus-within:border-destructive focus-within:ring-destructive/20',
				)}
			>
				<TokenSelector
					tokens={tokens}
					selected={selectedToken}
					disabled={disabled || readOnly}
					onSelect={(symbol) => setCurrent({ ...current, symbol })}
				/>

				<div className="flex min-w-0 flex-1 items-center justify-end gap-2">
					<input
						id={id}
						name={name}
						type="text"
						inputMode="decimal"
						disabled={disabled}
						readOnly={readOnly}
						aria-invalid={invalid || undefined}
						value={current.amount}
						placeholder={placeholder}
						onChange={(event) =>
							setCurrent({ ...current, amount: sanitizeDecimalInput(event.target.value) })
						}
						className="min-w-0 flex-1 bg-transparent text-right text-sm font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-subtle-foreground disabled:cursor-not-allowed"
					/>
					{fiatEstimate && (
						<span
							data-slot="token-fiat-estimate"
							className="shrink-0 text-xs tabular-nums text-muted-foreground"
						>
							({fiatEstimate})
						</span>
					)}
					{showMax && effectiveBalance !== undefined && !readOnly && (
						<button
							type="button"
							disabled={disabled}
							onClick={handleMax}
							className="inline-flex h-6 shrink-0 items-center rounded-md bg-foreground px-2 text-[11px] font-medium text-background transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
						>
							Max
						</button>
					)}
				</div>
			</div>

			{showBalance && balanceParts && (
				<div
					data-slot="token-wallet-balance"
					className="flex items-center justify-between gap-2 text-xs text-muted-foreground"
				>
					<span className="inline-flex items-center gap-1.5">
						<Wallet aria-hidden="true" className="size-3.5 shrink-0" />
						<span>Balance</span>
					</span>
					<button
						type="button"
						disabled={disabled || readOnly}
						onClick={handleMax}
						className="inline-flex items-baseline gap-1 font-medium tabular-nums text-foreground transition-opacity hover:opacity-75 disabled:pointer-events-none"
					>
						<span>
							{balanceParts.whole}
							{balanceParts.frac && <span className="text-muted-foreground">{balanceParts.frac}</span>}
						</span>
						<span className="text-muted-foreground">{selectedToken.symbol}</span>
					</button>
				</div>
			)}

			{showSlippage && (
				<SlippageBar
					presets={slippagePresets}
					value={current.slippage}
					onChange={(slippage) => setCurrent({ ...current, slippage })}
					disabled={disabled || readOnly}
					label={slippageLabel}
				/>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// SwapPairField (FROM / TO paired swap with flip button)
// ---------------------------------------------------------------------------

export interface SwapPairFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	id?: string;
	name?: string;
	value?: SwapPairValue;
	defaultValue?: SwapPairValue;
	onChange?: (value: SwapPairValue) => void;
	tokens?: readonly TokenOption[];
	fromLabel?: string;
	toLabel?: string;
	placeholder?: string;
	fiatSymbol?: string;
	showBalance?: boolean;
	showMax?: boolean;
	showRate?: boolean;
	showSlippage?: boolean;
	slippagePresets?: readonly number[];
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
}

export function SwapPairField({
	id,
	value,
	defaultValue,
	onChange,
	tokens = DEFAULT_TOKENS,
	fromLabel = 'FROM',
	toLabel = 'TO',
	placeholder = '0.00',
	fiatSymbol = '$',
	showBalance = true,
	showMax = true,
	showRate = true,
	showSlippage = false,
	slippagePresets = DEFAULT_SLIPPAGE_PRESETS,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
	...props
}: SwapPairFieldProps) {
	const firstSymbol = tokens[0]?.symbol ?? 'LINK';
	const secondSymbol = tokens[1]?.symbol ?? tokens[0]?.symbol ?? 'ETH';

	const [current, setCurrent] = useControllableState<SwapPairValue>({
		prop: value,
		defaultProp: defaultValue ?? {
			fromAmount: '',
			fromSymbol: firstSymbol,
			toAmount: '',
			toSymbol: secondSymbol,
			slippage: null,
		},
		onChange,
	});

	const fromToken = React.useMemo(
		() => tokens.find((t) => t.symbol === current.fromSymbol) ?? tokens[0] ?? { symbol: current.fromSymbol },
		[tokens, current.fromSymbol],
	);
	const toToken = React.useMemo(
		() => tokens.find((t) => t.symbol === current.toSymbol) ?? tokens[1] ?? tokens[0] ?? { symbol: current.toSymbol },
		[tokens, current.toSymbol],
	);

	const convert = (amountStr: string, src: TokenOption, dst: TokenOption): string => {
		const num = parsePositiveNumber(amountStr);
		if (num == null || num === 0) return '';
		if (!src.rateUsd || !dst.rateUsd) return '';
		return formatTrimmed((num * src.rateUsd) / dst.rateUsd, dst.decimals ?? 4);
	};

	const handleFromAmount = (raw: string) => {
		const nextFrom = sanitizeDecimalInput(raw);
		const nextTo = convert(nextFrom, fromToken, toToken);
		setCurrent({ ...current, fromAmount: nextFrom, toAmount: nextTo });
	};

	const handleToAmount = (raw: string) => {
		const nextTo = sanitizeDecimalInput(raw);
		const nextFrom = convert(nextTo, toToken, fromToken);
		setCurrent({ ...current, fromAmount: nextFrom, toAmount: nextTo });
	};

	const handleFromSymbol = (symbol: string) => {
		if (symbol === current.fromSymbol) return;
		const nextFromToken = tokens.find((t) => t.symbol === symbol) ?? { symbol };
		const nextTo = convert(current.fromAmount, nextFromToken, toToken);
		setCurrent({ ...current, fromSymbol: symbol, toAmount: nextTo });
	};

	const handleToSymbol = (symbol: string) => {
		if (symbol === current.toSymbol) return;
		const nextToToken = tokens.find((t) => t.symbol === symbol) ?? { symbol };
		const nextTo = convert(current.fromAmount, fromToken, nextToToken);
		setCurrent({ ...current, toSymbol: symbol, toAmount: nextTo });
	};

	const handleFlip = () => {
		if (disabled || readOnly) return;
		setCurrent({
			...current,
			fromSymbol: current.toSymbol,
			toSymbol: current.fromSymbol,
			fromAmount: current.toAmount,
			toAmount: current.fromAmount,
		});
	};

	const fromNum = parsePositiveNumber(current.fromAmount);
	const toNum = parsePositiveNumber(current.toAmount);
	const fromEstimate =
		fromNum != null && fromNum > 0 && fromToken.rateUsd != null
			? formatFiat(fromNum * fromToken.rateUsd, fiatSymbol)
			: null;
	const toEstimate =
		toNum != null && toNum > 0 && toToken.rateUsd != null
			? formatFiat(toNum * toToken.rateUsd, fiatSymbol)
			: null;

	const exchangeRate =
		showRate && fromToken.rateUsd && toToken.rateUsd
			? `1 ${fromToken.symbol} ≈ ${formatTrimmed(fromToken.rateUsd / toToken.rateUsd, toToken.decimals ?? 4)} ${toToken.symbol}`
			: null;

	return (
		<div
			id={id}
			data-slot="swap-pair-field"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full min-w-0 flex-col gap-2.5', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="relative flex flex-col gap-2">
				{/* FROM row */}
				<div className="flex flex-col gap-1">
					<div className="flex items-center justify-between text-[11px] font-medium tracking-wide text-muted-foreground">
						<span>{fromLabel}</span>
						{showBalance && fromToken.balance !== undefined && (
							<span className="tabular-nums">
								Balance: {fromToken.balance.toLocaleString('en-US', { maximumFractionDigits: fromToken.decimals ?? 4 })}{' '}
								{fromToken.symbol}
							</span>
						)}
					</div>
					<div
						className={cn(
							'flex min-h-11 w-full items-center gap-2 rounded-lg border border-input bg-background px-2 py-1.5 shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
							!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
							!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
							invalid && 'border-destructive/80',
						)}
					>
						<TokenSelector
							tokens={tokens}
							selected={fromToken}
							disabled={disabled || readOnly}
							ariaLabel="Select source asset"
							onSelect={handleFromSymbol}
						/>
						<div className="flex min-w-0 flex-1 items-center justify-end gap-2">
							<input
								type="text"
								inputMode="decimal"
								aria-label={`${fromLabel} amount`}
								disabled={disabled}
								readOnly={readOnly}
								value={current.fromAmount}
								placeholder={placeholder}
								onChange={(event) => handleFromAmount(event.target.value)}
								className="min-w-0 flex-1 bg-transparent text-right text-sm font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-subtle-foreground disabled:cursor-not-allowed"
							/>
							{fromEstimate && (
								<span className="shrink-0 text-xs tabular-nums text-muted-foreground">({fromEstimate})</span>
							)}
							{showMax && fromToken.balance !== undefined && !readOnly && (
								<button
									type="button"
									disabled={disabled}
									onClick={() =>
										handleFromAmount(formatTrimmed(fromToken.balance!, fromToken.decimals ?? 4))
									}
									className="inline-flex h-6 shrink-0 items-center rounded-md bg-foreground px-2 text-[11px] font-medium text-background transition-opacity hover:opacity-85 disabled:pointer-events-none disabled:opacity-50"
								>
									Max
								</button>
							)}
						</div>
					</div>
				</div>

				{/* Flip button */}
				<div className="relative flex items-center justify-center -my-1.5 z-10">
					<button
						type="button"
						disabled={disabled || readOnly}
						aria-label="Swap assets"
						data-slot="swap-flip-button"
						onClick={handleFlip}
						className="inline-flex size-7 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50"
					>
						<ArrowUpDown className="size-3.5" />
					</button>
				</div>

				{/* TO row */}
				<div className="flex flex-col gap-1">
					<div className="flex items-center justify-between text-[11px] font-medium tracking-wide text-muted-foreground">
						<span>{toLabel}</span>
						{exchangeRate && <span className="tabular-nums">{exchangeRate}</span>}
					</div>
					<div
						className={cn(
							'flex min-h-11 w-full items-center gap-2 rounded-lg border border-input bg-background px-2 py-1.5 shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
							!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
							!disabled && !readOnly && 'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
							invalid && 'border-destructive/80',
						)}
					>
						<TokenSelector
							tokens={tokens}
							selected={toToken}
							disabled={disabled || readOnly}
							ariaLabel="Select target asset"
							onSelect={handleToSymbol}
						/>
						<div className="flex min-w-0 flex-1 items-center justify-end gap-2">
							<input
								type="text"
								inputMode="decimal"
								aria-label={`${toLabel} amount`}
								disabled={disabled}
								readOnly={readOnly}
								value={current.toAmount}
								placeholder={placeholder}
								onChange={(event) => handleToAmount(event.target.value)}
								className="min-w-0 flex-1 bg-transparent text-right text-sm font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-subtle-foreground disabled:cursor-not-allowed"
							/>
							{toEstimate && (
								<span className="shrink-0 text-xs tabular-nums text-muted-foreground">({toEstimate})</span>
							)}
						</div>
					</div>
				</div>
			</div>

			{showSlippage && (
				<SlippageBar
					presets={slippagePresets}
					value={current.slippage}
					onChange={(slippage) => setCurrent({ ...current, slippage })}
					disabled={disabled || readOnly}
				/>
			)}
		</div>
	);
}
