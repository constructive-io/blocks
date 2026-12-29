'use client';

import { useState } from 'react';

/**
 * Widget nodes → `@constructive-io/ui` controls.
 *
 * Each component is deliberately small and independently replaceable: a host
 * that dislikes one of these layers its own over the default registry rather
 * than forking the set.
 */

import {
	AssigneeFieldInput,
	AttachmentDropzone,
	Checkbox,
	CompactImageUpload,
	CurrencyInput,
	DateFieldInput,
	DateRangeFieldInput,
	DEFAULT_CURRENCIES,
	Input,
	JsonFieldInput,
	Label,
	LocationFieldInput,
	MarkdownEditor,
	ProgressSlider,
	QuantityInput,
	Radio,
	RadioGroup,
	RatingInput,
	RichTextFieldInput,
	SegmentedControl,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	StatusSelect,
	Switch,
	TagFieldInput,
	TeamFieldInput,
	Textarea,
	TextFieldInput,
	TimeFieldInput,
	type CurrencyOption,
	type CurrencyValue,
	type DateRangeValue,
	type ImageFieldValue,
} from '@constructive-io/ui';
import { type BlockProps } from 'blocks-renderer';
import type { UINodeConstraints, UINodeProps } from 'blocks-schema';
import type { ReactNode } from 'react';

import { FieldShell, readAppearance, readOptions, textValue, useNodeField } from './field';
import {
	EnhancedCheckboxGroupVariantBlock,
	EnhancedInputVariantBlock,
	EnhancedNumberVariantBlock,
	EnhancedRadioGroupVariantBlock,
	EnhancedTextareaVariantBlock,
	hasEnhancedInputProps,
	hasEnhancedNumberProps,
	hasEnhancedTextareaProps,
} from './form-field-variants';

/** Native validation attributes the document already declares. */
function inputConstraints(props: UINodeProps) {
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const maxLength = typeof props.maxLength === 'number' ? props.maxLength : constraints.maxLength;
	return {
		...(constraints.minLength != null ? { minLength: constraints.minLength } : {}),
		...(maxLength != null ? { maxLength } : {}),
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

/** An empty number input is absent, and a half-typed one is not yet a number. */
function numberValue(raw: string): number | string | null {
	if (raw === '') return null;
	const parsed = Number(raw);
	return Number.isFinite(parsed) ? parsed : raw;
}

function stringArrayValue(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item));
}

function readCurrencies(props: UINodeProps): readonly CurrencyOption[] {
	if (!Array.isArray(props.currencies) || props.currencies.length === 0) return DEFAULT_CURRENCIES;
	return props.currencies.map((entry) => {
		if (entry && typeof entry === 'object') {
			const item = entry as { code?: unknown; symbol?: unknown };
			const code = String(item.code ?? 'USD');
			const fallback = DEFAULT_CURRENCIES.find((c) => c.code === code)?.symbol ?? '$';
			return { code, symbol: typeof item.symbol === 'string' ? item.symbol : fallback };
		}
		const code = String(entry);
		const fallback = DEFAULT_CURRENCIES.find((c) => c.code === code)?.symbol ?? '$';
		return { code, symbol: fallback };
	});
}

function currencyValue(value: unknown, fallbackCurrency: string): CurrencyValue {
	if (value && typeof value === 'object') {
		const record = value as { amount?: unknown; currency?: unknown };
		const amount = typeof record.amount === 'number' && Number.isFinite(record.amount) ? record.amount : null;
		const currency = typeof record.currency === 'string' ? record.currency : fallbackCurrency;
		return { amount, currency };
	}
	if (typeof value === 'number' && Number.isFinite(value)) {
		return { amount: value, currency: fallbackCurrency };
	}
	return { amount: null, currency: fallbackCurrency };
}

function dateRangeValue(value: unknown): DateRangeValue {
	if (value && typeof value === 'object') {
		const record = value as { start?: unknown; end?: unknown };
		return {
			start: typeof record.start === 'string' ? record.start : null,
			end: typeof record.end === 'string' ? record.end : null,
		};
	}
	return { start: null, end: null };
}

