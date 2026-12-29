'use client';

/**
 * Essential form field variant widget nodes → `@constructive-io/ui` controls.
 *
 * Houses the four new canonical widget blocks (`MaskedInput`,
 * `PasswordStrengthInput`, `NumberRangeInput`, `MultiSelect`) plus variant
 * helpers delegated to by `InputBlock`, `TextareaBlock`, `NumberInputBlock`,
 * `RadioGroupBlock`, and `CheckboxGroupBlock`.
 */

import {
	AutoGrowTextareaField,
	CardCvcInputField,
	CardExpiryInputField,
	CheckboxGroupField,
	ConsentCheckboxField,
	CreditCardInputField,
	DeliveryMethodField,
	EmailInputField,
	EnhancedTextField,
	FormattedNumberField,
	MASK_PRESETS,
	MaskedInputField,
	MultiSelectField,
	NumberStepperField,
	NumericRangeField,
	PasswordStrengthField,
	RadioGroupField,
	SearchInputField,
	UrlInputField,
	type ChoiceOption,
	type ChoiceVariant,
	type ConsentLink,
	type DeliveryCarrier,
	type DeliveryMethodOption,
	type MaskPreset,
	type NumericRangeValue,
	type TextareaResizeMode,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';
import type { UINodeConstraints, UINodeProps } from 'blocks-schema';

import { FieldShell, readOptions, textValue, useNodeField, type WidgetOption } from './field';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readChoiceVariant(value: unknown): ChoiceVariant {
	if (value === 'card' || value === 'pill' || value === 'list') return value;
	return 'list';
}

function readMaskPreset(value: unknown): MaskPreset | undefined {
	if (typeof value === 'string' && value in MASK_PRESETS) {
		return value as MaskPreset;
	}
	return undefined;
}

function toChoiceOptions(options: WidgetOption[]): ChoiceOption[] {
	return options.map((opt) => ({
		value: opt.value,
		label: opt.label,
		...(opt.description ? { description: opt.description } : {}),
		...(opt.badge ? { badge: opt.badge } : {}),
		...(opt.group ? { group: opt.group } : {}),
		...(opt.disabled !== undefined ? { disabled: opt.disabled } : {}),
	}));
}

function readNumericRange(value: unknown): NumericRangeValue {
	if (isRecord(value)) {
		const min = typeof value.min === 'number' && Number.isFinite(value.min) ? value.min : null;
		const max = typeof value.max === 'number' && Number.isFinite(value.max) ? value.max : null;
		return { min, max };
	}
	return { min: null, max: null };
}

function readStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item));
}

