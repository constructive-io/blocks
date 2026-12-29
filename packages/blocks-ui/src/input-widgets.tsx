'use client';

/**
 * Token/swap, inline submit, and integrated slider input widget nodes → `@constructive-io/ui`.
 *
 * Kept in a dedicated module so hosts can compose or override them independently
 * and to keep diffs isolated from other widget families.
 */

import {
	DEFAULT_SLIPPAGE_PRESETS,
	DEFAULT_TOKENS,
	InlineSubmitField,
	SliderInputField,
	SwapPairField,
	TokenAmountField,
	type SwapPairValue,
	type TokenAmountValue,
	type TokenOption,
} from '@constructive-io/ui';
import { useRenderer, type BlockProps } from 'blocks-renderer';
import type { UINodeConstraints, UINodeProps } from 'blocks-schema';

import { FieldShell, readAppearance, textValue, useNodeField } from './field';

function isObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readTokens(props: UINodeProps): readonly TokenOption[] {
	if (!Array.isArray(props.tokens) || props.tokens.length === 0) return DEFAULT_TOKENS;
	return props.tokens.map((entry) => {
		if (isObject(entry)) {
			const symbol = typeof entry.symbol === 'string' ? entry.symbol : 'USD';
			return {
				symbol,
				...(typeof entry.name === 'string' ? { name: entry.name } : {}),
				...(typeof entry.rateUsd === 'number' ? { rateUsd: entry.rateUsd } : {}),
				...(typeof entry.balance === 'number' ? { balance: entry.balance } : {}),
				...(typeof entry.decimals === 'number' ? { decimals: entry.decimals } : {}),
			};
		}
		return { symbol: String(entry) };
	});
}

function readSlippagePresets(props: UINodeProps): readonly number[] {
	if (!Array.isArray(props.slippagePresets) || props.slippagePresets.length === 0) {
		return DEFAULT_SLIPPAGE_PRESETS;
	}
	const nums = props.slippagePresets.filter((item): item is number => typeof item === 'number' && Number.isFinite(item));
	return nums.length > 0 ? nums : DEFAULT_SLIPPAGE_PRESETS;
}

export function TokenAmountFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const tokens = readTokens(props);
	const fallbackSymbol = tokens[0]?.symbol ?? 'USD';
	const val: TokenAmountValue = isObject(field.value)
		? {
				amount: typeof field.value.amount === 'string' ? field.value.amount : '',
				symbol: typeof field.value.symbol === 'string' ? field.value.symbol : fallbackSymbol,
				slippage: typeof field.value.slippage === 'number' ? field.value.slippage : null,
			}
		: { amount: '', symbol: fallbackSymbol, slippage: null };

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TokenAmountField
				id={field.id}
				name={field.name}
				value={val}
				onChange={(next) => field.setValue(next)}
				tokens={tokens}
				placeholder={field.placeholder ?? '0.00'}
				balance={typeof props.balance === 'number' ? props.balance : undefined}
				showBalance={props.showBalance !== false}
				showMax={props.showMax !== false}
				showEstimate={props.showEstimate !== false}
				fiatSymbol={typeof props.fiatSymbol === 'string' ? props.fiatSymbol : '$'}
				showSlippage={Boolean(props.showSlippage)}
				slippagePresets={readSlippagePresets(props)}
				slippageLabel={typeof props.slippageLabel === 'string' ? props.slippageLabel : undefined}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function SwapPairFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const tokens = readTokens(props);
	const firstSymbol = tokens[0]?.symbol ?? 'LINK';
	const secondSymbol = tokens[1]?.symbol ?? firstSymbol;

	const val: SwapPairValue = isObject(field.value)
		? {
				fromAmount: typeof field.value.fromAmount === 'string' ? field.value.fromAmount : '',
				fromSymbol: typeof field.value.fromSymbol === 'string' ? field.value.fromSymbol : firstSymbol,
				toAmount: typeof field.value.toAmount === 'string' ? field.value.toAmount : '',
				toSymbol: typeof field.value.toSymbol === 'string' ? field.value.toSymbol : secondSymbol,
				slippage: typeof field.value.slippage === 'number' ? field.value.slippage : null,
			}
		: {
				fromAmount: '',
				fromSymbol: firstSymbol,
				toAmount: '',
				toSymbol: secondSymbol,
				slippage: null,
			};

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SwapPairField
				id={field.id}
				name={field.name}
				value={val}
				onChange={(next) => field.setValue(next)}
				tokens={tokens}
				fromLabel={typeof props.fromLabel === 'string' ? props.fromLabel : 'FROM'}
				toLabel={typeof props.toLabel === 'string' ? props.toLabel : 'TO'}
				placeholder={field.placeholder ?? '0.00'}
				fiatSymbol={typeof props.fiatSymbol === 'string' ? props.fiatSymbol : '$'}
				showBalance={props.showBalance !== false}
				showMax={props.showMax !== false}
				showRate={props.showRate !== false}
				showSlippage={Boolean(props.showSlippage)}
				slippagePresets={readSlippagePresets(props)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function InlineSubmitFieldBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const submitAction = node.actions?.submit;
	const appearance = readAppearance(props);
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const maxLength =
		typeof props.maxLength === 'number'
			? props.maxLength
			: typeof constraints.maxLength === 'number'
				? constraints.maxLength
				: 100;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<InlineSubmitField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				onSubmit={
					submitAction
						? (submitted) => {
								field.setValue(submitted);
								onAction?.(submitAction, 'submit');
							}
						: undefined
				}
				placeholder={field.placeholder ?? 'Write a comment…'}
				maxLength={maxLength}
				showCount={props.showCount !== false}
				expandable={Boolean(props.expandable)}
				loading={Boolean(props.loading)}
				clearOnSubmit={Boolean(props.clearOnSubmit)}
				appearance={appearance}
				submitLabel={typeof props.submitLabel === 'string' ? props.submitLabel : 'Send'}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function SliderInputFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const min = typeof props.min === 'number' ? props.min : typeof constraints.minValue === 'number' ? constraints.minValue : 0;
	const max = typeof props.max === 'number' ? props.max : typeof constraints.maxValue === 'number' ? constraints.maxValue : 100000;
	const numeric = typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : null;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SliderInputField
				id={field.id}
				name={field.name}
				value={numeric}
				onChange={(next) => field.setValue(next)}
				min={min}
				max={max}
				step={typeof props.step === 'number' ? props.step : 1}
				insetLabel={typeof props.insetLabel === 'string' ? props.insetLabel : undefined}
				prefix={typeof props.prefix === 'string' ? props.prefix : undefined}
				suffix={typeof props.suffix === 'string' ? props.suffix : undefined}
				minLabel={typeof props.minLabel === 'string' ? props.minLabel : undefined}
				maxLabel={typeof props.maxLabel === 'string' ? props.maxLabel : undefined}
				placeholder={field.placeholder ?? '0'}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}
