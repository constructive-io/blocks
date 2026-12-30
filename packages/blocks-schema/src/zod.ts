/**
 * Runtime validation for Constructive documents. The envelope and base props
 * come from `json-renderer`; this module distinguishes built-in nodes from
 * open extension nodes.
 */
import {
	createDocumentSchema,
	dataSourceSchema,
	documentMetadataSchema,
	nodeBindingsSchema,
	nodeConstraintsSchema,
	nodePropsSchema,
	registrySourceSchema,
} from 'json-renderer';
import { z } from 'zod';

import { UI_DOCUMENT_KIND } from './envelope';
import type { UIDocument } from './envelope';
import {
	AVATAR_UPLOAD_SIZES,
	BLOCK_NODE_TYPES,
	CONTAINER_NODE_TYPES,
	DIVIDER_SPACINGS,
	FIELD_ORIENTATIONS,
	FIELD_WIDTHS,
	FORM_SIZES,
	MATRIX_MODES,
	MEDIA_ASPECT_RATIOS,
	INPUT_APPEARANCES,
	ROW_ALIGNS,
	ROW_GAPS,
	SECTION_SPACINGS,
	TEXT_ALIGNS,
	UI_RELATION_TYPES,
	UI_SPATIAL_OPERATORS,
	FIELD_STORAGES,
	UI_TONES,
	WIZARD_PROGRESS_VARIANTS,
	WIDGET_NODE_TYPES,
	type UINode,
} from './node';
import {
	RULE_OPERATORS,
	type ComputedExpression,
	type CrossFieldValidationRule,
	type DynamicOptionsRule,
	type ResetRule,
	type RuleCondition,
} from './rules';
import {
	FORM_THEME_FONT_FAMILIES,
	FORM_THEME_FONT_SCALES,
	FORM_THEME_HEADER_COVER_TONES,
	FORM_THEME_HEADER_LAYOUTS,
	FORM_THEME_HEADING_WEIGHTS,
	FORM_THEME_INPUT_STYLES,
	FORM_THEME_MODES,
	FORM_THEME_NEUTRALS,
	FORM_THEME_RADII,
	FORM_THEME_STYLE_PRESETS,
	FORM_THEME_SURFACES,
	HEX_COLOR_PATTERN,
	isSafeThemeLogoUrl,
} from './theme';

export const uiNodeConstraintsSchema = nodeConstraintsSchema;

export const fieldWidthSchema = z.enum(FIELD_WIDTHS);
export const fieldOrientationSchema = z.enum(FIELD_ORIENTATIONS);
export const inputAppearanceSchema = z.enum(INPUT_APPEARANCES);
export const rowGapSchema = z.enum(ROW_GAPS);
export const rowAlignSchema = z.enum(ROW_ALIGNS);
export const textAlignSchema = z.enum(TEXT_ALIGNS);
export const formSizeSchema = z.enum(FORM_SIZES);
export const mediaAspectRatioSchema = z.enum(MEDIA_ASPECT_RATIOS);
export const matrixModeSchema = z.enum(MATRIX_MODES);
export const sectionSpacingSchema = z.enum(SECTION_SPACINGS);
export const dividerSpacingSchema = z.enum(DIVIDER_SPACINGS);
export const fieldStorageSchema = z.enum(FIELD_STORAGES);
export const uiToneSchema = z.enum(UI_TONES);
export const avatarUploadSizeSchema = z.enum(AVATAR_UPLOAD_SIZES);
export const wizardProgressVariantSchema = z.enum(WIZARD_PROGRESS_VARIANTS);

