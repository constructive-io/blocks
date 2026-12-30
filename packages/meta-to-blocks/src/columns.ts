import {
	getFieldBindings,
	isUIDocument,
	isWidgetNode,
	walkFieldNodes,
	walkNodes,
	type FieldWidth,
	type FormFieldColumnSpec,
	type FormFieldRegistry,
	type UIDocument,
	type UINode,
} from 'blocks-schema';
import type { MetaField, MetaTable } from './types';

export interface BlocksToMetaTableOptions {
	/** Explicit table name; falls back to the Form node's `name` prop, document `id`, or `'form_entries'`. */
	tableName?: string;
	/** Optional Postgres schema name (e.g. `'public'` or `'app_public'`). */
	schemaName?: string;
	/** Optional table description. */
	description?: string;
	/** Optional bound/imported source table whose existing column types (`citext`, `int4`, etc.) should be preserved. */
	baseTable?: MetaTable | null;
	/** Optional plugin field registry for custom column inference. */
	fieldRegistry?: FormFieldRegistry;
}

function columnType(node: UINode, part: string | undefined, value: unknown): Pick<FormFieldColumnSpec, 'pgType' | 'isArray'> {
	switch (node.type) {
		case 'Checkbox':
		case 'Switch':
		case 'ConsentCheckbox':
			return { pgType: 'boolean' };
		case 'NumberInput':
		case 'QuantityInput':
		case 'SliderInput':
		case 'RatingInput':
		case 'NumberRangeInput':
		case 'RangeSlider':
			return { pgType: part === undefined && (node.type === 'NumberRangeInput' || node.type === 'RangeSlider') ? 'jsonb' : 'numeric' };
		case 'CurrencyInput':
			if (part === 'amount') return { pgType: 'numeric' };
			if (part === undefined) {
				return { pgType: node.props.scalar === true || typeof value === 'number' ? 'numeric' : 'jsonb' };
			}
			break;
		case 'DatePicker':
			return { pgType: 'date' };
		case 'DateRangePicker':
			return { pgType: part === undefined ? 'jsonb' : 'date' };
		case 'DateTimePicker':
			return { pgType: 'timestamptz' };
		case 'TimePicker':
			return { pgType: 'time' };
		case 'TermsOfServiceField':
			if (part === 'accepted') return { pgType: 'boolean' };
			if (part === 'acceptedAt' || (part === undefined && node.props.storage !== 'object')) return { pgType: 'timestamptz' };
			if (part === undefined) return { pgType: 'jsonb' };
			break;
		case 'CheckboxGroup':
		case 'MultiSelect':
		case 'TagInput':
			return { pgType: 'text', isArray: true };
		case 'FileUpload':
			return { pgType: 'text', ...(node.props.multiple === true ? { isArray: true } : {}) };
		case 'ImageUpload':
			return { pgType: node.props.valueFormat === 'string' || typeof value === 'string' ? 'text' : 'jsonb' };
		case 'JsonEditor':
		case 'KeyValuePairs':
		case 'RepeaterGroup':
			return { pgType: 'jsonb' };
		case 'FullNameField':
		case 'AddressField':
		case 'ColorThemePickerField':
			return { pgType: part === undefined ? 'jsonb' : 'text' };
		case 'ColorPicker':
		case 'ColorTokenField':
			if (part !== undefined) return { pgType: 'numeric' };
			break;
	}

	if (typeof value === 'boolean') return { pgType: 'boolean' };
	if (typeof value === 'number') return { pgType: 'numeric' };
	return { pgType: value !== null && typeof value === 'object' ? 'jsonb' : 'text' };
}

