'use client';

import * as React from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';

export type ConditionCombinator = 'AND' | 'OR';

export interface ConditionRule {
	id: string;
	field: string;
	operator: string;
	value: string;
}

export interface ConditionGroupValue {
	combinator: ConditionCombinator;
	rules: ConditionRule[];
}

export interface ConditionFieldOption {
	value: string;
	label: string;
	options?: string[];
}

export interface ConditionOperatorOption {
	value: string;
	label: string;
}

export interface ConditionBuilderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	value?: ConditionGroupValue;
	defaultValue?: ConditionGroupValue;
	onChange?: (value: ConditionGroupValue) => void;
	fields?: ConditionFieldOption[];
	operators?: ConditionOperatorOption[];
	disabled?: boolean;
}

const DEFAULT_FIELDS: ConditionFieldOption[] = [];

const DEFAULT_OPERATORS: ConditionOperatorOption[] = [
	{ value: 'eq', label: 'is' },
	{ value: 'neq', label: 'is not' },
	{ value: 'gte', label: '≥' },
	{ value: 'lte', label: '≤' },
	{ value: 'gt', label: '>' },
	{ value: 'lt', label: '<' },
	{ value: 'contains', label: 'contains' },
];

const DEFAULT_GROUP: ConditionGroupValue = {
	combinator: 'AND',
	rules: [],
};

export function ConditionBuilder({
	value,
	defaultValue = DEFAULT_GROUP,
	onChange,
	fields = DEFAULT_FIELDS,
	operators = DEFAULT_OPERATORS,
	disabled = false,
	className,
	...props
}: ConditionBuilderProps) {
	const [group, setGroup] = useControllableState<ConditionGroupValue>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});

	const nextIdRef = React.useRef(group.rules.length + 1);

	const fieldMap = React.useMemo(() => new Map(fields.map((f) => [f.value, f])), [fields]);

	const toggleCombinator = () => {
		if (disabled) return;
		setGroup({ ...group, combinator: group.combinator === 'AND' ? 'OR' : 'AND' });
	};

	const updateRule = (id: string, patch: Partial<ConditionRule>) => {
		setGroup({
			...group,
			rules: group.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
		});
	};

	const removeRule = (id: string) => {
		if (disabled) return;
		setGroup({
			...group,
			rules: group.rules.filter((rule) => rule.id !== id),
		});
	};

	const addRule = () => {
		if (disabled) return;
		const firstField = fields[0];
		const id = `rule-${nextIdRef.current++}`;
		setGroup({
			...group,
			rules: [
				...group.rules,
				{
					id,
					field: firstField?.value ?? '',
					operator: operators[0]?.value ?? 'eq',
					value: firstField?.options?.[0] ?? '',
				},
			],
		});
	};

	return (
		<div
			data-slot="condition-builder"
			data-disabled={disabled ? '' : undefined}
			className={cn('flex w-full flex-col gap-2.5', disabled && 'opacity-64', className)}
			{...props}
		>
			<div className="flex items-stretch gap-2">
				{group.rules.length > 1 && (
					<div className="relative flex w-11 shrink-0 items-center justify-center">
						<div
							aria-hidden="true"
							className="pointer-events-none absolute top-5 bottom-5 start-1/2 end-0 rounded-s-lg border-y border-s border-border"
						/>
						<button
							type="button"
							aria-label={`Combinator ${group.combinator}, click to toggle`}
							disabled={disabled}
							onClick={toggleCombinator}
							className={cn(
								'relative z-10 inline-flex h-7 items-center justify-center rounded-md bg-primary/12 px-2 text-[0.6875rem] font-semibold tracking-wide text-primary transition-colors outline-none',
								'hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
							)}
						>
							{group.combinator}
						</button>
					</div>
				)}

				<div className="flex min-w-0 flex-1 flex-col gap-2">
					{group.rules.map((rule, index) => {
						const fieldMeta = fieldMap.get(rule.field);
						return (
							<div key={rule.id} className="flex items-center gap-1.5">
								<div className="relative min-w-0 flex-1">
									<select
										aria-label={`Rule ${index + 1} field`}
										disabled={disabled}
										value={rule.field}
										onChange={(event) => {
											const nextField = fieldMap.get(event.target.value);
											updateRule(rule.id, {
												field: event.target.value,
												value: nextField?.options?.[0] ?? '',
											});
										}}
										className={cn(
											'h-10 w-full appearance-none rounded-lg border border-input bg-background ps-3 pe-7 text-sm font-medium text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
											'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
										)}
									>
										{fields.map((option) => (
											<option key={option.value} value={option.value}>
												{option.label}
											</option>
										))}
									</select>
									<ChevronDown
										aria-hidden="true"
										className="pointer-events-none absolute end-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
									/>
								</div>

								<div className="relative w-20 shrink-0">
									<select
										aria-label={`Rule ${index + 1} operator`}
										disabled={disabled}
										value={rule.operator}
										onChange={(event) => updateRule(rule.id, { operator: event.target.value })}
										className={cn(
											'h-10 w-full appearance-none rounded-lg border border-input bg-background ps-2.5 pe-6 text-sm text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
											'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
										)}
									>
										{operators.map((op) => (
											<option key={op.value} value={op.value}>
												{op.label}
											</option>
										))}
									</select>
									<ChevronDown
										aria-hidden="true"
										className="pointer-events-none absolute end-1.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
									/>
								</div>

								{fieldMeta?.options && fieldMeta.options.length > 0 ? (
									<div className="relative min-w-0 flex-1">
										<select
											aria-label={`Rule ${index + 1} value`}
											disabled={disabled}
											value={rule.value}
											onChange={(event) => updateRule(rule.id, { value: event.target.value })}
											className={cn(
												'h-10 w-full appearance-none rounded-lg border border-input bg-background ps-3 pe-7 text-sm text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
												'hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
											)}
										>
											{fieldMeta.options.map((opt) => (
												<option key={opt} value={opt}>
													{opt}
												</option>
											))}
										</select>
										<ChevronDown
											aria-hidden="true"
											className="pointer-events-none absolute end-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
										/>
									</div>
								) : (
									<input
										type="text"
										aria-label={`Rule ${index + 1} value`}
										disabled={disabled}
										value={rule.value}
										onChange={(event) => updateRule(rule.id, { value: event.target.value })}
										placeholder="Value"
										className={cn(
											'h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-2xs outline-none transition-[border-color,box-shadow]',
											'placeholder:text-subtle-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none dark:bg-input/32',
										)}
									/>
								)}

								<button
									type="button"
									aria-label={`Remove rule ${index + 1}`}
									disabled={disabled}
									onClick={() => removeRule(rule.id)}
									className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/25 outline-none disabled:pointer-events-none"
								>
									<X className="size-4" />
								</button>
							</div>
						);
					})}
				</div>
			</div>

			<div>
				<button
					type="button"
					disabled={disabled}
					onClick={addRule}
					className={cn(
						'inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary/12 px-3 text-sm font-medium text-primary transition-colors outline-none',
						'hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none',
					)}
				>
					<Plus className="size-4" />
					Add rule
				</button>
			</div>
		</div>
	);
}
