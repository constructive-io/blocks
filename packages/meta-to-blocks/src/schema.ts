/**
 * Column metadata → JSON Schema.
 *
 * Widget selection is not repeated here: a `_meta` column is lowered to the
 * JSON Schema fragment that describes it, and `json-schema-to-blocks` turns
 * that fragment into a node. One rule pipeline therefore serves both
 * database-derived and schema-derived forms, which is the whole point of
 * lowering through JSON Schema rather than emitting nodes directly.
 */

import type { UITone } from 'blocks-schema';
import type { JSONSchema, JSONSchemaType } from 'json-schema-to-blocks';
import { titleize } from './naming';
import type { FieldOverride, MetaField, MetaOptions, MetaTable, MetaType } from './types';

/** Columns the database or platform maintains; a create form should not ask for them. */
const SYSTEM_COLUMNS = new Set([
	'created_at',
	'createdAt',
	'updated_at',
	'updatedAt',
	'deleted_at',
	'deletedAt',
	'created_by',
	'createdBy',
	'updated_by',
	'updatedBy',
	'deleted_by',
	'deletedBy',
]);

/** Ownership / entity columns skipped unless explicitly required with no DB default. */
const INTERNAL_OWNERSHIP_COLUMNS = new Set([
	'owner_id',
	'ownerId',
	'entity_id',
	'entityId',
	'actor_id',
	'actorId',
]);

/** Non-human-editable / internal Postgres types skipped from generated forms by default. */
export const NON_EDITABLE_PG_TYPES: ReadonlySet<string> = new Set([
	'vector',
	'halfvec',
	'sparsevec',
	'tsvector',
	'tsquery',
	'bytea',
	'pg_lsn',
	'oid',
	'xid',
	'xid8',
	'cid',
	'tid',
]);

const NON_EDITABLE_ENCODINGS: ReadonlySet<string> = new Set(['vector', 'bytea', 'tsvector', 'tsquery']);
const NON_EDITABLE_GQL_TYPES: ReadonlySet<string> = new Set([
	'vector',
	'halfvec',
	'sparsevec',
	'tsvector',
	'tsquery',
	'bytea',
	'base64encodedbinary',
	'pglsn',
	'pg_lsn',
	'oid',
	'xid',
	'xid8',
	'cid',
	'tid',
]);
const PG_REG_TYPE_RE = /^reg[a-z]+$/;

/** Extraction & derived worker output columns (e.g. `ProcessExtraction`, `SearchFullText`). */
const EXTRACTION_COLUMN_RE = /^(?:.*_)?(?:extracted_text|extractedText|extracted_metadata|extractedMetadata|chunk_text|embedding_status|search_vector|tsv)$/;

/** Column name patterns for semantic widget inference. */
const LONG_TEXT_RE =
	/^(?:.*_)?(?:description|desc|bio|biography|notes?|body|content|summary|details|comment|comments|message|excerpt|abstract|instructions|readme|markdown|html|transcript|address|reason|feedback|prompt|copy|caption|review)$/i;
const EMAIL_NAME_RE = /^(?:.*_)?email(?:_address)?$/i;
const PHONE_NAME_RE = /^(?:.*_)?(?:phone|mobile|tel|telephone)(?:_number)?$/i;
const URL_NAME_RE = /^(?:.*_)?(?:url|uri|website|homepage|domain|hostname|link)$/i;
const COLOR_NAME_RE = /^(?:.*_)?(?:color|colour|hex_color|bg_color|fg_color|accent_color|theme_color)$/i;
const CURRENCY_NAME_RE =
	/^(?:.*_)?(?:price|amount|cost|salary|budget|fee|subtotal|total_amount|balance|revenue|discount_amount|tax_amount)$/i;
const KV_JSON_NAME_RE =
	/^(?:.*_)?(?:attributes|attrs|properties|props|headers|labels|annotations|extra|extras|env|env_vars|tags_map|kv|key_values)$/i;
const STATUS_NAME_RE = /^(?:.*_)?(?:status|state)$/i;

