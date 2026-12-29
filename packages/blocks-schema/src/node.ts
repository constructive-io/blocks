/**
 * Node-level types for the Constructive JSON UI document format.
 *
 * The tree model, the walk, and the field-collection primitives live in
 * `json-renderer`; this module owns the Constructive *vocabulary* — which node
 * types exist and which of them are fields — and specializes the generic
 * helpers over it. A node's `type` is resolved to a component by the renderer's
 * widget registry, so this package never imports React and stays usable on a
 * server, in an agent, or in a validator.
 */
import {
	collectDefaultValues as collectNodeDefaultValues,
	collectFieldConstraints as collectNodeFieldConstraints,
	collectFieldNames as collectNodeFieldNames,
	findNodeByKey as findNodeInTreeByKey,
	walkNodes as walkNodeTree,
} from 'json-renderer';
import type {
	DocumentNode,
	FieldConstraintEntry,
	NodeActions,
	NodeBindings,
	NodeConstraints,
	NodeProps,
} from 'json-renderer';

import type {
	ComputedExpression,
	CrossFieldValidationRule,
	DynamicOptionsRule,
	ResetRule,
	RuleCondition,
} from './rules';

export type { FieldConstraintEntry } from 'json-renderer';

/** Field widget node types (a form's leaves). */
export const WIDGET_NODE_TYPES = [
	'Input',
	'Textarea',
	'Select',
	'RadioGroup',
	'Checkbox',
	'CheckboxGroup',
	'Switch',
	'NumberInput',
	'QuantityInput',
	'CurrencyInput',
	'SliderInput',
	'DatePicker',
	'DateTimePicker',
	'TimePicker',
	'DateRangePicker',
	'PhoneInput',
	'TagInput',
	'RelationPicker',
	'HasOnePicker',
	'HasManyPicker',
	'ManyToManyPicker',
	'HierarchyPicker',
	'SpatialRelationPicker',
	'PolymorphicRef',
	'AvatarPicker',
	'UserPicker',
	'AvatarUpload',
	'MediaOptionPicker',
	'Autocomplete',
	'AssigneePicker',
	'TeamPicker',
	'RatingInput',
	'ColorPicker',
	'ColorTokenField',
	'SegmentedControl',
	'RichTextEditor',
	'CodeEditor',
	'MarkdownEditor',
	'JsonEditor',
	'FileUpload',
	'ImageUpload',
	'LocationInput',
	'TurnstileField',
	'OtpInput',
	'ContactVerification',
	'BotChallenge',
	'AccessControlField',
	'ApiKeyField',
	'FloorPlanField',
	'RouteField',
	'Rotation3DField',
	'LightDirectionField',
	'AnchorPointField',
	'Dimensions3DField',
	'CameraAngleField',
	'ElevationProfileField',
	'CronScheduleField',
	'EnvVarsField',
	'JsonSchemaField',
	'WebhookField',
	'BranchPickerField',
	'SecretRefField',
	'RetryPolicyField',
	'ReleaseRolloutField',
	'WeeklySchedule',
	'TimeZoneOverlap',
	'AvailabilitySlots',
	'DurationPicker',
	'ConditionBuilder',
	'FormulaField',
	'FieldMapping',
	'PermissionsMatrix',
	'KeyValuePairs',
	'RecordTree',
	'RangeSlider',
	'SignaturePad',
	'SlugField',
	'FullNameField',
	'PhoneNumberField',
	'CountryPickerField',
	'StatePickerField',
	'AddressField',
	'SplitDateField',
	'VatIdField',
	'TranslationsField',
	'MaskedInput',
	'CreditCardInput',
	'PasswordStrengthInput',
	'NumberRangeInput',
	'MultiSelect',
	'DeliveryMethod',
	'ConsentCheckbox',
	'MatrixField',
	'DrawField',
	'VideoUploadField',
	'AudioUploadField',
	'TokenAmountField',
	'SwapPairField',
	'InlineSubmitField',
	'SliderInputField',
] as const;

/** Layout node types that own children. */
export const CONTAINER_NODE_TYPES = [
	'Page',
	'Form',
	'FormWizard',
	'FormStep',
	'Row',
	'Grid',
	'GridColumn',
	'Section',
	'Tabs',
	'Tab',
	'AuthGate',
	'SignInPrompt',
	'StepUpGate',
	'FormLocaleProvider',
] as const;