export const formThemeStylePresetSchema = z.enum(FORM_THEME_STYLE_PRESETS);
export const formThemeModeSchema = z.enum(FORM_THEME_MODES);
export const formThemeSurfaceSchema = z.enum(FORM_THEME_SURFACES);
export const formThemeInputStyleSchema = z.enum(FORM_THEME_INPUT_STYLES);
export const formThemeNeutralSchema = z.enum(FORM_THEME_NEUTRALS);
export const formThemeRadiusSchema = z.enum(FORM_THEME_RADII);
export const formThemeFontFamilySchema = z.enum(FORM_THEME_FONT_FAMILIES);
export const formThemeFontScaleSchema = z.enum(FORM_THEME_FONT_SCALES);
export const formThemeHeadingWeightSchema = z.enum(FORM_THEME_HEADING_WEIGHTS);
export const formThemeHeaderLayoutSchema = z.enum(FORM_THEME_HEADER_LAYOUTS);
export const formThemeHeaderCoverToneSchema = z.enum(FORM_THEME_HEADER_COVER_TONES);

const hexColorSchema = z.string().regex(HEX_COLOR_PATTERN, 'Expected a 3- or 6-digit hex color such as #2563EB.');
const safeLogoUrlSchema = z
	.string()
	.refine((value) => value === '' || isSafeThemeLogoUrl(value), 'Logo URL must be an http(s) URL or a root-relative path.');

const formThemeTokenShape = {
	mode: formThemeModeSchema,
	surface: formThemeSurfaceSchema,
	inputStyle: formThemeInputStyleSchema,
	primary: hexColorSchema,
	accent: hexColorSchema,
	neutral: formThemeNeutralSchema,
	radius: formThemeRadiusSchema,
	fontFamily: formThemeFontFamilySchema,
	fontScale: formThemeFontScaleSchema,
	headingWeight: formThemeHeadingWeightSchema,
	headerLayout: formThemeHeaderLayoutSchema,
	headerCoverTone: formThemeHeaderCoverToneSchema,
};

export const formThemeSchema = z
	.object({
		preset: z.string().min(1).nullable(),
		...formThemeTokenShape,
		headerTitle: z.string().max(160).optional(),
		headerSubtitle: z.string().max(320).optional(),
		headerLogoUrl: safeLogoUrlSchema.optional(),
	})
	.strict();

export const partialFormThemeSchema = formThemeSchema.partial().strict();

export const formThemePresetSchema = z
	.object({
		id: z.string().min(1),
		label: z.string().min(1),
		description: z.string().optional(),
		...formThemeTokenShape,
	})
	.strict();

const primitiveOptionSchema = z.union([z.string(), z.number(), z.boolean()]);

export const uiFieldOptionSchema = z.union([
	primitiveOptionSchema,
	z.object({
		value: primitiveOptionSchema,
		label: z.string().optional(),
		subtitle: z.string().optional(),
		description: z.string().optional(),
		badge: z.string().optional(),
		group: z.string().optional(),
		carrier: z.string().optional(),
		eta: z.string().optional(),
		price: z.string().optional(),
		tone: uiToneSchema.optional(),
		icon: z.string().optional(),
		avatarUrl: z.string().optional(),
		imageUrl: z.string().optional(),
		initials: z.string().optional(),
		href: z.string().optional(),
		parentId: z.string().nullable().optional(),
		table: z.string().optional(),
		disabled: z.boolean().optional(),
	}),
]);

export const uiRelationTypeSchema = z.enum(UI_RELATION_TYPES);
export const uiSpatialOperatorSchema = z.enum(UI_SPATIAL_OPERATORS);

export const uiRelationQueryParamsSchema = z.object({
	selectFields: z.array(z.string()).optional(),
	first: z.number().int().positive().optional(),
	subselectionCount: z.number().int().positive().optional(),
	orderBy: z.union([z.string(), z.array(z.string())]).optional(),
	filter: z.record(z.string(), z.unknown()).optional(),
});

export const uiJunctionFieldSchema = z.object({
	name: z.string(),
	label: z.string().optional(),
	type: z.enum(['text', 'number', 'select', 'boolean']).optional(),
	options: z.array(z.string()).optional(),
	placeholder: z.string().optional(),
});