/** GraphQL scalars that map straight onto a JSON Schema type. */
const scalarTypes: Record<string, JSONSchema> = {
	Boolean: { type: 'boolean' },
	Int: { type: 'integer' },
	Float: { type: 'number' },
	BigInt: { type: 'integer' },
	BigFloat: { type: 'number' },
	Datetime: { type: 'string', format: 'date-time' },
	Date: { type: 'string', format: 'date' },
	Time: { type: 'string', format: 'time' },
	UUID: { type: 'string', format: 'uuid', maxLength: 36 },
	JSON: { type: 'string', format: 'json' },
	Cursor: { type: 'string', maxLength: 255 },
	InternetAddress: { type: 'string', maxLength: 45 },
	Interval: { type: 'string', format: 'json' },
	GeoJSON: { type: 'string', format: 'json' },
	Email: { type: 'string', format: 'email', maxLength: 320 },
	Url: { type: 'string', format: 'url', maxLength: 2048 },
	Hostname: { type: 'string', format: 'url', maxLength: 253 },
	Image: { type: 'string', format: 'data-url' },
	Upload: { type: 'string', format: 'data-url' },
	Attachment: { type: 'string', format: 'data-url' },
};

/** Postgres types whose GraphQL scalar is too coarse to pick a widget from. */
const pgTypes: Record<string, JSONSchema> = {
	text: { type: 'string', maxLength: 255 },
	json: { type: 'string', format: 'json' },
	jsonb: { type: 'string', format: 'json' },
	bytea: { type: 'string', format: 'data-url' },
	date: { type: 'string', format: 'date' },
	time: { type: 'string', format: 'time' },
	timetz: { type: 'string', format: 'time' },
	timestamp: { type: 'string', format: 'date-time' },
	timestamptz: { type: 'string', format: 'date-time' },
	uuid: { type: 'string', format: 'uuid', maxLength: 36 },
	bool: { type: 'boolean' },
	int2: { type: 'integer' },
	int4: { type: 'integer' },
	int8: { type: 'integer' },
	float4: { type: 'number' },
	float8: { type: 'number' },
	numeric: { type: 'number' },
	money: { type: 'number' },
	inet: { type: 'string', maxLength: 45 },
	cidr: { type: 'string', maxLength: 45 },
	macaddr: { type: 'string', maxLength: 17 },
	ltree: { type: 'string', maxLength: 255 },
	interval: { type: 'string', format: 'json' },
	point: { type: 'string', format: 'json' },
	geometry: { type: 'string', format: 'json' },
	geography: { type: 'string', format: 'json' },
	vector: { type: 'string', format: 'json' },
	tsvector: { type: 'string', format: 'json' },
	email: { type: 'string', format: 'email', maxLength: 320 },
	phone: { type: 'string', format: 'phone', maxLength: 32 },
	tel: { type: 'string', format: 'phone', maxLength: 32 },
	url: { type: 'string', format: 'url', maxLength: 2048 },
	uri: { type: 'string', format: 'url', maxLength: 2048 },
	hostname: { type: 'string', format: 'url', maxLength: 253 },
	domain: { type: 'string', format: 'url', maxLength: 253 },
	citext: { type: 'string', maxLength: 255 },
	image: { type: 'string', format: 'data-url' },
	upload: { type: 'string', format: 'data-url' },
	attachment: { type: 'string', format: 'data-url' },
};

/** `_meta` scalar encodings, which are more specific than either type name. */
const encodings: Record<string, JSONSchema> = {
	datetime: { type: 'string', format: 'date-time' },
	date: { type: 'string', format: 'date' },
	time: { type: 'string', format: 'time' },
	uuid: { type: 'string', format: 'uuid', maxLength: 36 },
	bigint: { type: 'integer' },
	bytea: { type: 'string', format: 'data-url' },
	interval: { type: 'string', format: 'json' },
	geojson: { type: 'string', format: 'json' },
	point: { type: 'string', format: 'json' },
	vector: { type: 'string', format: 'json' },
	composite: { type: 'string', format: 'json' },
	inet: { type: 'string', maxLength: 45 },
	ltree: { type: 'string', maxLength: 255 },
};

