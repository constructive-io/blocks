import type { ReactFormFieldRegistry } from 'blocks-renderer';
import type { FieldWidth, UINodeProps } from 'blocks-schema';

import { getFormBuilderPalette } from '@constructive-io/blocks-ui';

export type BuilderPaletteSection = 'fields' | 'layout' | 'decorative';

export type BuilderFieldGroup =
	| 'Text & Contact'
	| 'Numbers & Dates'
	| 'Choices'
	| 'Content & Files'
	| 'Composite & Repeating'
	| 'Plugins';

export interface BuilderCatalogItem {
	type: string;
	/** Ordinary, human-facing name (never "widget"). */
	label: string;
	description: string;
	section: BuilderPaletteSection;
	group: BuilderFieldGroup | 'Layout' | 'Decorative';
	/** Backing Postgres type shown on Table Fields; undefined for unbound Layout & Decorative items. */
	pgType?: string;
	isArray?: boolean;
	defaultWidth?: FieldWidth;
	/** Whether this node supports editable choice `options`. */
	hasOptions?: boolean;
	/** Multi-column binding parts supported by this node (for `fieldBindings`). */
	bindingParts?: readonly string[];
	/** Subset of `bindingParts` that remain optional even when the field is required. */
	optionalBindingParts?: readonly string[];
	/** Whether this container accepts child nodes inside the canvas. */
	acceptsChildren?: boolean;
	keywords?: readonly string[];
	isPlugin?: boolean;
	/** Clean initial props — never demo `defaultValue`s. */
	createDefaultProps?: (columnName: string) => Partial<UINodeProps>;
}

export const FIELD_GROUP_ICONS = [
	'building',
	'calendar',
	'credit-card',
	'document',
	'link',
	'list',
	'lock',
	'mail',
	'map-pin',
	'package',
	'palette',
	'phone',
	'settings',
	'shield',
	'truck',
	'user',
	'users',
] as const;