export const uiRelationBindingSchema = z.object({
	type: uiRelationTypeSchema.optional(),
	table: z.string().optional(),
	field: z.string().optional(),
	valueField: z.string().optional(),
	labelField: z.string().optional(),
	subtitleField: z.string().optional(),
	avatarField: z.string().optional(),
	imageField: z.string().optional(),
	junctionTable: z.string().optional(),
	sourceField: z.string().optional(),
	targetField: z.string().optional(),
	parentField: z.string().optional(),
	scopeFields: z.array(z.string()).optional(),
	operator: uiSpatialOperatorSchema.optional(),
	sourceGeometryField: z.string().optional(),
	targetGeometryField: z.string().optional(),
	queryParams: uiRelationQueryParamsSchema.optional(),
});

export const uiPolymorphicTargetSchema = z.object({
	table: z.string(),
	label: z.string().optional(),
	valueField: z.string().optional(),
	labelField: z.string().optional(),
	subtitleField: z.string().optional(),
	avatarField: z.string().optional(),
	imageField: z.string().optional(),
	options: z.array(uiFieldOptionSchema).optional(),
});

export const ruleOperatorSchema = z.enum(RULE_OPERATORS);

export const fieldRefSchema = z.object({
	fieldRef: z.string(),
});

export const ruleConditionSchema: z.ZodType<RuleCondition> = z.lazy(() =>
	z.union([
		z.object({
			id: z.string().optional(),
			field: z.string(),
			operator: ruleOperatorSchema,
			value: z.unknown().optional(),
			flags: z.string().optional(),
		}),
		z.object({
			all: z.array(ruleConditionSchema),
		}),
		z.object({
			any: z.array(ruleConditionSchema),
		}),
		z.object({
			not: ruleConditionSchema,
		}),
		z.object({
			combinator: z.enum(['AND', 'OR']),
			rules: z.array(ruleConditionSchema),
		}),
	]),
);

export const computedExpressionSchema: z.ZodType<ComputedExpression> = z.lazy(() =>
	z.union([
		z.string(),
		z.number(),
		z.boolean(),
		z.null(),
		fieldRefSchema,
		z.object({ op: z.enum(['add', 'sub', 'mul', 'div', 'coalesce']), args: z.array(computedExpressionSchema) }),
		z.object({ op: z.literal('concat'), args: z.array(computedExpressionSchema), separator: z.string().optional() }),
		z.object({ op: z.literal('round'), value: computedExpressionSchema, decimals: z.number().int().min(0).max(10).optional() }),
		z.object({ op: z.enum(['slugify', 'lower', 'upper']), value: computedExpressionSchema }),
		z.object({
			op: z.literal('if'),
			when: ruleConditionSchema,
			then: computedExpressionSchema,
			else: computedExpressionSchema,
		}),
	]),
);

export const resetRuleSchema: z.ZodType<ResetRule> = z.object({
	when: ruleConditionSchema.optional(),
	value: z.unknown().optional(),
});

export const dynamicOptionsRuleSchema: z.ZodType<DynamicOptionsRule> = z.object({
	when: ruleConditionSchema,
	options: z.array(uiFieldOptionSchema).optional(),
	allowValues: z.array(primitiveOptionSchema).optional(),
	excludeValues: z.array(primitiveOptionSchema).optional(),
});

export const crossFieldValidationRuleSchema: z.ZodType<CrossFieldValidationRule> = z.object({
	when: ruleConditionSchema.optional(),
	invalidWhen: ruleConditionSchema.optional(),
	message: z.string(),
});

/** Two parts on one key would overwrite each other on every edit. */
export const fieldBindingsSchema = z
	.record(z.string(), z.string().min(1))
	.refine((bindings) => Object.keys(bindings).length > 0, { error: 'fieldBindings must bind at least one part' })
	.refine((bindings) => new Set(Object.values(bindings)).size === Object.keys(bindings).length, {
		error: 'fieldBindings must bind each part to a different field',
	});