function unwrap(gqlType: string | null | undefined): string | undefined {
	return gqlType?.replace(/[[\]!]/g, '') || undefined;
}

/** `character varying(80)` / `varchar(80)` → 80. */
function varcharLength(pgType: string | null | undefined): number | undefined {
	const match = /^(?:character varying|varchar)\((\d+)\)$/.exec(pgType ?? '');
	return match ? Number(match[1]) : undefined;
}

function baseType(pgType: string | null | undefined): string | undefined {
	return pgType?.replace(/^_/, '').replace(/(?:\[\]|Array)$/, '').replace(/\(.*\)$/, '').trim() || undefined;
}

/**
 * The scalar fragment for a column, most specific source first: `_meta`
 * encoding, then Postgres type, then GraphQL scalar. An unrecognised type stays
 * a bounded string so it lowers to an Input rather than a Textarea.
 */
export function typeToSchema(type: MetaType | null | undefined): JSONSchema {
	const encoding = type?.encoding?.kind ? encodings[type.encoding.kind] : undefined;
	if (encoding) return { ...encoding };

	const pg = baseType(type?.pgType);
	if (pg && pgTypes[pg]) return { ...pgTypes[pg] };

	const length = varcharLength(type?.pgType);
	if (length != null) return { type: 'string', maxLength: length };

	const gql = unwrap(type?.gqlType);
	if (gql && scalarTypes[gql]) return { ...scalarTypes[gql] };

	return { type: 'string', maxLength: 255 };
}

function isArrayColumn(field: MetaField): boolean {
	return (
		Boolean(field.type?.isArray) ||
		Boolean(field.type?.pgType?.endsWith('[]')) ||
		Boolean(field.type?.pgType?.endsWith('Array')) ||
		field.type?.pgType?.startsWith('_') === true
	);
}

function enumValues(field: MetaField): string[] | undefined {
	const values = field.enumValues?.values?.filter((value): value is string => typeof value === 'string');
	return values?.length ? values : undefined;
}

function statusTone(value: string): UITone {
	const lower = value.toLowerCase();
	if (/^(active|published|done|complete|completed|approved|verified|success|paid|enabled|live)$/.test(lower)) {
		return 'success';
	}
	if (/^(in_progress|in-progress|review|processing|open|running|scheduled|assigned)$/.test(lower)) {
		return 'info';
	}
	if (/^(warning|paused|on_hold|on-hold|changes|changes_requested|pending_review|expiring)$/.test(lower)) {
		return 'warning';
	}
	if (/^(failed|rejected|cancelled|canceled|archived|blocked|error|deleted|suspended|revoked|disabled)$/.test(lower)) {
		return 'danger';
	}
	return 'neutral';
}

function isUniqueForeignKey(table: MetaTable, field: MetaField): boolean {
	if (field.isUnique) return true;
	const uniqueConstraints = table.constraints?.unique ?? [];
	for (const constraint of uniqueConstraints) {
		const names = (constraint?.fields ?? []).map((f) => f?.name).filter(Boolean);
		if (names.length === 1 && names[0] === field.name) return true;
	}
	return false;
}