export const TABLE_FIELD_ITEMS: readonly BuilderCatalogItem[] = [
	// Text & Contact
	{
		type: 'Input',
		label: 'Input',
		description: 'Single-line text, email, URL, or phone input.',
		section: 'fields',
		group: 'Text & Contact',
		pgType: 'text',
		defaultWidth: 'medium',
		keywords: ['text', 'string', 'email', 'url', 'varchar'],
		createDefaultProps: (name) => ({ name, label: 'Input', width: 'medium', placeholder: '' }),
	},
	{
		type: 'Textarea',
		label: 'Text Area',
		description: 'Multi-line text box for notes and descriptions.',
		section: 'fields',
		group: 'Text & Contact',
		pgType: 'text',
		defaultWidth: 'full',
		keywords: ['multiline', 'notes', 'description', 'paragraph'],
		createDefaultProps: (name) => ({ name, label: 'Text Area', width: 'full', placeholder: '' }),
	},
	{
		type: 'PhoneInput',
		label: 'Phone',
		description: 'Formatted telephone number input.',
		section: 'fields',
		group: 'Text & Contact',
		pgType: 'text',
		defaultWidth: 'medium',
		keywords: ['tel', 'mobile', 'contact'],
		createDefaultProps: (name) => ({ name, label: 'Phone', width: 'medium' }),
	},
	{
		type: 'SlugField',
		label: 'Slug',
		description: 'URL-safe identifier segment.',
		section: 'fields',
		group: 'Text & Contact',
		pgType: 'text',
		defaultWidth: 'medium',
		keywords: ['url', 'handle', 'permalink'],
		createDefaultProps: (name) => ({ name, label: 'Slug', width: 'medium' }),
	},

	// Numbers & Dates
	{
		type: 'NumberInput',
		label: 'Number',
		description: 'Numeric value with optional bounds and step.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'numeric',
		defaultWidth: 'small',
		keywords: ['int', 'integer', 'decimal', 'count', 'amount'],
		createDefaultProps: (name) => ({ name, label: 'Number', width: 'small' }),
	},
	{
		type: 'CurrencyInput',
		label: 'Currency',
		description: 'Monetary amount stored as numeric or JSON.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'numeric',
		defaultWidth: 'small',
		keywords: ['money', 'price', 'usd', 'cost'],
		createDefaultProps: (name) => ({ name, label: 'Amount', width: 'small', scalar: true }),
	},
	{
		type: 'SliderInput',
		label: 'Slider',
		description: 'Bounded numeric range slider.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'numeric',
		defaultWidth: 'medium',
		keywords: ['range', 'scale'],
		createDefaultProps: (name) => ({ name, label: 'Slider', width: 'medium', min: 0, max: 100 }),
	},
	{
		type: 'RatingInput',
		label: 'Rating',
		description: 'Star rating stored as a number.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'numeric',
		defaultWidth: 'small',
		keywords: ['stars', 'score', 'review'],
		createDefaultProps: (name) => ({ name, label: 'Rating', width: 'small' }),
	},
	{
		type: 'DatePicker',
		label: 'Date',
		description: 'Calendar date selector.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'date',
		defaultWidth: 'small',
		keywords: ['calendar', 'day'],
		createDefaultProps: (name) => ({ name, label: 'Date', width: 'small' }),
	},
	{
		type: 'TimePicker',
		label: 'Time',
		description: 'Time-of-day selector.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'time',
		defaultWidth: 'small',
		keywords: ['clock', 'hour'],
		createDefaultProps: (name) => ({ name, label: 'Time', width: 'small' }),
	},
	{
		type: 'DateTimePicker',
		label: 'Date & Time',
		description: 'Timestamp with timezone.',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'timestamptz',
		defaultWidth: 'medium',
		keywords: ['timestamp', 'schedule'],
		createDefaultProps: (name) => ({ name, label: 'Date & Time', width: 'medium' }),
	},
	{
		type: 'DateRangePicker',
		label: 'Date Range',
		description: 'Start and end dates (single JSON or two date columns).',
		section: 'fields',
		group: 'Numbers & Dates',
		pgType: 'jsonb',
		defaultWidth: 'medium',
		bindingParts: ['start', 'end'],
		keywords: ['period', 'interval', 'window'],
		createDefaultProps: (name) => ({ name, label: 'Date Range', width: 'medium' }),
	},

	// Choices
	{
		type: 'Select',
		label: 'Select',
		description: 'Single-choice dropdown menu with optional status tones.',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		defaultWidth: 'medium',
		hasOptions: true,
		keywords: ['dropdown', 'enum', 'option', 'status'],
		createDefaultProps: (name) => ({
			name,
			label: 'Select',
			width: 'medium',
			options: [
				{ value: 'option_1', label: 'Option 1', tone: 'neutral' },
				{ value: 'option_2', label: 'Option 2', tone: 'neutral' },
			],
		}),
	},
	{
		type: 'RadioGroup',
		label: 'Radio Options',
		description: 'Visible single-choice radio list.',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		defaultWidth: 'full',
		hasOptions: true,
		keywords: ['radio', 'choice', 'enum'],
		createDefaultProps: (name) => ({
			name,
			label: 'Options',
			width: 'full',
			options: [
				{ value: 'option_1', label: 'Option 1' },
				{ value: 'option_2', label: 'Option 2' },
			],
		}),
	},
	{
		type: 'SegmentedControl',
		label: 'Segmented Control',
		description: 'Compact inline single-choice toggle bar.',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		defaultWidth: 'medium',
		hasOptions: true,
		keywords: ['tabs', 'toggle', 'choice'],
		createDefaultProps: (name) => ({
			name,
			label: 'Choice',
			width: 'medium',
			options: [
				{ value: 'option_1', label: 'Option 1' },
				{ value: 'option_2', label: 'Option 2' },
			],
		}),
	},
	{
		type: 'Checkbox',
		label: 'Checkbox',
		description: 'Single boolean checkbox.',
		section: 'fields',
		group: 'Choices',
		pgType: 'boolean',
		defaultWidth: 'small',
		keywords: ['bool', 'flag', 'check'],
		createDefaultProps: (name) => ({ name, label: 'Checkbox', width: 'small' }),
	},
	{
		type: 'Switch',
		label: 'Switch',
		description: 'Boolean on/off toggle switch.',
		section: 'fields',
		group: 'Choices',
		pgType: 'boolean',
		defaultWidth: 'small',
		keywords: ['bool', 'toggle', 'enabled'],
		createDefaultProps: (name) => ({ name, label: 'Switch', width: 'small' }),
	},
	{
		type: 'CheckboxGroup',
		label: 'Checkbox Group',
		description: 'Multi-select checkboxes stored as text[].',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		isArray: true,
		defaultWidth: 'full',
		hasOptions: true,
		keywords: ['multi', 'array', 'tags'],
		createDefaultProps: (name) => ({
			name,
			label: 'Choices',
			width: 'full',
			options: [
				{ value: 'option_1', label: 'Option 1' },
				{ value: 'option_2', label: 'Option 2' },
			],
		}),
	},
	{
		type: 'MultiSelect',
		label: 'Multi Select',
		description: 'Dropdown allowing multiple selections stored as text[].',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		isArray: true,
		defaultWidth: 'medium',
		hasOptions: true,
		keywords: ['multi', 'array', 'dropdown'],
		createDefaultProps: (name) => ({
			name,
			label: 'Multi Select',
			width: 'medium',
			options: [
				{ value: 'option_1', label: 'Option 1' },
				{ value: 'option_2', label: 'Option 2' },
			],
		}),
	},
	{
		type: 'TagInput',
		label: 'Tags',
		description: 'Freeform list of tags stored as text[].',
		section: 'fields',
		group: 'Choices',
		pgType: 'text',
		isArray: true,
		defaultWidth: 'medium',
		keywords: ['chips', 'labels', 'array'],
		createDefaultProps: (name) => ({ name, label: 'Tags', width: 'medium' }),
	},

	// Content & Files
	{
		type: 'MarkdownEditor',
		label: 'Markdown',
		description: 'Markdown text editor with preview.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'full',
		keywords: ['rich', 'docs', 'write'],
		createDefaultProps: (name) => ({ name, label: 'Markdown', width: 'full' }),
	},
	{
		type: 'RichTextEditor',
		label: 'Rich Text',
		description: 'Formatted rich text content.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'full',
		keywords: ['wysiwyg', 'editor', 'article'],
		createDefaultProps: (name) => ({ name, label: 'Rich Text', width: 'full' }),
	},
	{
		type: 'CodeEditor',
		label: 'Code',
		description: 'Monospace code block input.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'full',
		keywords: ['snippet', 'script', 'sql'],
		createDefaultProps: (name) => ({ name, label: 'Code', width: 'full' }),
	},
	{
		type: 'JsonEditor',
		label: 'JSON',
		description: 'Structured JSONB object editor.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'jsonb',
		defaultWidth: 'full',
		keywords: ['metadata', 'object', 'config'],
		createDefaultProps: (name) => ({ name, label: 'JSON', width: 'full' }),
	},
	{
		type: 'FileUpload',
		label: 'File Upload',
		description: 'Attachment upload stored as text or text[].',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'full',
		keywords: ['attachment', 'document', 'pdf'],
		createDefaultProps: (name) => ({ name, label: 'File', width: 'full' }),
	},
	{
		type: 'ImageUpload',
		label: 'Image Upload',
		description: 'Image upload with preview.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'jsonb',
		defaultWidth: 'full',
		keywords: ['photo', 'avatar', 'media'],
		createDefaultProps: (name) => ({ name, label: 'Image', width: 'full' }),
	},
	{
		type: 'ColorPicker',
		label: 'Color',
		description: 'Color value (hex text or bound R/G/B columns).',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'small',
		bindingParts: ['r', 'g', 'b', 'a'],
		keywords: ['swatch', 'hex', 'rgb'],
		createDefaultProps: (name) => ({ name, label: 'Color', width: 'small' }),
	},
	{
		type: 'ColorTokenField',
		label: 'Color Token',
		description: 'Named palette color token selector.',
		section: 'fields',
		group: 'Content & Files',
		pgType: 'text',
		defaultWidth: 'small',
		bindingParts: ['r', 'g', 'b', 'a'],
		keywords: ['palette', 'theme', 'swatch'],
		createDefaultProps: (name) => ({ name, label: 'Color Token', width: 'small' }),
	},

	// Composite & Repeating
	{
		type: 'FullNameField',
		label: 'Full Name',
		description: 'Structured person name (JSON or bound columns).',
		section: 'fields',
		group: 'Composite & Repeating',
		pgType: 'jsonb',
		defaultWidth: 'full',
		bindingParts: ['prefix', 'firstName', 'middleName', 'lastName'],
		keywords: ['person', 'first', 'last'],
		createDefaultProps: (name) => ({ name, label: 'Full Name', width: 'full' }),
	},
	{
		type: 'TermsOfServiceField',
		label: 'Terms of Service',
		description: 'Scrollable agreement with acceptance timestamp.',
		section: 'fields',
		group: 'Composite & Repeating',
		pgType: 'timestamptz',
		defaultWidth: 'full',
		bindingParts: ['accepted', 'acceptedAt', 'version'],
		keywords: ['legal', 'consent', 'agreement'],
		createDefaultProps: (name) => ({
			name,
			label: 'Terms of Service',
			checkboxLabel: 'I agree to the terms',
			width: 'full',
		}),
	},
	{
		type: 'ColorThemePickerField',
		label: 'Theme Picker',
		description: 'Live theme picker with style presets, colors, typography, header, and form preview.',
		section: 'fields',
		group: 'Composite & Repeating',
		pgType: 'jsonb',
		defaultWidth: 'full',
		bindingParts: [
			'preset',
			'mode',
			'surface',
			'inputStyle',
			'primary',
			'accent',
			'neutral',
			'radius',
			'fontFamily',
			'fontScale',
			'headingWeight',
			'headerLayout',
			'headerCoverTone',
			'headerTitle',
			'headerSubtitle',
			'headerLogoUrl',
		],
		optionalBindingParts: ['headerTitle', 'headerSubtitle', 'headerLogoUrl'],
		keywords: ['appearance', 'brand', 'tokens', 'typography', 'header'],
		createDefaultProps: (name) => ({ name, label: 'Theme', width: 'full' }),
	},
	{
		type: 'RepeaterGroup',
		label: 'Repeater',
		description: 'Repeating list of sub-items stored as a JSONB array.',
		section: 'fields',
		group: 'Composite & Repeating',
		pgType: 'jsonb',
		defaultWidth: 'full',
		acceptsChildren: true,
		keywords: ['array', 'items', 'list', 'rows'],
		createDefaultProps: (name) => ({
			name,
			label: 'Items',
			itemLabel: 'Item',
			addLabel: 'Add item',
			variant: 'bordered',
		}),
	},
];