/** Infer database columns from form widgets, in document and binding order. */
export function blocksToMetaColumns(input: UIDocument | UINode, fieldRegistry?: FormFieldRegistry): FormFieldColumnSpec[] {
	const root = isUIDocument(input) ? input.page : input;
	const columns: FormFieldColumnSpec[] = [];

	for (const node of walkFieldNodes(root, fieldRegistry)) {
		const plugin = fieldRegistry?.get(node.type);
		if (plugin?.toColumns) {
			columns.push(...plugin.toColumns(node));
			continue;
		}
		if (!isWidgetNode(node)) continue;

		const { name, required, hidden, visibleWhen, optionalParts, defaultValue } = node.props;
		const bindings = getFieldBindings(node.props);
		const entries = bindings ? Object.entries(bindings) : name ? [[undefined, name] as const] : [];
		const conditionallyHidden = hidden === true || visibleWhen !== undefined;

		for (const [part, column] of entries) {
			const value = part === undefined ? defaultValue
				: defaultValue && typeof defaultValue === 'object' && Object.hasOwn(defaultValue, part)
					? (defaultValue as Record<string, unknown>)[part] : undefined;
			columns.push({
				name: column,
				...columnType(node, part, value),
				nullable:
					required !== true ||
					conditionallyHidden ||
					(part !== undefined && optionalParts?.includes(part) === true),
				...(value !== undefined ? { defaultValue: value } : {}),
			});
		}
	}

	return columns;
}

function pgTypeToGqlType(pgType: string): string {
	switch (pgType.trim().toLowerCase()) {
		case 'boolean':
		case 'bool':
			return 'Boolean';
		case 'int':
		case 'int2':
		case 'int4':
		case 'integer':
		case 'smallint':
			return 'Int';
		case 'int8':
		case 'bigint':
			return 'BigInt';
		case 'numeric':
		case 'decimal':
		case 'float':
		case 'float4':
		case 'float8':
		case 'real':
		case 'double precision':
			return 'Float';
		case 'date':
			return 'Date';
		case 'time':
		case 'timetz':
			return 'Time';
		case 'timestamp':
		case 'timestamptz':
			return 'Datetime';
		case 'json':
		case 'jsonb':
			return 'JSON';
		case 'uuid':
			return 'UUID';
		default:
			return 'String';
	}
}

function extractOptionValues(node: UINode): string[] | undefined {
	const raw = node.props.options;
	if (!Array.isArray(raw) || raw.length === 0) return undefined;
	const values: string[] = [];
	for (const entry of raw) {
		if (typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean') {
			values.push(String(entry));
		} else if (entry && typeof entry === 'object' && 'value' in entry) {
			const val = (entry as { value?: unknown }).value;
			if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
				values.push(String(val));
			}
		}
	}
	return values.length > 0 ? values : undefined;
}

function normalizeTableIdentifier(raw: string): string {
	const cleaned = raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
	return cleaned || 'form_entries';
}

function quoteIdent(identifier: string): string {
	return `"${identifier.replace(/"/g, '""')}"`;
}

/**
 * Infer a complete `_meta` `MetaTable` definition from a form `UIDocument` or
 * `UINode` tree (`blocks-to-meta`). Decorative and unbound layout nodes are
 * ignored, duplicate column names are deduplicated (first occurrence wins), and
 * choice options are preserved as `enumValues`.
 */