/** Foreign keys lower to the matching relational picker (`RelationPicker`, `HasOnePicker`, or `HierarchyPicker`). */
function foreignKeyAnnotation(table: MetaTable, field: MetaField): Record<string, unknown> | undefined {
	if (!field.isForeignKey) return undefined;

	const candidates = [
		...(table.constraints?.foreignKey ?? []),
		...(table.foreignKeyConstraints ?? []),
	];

	for (const constraint of candidates) {
		if (!constraint) continue;
		const names = (constraint.fields ?? []).map((entry) => entry?.name);
		const fieldIndex = names.indexOf(field.name);
		if (fieldIndex === -1) continue;

		const referencedTable = constraint.referencedTable ?? constraint.refTable?.name ?? undefined;
		const refAtIndex =
			constraint.referencedFields?.[fieldIndex] ?? constraint.refFields?.[fieldIndex]?.name;
		const referencedField =
			(typeof refAtIndex === 'string' ? refAtIndex : undefined) ??
			constraint.referencedFields?.find((name): name is string => typeof name === 'string') ??
			constraint.refFields?.find((entry) => entry?.name)?.name ??
			undefined;

		const isSelfRef = Boolean(referencedTable && referencedTable === table.name);
		const isOneToOne = !isSelfRef && !isArrayColumn(field) && isUniqueForeignKey(table, field);
		const widget = isSelfRef ? 'HierarchyPicker' : isOneToOne ? 'HasOnePicker' : 'RelationPicker';
		const relationType = isSelfRef ? 'selfReference' : isOneToOne ? 'hasOne' : 'belongsTo';

		return {
			widget,
			props: {
				...(referencedTable ? { targetTable: referencedTable } : {}),
				...(referencedField ? { valueField: referencedField } : {}),
				...(isSelfRef ? { parentField: field.name } : {}),
				...(isArrayColumn(field) ? { multiple: true } : {}),
				relation: {
					type: relationType,
					table: referencedTable,
					...(referencedField ? { field: referencedField } : {}),
					...(isSelfRef ? { parentField: field.name } : {}),
				},
			},
		};
	}

	return {
		widget: 'RelationPicker',
		...(isArrayColumn(field) ? { props: { multiple: true } } : {}),
	};
}

/** A column the database or platform fills in, so a create form should not ask for it. */
export function isSystemField(field: MetaField): boolean {
	if (field.isPrimaryKey) return true;
	if (SYSTEM_COLUMNS.has(field.name)) return true;
	if (INTERNAL_OWNERSHIP_COLUMNS.has(field.name)) {
		return !(field.isNotNull && !field.hasDefault);
	}
	return false;
}

/**
 * True for non-human-editable / internal / derived Postgres columns (`vector`,
 * `halfvec`, `sparsevec`, `tsvector`, `tsquery`, `bytea`, `pg_lsn`, `oid`,
 * `xid`, `cid`, `reg*`, extraction columns, and generated/computed columns)
 * that should be skipped from generated forms by default.
 */
export function isNonEditableField(field: MetaField): boolean {
	if (field.file || fileKindOf(field)) return false;

	if (field.isGenerated || field.isComputed || field.isReadOnly) return true;
	if (EXTRACTION_COLUMN_RE.test(field.name)) return true;

	const encoding = field.type?.encoding?.kind?.toLowerCase();
	if (encoding && NON_EDITABLE_ENCODINGS.has(encoding)) return true;

	const pg = baseType(field.type?.pgType)?.toLowerCase();
	if (pg && (NON_EDITABLE_PG_TYPES.has(pg) || PG_REG_TYPE_RE.test(pg))) return true;

	const gql = unwrap(field.type?.gqlType)?.toLowerCase();
	if (gql && (NON_EDITABLE_GQL_TYPES.has(gql) || PG_REG_TYPE_RE.test(gql))) return true;

	return false;
}

export function selectFields(table: MetaTable, options: MetaOptions = {}): MetaField[] {
	const omitted = new Set(options.omitFields ?? []);
	const overrides = options.fields ?? {};
	const fields = (table.fields ?? []).filter((field): field is MetaField => Boolean(field?.name));

	const kept = fields.filter((field) => {
		const override = overrides[field.name];
		if (omitted.has(field.name) || override?.omit === true) return false;
		if (!options.includeSystemFields && override?.omit !== false && isSystemField(field)) return false;
		if (!options.includeNonEditableFields && override?.omit !== false && isNonEditableField(field)) return false;
		return true;
	});

	const order = options.fieldOrder;
	if (!order?.length) return kept;

	const rank = new Map(order.map((name, index) => [name, index]));
	return [...kept].sort(
		(left, right) => (rank.get(left.name) ?? order.length) - (rank.get(right.name) ?? order.length)
	);
}

