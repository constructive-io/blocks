'use client';

import {
	COLOR_FORMATS,
	ColorPickerField,
	ColorTokenField,
	fromRgbChannels,
	isColorTone,
	toRgbChannels,
	type ColorFormat,
} from '@constructive-io/ui/color-fields';
import type { BlockProps } from 'blocks-renderer';
import { getFieldBindings, type UINodeProps } from 'blocks-schema';

import { FieldShell, textValue, useNodeField } from './field';

function readOneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
	return allowed.find((entry) => entry === value);
}

function useColorFieldProps(props: UINodeProps) {
	const field = useNodeField(props);
	// Bound to `r`, `g`, `b` (and `a`) columns, the color is stored as numbers instead of hex.
	const channels = getFieldBindings(props) !== undefined;
	return {
		field,
		shared: {
			id: field.id,
			name: field.name,
			value: channels ? fromRgbChannels(field.value ?? {}) : textValue(field.value),
			onChange: (next: string) => field.setValue(channels ? toRgbChannels(next) : next || null),
			alpha: Boolean(props.alpha),
			clearable: props.clearable !== false,
			disabled: field.disabled,
			readOnly: field.readOnly,
			invalid: Boolean(field.error),
			...(Array.isArray(props.swatches) ? { swatches: props.swatches.map(String) } : {}),
			...(field.placeholder ? { placeholder: field.placeholder } : {}),
		},
	};
}

export function ColorPickerBlock({ props }: BlockProps) {
	const { field, shared } = useColorFieldProps(props);
	const format = readOneOf<ColorFormat>(props.format, COLOR_FORMATS);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ColorPickerField
				{...shared}
				variant={readOneOf(props.variant, ['popover', 'inline']) ?? 'popover'}
				{...(format ? { defaultFormat: format } : {})}
			/>
		</FieldShell>
	);
}

export function ColorTokenFieldBlock({ props }: BlockProps) {
	const { field, shared } = useColorFieldProps(props);
	const tones = Array.isArray(props.tones) ? props.tones.filter(isColorTone) : [];

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ColorTokenField
				{...shared}
				variant={readOneOf(props.variant, ['tokens', 'input', 'swatches']) ?? 'tokens'}
				{...(tones.length > 0 ? { tones } : {})}
			/>
		</FieldShell>
	);
}