function readNumberOrNull(value: unknown): number | null {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

// ---------------------------------------------------------------------------
// New canonical widget blocks
// ---------------------------------------------------------------------------

export function MaskedInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const preset = readMaskPreset(props.preset ?? props.maskPreset);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<MaskedInputField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				{...(typeof props.mask === 'string' ? { mask: props.mask } : {})}
				{...(preset ? { preset } : {})}
				emitFormatted={Boolean(props.emitFormatted)}
				uppercase={props.uppercase !== false}
				clearable={props.clearable !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function CreditCardInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CreditCardInputField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(raw) => field.setValue(raw)}
				showAcceptedBrands={Boolean(props.showAcceptedBrands)}
				validateLuhn={props.validateLuhn !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function DeliveryMethodBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const rawOptions = Array.isArray(props.options) ? props.options : [];
	const options: DeliveryMethodOption[] = [];
	for (const entry of rawOptions) {
		if (!isRecord(entry) || typeof entry.value !== 'string') continue;
		const carrier =
			entry.carrier === 'dhl' ||
			entry.carrier === 'ups' ||
			entry.carrier === 'fedex' ||
			entry.carrier === 'usps' ||
			entry.carrier === 'dpd' ||
			entry.carrier === 'pickup' ||
			entry.carrier === 'custom'
				? (entry.carrier as DeliveryCarrier)
				: undefined;
		options.push({
			value: entry.value,
			label: typeof entry.label === 'string' ? entry.label : entry.value,
			...(carrier ? { carrier } : {}),
			...(typeof entry.eta === 'string' ? { eta: entry.eta } : {}),
			...(typeof entry.price === 'string' ? { price: entry.price } : {}),
			...(typeof entry.badge === 'string' ? { badge: entry.badge } : {}),
			...(typeof entry.disabled === 'boolean' ? { disabled: entry.disabled } : {}),
		});
	}

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<DeliveryMethodField
				id={field.id}
				name={field.name}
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

export function ConsentCheckboxBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const rawLinks = Array.isArray(props.links) ? props.links : [];
	const links: ConsentLink[] = [];
	for (const entry of rawLinks) {
		if (!isRecord(entry) || typeof entry.label !== 'string' || typeof entry.href !== 'string') continue;
		links.push({
			label: entry.label,
			href: entry.href,
			...(typeof entry.external === 'boolean' ? { external: entry.external } : {}),
		});
	}

	return (
		<FieldShell props={{ ...props, label: undefined }} id={field.id} error={field.error}>
			<ConsentCheckboxField
				id={field.id}
				name={field.name}
				checked={Boolean(field.value)}
				onCheckedChange={(next) => field.setValue(field.required && !next ? undefined : next)}
				label={typeof props.label === 'string' ? props.label : field.name ?? 'I agree'}
				{...(typeof props.description === 'string' ? { description: props.description } : {})}
				{...(links.length > 0 ? { links } : {})}
				required={field.required}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function PasswordStrengthInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<PasswordStrengthField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				showRequirements={props.showRequirements !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function NumberRangeInputBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const min = typeof props.min === 'number' ? props.min : constraints.minValue ?? 0;
	const max = typeof props.max === 'number' ? props.max : constraints.maxValue ?? 100;
	const step = typeof props.step === 'number' ? props.step : 1;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<NumericRangeField
				id={field.id}
				name={field.name}
				value={readNumericRange(field.value)}
				onChange={(next) => field.setValue(next)}
				min={min}
				max={max}
				step={step}
				showSlider={props.showSlider !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(typeof props.unit === 'string' ? { unit: props.unit } : {})}
				{...(typeof props.prefix === 'string' ? { prefix: props.prefix } : {})}
				{...(typeof props.minPlaceholder === 'string' ? { minPlaceholder: props.minPlaceholder } : {})}
				{...(typeof props.maxPlaceholder === 'string' ? { maxPlaceholder: props.maxPlaceholder } : {})}
			/>
		</FieldShell>
	);
}

export function MultiSelectBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = toChoiceOptions(readOptions(props));

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<MultiSelectField
				id={field.id}
				value={readStringArray(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				showSelectAll={props.showSelectAll !== false}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string'
					? { searchPlaceholder: props.searchPlaceholder }
					: {})}
				{...(typeof props.maxSelected === 'number' ? { maxSelected: props.maxSelected } : {})}
				{...(typeof props.maxVisibleChips === 'number'
					? { maxVisibleChips: props.maxVisibleChips }
					: {})}
			/>
		</FieldShell>
	);
}

// ---------------------------------------------------------------------------
// Variant helpers for canonical Input, Textarea, NumberInput, RadioGroup, CheckboxGroup
// ---------------------------------------------------------------------------

export function hasEnhancedInputProps(props: UINodeProps): boolean {
	return (
		typeof props.variant === 'string' ||
		typeof props.prefix === 'string' ||
		typeof props.suffix === 'string' ||
		Boolean(props.clearable) ||
		Boolean(props.showCharCount) ||
		Boolean(props.valid) ||
		typeof props.shortcut === 'string' ||
		Boolean(props.loading) ||
		typeof props.mask === 'string' ||
		typeof props.maskPreset === 'string'
	);
}