function imageValue(value: unknown): ImageFieldValue | null {
	if (!value) return null;
	if (typeof value === 'string') return { name: value };
	if (typeof value === 'object') {
		const record = value as { name?: unknown; url?: unknown };
		if (typeof record.name === 'string' && record.name.length > 0) {
			return { name: record.name, ...(typeof record.url === 'string' ? { url: record.url } : {}) };
		}
	}
	return null;
}

const ZONE_SUFFIX = /(?:Z|[+-]\d{2}:?\d{2})$/;

/** Re-attaches the zone the stored value carried to a minute-precision edit. */
function zonedValue(local: string, zone: string): string | null {
	if (local === '') return null;
	if (!zone) return local;
	const seconds = local.length > 16 ? '' : ':00';
	return `${local}${seconds}${zone}`;
}

/** A text-ish input; `inputType` carries the HTML type a format implies. */
function TextInput({ props, type }: { props: UINodeProps; type?: string }) {
	const field = useNodeField(props);
	const inputType = type ?? (typeof props.inputType === 'string' ? props.inputType : 'text');
	const appearance = readAppearance(props);
	const strValue = textValue(field.value);
	const constraints = inputConstraints(props);
	const showCount = Boolean(props.showCount) && constraints.maxLength != null;
	const counter = showCount ? `${strValue.length} / ${constraints.maxLength}` : undefined;
	const hasSuccess = Boolean(props.success);

	const iconPlacement =
		props.iconPlacement === 'leading' ||
		props.iconPlacement === 'trailing' ||
		props.iconPlacement === 'trailing-box'
			? props.iconPlacement
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error} counter={counter}>
			<TextFieldInput
				id={field.id}
				name={field.name}
				type={inputType}
				appearance={appearance}
				value={strValue}
				onChange={(event) => field.setValue(event.target.value)}
				clearable={Boolean(props.clearable)}
				onClear={props.clearable ? () => field.setValue('') : undefined}
				success={hasSuccess}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(iconPlacement ? { iconPlacement } : {})}
				valid={Boolean(props.valid) && !field.error}
				{...(typeof props.suffix === 'string' ? { suffix: props.suffix } : {})}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...constraints}
			/>
		</FieldShell>
	);
}

export function InputBlock(blockProps: BlockProps) {
	const p = blockProps.props;
	const hasEnhancedOnly =
		typeof p.variant === 'string' ||
		typeof p.prefix === 'string' ||
		typeof p.shortcut === 'string' ||
		Boolean(p.loading) ||
		typeof p.mask === 'string' ||
		typeof p.maskPreset === 'string' ||
		Boolean(p.showCharCount);
	if (hasEnhancedInputProps(p) && (hasEnhancedOnly || !p.appearance && !p.showCount)) {
		return <EnhancedInputVariantBlock {...blockProps} />;
	}
	return <TextInput props={p} />;
}

export function TextareaBlock(blockProps: BlockProps) {
	if (hasEnhancedTextareaProps(blockProps.props)) {
		return <EnhancedTextareaVariantBlock {...blockProps} />;
	}
	const { props } = blockProps;
	const field = useNodeField(props);
	const appearance = readAppearance(props);
	const strValue = textValue(field.value);
	const constraints = inputConstraints(props);
	const showCount = Boolean(props.showCount) && constraints.maxLength != null;
	const counter = showCount ? `${strValue.length} / ${constraints.maxLength}` : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error} counter={counter}>
			<Textarea
				id={field.id}
				name={field.name}
				appearance={appearance}
				value={strValue}
				onChange={(event) => field.setValue(event.target.value)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				aria-invalid={Boolean(field.error) || undefined}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...constraints}
			/>
		</FieldShell>
	);
}

/**
 * Code and prose editors fall back to a monospace textarea: a real editor is a
 * heavy dependency, and a host that wants one registers it for these types.
 */