export const uiNodePropsSchema = nodePropsSchema.extend({
	id: z.string().optional(),
	fieldId: z.string().optional(),
	name: z.string().optional(),
	fieldBindings: fieldBindingsSchema.optional(),
	optionalParts: z.array(z.string()).optional(),
	title: z.string().optional(),
	subtitle: z.string().optional(),
	label: z.string().optional(),
	description: z.string().optional(),
	placeholder: z.string().optional(),
	required: z.boolean().optional(),
	optional: z.boolean().optional(),
	hidden: z.boolean().optional(),
	disabled: z.boolean().optional(),
	readOnly: z.boolean().optional(),
	error: z.string().optional(),
	valid: z.boolean().optional(),
	suffix: z.string().optional(),
	defaultValue: z
		.union([
			z.string(),
			z.number(),
			z.boolean(),
			z.null(),
			z.array(z.unknown()),
			z.record(z.string(), z.unknown()),
		])
		.optional(),
	constraints: uiNodeConstraintsSchema.optional(),
	options: z.array(uiFieldOptionSchema).optional(),
	multiple: z.boolean().optional(),
	searchable: z.boolean().optional(),
	creatable: z.boolean().optional(),
	allowCreate: z.boolean().optional(),
	createLabel: z.string().optional(),
	relation: z.union([z.string(), uiRelationBindingSchema]).optional(),
	queryParams: uiRelationQueryParamsSchema.optional(),
	scopeFields: z.array(z.string()).optional(),
	junctionTable: z.string().optional(),
	junctionFields: z.array(uiJunctionFieldSchema).optional(),
	foreignKeyField: z.string().optional(),
	parentField: z.string().optional(),
	currentRecordId: z.string().optional(),
	sourceGeometryField: z.string().optional(),
	targetGeometryField: z.string().optional(),
	defaultOperator: uiSpatialOperatorSchema.optional(),
	allowedOperators: z.array(uiSpatialOperatorSchema).optional(),
	targetTable: z.string().optional(),
	userSource: z.string().optional(),
	idField: z.string().optional(),
	nameField: z.string().optional(),
	valueField: z.string().optional(),
	labelField: z.string().optional(),
	subtitleField: z.string().optional(),
	avatarField: z.string().optional(),
	imageField: z.string().optional(),
	avatarSize: avatarUploadSizeSchema.optional(),
	initials: z.string().optional(),
	fallbackName: z.string().optional(),
	allowExternalUrl: z.boolean().optional(),
	accept: z.string().optional(),
	maxSizeBytes: z.number().int().positive().optional(),
	uploadLabel: z.string().optional(),
	replaceLabel: z.string().optional(),
	removeLabel: z.string().optional(),
	externalUrlLabel: z.string().optional(),
	targets: z.array(z.union([uiPolymorphicTargetSchema, z.record(z.string(), z.unknown())])).optional(),
	orientation: fieldOrientationSchema.optional(),
	variant: z.string().optional(),
	width: fieldWidthSchema.optional(),
	gap: rowGapSchema.optional(),
	align: z.union([rowAlignSchema, textAlignSchema]).optional(),
	size: formSizeSchema.optional(),
	aspectRatio: mediaAspectRatioSchema.optional(),
	spacing: z.union([sectionSpacingSchema, dividerSpacingSchema]).optional(),
	tone: uiToneSchema.optional(),
	progressVariant: wizardProgressVariantSchema.optional(),
	collapsible: z.boolean().optional(),
	defaultOpen: z.boolean().optional(),
	minItems: z.number().int().min(0).optional(),
	maxItems: z.number().int().min(1).optional(),
	storage: fieldStorageSchema.optional(),
	allowStepJump: z.boolean().optional(),
	submitLabel: z.string().optional(),
	continueLabel: z.string().optional(),
	backLabel: z.string().optional(),
	showReview: z.boolean().optional(),
	reviewTitle: z.string().optional(),
	reviewDescription: z.string().optional(),
	visibleWhen: ruleConditionSchema.optional(),
	disabledWhen: ruleConditionSchema.optional(),
	readOnlyWhen: ruleConditionSchema.optional(),
	requiredWhen: ruleConditionSchema.optional(),
	computed: computedExpressionSchema.optional(),
	dependsOn: z.array(z.string()).optional(),
	resetWhen: z.union([ruleConditionSchema, resetRuleSchema]).optional(),
	optionsWhen: z.array(dynamicOptionsRuleSchema).optional(),
	validateWhen: z.array(crossFieldValidationRuleSchema).optional(),
	rules: z.array(crossFieldValidationRuleSchema).optional(),
	omitWhenHidden: z.boolean().optional(),
	appearance: inputAppearanceSchema.optional(),
	customizable: z.boolean().optional(),
	showPreview: z.boolean().optional(),
	presets: z.array(formThemePresetSchema).optional(),
	style: z.never({ error: 'Raw style objects are not allowed in UI documents; use named layout and tone props.' }).optional(),
	className: z.never({ error: 'Raw className strings are not allowed in UI documents; use named layout and tone props.' }).optional(),
});

