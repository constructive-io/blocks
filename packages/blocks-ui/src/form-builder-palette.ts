import type { ReactFormFieldRegistry } from 'blocks-renderer';
import { CONTAINER_NODE_TYPES, type FormFieldCategory, type FormFieldColumnMeta } from 'blocks-schema';
import type { ComponentType } from 'react';

import { blockRegistry, containerRegistry, widgetRegistry } from './registry';

export interface FormBuilderPaletteItem {
	type: string;
	label: string;
	description?: string;
	category: FormFieldCategory;
	icon?: ComponentType<{ className?: string; size?: number }>;
	supportedColumnTypes?: string[];
	keywords?: string[];
	isPlugin?: boolean;
}

interface BuiltinVariantGroup {
	types: string[];
	fields: string[];
	arrayFields?: string[];
}

const variants: BuiltinVariantGroup[] = [
	{
		types: ['text', 'string', 'varchar', 'character varying', 'char', 'character', 'bpchar', 'citext', 'name'],
		fields: ['Input', 'Textarea', 'Select', 'RadioGroup', 'SegmentedControl', 'Autocomplete', 'RichTextEditor',
			'MarkdownEditor', 'CodeEditor', 'MaskedInput', 'PasswordStrengthInput', 'SlugField'],
		arrayFields: ['TagInput', 'CheckboxGroup', 'MultiSelect'],
	},
	{ types: ['uuid', 'id'], fields: ['Input'] },
	{ types: ['email', 'url', 'uri', 'hostname', 'domain', 'inet', 'cidr', 'macaddr', 'ltree'], fields: ['Input'] },
	{ types: ['phone', 'tel', 'phonenumber'], fields: ['Input', 'PhoneInput'] },
	{ types: ['bool', 'boolean'], fields: ['Checkbox', 'Switch', 'ConsentCheckbox'] },
	{
		types: ['int', 'int2', 'int4', 'int8', 'integer', 'smallint', 'bigint', 'float', 'float4', 'float8', 'real',
			'double precision', 'numeric', 'decimal', 'number'],
		fields: ['NumberInput', 'SliderInput', 'SliderInputField', 'RatingInput'],
	},
	{ types: ['date'], fields: ['DatePicker', 'SplitDateField'] },
	{
		types: ['datetime', 'timestamp', 'timestamptz', 'timestamp with time zone', 'timestamp without time zone'],
		fields: ['DateTimePicker'],
	},
	{ types: ['time', 'timetz', 'time with time zone', 'time without time zone'], fields: ['TimePicker'] },
	{ types: ['json', 'jsonb', 'geometry', 'geography', 'geojson', 'point', 'vector'], fields: ['JsonEditor'] },
	{ types: ['image'], fields: ['ImageUpload', 'FileUpload'], arrayFields: ['FileUpload'] },
	{ types: ['upload', 'attachment', 'bytea'], fields: ['FileUpload'], arrayFields: ['FileUpload'] },
];

const supportedTypes = new Map<string, string[]>();
for (const group of variants) {
	for (const field of [...group.fields, ...(group.arrayFields ?? [])]) {
		const types = supportedTypes.get(field) ?? [];
		if (group.fields.includes(field)) types.push(...group.types);
		if (group.arrayFields?.includes(field)) types.push(...group.types.map((type) => `${type}[]`));
		supportedTypes.set(field, types);
	}
}

const layouts = new Set<string>(CONTAINER_NODE_TYPES);

function labelFromType(type: string): string {
	return type.split(':').at(-1)!.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}

function paletteItems(pluginRegistry?: ReactFormFieldRegistry): FormBuilderPaletteItem[] {
	const items = new Map<string, FormBuilderPaletteItem>();
	for (const type of new Set([...Object.keys(widgetRegistry), ...Object.keys(containerRegistry), ...Object.keys(blockRegistry)])) {
		const category = Object.hasOwn(widgetRegistry, type) ? 'field' : layouts.has(type) ? 'layout' : 'decorative';
		const storage = supportedTypes.get(type);
		items.set(type, { type, category, label: labelFromType(type), ...(storage ? { supportedColumnTypes: [...storage] } : {}) });
	}
	for (const definition of pluginRegistry?.list() ?? []) {
		const { type, palette, supportedColumnTypes } = definition;
		items.set(type, {
			...palette,
			type,
			label: palette?.label ?? labelFromType(type),
			category: palette?.category ?? definition.category ?? 'field',
			...(supportedColumnTypes ? { supportedColumnTypes: [...supportedColumnTypes] } : {}),
			isPlugin: true,
		});
	}
	return [...items.values()];
}

export function getFormBuilderPalette(pluginRegistry?: ReactFormFieldRegistry): {
	fields: FormBuilderPaletteItem[];
	layout: FormBuilderPaletteItem[];
	decorative: FormBuilderPaletteItem[];
} {
	const items = paletteItems(pluginRegistry);
	return {
		fields: items.filter(({ category }) => category === 'field'),
		layout: items.filter(({ category }) => category === 'layout'),
		decorative: items.filter(({ category }) => category === 'decorative'),
	};
}

function columnType(type: string | null | undefined): string {
	return type?.trim().toLowerCase().replace(/^.*\./, '').replace(/\([^)]*\)/, '')
		.replace(/^_/, '').replace(/[\[\]!]/g, '').replace(/array$/, '').trim() ?? '';
}

function isArrayType(type: string | null | undefined): boolean {
	return Boolean(type && /(?:^_|\._|\[|array$)/i.test(type));
}

export function getCompatibleFieldVariants(
	meta: FormFieldColumnMeta,
	pluginRegistry?: ReactFormFieldRegistry,
): FormBuilderPaletteItem[] {
	const concrete = [meta.pgType, meta.udtName, meta.nodeType, meta.subtype].filter((type) => Boolean(type));
	const types = (concrete.length ? concrete : [meta.gqlType]).map(columnType);
	const group = types.map((type) => variants.find((variant) => variant.types.includes(type))).find(Boolean);
	const isArray = meta.isArray ?? (meta.jsonSchema?.type === 'array' || [...concrete, meta.gqlType].some(isArrayType));
	const builtins = new Set(isArray ? group?.arrayFields : group?.fields);
	const compatiblePlugins = new Set(pluginRegistry?.compatibleWithColumn(meta).map(({ type }) => type));
	return getFormBuilderPalette(pluginRegistry).fields.filter((item) => {
		if (!item.isPlugin) return builtins.has(item.type);
		return compatiblePlugins.has(item.type) || item.supportedColumnTypes?.some((type) =>
			(!isArray || isArrayType(type)) && (isArray || !isArrayType(type)) && types.includes(columnType(type)),
		);
	});
}