export function CodeBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Textarea
				id={field.id}
				name={field.name}
				className="font-mono text-sm"
				rows={10}
				spellCheck={false}
				value={textValue(field.value)}
				onChange={(event) => field.setValue(event.target.value)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				aria-invalid={Boolean(field.error) || undefined}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function JsonEditorBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const raw =
		typeof field.value === 'string'
			? field.value
			: field.value === undefined || field.value === null
				? ''
				: JSON.stringify(field.value);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<JsonFieldInput
				id={field.id}
				name={field.name}
				value={raw}
				onChange={(next) => field.setValue(next)}
				multiline={Boolean(props.multiline)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function MarkdownEditorBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = props.variant === 'compact' ? 'compact' : 'full';
	const minHeight = typeof props.minHeight === 'number' && Number.isFinite(props.minHeight) ? props.minHeight : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<MarkdownEditor
				id={field.id}
				name={field.name}
				variant={variant}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				aria-invalid={Boolean(field.error) || undefined}
				{...(minHeight !== undefined ? { minHeight } : {})}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function RichTextEditorBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RichTextFieldInput
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function NumberInputBlock(blockProps: BlockProps) {
	if (hasEnhancedNumberProps(blockProps.props)) {
		return <EnhancedNumberVariantBlock {...blockProps} />;
	}
	const { props } = blockProps;
	const field = useNodeField(props);
	const appearance = readAppearance(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Input
				id={field.id}
				name={field.name}
				type="number"
				appearance={appearance}
				value={textValue(field.value)}
				onChange={(event) => field.setValue(numberValue(event.target.value))}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				aria-invalid={Boolean(field.error) || undefined}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...numericConstraints(props)}
			/>
		</FieldShell>
	);
}

export function QuantityInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const constraints = numericConstraints(props);
	const numeric = typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : null;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<QuantityInput
				id={field.id}
				name={field.name}
				value={numeric}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...constraints}
			/>
		</FieldShell>
	);
}

export function CurrencyInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const currencies = readCurrencies(props);
	const fallbackCurrency = typeof props.currency === 'string' ? props.currency : currencies[0]?.code ?? 'USD';
	const [selectedCurrency, setSelectedCurrency] = useState(fallbackCurrency);
	const resolved = currencyValue(field.value, selectedCurrency);
	const emitScalar = props.scalar === true || typeof field.value === 'number';
	const effectiveCurrencies = emitScalar
		? [currencies.find((c) => c.code === fallbackCurrency) ?? currencies[0] ?? { code: fallbackCurrency, symbol: '$' }]
		: currencies;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CurrencyInput
				id={field.id}
				name={field.name}
				value={resolved}
				onChange={(next) => {
					setSelectedCurrency(next.currency);
					if (emitScalar) {
						field.setValue(next.amount);
					} else {
						field.setValue(next.amount === null ? null : next);
					}
				}}
				currencies={effectiveCurrencies}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function SliderInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const constraints = numericConstraints(props);
	const min = constraints.min ?? 0;
	const max = constraints.max ?? 100;
	const step = constraints.step ?? 1;
	const unit = typeof props.unit === 'string' ? props.unit : '%';
	const numeric = typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : min;
	const ariaLabel = typeof props.label === 'string' ? props.label : field.name;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ProgressSlider
				id={field.id}
				value={numeric}
				onChange={(next) => field.setValue(next)}
				min={min}
				max={max}
				step={step}
				unit={unit}
				ariaLabel={ariaLabel}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function SelectBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);
	const hasToneOptions = options.some((opt) => opt.tone !== undefined);

	if (hasToneOptions) {
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<StatusSelect
					id={field.id}
					value={textValue(field.value)}
					onChange={(next) => field.setValue(next)}
					options={options}
					placeholder={field.placeholder ?? 'Select…'}
					disabled={field.disabled}
					readOnly={field.readOnly}
					invalid={Boolean(field.error)}
				/>
			</FieldShell>
		);
	}

	const appearance = readAppearance(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Select
				// `items` lets the trigger show the option's label, not its stored value.
				items={options}
				value={textValue(field.value)}
				onValueChange={(value) => field.setValue(value)}
				disabled={field.disabled || field.readOnly}
			>
				<SelectTrigger id={field.id} appearance={appearance} aria-invalid={Boolean(field.error) || undefined}>
					<SelectValue placeholder={field.placeholder ?? 'Select…'} />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</FieldShell>
	);
}