export const LAYOUT_ITEMS: readonly BuilderCatalogItem[] = [
	{
		type: 'Section',
		label: 'Section',
		description: 'Titled vertical container for grouping rows and fields.',
		section: 'layout',
		group: 'Layout',
		acceptsChildren: true,
		keywords: ['container', 'block', 'heading'],
		createDefaultProps: () => ({ title: 'Section', spacing: 'normal' }),
	},
	{
		type: 'Row',
		label: 'Row',
		description: 'Horizontal flex row that snaps small and medium fields side by side.',
		section: 'layout',
		group: 'Layout',
		acceptsChildren: true,
		keywords: ['horizontal', 'columns', 'grid'],
		createDefaultProps: () => ({ gap: 'normal', align: 'start' }),
	},
	{
		type: 'FieldGroup',
		label: 'Group',
		description: 'Framed surface around related fields without changing column names.',
		section: 'layout',
		group: 'Layout',
		acceptsChildren: true,
		keywords: ['card', 'box', 'fieldset'],
		createDefaultProps: () => ({ title: 'Group', variant: 'bordered' }),
	},
	{
		type: 'CollapsibleGroup',
		label: 'Collapsible Group',
		description: 'Expandable group that opens automatically when a field inside has an error.',
		section: 'layout',
		group: 'Layout',
		acceptsChildren: true,
		keywords: ['accordion', 'drawer', 'toggle'],
		createDefaultProps: () => ({ title: 'More details', variant: 'subtle', collapsible: true, defaultOpen: true }),
	},
];