export function EnhancedInputVariantBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = typeof props.variant === 'string' ? props.variant : undefined;
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const maxLength =
		typeof props.maxLength === 'number' ? props.maxLength : constraints.maxLength;

	if (variant === 'masked' || typeof props.mask === 'string' || typeof props.maskPreset === 'string') {
		return <MaskedInputBlock props={props} node={{ key: field.name ?? 'masked', type: 'MaskedInput', props, children: [] }} />;
	}

	if (variant === 'credit-card') {
		return (
			<CreditCardInputBlock
				props={props}
				node={{ key: field.name ?? 'card', type: 'CreditCardInput', props, children: [] }}
			/>
		);
	}

	if (variant === 'card-expiry') {
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<CardExpiryInputField
					id={field.id}
					name={field.name}
					value={textValue(field.value)}
					onChange={(raw) => field.setValue(raw)}
					disabled={field.disabled}
					readOnly={field.readOnly}
					required={field.required}
					invalid={Boolean(field.error)}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				/>
			</FieldShell>
		);
	}

	if (variant === 'card-cvc') {
		const brand =
			props.brand === 'visa' ||
			props.brand === 'mastercard' ||
			props.brand === 'amex' ||
			props.brand === 'discover' ||
			props.brand === 'diners' ||
			props.brand === 'jcb' ||
			props.brand === 'unionpay'
				? props.brand
				: 'unknown';
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<CardCvcInputField
					id={field.id}
					name={field.name}
					value={textValue(field.value)}
					onChange={(next) => field.setValue(next)}
					brand={brand}
					disabled={field.disabled}
					readOnly={field.readOnly}
					required={field.required}
					invalid={Boolean(field.error)}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				/>
			</FieldShell>
		);
	}

	if (variant === 'password-strength') {
		return (
			<PasswordStrengthInputBlock
				props={props}
				node={{ key: field.name ?? 'password', type: 'PasswordStrengthInput', props, children: [] }}
			/>
		);
	}

	if (variant === 'search') {
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<SearchInputField
					id={field.id}
					name={field.name}
					value={textValue(field.value)}
					onChange={(next) => field.setValue(next)}
					loading={Boolean(props.loading)}
					disabled={field.disabled}
					readOnly={field.readOnly}
					invalid={Boolean(field.error)}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
					{...(typeof props.shortcut === 'string' ? { shortcut: props.shortcut } : {})}
				/>
			</FieldShell>
		);
	}

	if (variant === 'url') {
		const protocol = props.protocol === 'http://' ? 'http://' : 'https://';
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<UrlInputField
					id={field.id}
					name={field.name}
					value={textValue(field.value)}
					onChange={(next) => field.setValue(next)}
					protocol={protocol}
					showActions={props.showActions !== false}
					disabled={field.disabled}
					readOnly={field.readOnly}
					required={field.required}
					invalid={Boolean(field.error)}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				/>
			</FieldShell>
		);
	}

	if (variant === 'email') {
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<EmailInputField
					id={field.id}
					name={field.name}
					value={textValue(field.value)}
					onChange={(next) => field.setValue(next)}
					copyable={props.copyable !== false}
					clearable={Boolean(props.clearable)}
					disabled={field.disabled}
					readOnly={field.readOnly}
					required={field.required}
					invalid={Boolean(field.error)}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				/>
			</FieldShell>
		);
	}

	const inputType = typeof props.inputType === 'string' ? props.inputType : 'text';
	const strValue = textValue(field.value);
	const counter =
		Boolean(props.showCount) && maxLength != null
			? `${strValue.length} / ${maxLength}`
			: undefined;
	return (
		<FieldShell props={props} id={field.id} error={field.error} counter={counter}>
			<EnhancedTextField
				id={field.id}
				name={field.name}
				type={inputType}
				value={strValue}
				onChange={(next) => field.setValue(next)}
				prefix={typeof props.prefix === 'string' ? props.prefix : undefined}
				suffix={typeof props.suffix === 'string' ? props.suffix : undefined}
				prefixPill={Boolean(props.prefixPill)}
				suffixPill={Boolean(props.suffixPill)}
				clearable={Boolean(props.clearable)}
				showCharCount={Boolean(props.showCharCount)}
				valid={Boolean(props.valid)}
				invalid={Boolean(field.error)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				{...(maxLength !== undefined ? { maxLength } : {})}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function hasEnhancedTextareaProps(props: UINodeProps): boolean {
	return (
		Boolean(props.autoGrow) ||
		typeof props.minRows === 'number' ||
		typeof props.maxRows === 'number' ||
		Boolean(props.showCharCount) ||
		Boolean(props.showWordCount) ||
		Boolean(props.clearable) ||
		Boolean(props.copyable) ||
		typeof props.resize === 'string' ||
		Boolean(props.valid)
	);
}

export function EnhancedTextareaVariantBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const maxLength =
		typeof props.maxLength === 'number' ? props.maxLength : constraints.maxLength;
	const resize: TextareaResizeMode | undefined =
		props.resize === 'none' || props.resize === 'vertical' || props.resize === 'both'
			? props.resize
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AutoGrowTextareaField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				autoGrow={props.autoGrow !== false}
				showCharCount={props.showCharCount !== false}
				showWordCount={Boolean(props.showWordCount)}
				clearable={Boolean(props.clearable)}
				copyable={Boolean(props.copyable)}
				valid={Boolean(props.valid)}
				invalid={Boolean(field.error)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				{...(typeof props.minRows === 'number' ? { minRows: props.minRows } : {})}
				{...(typeof props.maxRows === 'number' ? { maxRows: props.maxRows } : {})}
				{...(maxLength !== undefined ? { maxLength } : {})}
				{...(resize ? { resize } : {})}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function hasEnhancedNumberProps(props: UINodeProps): boolean {
	return (
		typeof props.variant === 'string' ||
		typeof props.unit === 'string' ||
		typeof props.prefix === 'string' ||
		typeof props.suffix === 'string' ||
		typeof props.thousandSeparator === 'string' ||
		typeof props.decimals === 'number' ||
		Boolean(props.fixedDecimals) ||
		typeof props.stepperLayout === 'string' ||
		Boolean(props.valid)
	);
}

export function EnhancedNumberVariantBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = typeof props.variant === 'string' ? props.variant : undefined;
	const constraints = (props.constraints ?? {}) as UINodeConstraints;
	const min = typeof props.min === 'number' ? props.min : constraints.minValue;
	const max = typeof props.max === 'number' ? props.max : constraints.maxValue;
	const step = typeof props.step === 'number' ? props.step : undefined;
	const numeric = readNumberOrNull(field.value);

	if (variant === 'stepper' || typeof props.stepperLayout === 'string') {
		return (
			<FieldShell props={props} id={field.id} error={field.error}>
				<NumberStepperField
					id={field.id}
					name={field.name}
					value={numeric}
					onChange={(next) => field.setValue(next)}
					stepperLayout={
						props.stepperLayout === 'trailing'
							? 'trailing'
							: props.stepperLayout === 'stacked'
								? 'stacked'
								: 'split'
					}
					valid={Boolean(props.valid)}
					invalid={Boolean(field.error)}
					disabled={field.disabled}
					readOnly={field.readOnly}
					required={field.required}
					{...(min !== undefined ? { min } : {})}
					{...(max !== undefined ? { max } : {})}
					{...(step !== undefined ? { step } : {})}
					{...(typeof props.precision === 'number' ? { precision: props.precision } : {})}
					{...(typeof props.prefix === 'string' ? { prefix: props.prefix } : {})}
					{...(typeof props.suffix === 'string' ? { suffix: props.suffix } : {})}
					{...(typeof props.unit === 'string' ? { unit: props.unit } : {})}
					{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				/>
			</FieldShell>
		);
	}

	const resolvedSuffix =
		typeof props.suffix === 'string'
			? props.suffix
			: typeof props.unit === 'string'
				? props.unit
				: variant === 'percent'
					? '%'
					: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<FormattedNumberField
				id={field.id}
				name={field.name}
				value={numeric}
				onChange={(next) => field.setValue(next)}
				valid={Boolean(props.valid)}
				invalid={Boolean(field.error)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				fixedDecimals={Boolean(props.fixedDecimals)}
				suffixPill={props.suffixPill !== false}
				{...(min !== undefined ? { min } : {})}
				{...(max !== undefined ? { max } : {})}
				{...(step !== undefined ? { step } : {})}
				{...(typeof props.thousandSeparator === 'string'
					? { thousandSeparator: props.thousandSeparator }
					: {})}
				{...(typeof props.decimalSeparator === 'string'
					? { decimalSeparator: props.decimalSeparator }
					: {})}
				{...(typeof props.decimals === 'number' ? { decimals: props.decimals } : {})}
				{...(typeof props.prefix === 'string' ? { prefix: props.prefix } : {})}
				{...(resolvedSuffix ? { suffix: resolvedSuffix } : {})}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
			/>
		</FieldShell>
	);
}

export function EnhancedRadioGroupVariantBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = toChoiceOptions(readOptions(props));
	const variant = readChoiceVariant(props.variant);
	const orientation =
		props.orientation === 'horizontal' || props.orientation === 'vertical'
			? props.orientation
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RadioGroupField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				variant={variant}
				{...(orientation ? { orientation } : {})}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function EnhancedCheckboxGroupVariantBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = toChoiceOptions(readOptions(props));
	const variant = readChoiceVariant(props.variant);
	const orientation =
		props.orientation === 'horizontal' || props.orientation === 'vertical'
			? props.orientation
			: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CheckboxGroupField
				id={field.id}
				value={readStringArray(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				variant={variant}
				showSelectAll={Boolean(props.showSelectAll)}
				{...(typeof props.selectAllLabel === 'string'
					? { selectAllLabel: props.selectAllLabel }
					: {})}
				{...(orientation ? { orientation } : {})}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}