export function RadioGroupBlock(blockProps: BlockProps) {
	const { props } = blockProps;
	const options = readOptions(props);
	const useEnhanced =
		props.variant === 'card' ||
		props.variant === 'pill' ||
		options.some((opt) => Boolean(opt.description || opt.badge));
	if (useEnhanced) {
		return <EnhancedRadioGroupVariantBlock {...blockProps} />;
	}

	const field = useNodeField(props);
	const horizontal = props.orientation === 'horizontal';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RadioGroup
				value={textValue(field.value)}
				onValueChange={(value) => field.setValue(value)}
				disabled={field.disabled || field.readOnly}
				className={horizontal ? 'flex min-h-10 flex-row flex-wrap items-center gap-5' : undefined}
			>
				{options.map((option) => (
					<Label key={option.value} className="flex items-center gap-2 font-normal">
						<Radio value={option.value} />
						{option.label}
					</Label>
				))}
			</RadioGroup>
		</FieldShell>
	);
}

export function CheckboxGroupBlock(blockProps: BlockProps) {
	const { props } = blockProps;
	const options = readOptions(props);
	const useEnhanced =
		props.variant === 'card' ||
		props.variant === 'pill' ||
		Boolean(props.showSelectAll) ||
		options.some((opt) => Boolean(opt.description || opt.badge));
	if (useEnhanced) {
		return <EnhancedCheckboxGroupVariantBlock {...blockProps} />;
	}

	const field = useNodeField(props);
	const selected = stringArrayValue(field.value);
	const horizontal = props.orientation !== 'vertical';

	const toggle = (optionValue: string, checked: boolean) => {
		const next = checked
			? selected.includes(optionValue)
				? selected
				: [...selected, optionValue]
			: selected.filter((item) => item !== optionValue);
		field.setValue(next);
	};

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<div
				id={field.id}
				role="group"
				className={
					horizontal
						? 'flex min-h-10 flex-row flex-wrap items-center gap-5'
						: 'flex flex-col gap-2.5'
				}
			>
				{options.map((option) => {
					const isChecked = selected.includes(option.value);
					return (
						<Label key={option.value} className="flex items-center gap-2 font-normal">
							<Checkbox
								checked={isChecked}
								disabled={field.disabled || field.readOnly || option.disabled}
								onCheckedChange={(checked) => toggle(option.value, Boolean(checked))}
							/>
							{option.label}
						</Label>
					);
				})}
			</div>
		</FieldShell>
	);
}

/** Boolean widgets carry their own label, so Checkbox skips the field shell's. */
function BooleanField({
	props,
	control,
}: {
	props: UINodeProps;
	control: (args: { id: string; checked: boolean; disabled: boolean; onCheckedChange: (checked: boolean) => void }) => ReactNode;
}) {
	const field = useNodeField(props);
	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (props.name as string | undefined) ?? '';

	return (
		<div className={typeof props.className === 'string' ? props.className : undefined}>
			<Label htmlFor={field.id} className="flex min-h-10 items-center gap-2 font-normal">
				{control({
					id: field.id,
					checked: Boolean(field.value),
					disabled: field.disabled || field.readOnly,
					onCheckedChange: (checked) => field.setValue(checked),
				})}
				{label}
			</Label>
			{typeof props.description === 'string' && (
				<p className="mt-1 text-sm text-muted-foreground">{props.description}</p>
			)}
			{field.error && <p className="mt-1 text-sm text-destructive">{field.error}</p>}
		</div>
	);
}

export function CheckboxBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const indeterminate = field.value === 'indeterminate' || Boolean(props.indeterminate);
	return (
		<BooleanField
			props={props}
			control={(args) => (
				<Checkbox
					{...args}
					checked={indeterminate ? false : args.checked}
					indeterminate={indeterminate}
				/>
			)}
		/>
	);
}

export function SwitchBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const checked = Boolean(field.value);
	const onLabel = typeof props.onLabel === 'string' ? props.onLabel : 'On';
	const offLabel = typeof props.offLabel === 'string' ? props.offLabel : 'Off';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<div className="flex h-10 items-center gap-2.5">
				<Switch
					id={field.id}
					checked={checked}
					disabled={field.disabled || field.readOnly}
					onCheckedChange={(next) => field.setValue(next)}
				/>
				<span className="text-sm text-foreground">{checked ? onLabel : offLabel}</span>
			</div>
		</FieldShell>
	);
}

