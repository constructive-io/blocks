'use client';

import * as React from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

import { useControllableState } from '../../lib/use-controllable-state';
import { cn } from '../../lib/utils';
import { Checkbox } from '../checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '../popover';
import { Radio, RadioGroup } from '../radio-group';

export interface ChoiceOption {
	value: string;
	label: string;
	description?: string;
	badge?: string;
	icon?: React.ReactNode;
	group?: string;
	disabled?: boolean;
}

export type ChoiceVariant = 'list' | 'card' | 'pill';

// ---------------------------------------------------------------------------
// RadioGroupField (list, card/tile, pill/button)
// ---------------------------------------------------------------------------

export interface RadioGroupFieldProps {
	id?: string;
	name?: string;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	options: readonly ChoiceOption[];
	variant?: ChoiceVariant;
	orientation?: 'vertical' | 'horizontal';
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function RadioGroupField({
	id,
	name,
	value: valueProp,
	defaultValue = '',
	onChange,
	options,
	variant = 'list',
	orientation,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: RadioGroupFieldProps) {
	const [value, setValue] = useControllableState<string>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const resolvedOrientation = orientation ?? (variant === 'pill' ? 'horizontal' : 'vertical');
	const isInert = disabled || readOnly;

	if (variant === 'pill') {
		return (
			<div
				id={id}
				role="radiogroup"
				data-slot="radio-group-field"
				data-variant="pill"
				aria-invalid={invalid || undefined}
				className={cn(
					'flex flex-wrap gap-2',
					resolvedOrientation === 'vertical' && 'flex-col items-stretch',
					className,
				)}
			>
				{options.map((option) => {
					const selected = value === option.value;
					const optionDisabled = isInert || Boolean(option.disabled);
					return (
						<button
							key={option.value}
							type="button"
							role="radio"
							aria-checked={selected}
							disabled={optionDisabled}
							onClick={() => {
								if (!optionDisabled) setValue(option.value);
							}}
							className={cn(
								'inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50',
								selected
									? 'border-foreground bg-foreground text-background shadow-2xs'
									: 'border-input bg-background text-foreground hover:border-foreground/30 hover:bg-accent/60 dark:bg-input/32',
								invalid && !selected && 'border-destructive/60',
							)}
						>
							{option.icon && (
								<span aria-hidden="true" className="flex shrink-0 items-center">
									{option.icon}
								</span>
							)}
							<span>{option.label}</span>
							{option.badge && (
								<span
									className={cn(
										'rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none',
										selected
											? 'bg-background/20 text-background'
											: 'bg-muted text-muted-foreground',
									)}
								>
									{option.badge}
								</span>
							)}
						</button>
					);
				})}
			</div>
		);
	}

	if (variant === 'card') {
		return (
			<RadioGroup
				id={id}
				name={name}
				value={value}
				onValueChange={(next) => {
					if (!isInert && typeof next === 'string') setValue(next);
				}}
				disabled={isInert}
				data-slot="radio-group-field"
				data-variant="card"
				className={cn(
					resolvedOrientation === 'horizontal'
						? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'
						: 'flex flex-col gap-2.5',
					className,
				)}
			>
				{options.map((option) => {
					const selected = value === option.value;
					const optionDisabled = isInert || Boolean(option.disabled);
					return (
						<label
							key={option.value}
							className={cn(
								'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
								selected
									? 'border-foreground bg-accent/55 dark:border-foreground/85 dark:bg-accent/35'
									: 'border-input bg-background hover:border-foreground/30 hover:bg-accent/30 dark:bg-input/24',
								invalid && !selected && 'border-destructive/60',
								optionDisabled && 'cursor-not-allowed opacity-55',
							)}
						>
							<Radio value={option.value} disabled={optionDisabled} className="mt-0.5" />
							<div className="flex min-w-0 flex-1 flex-col gap-1">
								<div className="flex items-center gap-2">
									{option.icon && (
										<span aria-hidden="true" className="flex shrink-0 items-center text-muted-foreground">
											{option.icon}
										</span>
									)}
									<span className="text-sm font-medium leading-tight text-foreground">
										{option.label}
									</span>
									{option.badge && (
										<span className="ms-auto rounded-full border border-border bg-muted/70 px-2 py-0.5 text-[11px] font-medium leading-none text-muted-foreground">
											{option.badge}
										</span>
									)}
								</div>
								{option.description && (
									<span className="text-xs leading-relaxed text-muted-foreground">
										{option.description}
									</span>
								)}
							</div>
						</label>
					);
				})}
			</RadioGroup>
		);
	}

	return (
		<RadioGroup
			id={id}
			name={name}
			value={value}
			onValueChange={(next) => {
				if (!isInert && typeof next === 'string') setValue(next);
			}}
			disabled={isInert}
			data-slot="radio-group-field"
			data-variant="list"
			className={cn(
				resolvedOrientation === 'horizontal'
					? 'flex min-h-10 flex-row flex-wrap items-center gap-5'
					: 'flex flex-col gap-2.5',
				className,
			)}
		>
			{options.map((option) => {
				const optionDisabled = isInert || Boolean(option.disabled);
				return (
					<label
						key={option.value}
						className={cn(
							'flex cursor-pointer items-start gap-2.5 text-sm',
							optionDisabled && 'cursor-not-allowed opacity-55',
						)}
					>
						<Radio value={option.value} disabled={optionDisabled} className="mt-0.5" />
						<span className="flex flex-col gap-0.5">
							<span className="font-normal leading-tight text-foreground">{option.label}</span>
							{option.description && (
								<span className="text-xs text-muted-foreground">{option.description}</span>
							)}
						</span>
					</label>
				);
			})}
		</RadioGroup>
	);
}

// ---------------------------------------------------------------------------
// TriStateCheckbox (checked | unchecked | indeterminate)
// ---------------------------------------------------------------------------

export type TriStateChecked = boolean | 'indeterminate';

export interface TriStateCheckboxProps {
	id?: string;
	name?: string;
	checked?: TriStateChecked;
	defaultChecked?: TriStateChecked;
	onCheckedChange?: (checked: boolean) => void;
	label?: React.ReactNode;
	description?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function TriStateCheckbox({
	id,
	name,
	checked: checkedProp,
	defaultChecked = false,
	onCheckedChange,
	label,
	description,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: TriStateCheckboxProps) {
	const [checked, setChecked] = useControllableState<TriStateChecked>({
		prop: checkedProp,
		defaultProp: defaultChecked,
	});
	const isIndeterminate = checked === 'indeterminate';
	const isChecked = checked === true;
	const isInert = disabled || readOnly;

	return (
		<label
			className={cn(
				'inline-flex cursor-pointer items-start gap-2.5 text-sm',
				isInert && 'cursor-not-allowed opacity-60',
				className,
			)}
		>
			<Checkbox
				id={id}
				name={name}
				checked={isChecked}
				indeterminate={isIndeterminate}
				disabled={isInert}
				aria-invalid={invalid || undefined}
				onCheckedChange={(next) => {
					const bool = Boolean(next);
					setChecked(bool);
					onCheckedChange?.(bool);
				}}
				className="mt-0.5"
			/>
			{(label || description) && (
				<span className="flex flex-col gap-0.5">
					{label && <span className="font-normal leading-tight text-foreground">{label}</span>}
					{description && <span className="text-xs text-muted-foreground">{description}</span>}
				</span>
			)}
		</label>
	);
}

// ---------------------------------------------------------------------------
// CheckboxGroupField (list, card/tile, pill/button + optional Select all)
// ---------------------------------------------------------------------------

export interface CheckboxGroupFieldProps {
	id?: string;
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
	options: readonly ChoiceOption[];
	variant?: ChoiceVariant;
	orientation?: 'vertical' | 'horizontal';
	showSelectAll?: boolean;
	selectAllLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

const EMPTY_STRING_ARRAY: string[] = [];

export function CheckboxGroupField({
	id,
	value: valueProp,
	defaultValue = EMPTY_STRING_ARRAY,
	onChange,
	options,
	variant = 'list',
	orientation,
	showSelectAll = false,
	selectAllLabel = 'Select all',
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: CheckboxGroupFieldProps) {
	const [selected, setSelected] = useControllableState<string[]>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const resolvedOrientation = orientation ?? (variant === 'pill' ? 'horizontal' : 'vertical');
	const isInert = disabled || readOnly;

	const enabledOptions = React.useMemo(
		() => options.filter((opt) => !opt.disabled),
		[options],
	);
	const enabledSelectedCount = React.useMemo(
		() => enabledOptions.filter((opt) => selected.includes(opt.value)).length,
		[enabledOptions, selected],
	);
	const allState: TriStateChecked =
		enabledOptions.length > 0 && enabledSelectedCount === enabledOptions.length
			? true
			: enabledSelectedCount > 0
				? 'indeterminate'
				: false;

	const toggleOption = (optionValue: string, nextChecked: boolean) => {
		if (isInert) return;
		const next = nextChecked
			? selected.includes(optionValue)
				? selected
				: [...selected, optionValue]
			: selected.filter((item) => item !== optionValue);
		setSelected(next);
	};

	const toggleAll = (nextChecked: boolean) => {
		if (isInert) return;
		const disabledPreserved = selected.filter((val) =>
			options.some((opt) => opt.value === val && opt.disabled),
		);
		if (nextChecked) {
			const allEnabled = enabledOptions.map((opt) => opt.value);
			setSelected(Array.from(new Set([...disabledPreserved, ...allEnabled])));
		} else {
			setSelected(disabledPreserved);
		}
	};

	return (
		<div
			id={id}
			role="group"
			data-slot="checkbox-group-field"
			data-variant={variant}
			aria-invalid={invalid || undefined}
			className={cn('flex w-full min-w-0 flex-col gap-2.5', className)}
		>
			{showSelectAll && options.length > 0 && (
				<div className="flex items-center justify-between border-b border-border/70 pb-2">
					<TriStateCheckbox
						checked={allState}
						disabled={isInert || enabledOptions.length === 0}
						onCheckedChange={toggleAll}
						label={<span className="font-medium">{selectAllLabel}</span>}
					/>
					<span className="text-xs tabular-nums text-muted-foreground">
						{enabledSelectedCount} / {enabledOptions.length}
					</span>
				</div>
			)}

			{variant === 'pill' ? (
				<div
					className={cn(
						'flex flex-wrap gap-2',
						resolvedOrientation === 'vertical' && 'flex-col items-stretch',
					)}
				>
					{options.map((option) => {
						const isChecked = selected.includes(option.value);
						const optionDisabled = isInert || Boolean(option.disabled);
						return (
							<button
								key={option.value}
								type="button"
								role="checkbox"
								aria-checked={isChecked}
								disabled={optionDisabled}
								onClick={() => toggleOption(option.value, !isChecked)}
								className={cn(
									'inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50',
									isChecked
										? 'border-foreground bg-foreground text-background shadow-2xs'
										: 'border-input bg-background text-foreground hover:border-foreground/30 hover:bg-accent/60 dark:bg-input/32',
									invalid && !isChecked && 'border-destructive/60',
								)}
							>
								{isChecked ? (
									<Check className="size-3.5 shrink-0" aria-hidden="true" />
								) : option.icon ? (
									<span aria-hidden="true" className="flex shrink-0 items-center">
										{option.icon}
									</span>
								) : null}
								<span>{option.label}</span>
								{option.badge && (
									<span
										className={cn(
											'rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none',
											isChecked
												? 'bg-background/20 text-background'
												: 'bg-muted text-muted-foreground',
										)}
									>
										{option.badge}
									</span>
								)}
							</button>
						);
					})}
				</div>
			) : variant === 'card' ? (
				<div
					className={cn(
						resolvedOrientation === 'horizontal'
							? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'
							: 'flex flex-col gap-2.5',
					)}
				>
					{options.map((option) => {
						const isChecked = selected.includes(option.value);
						const optionDisabled = isInert || Boolean(option.disabled);
						return (
							<label
								key={option.value}
								className={cn(
									'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
									isChecked
										? 'border-foreground bg-accent/55 dark:border-foreground/85 dark:bg-accent/35'
										: 'border-input bg-background hover:border-foreground/30 hover:bg-accent/30 dark:bg-input/24',
									invalid && !isChecked && 'border-destructive/60',
									optionDisabled && 'cursor-not-allowed opacity-55',
								)}
							>
								<Checkbox
									checked={isChecked}
									disabled={optionDisabled}
									onCheckedChange={(next) => toggleOption(option.value, Boolean(next))}
									className="mt-0.5"
								/>
								<div className="flex min-w-0 flex-1 flex-col gap-1">
									<div className="flex items-center gap-2">
										{option.icon && (
											<span aria-hidden="true" className="flex shrink-0 items-center text-muted-foreground">
												{option.icon}
											</span>
										)}
										<span className="text-sm font-medium leading-tight text-foreground">
											{option.label}
										</span>
										{option.badge && (
											<span className="ms-auto rounded-full border border-border bg-muted/70 px-2 py-0.5 text-[11px] font-medium leading-none text-muted-foreground">
												{option.badge}
											</span>
										)}
									</div>
									{option.description && (
										<span className="text-xs leading-relaxed text-muted-foreground">
											{option.description}
										</span>
									)}
								</div>
							</label>
						);
					})}
				</div>
			) : (
				<div
					className={cn(
						resolvedOrientation === 'horizontal'
							? 'flex min-h-10 flex-row flex-wrap items-center gap-5'
							: 'flex flex-col gap-2.5',
					)}
				>
					{options.map((option) => {
						const isChecked = selected.includes(option.value);
						const optionDisabled = isInert || Boolean(option.disabled);
						return (
							<label
								key={option.value}
								className={cn(
									'flex cursor-pointer items-start gap-2.5 text-sm',
									optionDisabled && 'cursor-not-allowed opacity-55',
								)}
							>
								<Checkbox
									checked={isChecked}
									disabled={optionDisabled}
									onCheckedChange={(next) => toggleOption(option.value, Boolean(next))}
									className="mt-0.5"
								/>
								<span className="flex flex-col gap-0.5">
									<span className="font-normal leading-tight text-foreground">{option.label}</span>
									{option.description && (
										<span className="text-xs text-muted-foreground">{option.description}</span>
									)}
								</span>
							</label>
						);
					})}
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// MultiSelectField (searchable dropdown, removable chips, Select All/Clear, maxSelected, groups)
// ---------------------------------------------------------------------------

export interface MultiSelectFieldProps {
	id?: string;
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
	options: readonly ChoiceOption[];
	placeholder?: string;
	searchPlaceholder?: string;
	emptyText?: string;
	/** Maximum number of selectable options. */
	maxSelected?: number;
	/** Maximum removable chips shown inline before collapsing into `+N`. */
	maxVisibleChips?: number;
	/** Show Select All / Clear controls in the dropdown header (default true). */
	showSelectAll?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	invalid?: boolean;
	className?: string;
}

export function MultiSelectField({
	id,
	value: valueProp,
	defaultValue = EMPTY_STRING_ARRAY,
	onChange,
	options,
	placeholder = 'Select options…',
	searchPlaceholder = 'Search options…',
	emptyText = 'No matching options',
	maxSelected,
	maxVisibleChips = 4,
	showSelectAll = true,
	disabled = false,
	readOnly = false,
	invalid = false,
	className,
}: MultiSelectFieldProps) {
	const [selected, setSelected] = useControllableState<string[]>({
		prop: valueProp,
		defaultProp: defaultValue,
		onChange,
	});
	const [open, setOpen] = React.useState(false);
	const [query, setQuery] = React.useState('');

	const isInert = disabled || readOnly;
	const optionMap = React.useMemo(
		() => new Map(options.map((opt) => [opt.value, opt])),
		[options],
	);

	const filteredOptions = React.useMemo(() => {
		const normalized = query.trim().toLowerCase();
		if (!normalized) return options;
		return options.filter(
			(opt) =>
				opt.label.toLowerCase().includes(normalized) ||
				opt.value.toLowerCase().includes(normalized) ||
				(opt.group && opt.group.toLowerCase().includes(normalized)) ||
				(opt.description && opt.description.toLowerCase().includes(normalized)),
		);
	}, [options, query]);

	const groupedOptions = React.useMemo(() => {
		const groups: Array<{ name: string | null; items: ChoiceOption[] }> = [];
		const byName = new Map<string | null, ChoiceOption[]>();
		for (const opt of filteredOptions) {
			const key = opt.group ?? null;
			let list = byName.get(key);
			if (!list) {
				list = [];
				byName.set(key, list);
				groups.push({ name: key, items: list });
			}
			list.push(opt);
		}
		return groups;
	}, [filteredOptions]);

	const limitReached = maxSelected !== undefined && selected.length >= maxSelected;

	const toggleValue = (optionValue: string) => {
		if (isInert) return;
		if (selected.includes(optionValue)) {
			setSelected(selected.filter((item) => item !== optionValue));
			return;
		}
		if (limitReached) return;
		setSelected([...selected, optionValue]);
	};

	const removeChip = (optionValue: string) => {
		if (isInert) return;
		setSelected(selected.filter((item) => item !== optionValue));
	};

	const handleSelectAll = () => {
		if (isInert) return;
		const eligible = filteredOptions.filter((opt) => !opt.disabled).map((opt) => opt.value);
		const merged = Array.from(new Set([...selected, ...eligible]));
		setSelected(maxSelected !== undefined ? merged.slice(0, maxSelected) : merged);
	};

	const handleClear = () => {
		if (isInert) return;
		setSelected([]);
	};

	const visibleChips = selected.slice(0, maxVisibleChips);
	const overflowCount = Math.max(0, selected.length - visibleChips.length);

	return (
		<Popover
			open={isInert ? false : open}
			onOpenChange={(next) => {
				if (isInert) return;
				setOpen(next);
				if (!next) setQuery('');
			}}
		>
			<PopoverTrigger
				nativeButton={false}
				render={(triggerProps) => (
					<div
						{...triggerProps}
						id={id}
						role="combobox"
						tabIndex={disabled ? -1 : 0}
						aria-expanded={open}
						aria-haspopup="listbox"
						aria-disabled={disabled || undefined}
						aria-invalid={invalid || undefined}
						data-slot="multi-select-field"
						onKeyDown={(event) => {
							triggerProps.onKeyDown?.(event);
							if (isInert) return;
							if (event.key === 'Enter' || event.key === ' ') {
								event.preventDefault();
								setOpen((prev) => !prev);
							}
						}}
						className={cn(
							'relative flex min-h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-background bg-clip-padding px-2.5 py-1.5 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] outline-none dark:bg-input/32 dark:bg-clip-border',
							!disabled && !readOnly && !invalid && 'hover:border-foreground/25',
							!disabled &&
								!readOnly &&
								'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
							invalid && 'border-destructive/80 focus-visible:border-destructive focus-visible:ring-destructive/20',
							readOnly && !disabled && 'cursor-default bg-muted/55 dark:bg-muted/30',
							disabled && 'cursor-not-allowed bg-muted/45 text-muted-foreground opacity-64 dark:bg-muted/25',
							className,
						)}
					>
						<div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
							{selected.length === 0 ? (
								<span className="px-0.5 text-subtle-foreground">{placeholder}</span>
							) : (
								<>
									{visibleChips.map((val) => {
										const opt = optionMap.get(val);
										const label = opt?.label ?? val;
										return (
											<span
												key={val}
												data-slot="multi-select-chip"
												className="inline-flex max-w-full items-center gap-1 rounded-md border border-border/80 bg-muted/80 px-2 py-0.5 text-xs font-medium text-foreground dark:bg-muted/50"
											>
												<span className="truncate">{label}</span>
												{!isInert && (
													<button
														type="button"
														aria-label={`Remove ${label}`}
														onClick={(event) => {
															event.stopPropagation();
															removeChip(val);
														}}
														className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
													>
														<X className="size-3" />
													</button>
												)}
											</span>
										);
									})}
									{overflowCount > 0 && (
										<span className="inline-flex items-center rounded-md border border-border/70 bg-muted/50 px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
											+{overflowCount}
										</span>
									)}
								</>
							)}
						</div>

						<div className="flex shrink-0 items-center gap-1">
							{maxSelected !== undefined && (
								<span className="text-[11px] tabular-nums text-muted-foreground">
									{selected.length}/{maxSelected}
								</span>
							)}
							{selected.length > 0 && !isInert && (
								<button
									type="button"
									aria-label="Clear selection"
									onClick={(event) => {
										event.stopPropagation();
										handleClear();
									}}
									className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
								>
									<X className="size-3.5" />
								</button>
							)}
							<ChevronDown
								aria-hidden="true"
								className={cn(
									'size-4 text-muted-foreground transition-transform',
									open && 'rotate-180',
								)}
							/>
						</div>
					</div>
				)}
			/>

			<PopoverContent
				align="start"
				sideOffset={6}
				className="w-[var(--anchor-width,18rem)] min-w-[16rem] p-0"
			>
				<div className="flex items-center gap-2 border-b border-border/70 px-2.5 py-2">
					<Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
					<input
						type="text"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={searchPlaceholder}
						aria-label={searchPlaceholder}
						className="h-6 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-subtle-foreground"
					/>
					{query && (
						<button
							type="button"
							aria-label="Clear filter"
							onClick={() => setQuery('')}
							className="inline-flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
						>
							<X className="size-3" />
						</button>
					)}
				</div>

				{showSelectAll && (
					<div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs">
						<div className="flex items-center gap-2">
							<button
								type="button"
								onClick={handleSelectAll}
								disabled={limitReached}
								className="font-medium text-foreground transition-colors hover:underline disabled:cursor-not-allowed disabled:opacity-40"
							>
								Select all
							</button>
							<span className="text-border">·</span>
							<button
								type="button"
								onClick={handleClear}
								disabled={selected.length === 0}
								className="text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
							>
								Clear
							</button>
						</div>
						{maxSelected !== undefined && (
							<span
								className={cn(
									'tabular-nums text-muted-foreground',
									limitReached && 'font-medium text-foreground',
								)}
							>
								{selected.length} / {maxSelected} max
							</span>
						)}
					</div>
				)}

				<div role="listbox" aria-multiselectable="true" className="max-h-60 overflow-y-auto p-1.5">
					{groupedOptions.length === 0 ? (
						<p className="py-6 text-center text-xs text-muted-foreground">{emptyText}</p>
					) : (
						groupedOptions.map((group) => (
							<div key={group.name ?? '__ungrouped__'} className="mb-1 last:mb-0">
								{group.name && (
									<div className="px-2 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
										{group.name}
									</div>
								)}
								{group.items.map((option) => {
									const isSelected = selected.includes(option.value);
									const isDisabled = Boolean(option.disabled) || (!isSelected && limitReached);
									return (
										<button
											key={option.value}
											type="button"
											role="option"
											aria-selected={isSelected}
											disabled={isDisabled}
											onClick={() => toggleValue(option.value)}
											className={cn(
												'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
												isSelected
													? 'bg-accent/70 font-medium text-foreground'
													: 'text-foreground hover:bg-accent/50',
												isDisabled && 'cursor-not-allowed opacity-45',
											)}
										>
											<span
												aria-hidden="true"
												className={cn(
													'inline-flex size-4 shrink-0 items-center justify-center rounded-xs border transition-colors',
													isSelected
														? 'border-foreground bg-foreground text-background'
														: 'border-input bg-background',
												)}
											>
												{isSelected && <Check className="size-3 stroke-[3]" />}
											</span>
											<span className="flex min-w-0 flex-1 flex-col">
												<span className="truncate leading-tight">{option.label}</span>
												{option.description && (
													<span className="truncate text-xs font-normal text-muted-foreground">
														{option.description}
													</span>
												)}
											</span>
											{option.badge && (
												<span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-normal text-muted-foreground">
													{option.badge}
												</span>
											)}
										</button>
									);
								})}
							</div>
						))
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
}