const FILE_KINDS = new Set(['image', 'upload', 'attachment']);

function fileKindOf(field: MetaField): string | undefined {
	const explicit = field.file?.kind;
	if (typeof explicit === 'string' && explicit.length > 0) return explicit;
	const pg = baseType(field.type?.pgType);
	if (pg && FILE_KINDS.has(pg)) return pg;
	const gql = unwrap(field.type?.gqlType)?.replace(/^ConstructiveInternalType/, '').toLowerCase();
	if (gql && FILE_KINDS.has(gql)) return gql;
	return undefined;
}

/** File columns: `image` → `ImageUpload`; `upload` / `attachment` → `FileUpload`. */
function fileAnnotation(field: MetaField): { widget: string; props?: Record<string, unknown> } | undefined {
	const kind = fileKindOf(field);
	if (!kind && !field.file) return undefined;

	const multiple = Boolean(field.file?.isMultiple || isArrayColumn(field));
	const fileMeta: Record<string, unknown> = {};
	if (kind) fileMeta.kind = kind;
	if (field.file?.isMultiple != null) fileMeta.isMultiple = field.file.isMultiple;
	else if (multiple) fileMeta.isMultiple = true;
	if (field.file?.filesType) fileMeta.filesType = field.file.filesType;
	if (field.file?.bucketKey) fileMeta.bucketKey = field.file.bucketKey;
	if (field.file?.isPublic != null) fileMeta.isPublic = field.file.isPublic;

	const isSingleImage = kind === 'image' && !multiple;
	const props: Record<string, unknown> = {
		...(kind === 'image' ? { accept: 'image/*' } : {}),
		...(multiple ? { multiple: true } : {}),
		...(isSingleImage ? { valueFormat: 'string' } : {}),
		...(Object.keys(fileMeta).length > 0 ? { file: fileMeta } : {}),
	};

	return {
		widget: isSingleImage ? 'ImageUpload' : 'FileUpload',
		...(Object.keys(props).length > 0 ? { props } : {}),
	};
}

/** Domain & column-name semantic widget inference for non-FK, non-file fields. */
function semanticAnnotation(
	field: MetaField,
	scalar: JSONSchema,
	values: string[] | undefined,
): { scalarPatch?: Partial<JSONSchema>; ui?: { widget?: string; props?: Record<string, unknown> } } {
	const pg = baseType(field.type?.pgType)?.toLowerCase();

	// Status / state enums with <= 6 options → status pills (SegmentedControl with semantic tones).
	if (values && STATUS_NAME_RE.test(field.name) && values.length <= 6) {
		return {
			ui: {
				widget: 'SegmentedControl',
				props: {
					options: values.map((val) => ({
						value: val,
						label: titleize(val),
						tone: statusTone(val),
					})),
				},
			},
		};
	}

	if (values) return {};

	// Scalar string arrays (`text[]`, `varchar[]`, `citext[]`) → TagInput.
	if (isArrayColumn(field) && scalar.type === 'string' && !scalar.format) {
		return { ui: { widget: 'TagInput' } };
	}

	// Currency / money columns → CurrencyInput (scalar mode for numeric columns).
	if (
		pg === 'money' ||
		pg === 'currency' ||
		((scalar.type === 'number' || scalar.type === 'integer') && CURRENCY_NAME_RE.test(field.name))
	) {
		return { ui: { widget: 'CurrencyInput', props: { scalar: true } } };
	}

	// Color domain or column name → ColorPicker.
	if (pg === 'color' || pg === 'hex_color' || (scalar.type === 'string' && COLOR_NAME_RE.test(field.name))) {
		return { ui: { widget: 'ColorPicker' } };
	}

	// Structured JSON key-value columns → KeyValuePairs in object mode (general JSON stays JsonEditor).
	if (scalar.format === 'json' && (pg === 'json' || pg === 'jsonb' || !pg) && KV_JSON_NAME_RE.test(field.name)) {
		return { ui: { widget: 'KeyValuePairs', props: { objectMode: true } } };
	}

	// String domain / name inference when no explicit format is already set.
	if (scalar.type === 'string' && !scalar.format) {
		if (EMAIL_NAME_RE.test(field.name)) {
			return { scalarPatch: { format: 'email', maxLength: 320 } };
		}
		if (PHONE_NAME_RE.test(field.name)) {
			return { scalarPatch: { format: 'phone' } };
		}
		if (URL_NAME_RE.test(field.name)) {
			return { scalarPatch: { format: 'url' } };
		}
		// Plain `text` stays `Input` unless column name indicates long-form text.
		if (pg === 'text' && LONG_TEXT_RE.test(field.name)) {
			return { scalarPatch: { format: 'textarea', maxLength: undefined } };
		}
	}

	return {};
}