export function blocksToMetaTable(
	input: UIDocument | UINode,
	options: BlocksToMetaTableOptions = {},
): MetaTable {
	const root = isUIDocument(input) ? input.page : input;
	let formName: string | undefined;
	for (const node of walkNodes(root)) {
		if (node.type === 'Form' && typeof node.props.name === 'string' && node.props.name.trim()) {
			formName = node.props.name.trim();
			break;
		}
	}

	const tableName = normalizeTableIdentifier(
		options.tableName ?? formName ?? (isUIDocument(input) ? input.id : undefined) ?? 'form_entries',
	);

	// Map each column name back to its originating node for description, width, and enum options.
	const sourceByColumn = new Map<string, { node: UINode; isBoundPart: boolean }>();
	for (const node of walkFieldNodes(root, options.fieldRegistry)) {
		const bindings = getFieldBindings(node.props);
		if (bindings) {
			for (const column of Object.values(bindings)) {
				if (column && !sourceByColumn.has(column)) {
					sourceByColumn.set(column, { node, isBoundPart: true });
				}
			}
		} else if (typeof node.props.name === 'string' && node.props.name && !sourceByColumn.has(node.props.name)) {
			sourceByColumn.set(node.props.name, { node, isBoundPart: false });
		}
	}

	const existingByColumn = new Map<string, MetaField>();
	for (const field of options.baseTable?.fields ?? []) {
		if (!field) continue;
		const key = field.columnName ?? field.name;
		if (key && !existingByColumn.has(key)) {
			existingByColumn.set(key, field);
		}
		if (field.name && !existingByColumn.has(field.name)) {
			existingByColumn.set(field.name, field);
		}
	}

	const columns = blocksToMetaColumns(input, options.fieldRegistry);
	const seen = new Set<string>();
	const fields: MetaField[] = [];

	for (const column of columns) {
		if (!column.name || seen.has(column.name)) continue;
		seen.add(column.name);

		const existing = existingByColumn.get(column.name);
		const source = sourceByColumn.get(column.name);
		const node = source?.node;
		const isArray = existing?.type?.isArray ?? Boolean(column.isArray);
		const enumValues =
			!source?.isBoundPart && node && (!isArray || Boolean(existing?.enumValues))
				? extractOptionValues(node)
				: undefined;
		const width =
			!source?.isBoundPart && typeof node?.props.width === 'string'
				? (node.props.width as FieldWidth)
				: existing?.width;
		const description =
			!source?.isBoundPart && typeof node?.props.description === 'string' && node.props.description.trim()
				? node.props.description.trim()
				: existing?.description;

		const existingPg = existing?.type?.pgType?.toLowerCase();
		const isJsonCompatibleExisting =
			existingPg === 'jsonb' ||
			existingPg === 'json' ||
			existingPg === 'geometry' ||
			existingPg === 'geography';
		const keepExistingType =
			Boolean(existing?.type) && !(column.pgType === 'jsonb' && !isJsonCompatibleExisting);

		const hasExplicitOptions = Array.isArray(node?.props.options);
		fields.push({
			name: column.name,
			columnName: column.name,
			type: keepExistingType && existing?.type
				? { ...existing.type }
				: {
						pgType: column.pgType,
						gqlType: pgTypeToGqlType(column.pgType),
						isArray,
					},
			isNotNull: column.nullable === false,
			hasDefault: column.defaultValue !== undefined || Boolean(existing?.hasDefault),
			...(description ? { description } : {}),
			...(width ? { width } : {}),
			...(enumValues
				? { enumValues: { name: `${tableName}_${column.name}`, values: enumValues } }
				: !hasExplicitOptions && existing?.enumValues
					? { enumValues: existing.enumValues }
					: {}),
		});
	}

	const resolvedSchema = options.schemaName ?? options.baseTable?.schemaName ?? undefined;
	return {
		name: tableName,
		...(resolvedSchema ? { schemaName: resolvedSchema } : {}),
		...(options.description ? { description: options.description } : {}),
		fields,
	};
}

/** Generate a readable PostgreSQL `CREATE TABLE` preview from inferred form columns. */
export function metaColumnsToSql(
	tableName: string,
	columns: readonly FormFieldColumnSpec[],
	schemaName?: string,
): string {
	const safeTable = normalizeTableIdentifier(tableName);
	const qualified = schemaName ? `${quoteIdent(schemaName)}.${quoteIdent(safeTable)}` : quoteIdent(safeTable);
	const formColumnNames = new Set(columns.map((c) => c.name).filter(Boolean));
	const seen = new Set<string>();
	const lines: string[] = [];

	if (!formColumnNames.has('id')) {
		seen.add('id');
		lines.push('  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid()');
	}

	for (const column of columns) {
		if (!column.name || seen.has(column.name)) continue;
		seen.add(column.name);
		const sqlType = column.isArray ? `${column.pgType}[]` : column.pgType;
		const pkClause = column.name === 'id' ? ' PRIMARY KEY' : '';
		const nullClause = column.name !== 'id' && column.nullable === false ? ' NOT NULL' : '';
		lines.push(`  ${quoteIdent(column.name)} ${sqlType}${pkClause}${nullClause}`);
	}

	if (!seen.has('created_at')) {
		lines.push('  "created_at" timestamptz NOT NULL DEFAULT now()');
	}

	return `CREATE TABLE ${qualified} (\n${lines.join(',\n')}\n);`;
}