/** Document-level blocks (screens, not fields). */
export const BLOCK_NODE_TYPES = [
	'DataTable',
	'DetailPanel',
	'RelationList',
	'StatCard',
	'Chart',
	'ActionBar',
	'Markdown',
	'AgentChat',
	'Button',
	'MagicLinkCard',
	'TotpSetupCard',
	'LocaleSwitcher',
	'FormTitle',
	'StaticText',
	'StaticImage',
	'StaticVideo',
	'FormDivider',
	'FormSpacer',
	'Slot',
	'Fragment',
	'Custom',
] as const;

export type WidgetNodeType = (typeof WIDGET_NODE_TYPES)[number];
export type ContainerNodeType = (typeof CONTAINER_NODE_TYPES)[number];
export type BlockNodeType = (typeof BLOCK_NODE_TYPES)[number];

/**
 * Known node types. Unknown strings stay valid: a registry may satisfy node
 * types this package has never heard of, and the renderer falls back to an
 * `UnknownBlock` rather than throwing.
 */
export type KnownNodeType = WidgetNodeType | ContainerNodeType | BlockNodeType;
export type UINodeType = KnownNodeType | (string & {});

export type InputType = 'text' | 'email' | 'url' | 'password' | 'tel' | 'search';

/** Named minimum widths for fields inside a `Row`; pixel/rem tokens belong to the renderer. */
export const FIELD_WIDTHS = ['small', 'medium', 'full'] as const;
export type FieldWidth = (typeof FIELD_WIDTHS)[number];

/** Named gap tokens between items in a `Row`. */
export const ROW_GAPS = ['none', 'tight', 'normal', 'loose'] as const;
export type RowGap = (typeof ROW_GAPS)[number];

/** Named cross-axis alignment for items in a `Row`. */
export const ROW_ALIGNS = ['start', 'center', 'end', 'stretch', 'baseline'] as const;
export type RowAlign = (typeof ROW_ALIGNS)[number];

/** Named text alignment for decorative blocks (`FormTitle`). */
export const TEXT_ALIGNS = ['left', 'center'] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

/** Named semantic size tokens for decorative blocks (`FormTitle`, `FormSpacer`). */
export const FORM_SIZES = ['sm', 'md', 'lg'] as const;
export type FormSize = (typeof FORM_SIZES)[number];

/** Named aspect ratios for decorative media blocks (`StaticImage`, `StaticVideo`). */
export const MEDIA_ASPECT_RATIOS = ['auto', '16:9', '4:3', '1:1'] as const;
export type MediaAspectRatio = (typeof MEDIA_ASPECT_RATIOS)[number];

/** Named selection mode for `MatrixField`. */
export const MATRIX_MODES = ['single', 'multiple'] as const;
export type MatrixMode = (typeof MATRIX_MODES)[number];

/** Named vertical spacing tokens inside a `Section`. */
export const SECTION_SPACINGS = ['tight', 'normal', 'loose'] as const;
export type SectionSpacing = (typeof SECTION_SPACINGS)[number];

/** The 8 named semantic tones used across forms and option badges. */
export const UI_TONES = ['neutral', 'primary', 'info', 'success', 'warning', 'danger', 'violet', 'amber'] as const;
export type UITone = (typeof UI_TONES)[number];

/** Named orientation for multi-item choice groups (`RadioGroup`, `CheckboxGroup`). */
export const FIELD_ORIENTATIONS = ['horizontal', 'vertical'] as const;
export type FieldOrientation = (typeof FIELD_ORIENTATIONS)[number];

/** Named semantic sizes for circular `AvatarUpload` previews. */
export const AVATAR_UPLOAD_SIZES = ['sm', 'md', 'lg'] as const;
export type AvatarUploadSize = (typeof AVATAR_UPLOAD_SIZES)[number];

/** Named progress indicator variants for `FormWizard`. */
export const WIZARD_PROGRESS_VARIANTS = ['numbered', 'bar', 'dots', 'tabs', 'numbered-with-bar'] as const;
export type WizardProgressVariant = (typeof WIZARD_PROGRESS_VARIANTS)[number];