/** One column → its JSON Schema property (including `x-ui` presentation). */
export function fieldToSchema(table: MetaTable, field: MetaField, override?: FieldOverride): JSONSchema {
	const values = enumValues(field);
	const file = values ? undefined : fileAnnotation(field);
	const baseScalar: JSONSchema = values
		? { type: 'string', enum: values }
		: file
			? { type: 'string', format: 'data-url' }
			: typeToSchema(field.type);

	const fk = file ? undefined : foreignKeyAnnotation(table, field);
	const semantic = !file && !fk ? semanticAnnotation(field, baseScalar, values) : {};

	const scalar: JSONSchema = { ...baseScalar, ...semantic.scalarPatch };
	if (semantic.scalarPatch && 'maxLength' in semantic.scalarPatch && semantic.scalarPatch.maxLength === undefined) {
		delete scalar.maxLength;
	}

	const inner: JSONSchema = {
		...scalar,
		...(field.description ? { description: field.description } : {}),
	};

	const baseUi = file ?? fk ?? semantic.ui;
	const width = override?.width ?? field.width ?? undefined;
	const mergedProps: Record<string, unknown> = {
		...(baseUi?.props as Record<string, unknown>),
		...(width ? { width } : {}),
		...override?.props,
	};
	const ui = {
		...baseUi,
		// `author_id` picks an author, so the label loses the id suffix.
		...(fk ? { label: titleize(field.name) } : {}),
		...(override?.widget ? { widget: override.widget } : {}),
		...(override?.label ? { label: override.label } : {}),
		...(override?.description ? { description: override.description } : {}),
		...(override?.placeholder ? { placeholder: override.placeholder } : {}),
		...(override?.hidden ? { hidden: true } : {}),
		...(override?.disabled ? { disabled: true } : {}),
		...(override?.order != null ? { order: override.order } : {}),
		...(Object.keys(mergedProps).length > 0 ? { props: mergedProps } : {}),
	};

	const isArray = isArrayColumn(field) || Boolean(field.file?.isMultiple);
	const schema: JSONSchema = isArray ? { type: 'array', items: inner } : inner;
	// A nullable column keeps its widget but accepts an explicit null.
	if (!field.isNotNull) schema.type = [schema.type as JSONSchemaType, 'null'];

	return {
		...schema,
		...(Object.keys(ui).length > 0 ? { 'x-ui': ui } : {}),
	};
}

/**
 * A whole table → one JSON Schema object, ready for
 * `json-schema-to-blocks`. Useful on its own for validating writes.
 */
export function tableToSchema(table: MetaTable, options: MetaOptions = {}): JSONSchema {
	const fields = selectFields(table, options);
	const properties: Record<string, JSONSchema> = {};
	const required: string[] = [];

	for (const field of fields) {
		properties[field.name] = fieldToSchema(table, field, options.fields?.[field.name]);
		// A NOT NULL column without a default is the only column a form must have.
		if (field.isNotNull && !field.hasDefault) required.push(field.name);
	}

	return {
		$id: options.id ?? table.name,
		type: 'object',
		...(options.title ? { title: options.title } : {}),
		...(table.description ? { description: table.description } : {}),
		properties,
		...(required.length > 0 ? { required } : {}),
	};
}
