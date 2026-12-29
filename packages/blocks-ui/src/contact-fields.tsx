'use client';

import * as React from 'react';
import {
	AddressField,
	CountryPickerField,
	FullNameField,
	PhoneNumberField,
	SplitDateField,
	StatePickerField,
	VatIdField,
	normalizeAddressValue,
	normalizeFullNameValue,
	normalizePhoneNumberValue,
	normalizeSplitDateValue,
	normalizeVatIdValue,
	type AddressValue,
	type AddressVariant,
	type CountryPickerVariant,
	type FullNameValue,
	type FullNameVariant,
	type PhoneNumberValue,
	type PhoneNumberVariant,
	type SplitDateOrder,
	type SplitDateValue,
	type StatePickerVariant,
	type VatIdValue,
	type VatIdVariant,
} from '@constructive-io/ui/contact-fields';
import { useRenderer, type BlockProps } from 'blocks-renderer';

import { FieldShell, textValue, useNodeField } from './field';

function readStringArray(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const items = value.filter((item): item is string => typeof item === 'string');
	return items.length > 0 ? items : undefined;
}

function readStringRecord(value: unknown): Record<string, string> | undefined {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
	const entries = Object.entries(value as Record<string, unknown>).filter(
		(entry): entry is [string, string] => typeof entry[1] === 'string',
	);
	return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function readObject<T>(value: unknown): Partial<T> | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
	return value as Partial<T>;
}

function readStringOrObject<T>(value: unknown): string | Partial<T> | null {
	if (typeof value === 'string') return value;
	return readObject<T>(value);
}

export function FullNameFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant =
		props.variant === 'compact' || props.variant === 'stacked' ? (props.variant as FullNameVariant) : 'default';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<FullNameField
				id={field.id}
				name={field.name}
				value={normalizeFullNameValue(readObject<FullNameValue>(field.value))}
				onChange={(next) => field.setValue(next)}
				variant={variant}
				showPrefix={typeof props.showPrefix === 'boolean' ? props.showPrefix : true}
				showMiddleName={typeof props.showMiddleName === 'boolean' ? props.showMiddleName : false}
				prefixes={readStringArray(props.prefixes)}
				labels={readStringRecord(props.labels)}
				placeholders={readStringRecord(props.placeholders)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function PhoneNumberFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = props.variant === 'split' ? ('split' as PhoneNumberVariant) : 'default';
	const defaultCountry = typeof props.defaultCountry === 'string' ? props.defaultCountry : 'US';
	const outputFormat = props.outputFormat === 'e164' ? 'e164' : 'object';
	const [selectedCountry, setSelectedCountry] = React.useState(defaultCountry);
	const preferredCountry = outputFormat === 'e164' ? selectedCountry : defaultCountry;
	const normalized = normalizePhoneNumberValue(readStringOrObject<PhoneNumberValue>(field.value), preferredCountry);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<PhoneNumberField
				id={field.id}
				name={field.name}
				value={normalized}
				defaultCountry={preferredCountry}
				onChange={(next) => {
					if (next.countryCode) setSelectedCountry(next.countryCode);
					field.setValue(outputFormat === 'e164' ? next.e164 : next);
				}}
				variant={variant}
				clearable={typeof props.clearable === 'boolean' ? props.clearable : true}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function CountryPickerFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant =
		props.variant === 'with-dial-code' || props.variant === 'code-only'
			? (props.variant as CountryPickerVariant)
			: 'default';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CountryPickerField
				id={field.id}
				name={field.name}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				variant={variant}
				clearable={typeof props.clearable === 'boolean' ? props.clearable : true}
				placeholder={field.placeholder}
				searchPlaceholder={typeof props.searchPlaceholder === 'string' ? props.searchPlaceholder : undefined}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function StatePickerFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = props.variant === 'code-only' ? ('code-only' as StatePickerVariant) : 'default';
	const countryCode = typeof props.countryCode === 'string' ? props.countryCode : '';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<StatePickerField
				id={field.id}
				name={field.name}
				countryCode={countryCode}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				variant={variant}
				allowFreeText={typeof props.allowFreeText === 'boolean' ? props.allowFreeText : true}
				clearable={typeof props.clearable === 'boolean' ? props.clearable : true}
				placeholder={field.placeholder}
				searchPlaceholder={typeof props.searchPlaceholder === 'string' ? props.searchPlaceholder : undefined}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function AddressFieldBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const locateAction = node.actions?.locate;
	const variant =
		props.variant === 'compact' || props.variant === 'single-line' || props.variant === 'single-column'
			? (props.variant as AddressVariant)
			: 'default';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AddressField
				id={field.id}
				name={field.name}
				value={normalizeAddressValue(readObject<AddressValue>(field.value))}
				onChange={(next) => field.setValue(next)}
				variant={variant}
				showLine2={typeof props.showLine2 === 'boolean' ? props.showLine2 : true}
				showLocationPin={typeof props.showLocationPin === 'boolean' ? props.showLocationPin : true}
				onLocationClick={
					locateAction
						? () => {
								onAction?.(locateAction, 'locate');
							}
						: undefined
				}
				labels={readStringRecord(props.labels)}
				placeholders={readStringRecord(props.placeholders)}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function SplitDateFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const order = props.order === 'dmy' || props.order === 'ymd' ? (props.order as SplitDateOrder) : 'mdy';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SplitDateField
				id={field.id}
				name={field.name}
				value={normalizeSplitDateValue(readStringOrObject<SplitDateValue>(field.value))}
				onChange={(next) => field.setValue(next)}
				order={order}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}

export function VatIdFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const variant = props.variant === 'split' ? ('split' as VatIdVariant) : 'default';
	const defaultCountry = typeof props.defaultCountry === 'string' ? props.defaultCountry : '';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<VatIdField
				id={field.id}
				name={field.name}
				value={normalizeVatIdValue(readStringOrObject<VatIdValue>(field.value), defaultCountry)}
				defaultCountry={defaultCountry}
				onChange={(next) => field.setValue(next)}
				variant={variant}
				clearable={typeof props.clearable === 'boolean' ? props.clearable : true}
				placeholder={field.placeholder}
				disabled={field.disabled}
				readOnly={field.readOnly}
				required={field.required}
				invalid={Boolean(field.error)}
			/>
		</FieldShell>
	);
}
