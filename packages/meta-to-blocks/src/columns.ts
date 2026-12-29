import {
	getFieldBindings,
	isUIDocument,
	isWidgetNode,
	walkFieldNodes,
	type FormFieldColumnSpec,
	type FormFieldRegistry,
	type UIDocument,
	type UINode,
} from 'blocks-schema';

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

		const { name, required, optionalParts, defaultValue } = node.props;
		const bindings = getFieldBindings(node.props);
		const entries = bindings ? Object.entries(bindings) : name ? [[undefined, name] as const] : [];

		for (const [part, column] of entries) {
			const value = part === undefined ? defaultValue
				: defaultValue && typeof defaultValue === 'object' && Object.hasOwn(defaultValue, part)
					? (defaultValue as Record<string, unknown>)[part] : undefined;
			columns.push({
				name: column,
				...columnType(node, part, value),
				nullable: required !== true || (part !== undefined && optionalParts?.includes(part) === true),
				...(value !== undefined ? { defaultValue: value } : {}),
			});
		}
	}

	return columns;
}