export function TagInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TagFieldInput
				id={field.id}
				value={stringArrayValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export {
	AutocompleteBlock,
	AvatarPickerBlock,
	HasManyPickerBlock,
	HasOnePickerBlock,
	HierarchyPickerBlock,
	ManyToManyPickerBlock,
	MediaOptionPickerBlock,
	PeoplePickerBlock,
	PolymorphicRefBlock,
	RelationPickerBlock,
	SpatialRelationPickerBlock,
} from './relation-widgets';

export function AssigneePickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AssigneeFieldInput
				id={field.id}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function TeamPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);
	const maxVisible = typeof props.maxVisible === 'number' ? props.maxVisible : 3;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TeamFieldInput
				id={field.id}
				value={stringArrayValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				maxVisible={maxVisible}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function RatingInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const max = typeof props.max === 'number' ? props.max : 5;
	const numeric = typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : 0;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RatingInput
				id={field.id}
				value={numeric}
				onChange={(next) => field.setValue(next)}
				max={max}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function SegmentedControlBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SegmentedControl
				id={field.id}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function DatePickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<DateFieldInput
				id={field.id}
				value={typeof field.value === 'string' && field.value ? field.value : null}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

/**
 * `datetime-local` needs `YYYY-MM-DDTHH:mm`, while a document (and Postgres)
 * speaks ISO-8601 with a zone, so the value is trimmed for display and the
 * incoming zone is reapplied on write-back rather than dropped.
 */
export function DateTimePickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const raw = textValue(field.value);
	const local = raw.length > 16 ? raw.slice(0, 16) : raw;
	const zone = ZONE_SUFFIX.exec(raw)?.[0] ?? '';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<Input
				id={field.id}
				name={field.name}
				type="datetime-local"
				value={local}
				onChange={(event) => field.setValue(zonedValue(event.target.value, zone))}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				aria-invalid={Boolean(field.error) || undefined}
			/>
		</FieldShell>
	);
}

export function TimePickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TimeFieldInput
				id={field.id}
				value={typeof field.value === 'string' && field.value ? field.value : null}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function DateRangePickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<DateRangeFieldInput
				id={field.id}
				value={dateRangeValue(field.value)}
				onChange={(next) => field.setValue(next.start || next.end ? next : null)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function PhoneInputBlock({ props }: BlockProps) {
	return <TextInput props={props} type="tel" />;
}

/**
 * A file field holds the file name in form state; uploading bytes needs a
 * storage adapter, which is a host concern rather than a widget's.
 */
export function FileUploadBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const accept = typeof props.accept === 'string' ? props.accept : undefined;
	const multiple = Boolean(props.multiple);
	const browseLabel = typeof props.browseLabel === 'string' ? props.browseLabel : 'Browse Computer';
	const allowExternalLink = typeof props.allowExternalLink === 'boolean' ? props.allowExternalLink : true;
	const fileVal = Array.isArray(field.value)
		? field.value.map(String)
		: typeof field.value === 'string'
			? field.value
			: null;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AttachmentDropzone
				id={field.id}
				name={field.name}
				value={fileVal}
				onChange={(next) => field.setValue(next)}
				accept={accept}
				multiple={multiple}
				browseLabel={browseLabel}
				allowExternalLink={allowExternalLink}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function ImageUploadBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const accept = typeof props.accept === 'string' ? props.accept : 'image/*';
	const emitString = props.valueFormat === 'string' || typeof field.value === 'string';
	const allowExternalLink = typeof props.allowExternalLink === 'boolean' ? props.allowExternalLink : true;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CompactImageUpload
				id={field.id}
				name={field.name}
				value={imageValue(field.value)}
				onChange={(next) => {
					if (emitString) {
						field.setValue(next ? (next.url ?? next.name) : null);
					} else {
						field.setValue(next);
					}
				}}
				accept={accept}
				allowExternalLink={allowExternalLink}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function LocationInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<LocationFieldInput
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(event) => field.setValue(event.target.value)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...inputConstraints(props)}
			/>
		</FieldShell>
	);
}