export const uiBindingSchema = nodeBindingsSchema;

export const uiActionSchema = z.object({
	type: z.enum(['flow', 'handler']),
	flowId: z.string().optional(),
	handler: z.string().optional(),
	inputMapping: z.record(z.string(), z.string()).optional(),
	params: z.record(z.string(), z.unknown()).optional(),
});

export const uiActionsSchema = z.record(z.string(), uiActionSchema);

const extensionPropsSchema = uiNodePropsSchema.pick({ fieldBindings: true, style: true, className: true });
const knownNodeTypes = [...new Set([...WIDGET_NODE_TYPES, ...CONTAINER_NODE_TYPES, ...BLOCK_NODE_TYPES])];
const knownNodePattern = knownNodeTypes.map((type) => type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const extensionNodeTypeSchema = z.string().min(1).regex(new RegExp(`^(?!(?:${knownNodePattern})(?![\\s\\S]))`));

export const uiNodeSchema: z.ZodType<UINode> = z.lazy(() =>
	z.intersection(z.object({
		key: z.string().min(1),
		children: z.array(uiNodeSchema).default([]),
		bindings: uiBindingSchema.optional(),
		actions: uiActionsSchema.optional(),
	}), z.union([
		z.object({ type: z.enum(knownNodeTypes), props: uiNodePropsSchema.default({}) }),
		z.object({ type: extensionNodeTypeSchema, props: extensionPropsSchema.default({}) }),
	])),
);

export const uiRegistrySourceSchema = registrySourceSchema;

export const uiDataSourceSchema = dataSourceSchema.extend({
	table: z.string().optional(),
});

export const uiDocumentMetadataSchema = documentMetadataSchema.extend({
	theme: partialFormThemeSchema.optional(),
});

const baseDocumentSchema = createDocumentSchema<UIDocument, UINode>({
	kind: UI_DOCUMENT_KIND,
	nodeSchema: uiNodeSchema,
});

export const uiDocumentSchema: z.ZodType<UIDocument> = baseDocumentSchema.superRefine((doc, ctx) => {
	if (doc.metadata && 'theme' in doc.metadata && doc.metadata.theme !== undefined) {
		const result = partialFormThemeSchema.safeParse(doc.metadata.theme);
		if (!result.success) {
			for (const issue of result.error.issues) {
				ctx.addIssue({
					...issue,
					path: ['metadata', 'theme', ...issue.path],
				});
			}
		}
	}
});

/** Throws a `ZodError` describing every problem in the document. */
export function parseDocument(value: unknown): UIDocument {
	return uiDocumentSchema.parse(value);
}

export function safeParseDocument(value: unknown) {
	return uiDocumentSchema.safeParse(value);
}

export function parseNode(value: unknown): UINode {
	return uiNodeSchema.parse(value);
}
