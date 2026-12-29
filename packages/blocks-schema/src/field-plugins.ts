import type { FieldWidth, UINode, UINodeProps } from './node';

export type FormFieldCategory = 'field' | 'layout' | 'decorative';

export interface FormFieldColumnMeta {
	columnName?: string;
	pgType?: string | null;
	udtName?: string | null;
	gqlType?: string | null;
	subtype?: string | null;
	isArray?: boolean;
	nullable?: boolean;
	nodeType?: string | null;
	format?: string | null;
	jsonSchema?: Record<string, unknown>;
}

export interface FormFieldColumnSpec {
	name: string;
	pgType: string;
	nullable?: boolean;
	isArray?: boolean;
	defaultValue?: unknown;
	meta?: Record<string, unknown>;
}

export type FormFieldMatchResult = boolean | { matched: boolean; priority?: number; props?: Partial<UINodeProps> };

export interface FormFieldValidationContext {
	values: Record<string, unknown>;
	scope?: Record<string, unknown>;
	node: UINode;
	required: boolean;
}

export interface FormFieldDefinition<TConfig = Record<string, unknown>, TValue = unknown> {
	type: string;
	category?: FormFieldCategory;
	parseConfig?: (props: UINodeProps) => TConfig;
	defaultProps?: () => Partial<UINodeProps>;
	defaultValue?: () => TValue;
	validate?: (value: TValue, props: UINodeProps, ctx: FormFieldValidationContext) => string | null;
	supportedColumnTypes?: string[];
	match?: (meta: FormFieldColumnMeta) => FormFieldMatchResult;
	toColumns?: (node: UINode) => FormFieldColumnSpec[];
	defaultWidth?: FieldWidth;
}

type AnyFormField = FormFieldDefinition<any, any>;

export interface FormFieldPlugin {
	name: string;
	fields: AnyFormField[];
}

export function defineFormField<TConfig = Record<string, unknown>, TValue = unknown>(
	def: FormFieldDefinition<TConfig, TValue>,
): FormFieldDefinition<TConfig, TValue> {
	return def;
}

export interface FormFieldRegistry {
	get(type: string): AnyFormField | undefined;
	has(type: string): boolean;
	isFieldType(type: string): boolean;
	list(): AnyFormField[];
	listByCategory(category: FormFieldCategory): AnyFormField[];
	compatibleWithColumn(meta: FormFieldColumnMeta): AnyFormField[];
	matchColumn(meta: FormFieldColumnMeta): { definition: AnyFormField; props?: Partial<UINodeProps> } | undefined;
	validate(node: UINode, value: unknown, ctx: FormFieldValidationContext): string | null | undefined;
}

function categoryOf(definition: AnyFormField): FormFieldCategory {
	return definition.category ?? 'field';
}

function columnMatch(definition: AnyFormField, meta: FormFieldColumnMeta) {
	const match = definition.match?.(meta);
	return typeof match === 'boolean' ? { matched: match } : match;
}

function columnType(type: string) {
	const normalized = type.trim().toLowerCase().replace(/^.*\./, '').replace(/\([^)]*\)/, '');
	const isArray = /^_|\[|array!?$/.test(normalized);
	const base = normalized.replace(/^_/, '').replace(/[\[\]!]/g, '').replace(/array$/, '').trim();
	return { base, isArray };
}

export function createFormFieldRegistry(input: Array<AnyFormField | FormFieldPlugin> = []): FormFieldRegistry {
	const byType = new Map<string, AnyFormField>();
	for (const entry of input) {
		for (const definition of 'fields' in entry ? entry.fields : [entry]) {
			byType.delete(definition.type);
			byType.set(definition.type, definition);
		}
	}
	const definitions = [...byType.values()];
	const matchers = definitions.filter((definition) => definition.match).reverse();

	return {
		get: (type) => byType.get(type),
		has: (type) => byType.has(type),
		isFieldType(type) {
			const definition = byType.get(type);
			return definition !== undefined && categoryOf(definition) === 'field';
		},
		list: () => [...definitions],
		listByCategory: (category) => definitions.filter((definition) => categoryOf(definition) === category),
		compatibleWithColumn(meta) {
			const types = [meta.pgType, meta.udtName, meta.gqlType, meta.subtype, meta.nodeType]
				.filter((type): type is string => typeof type === 'string')
				.map(columnType);
			const isArray = meta.isArray ?? (meta.jsonSchema?.type === 'array' || types.some((type) => type.isArray));
			return definitions.filter((definition) => categoryOf(definition) === 'field' && (
				definition.supportedColumnTypes?.some((type) => {
					if (type.trim().toLowerCase() === 'array') return isArray;
					const supported = columnType(type);
					return supported.isArray === isArray && !!supported.base && types.some(({ base }) => base === supported.base);
				}) ||
				columnMatch(definition, meta)?.matched
			));
		},
		matchColumn(meta) {
			let best: ReturnType<FormFieldRegistry['matchColumn']>;
			let priority = -Infinity;
			for (const definition of matchers) {
				if (categoryOf(definition) !== 'field') continue;
				const match = columnMatch(definition, meta);
				if (!match?.matched) continue;
				const rank = match.priority ?? 0;
				if (Number.isNaN(rank) || (best && rank <= priority)) continue;
				priority = rank;
				best = match.props === undefined ? { definition } : { definition, props: match.props };
			}
			return best;
		},
		validate(node, value, ctx) {
			return byType.get(node.type)?.validate?.(value, node.props, ctx);
		},
	};
}

export function mergeFormFieldRegistries(...registries: Array<FormFieldRegistry | undefined>): FormFieldRegistry {
	return createFormFieldRegistry(registries.flatMap((registry) => registry?.list() ?? []));
}