/** Visual appearance variants for core text, number, textarea, and select inputs. */
export const INPUT_APPEARANCES = ['outline', 'filled', 'underline', 'floating-label', 'inline-label'] as const;
export type InputAppearance = (typeof INPUT_APPEARANCES)[number];
/** Named option entry for choice, tag, relation, person, media, and autocomplete controls. */
export interface UIFieldOption {
	value: string | number | boolean;
	label?: string;
	subtitle?: string;
	description?: string;
	badge?: string;
	group?: string;
	carrier?: string;
	eta?: string;
	price?: string;
	tone?: UITone;
	icon?: string;
	avatarUrl?: string;
	imageUrl?: string;
	initials?: string;
	href?: string;
	parentId?: string | null;
	table?: string;
	disabled?: boolean;
}

/** Relational pattern kinds mirroring `constructive-db/packages/node-type-registry`. */
export const UI_RELATION_TYPES = [
	'belongsTo',
	'hasOne',
	'hasMany',
	'manyToMany',
	'selfReference',
	'polymorphic',
	'spatial',
] as const;
export type UIRelationType = (typeof UI_RELATION_TYPES)[number];

/** PostGIS spatial predicate operators from `RelationSpatial` in `node-type-registry`. */
export const UI_SPATIAL_OPERATORS = [
	'st_contains',
	'st_within',
	'st_intersects',
	'st_covers',
	'st_coveredby',
	'st_overlaps',
	'st_touches',
	'st_dwithin',
] as const;
export type UISpatialOperator = (typeof UI_SPATIAL_OPERATORS)[number];

/** Query & cursor-pagination parameters for relational pickers. */
export interface UIRelationQueryParams {
	selectFields?: string[];
	first?: number;
	subselectionCount?: number;
	orderBy?: string | string[];
	filter?: Record<string, unknown>;
}

/** Extra metadata column editable per link on a `RelationManyToMany` junction table. */
export interface UIJunctionField {
	name: string;
	label?: string;
	type?: 'text' | 'number' | 'select' | 'boolean';
	options?: string[];
	placeholder?: string;
}

/** Database relationship binding metadata for relational picker fields. */
export interface UIRelationBinding {
	type?: UIRelationType;
	table?: string;
	field?: string;
	valueField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	imageField?: string;
	junctionTable?: string;
	sourceField?: string;
	targetField?: string;
	parentField?: string;
	scopeFields?: string[];
	operator?: UISpatialOperator;
	sourceGeometryField?: string;
	targetGeometryField?: string;
	queryParams?: UIRelationQueryParams;
}

/** Target table definition for `PolymorphicRef` fields. */
export interface UIPolymorphicTarget {
	table: string;
	label?: string;
	valueField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	imageField?: string;
	options?: Array<string | number | boolean | UIFieldOption>;
}

export interface UINodeConstraints extends NodeConstraints {
	minLength?: number;
	maxLength?: number;
	minValue?: number;
	maxValue?: number;
	pattern?: string;
	precision?: number;
	scale?: number;
}