export const DECORATIVE_ITEMS: readonly BuilderCatalogItem[] = [
	{
		type: 'FormTitle',
		label: 'Title',
		description: 'Heading and optional subtitle with no database column.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['heading', 'header', 'h2'],
		createDefaultProps: () => ({ title: 'Heading', subtitle: '', size: 'md', align: 'left' }),
	},
	{
		type: 'StaticText',
		label: 'Text',
		description: 'Plain paragraph or callout note with no database column.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['paragraph', 'callout', 'help', 'note'],
		createDefaultProps: () => ({ content: '', tone: 'neutral', variant: 'plain' }),
	},
	{
		type: 'FormDivider',
		label: 'Divider',
		description: 'Horizontal separator line with an optional label.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['rule', 'separator', 'hr'],
		createDefaultProps: () => ({ label: '' }),
	},
	{
		type: 'FormSpacer',
		label: 'Spacer',
		description: 'Vertical breathing room using semantic size tokens.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['gap', 'space', 'margin'],
		createDefaultProps: () => ({ size: 'md' }),
	},
	{
		type: 'StaticImage',
		label: 'Image',
		description: 'Static visual banner or illustration.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['banner', 'media', 'picture'],
		createDefaultProps: () => ({ alt: '', aspectRatio: 'auto', variant: 'rounded' }),
	},
	{
		type: 'StaticVideo',
		label: 'Video',
		description: 'Static embedded video block.',
		section: 'decorative',
		group: 'Decorative',
		keywords: ['media', 'clip'],
		createDefaultProps: () => ({ title: '', aspectRatio: '16:9', controls: true }),
	},
];

