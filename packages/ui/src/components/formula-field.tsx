'use client';

import * as React from 'react';
import { ChevronDown, X } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type FormulaTone = 'violet' | 'success' | 'info' | 'amber';
export type FormulaOperator = '+' | '-' | '*' | '/';

export type FormulaToken =
	| { id: string; kind: 'field'; field: string; label: string; tone?: FormulaTone }
	| { id: string; kind: 'operator'; value: FormulaOperator }
	| { id: string; kind: 'number'; value: number };

export interface FormulaVariable {
	name: string;
	label: string;
	sampleValue: number;
	tone?: FormulaTone;
}

export interface FormulaFieldProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: FormulaToken[];
	defaultValue?: FormulaToken[];
	onChange?: (value: FormulaToken[]) => void;
	variables?: FormulaVariable[];
	/** Prefix for formatted preview (e.g. "$"). */
	currencyPrefix?: string;
	/** Custom formatter for the computed preview result. */
	formatPreview?: (result: number | null) => string;
	disabled?: boolean;
}

const DEFAULT_VARIABLES: FormulaVariable[] = [];

const DEFAULT_TOKENS: FormulaToken[] = [];

const OPERATOR_SYMBOLS: Record<FormulaOperator, string> = {
	'+': '+',
	'-': '−',
	'*': '×',
	'/': '÷',
};

const TONE_CLASSES: Record<FormulaTone, string> = {
	violet: 'bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
	success: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
	info: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
	amber: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
};

/** Evaluates a sequence of formula tokens with standard *, / precedence over +, -. */
export function evaluateFormulaTokens(
	tokens: readonly FormulaToken[],
	variables: readonly FormulaVariable[],
): number | null {
	if (tokens.length === 0) return null;
	const varMap = new Map(variables.map((v) => [v.name, v.sampleValue]));
	const values: number[] = [];
	const ops: FormulaOperator[] = [];

	let expectValue = true;
	for (const token of tokens) {
		if (expectValue) {
			if (token.kind === 'field') {
				const v = varMap.get(token.field);
				if (v === undefined) return null;
				values.push(v);
			} else if (token.kind === 'number') {
				values.push(token.value);
			} else {
				return null;
			}
			expectValue = false;
		} else {
			if (token.kind !== 'operator') return null;
			ops.push(token.value);
			expectValue = true;
		}
	}
	if (expectValue) return null;

	// First pass: * and /
	const reducedValues: number[] = [values[0]];
	const reducedOps: ('+' | '-')[] = [];
	for (let i = 0; i < ops.length; i++) {
		const op = ops[i];
		const right = values[i + 1];
		if (op === '*' || op === '/') {
			const left = reducedValues.pop()!;
			if (op === '/' && right === 0) return null;
			reducedValues.push(op === '*' ? left * right : left / right);
		} else {
			reducedOps.push(op);
			reducedValues.push(right);
		}
	}

	// Second pass: + and -
	let result = reducedValues[0];
	for (let i = 0; i < reducedOps.length; i++) {
		result = reducedOps[i] === '+' ? result + reducedValues[i + 1] : result - reducedValues[i + 1];
	}
	return Number.isFinite(result) ? result : null;
}