export interface UINodePropsBase {
	id?: string;
	fieldId?: string;
	name?: string;
	title?: string;
	subtitle?: string;
	label?: string;
	description?: string;
	placeholder?: string;
	required?: boolean;
	optional?: boolean;
	hidden?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	error?: string;
	valid?: boolean;
	suffix?: string;
	defaultValue?: string | number | boolean | null | unknown[] | Record<string, unknown>;
	constraints?: UINodeConstraints;
	options?: Array<string | number | boolean | UIFieldOption>;
	multiple?: boolean;
	searchable?: boolean;
	creatable?: boolean;
	allowCreate?: boolean;
	createLabel?: string;
	relation?: string | UIRelationBinding;
	queryParams?: UIRelationQueryParams;
	scopeFields?: string[];
	junctionTable?: string;
	junctionFields?: UIJunctionField[];
	foreignKeyField?: string;
	parentField?: string;
	currentRecordId?: string;
	sourceGeometryField?: string;
	targetGeometryField?: string;
	defaultOperator?: UISpatialOperator;
	allowedOperators?: UISpatialOperator[];
	targetTable?: string;
	userSource?: string;
	idField?: string;
	nameField?: string;
	valueField?: string;
	labelField?: string;
	subtitleField?: string;
	avatarField?: string;
	imageField?: string;
	avatarSize?: AvatarUploadSize;
	initials?: string;
	fallbackName?: string;
	allowExternalUrl?: boolean;
	accept?: string;
	maxSizeBytes?: number;
	uploadLabel?: string;
	replaceLabel?: string;
	removeLabel?: string;
	externalUrlLabel?: string;
	targets?: unknown[];
	orientation?: FieldOrientation;
	variant?: string;
	width?: FieldWidth;
	gap?: RowGap;
	align?: RowAlign | TextAlign;
	size?: FormSize;
	aspectRatio?: MediaAspectRatio;
	spacing?: SectionSpacing;
	tone?: UITone;
	progressVariant?: WizardProgressVariant;
	allowStepJump?: boolean;
	submitLabel?: string;
	continueLabel?: string;
	backLabel?: string;
	showReview?: boolean;
	reviewTitle?: string;
	reviewDescription?: string;
	/** Show this node only when the condition evaluates to true. */
	visibleWhen?: RuleCondition;
	/** Disable this node when the condition evaluates to true. */
	disabledWhen?: RuleCondition;
	/** Make this field read-only when the condition evaluates to true. */
	readOnlyWhen?: RuleCondition;
	/** Require this field when the condition evaluates to true. */
	requiredWhen?: RuleCondition;
	/** Declarative expression that derives this field's value reactively. */
	computed?: ComputedExpression;
	/** Upstream field names whose changes reset this field. */
	dependsOn?: string[];
	/** Condition (or reset descriptor) that clears/resets this field. */
	resetWhen?: RuleCondition | ResetRule;
	/** Dynamic option replacement or filtering rules for choice fields. */
	optionsWhen?: DynamicOptionsRule[];
	/** Cross-field validation rules with custom error messages. */
	validateWhen?: CrossFieldValidationRule[];
	/** Alias for `validateWhen` cross-field validation rules. */
	rules?: CrossFieldValidationRule[];
	/** When true, exclude this field from submitted form payloads while hidden. */
	omitWhenHidden?: boolean;
	appearance?: InputAppearance;
}

export type UINodeProps = UINodePropsBase & Record<string, unknown>;

/** Prop name → template expression, e.g. `{ label: '{{ row.title }}' }`. */
export interface UIBinding extends NodeBindings {
	[propName: string]: string;
}

export interface UIAction {
	type: 'flow' | 'handler';
	flowId?: string;
	handler?: string;
	inputMapping?: Record<string, string>;
	params?: Record<string, unknown>;
}

/** Event name → action, e.g. `{ submit: { type: 'flow', flowId } }`. */
export interface UIActions {
	[eventName: string]: UIAction;
}

/** The generic node tree pinned to the Constructive vocabulary and props. */
export interface UINode extends DocumentNode<UINodeType, UINodeProps> {
	children: UINode[];
	bindings?: UIBinding;
	actions?: UIActions;
}

const widgetTypes = new Set<string>(WIDGET_NODE_TYPES);
const containerTypes = new Set<string>(CONTAINER_NODE_TYPES);
const blockTypes = new Set<string>(BLOCK_NODE_TYPES);

export function isWidgetNodeType(type: string): type is WidgetNodeType {
	return widgetTypes.has(type);
}

export function isContainerNodeType(type: string): type is ContainerNodeType {
	return containerTypes.has(type);
}

export function isKnownNodeType(type: string): type is KnownNodeType {
	return widgetTypes.has(type) || containerTypes.has(type) || blockTypes.has(type);
}

export function isWidgetNode(node: UINode): boolean {
	return isWidgetNodeType(node.type);
}

export function isContainerNode(node: UINode): boolean {
	return isContainerNodeType(node.type);
}

/** Depth-first walk over a node and its descendants. */
export function walkNodes(node: UINode): Generator<UINode> {
	return walkNodeTree(node);
}

/** Named fields in document order; widget nodes without a `name` are skipped. */
export function collectFieldNames(node: UINode): string[] {
	return collectNodeFieldNames(node, isWidgetNode);
}

/** Default values declared by widget nodes, keyed by field name. */
export function collectDefaultValues(node: UINode): Record<string, unknown> {
	return collectNodeDefaultValues(node, isWidgetNode);
}

/** Validation metadata declared by widget nodes, keyed by field name. */
export function collectFieldConstraints(node: UINode): Record<string, FieldConstraintEntry> {
	return collectNodeFieldConstraints(node, isWidgetNode);
}

export function findNodeByKey(node: UINode, key: string): UINode | undefined {
	return findNodeInTreeByKey(node, key);
}

/** Re-exported so `UINodeProps` consumers can name the generic props shape. */
export type { NodeActions, NodeBindings, NodeProps };
