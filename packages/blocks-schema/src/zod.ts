/**
 * Runtime validation for Constructive documents. The tree and envelope rules
 * come from `json-renderer`'s schema factories; this module narrows props and
 * actions to the Constructive vocabulary.
 */
import {
	createDocumentSchema,
	createNodeSchema,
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
	FIELD_ORIENTATIONS,
	FIELD_WIDTHS,
	ROW_ALIGNS,
	ROW_GAPS,
	SECTION_SPACINGS,
	UI_RELATION_TYPES,
	UI_SPATIAL_OPERATORS,
	UI_TONES,
	WIZARD_PROGRESS_VARIANTS,
	type UINode,
} from './node';

export const uiNodeConstraintsSchema = nodeConstraintsSchema;

export const fieldWidthSchema = z.enum(FIELD_WIDTHS);
export const fieldOrientationSchema = z.enum(FIELD_ORIENTATIONS);
export const rowGapSchema = z.enum(ROW_GAPS);
export const rowAlignSchema = z.enum(ROW_ALIGNS);
export const sectionSpacingSchema = z.enum(SECTION_SPACINGS);
export const uiToneSchema = z.enum(UI_TONES);
export const wizardProgressVariantSchema = z.enum(WIZARD_PROGRESS_VARIANTS);

const primitiveOptionSchema = z.union([z.string(), z.number(), z.boolean()]);

export const uiFieldOptionSchema = z.union([
	primitiveOptionSchema,
	z.object({
		value: primitiveOptionSchema,
		label: z.string().optional(),
		subtitle: z.string().optional(),
		badge: z.string().optional(),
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

export const uiNodePropsSchema = nodePropsSchema.extend({
	id: z.string().optional(),
	fieldId: z.string().optional(),
	name: z.string().optional(),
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
	valueField: z.string().optional(),
	labelField: z.string().optional(),
	subtitleField: z.string().optional(),
	avatarField: z.string().optional(),
	imageField: z.string().optional(),
	targets: z.array(z.union([uiPolymorphicTargetSchema, z.record(z.string(), z.unknown())])).optional(),
	orientation: fieldOrientationSchema.optional(),
	width: fieldWidthSchema.optional(),
	gap: rowGapSchema.optional(),
	align: rowAlignSchema.optional(),
	spacing: sectionSpacingSchema.optional(),
	tone: uiToneSchema.optional(),
	progressVariant: wizardProgressVariantSchema.optional(),
	allowStepJump: z.boolean().optional(),
	submitLabel: z.string().optional(),
	continueLabel: z.string().optional(),
	backLabel: z.string().optional(),
	showReview: z.boolean().optional(),
	reviewTitle: z.string().optional(),
	reviewDescription: z.string().optional(),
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

export const uiNodeSchema: z.ZodType<UINode> = createNodeSchema<UINode>({
	propsSchema: uiNodePropsSchema,
	actionsSchema: uiActionsSchema,
});

export const uiRegistrySourceSchema = registrySourceSchema;

export const uiDataSourceSchema = dataSourceSchema.extend({
	table: z.string().optional(),
});

export const uiDocumentMetadataSchema = documentMetadataSchema;

export const uiDocumentSchema: z.ZodType<UIDocument> = createDocumentSchema<UIDocument, UINode>({
	kind: UI_DOCUMENT_KIND,
	nodeSchema: uiNodeSchema,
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