export function FormulaField({
	value,
	defaultValue = DEFAULT_TOKENS,
	onChange,
	variables = DEFAULT_VARIABLES,
	currencyPrefix = '$',
	formatPreview,
	disabled = false,
	className,
	...props
}: FormulaFieldProps) {
	const [tokens, setTokens] = useControllableState<FormulaToken[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const nextIdRef = React.useRef(tokens.length + 1);

	const previewValue = React.useMemo(() => evaluateFormulaTokens(tokens, variables), [tokens, variables]);
	const formattedPreview = React.useMemo(() => {
		if (formatPreview) return formatPreview(previewValue);
		if (previewValue === null) return '—';
		return `${currencyPrefix}${previewValue.toFixed(2)}`;
	}, [formatPreview, previewValue, currencyPrefix]);

	const removeToken = (id: string) => {
		if (disabled) return;
		setTokens(tokens.filter((t) => t.id !== id));
	};

	const insertEntry = (raw: string) => {
		if (disabled || !raw) return;
		if (raw.startsWith('field:')) {
			const name = raw.slice('field:'.length);
			const variable = variables.find((v) => v.name === name);
			if (!variable) return;
			setTokens([
				...tokens,
				{
					id: `tok-${nextIdRef.current++}`,
					kind: 'field',
					field: variable.name,
					label: variable.label,
					tone: variable.tone ?? 'info',
				},
			]);
		} else if (raw.startsWith('op:')) {
			const op = raw.slice('op:'.length) as FormulaOperator;
			setTokens([...tokens, { id: `tok-${nextIdRef.current++}`, kind: 'operator', value: op }]);
		}
	};

	return (
		<div
			data-slot="formula-field"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2.5', disabled && 'opacity-64', className)}
			{...props}
		>
			<div
				className={cn(
					'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background p-1.5 shadow-2xs transition-[border-color,box-shadow] dark:bg-input/32',
					'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
				)}
			>
				<span
					aria-hidden="true"
					className="inline-flex h-7 items-center rounded-md bg-primary/10 px-2 font-serif text-sm font-semibold italic text-primary select-none"
				>
					fx
				</span>

				{tokens.map((token) => {
					if (token.kind === 'field') {
						const tone = token.tone ?? 'info';
						return (
							<span
								key={token.id}
								className={cn(
									'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium',
									TONE_CLASSES[tone],
								)}
							>
								<span>[{token.label}]</span>
								<button
									type="button"
									aria-label={`Remove ${token.label}`}
									disabled={disabled}
									onClick={() => removeToken(token.id)}
									className="inline-flex size-4 items-center justify-center rounded-xs opacity-70 transition-opacity hover:opacity-100 disabled:pointer-events-none"
								>
									<X className="size-3" />
								</button>
							</span>
						);
					}
					if (token.kind === 'operator') {
						return (
							<button
								key={token.id}
								type="button"
								aria-label={`Remove operator ${OPERATOR_SYMBOLS[token.value]}`}
								disabled={disabled}
								onClick={() => removeToken(token.id)}
								className="inline-flex h-7 min-w-6 items-center justify-center rounded-md px-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:pointer-events-none"
							>
								{OPERATOR_SYMBOLS[token.value]}
							</button>
						);
					}
					return (
						<span
							key={token.id}
							className="inline-flex h-7 items-center gap-1 rounded-md bg-muted px-2 text-xs font-medium text-foreground tabular-nums"
						>
							{token.value}
							<button
								type="button"
								aria-label={`Remove ${token.value}`}
								disabled={disabled}
								onClick={() => removeToken(token.id)}
								className="inline-flex size-4 items-center justify-center rounded-xs opacity-70 hover:opacity-100 disabled:pointer-events-none"
							>
								<X className="size-3" />
							</button>
						</span>
					);
				})}

				<div className="relative ms-auto">
					<select
						aria-label="Insert formula token"
						disabled={disabled}
						value=""
						onChange={(event) => {
							insertEntry(event.target.value);
							event.currentTarget.value = '';
						}}
						className="h-7 appearance-none rounded-md bg-transparent ps-2 pe-6 text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-foreground disabled:pointer-events-none"
					>
						<option value="">+ Token</option>
						<optgroup label="Fields">
							{variables.map((v) => (
								<option key={v.name} value={`field:${v.name}`}>
									[{v.label}] ({v.sampleValue})
								</option>
							))}
						</optgroup>
						<optgroup label="Operators">
							<option value="op:+">+ (Add)</option>
							<option value="op:-">− (Subtract)</option>
							<option value="op:*">× (Multiply)</option>
							<option value="op:/">÷ (Divide)</option>
						</optgroup>
					</select>
					<ChevronDown
						aria-hidden="true"
						className="pointer-events-none absolute end-1.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
					/>
				</div>
			</div>

			<div
				data-slot="formula-preview"
				className="flex h-10 items-center gap-2 rounded-lg bg-primary/10 px-3 text-base font-semibold text-primary tabular-nums"
			>
				<span aria-hidden="true">=</span>
				<span>{formattedPreview}</span>
			</div>
		</div>
	);
}