const CATALOG_BY_TYPE = new Map<string, BuilderCatalogItem>(
	[...TABLE_FIELD_ITEMS, ...LAYOUT_ITEMS, ...DECORATIVE_ITEMS].map((item) => [item.type, item]),
);

export function getCatalogItem(
	type: string,
	pluginRegistry?: ReactFormFieldRegistry,
): BuilderCatalogItem | undefined {
	const builtin = CATALOG_BY_TYPE.get(type);
	if (builtin) return builtin;

	const plugin = pluginRegistry?.get(type);
	if (!plugin) return undefined;

	const paletteEntry = getFormBuilderPalette(pluginRegistry);
	const all = [...paletteEntry.fields, ...paletteEntry.layout, ...paletteEntry.decorative];
	const found = all.find((item) => item.type === type);
	const section: BuilderPaletteSection =
		(found?.category ?? plugin.category ?? 'field') === 'field'
			? 'fields'
			: (found?.category ?? plugin.category) === 'layout'
				? 'layout'
				: 'decorative';

	return {
		type,
		label: found?.label ?? type,
		description: found?.description ?? 'Registered plugin field.',
		section,
		group: section === 'fields' ? 'Plugins' : section === 'layout' ? 'Layout' : 'Decorative',
		pgType: plugin.supportedColumnTypes?.[0],
		defaultWidth: plugin.defaultWidth ?? 'medium',
		keywords: found?.keywords,
		isPlugin: true,
		createDefaultProps: (name) => ({
			...(section === 'fields' ? { name, label: found?.label ?? type } : {}),
			...(plugin.defaultWidth ? { width: plugin.defaultWidth } : {}),
			...(plugin.defaultProps?.() ?? {}),
		}),
	};
}

export function getStudioCatalog(pluginRegistry?: ReactFormFieldRegistry): {
	fields: BuilderCatalogItem[];
	layout: BuilderCatalogItem[];
	decorative: BuilderCatalogItem[];
} {
	const fields = [...TABLE_FIELD_ITEMS];
	const layout = [...LAYOUT_ITEMS];
	const decorative = [...DECORATIVE_ITEMS];

	if (pluginRegistry) {
		for (const def of pluginRegistry.list()) {
			if (CATALOG_BY_TYPE.has(def.type)) continue;
			const item = getCatalogItem(def.type, pluginRegistry);
			if (!item) continue;
			if (item.section === 'fields') fields.push(item);
			else if (item.section === 'layout') layout.push(item);
			else decorative.push(item);
		}
	}

	return { fields, layout, decorative };
}

export function getOrdinaryLabel(type: string, pluginRegistry?: ReactFormFieldRegistry): string {
	const item = getCatalogItem(type, pluginRegistry);
	if (item) return item.label;
	if (type === 'Form') return 'Form';
	if (type === 'Page') return 'Page';
	if (type === 'Divider') return 'Divider';
	return type.split(':').at(-1)!.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
}
