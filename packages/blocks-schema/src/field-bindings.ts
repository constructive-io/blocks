/**
 * Where a field keeps its value. A field is stored either under one form key
 * (`name`), or, for a component whose value is an object, spread over several
 * (`fieldBindings`, value part → form key):
 *
 *     { r: 'color_r', g: 'color_g', b: 'color_b' }
 *
 * A widget always sees one value. These helpers are the only place that knows
 * the difference.
 */

/** Value part → form key, e.g. `{ accepted: 'tos_accepted', acceptedAt: 'tos_accepted_at' }`. */
export type FieldBindings = Record<string, string>;

export interface FieldBindingProps {
	name?: unknown;
	fieldBindings?: unknown;
}

export function getFieldBindings(props: FieldBindingProps): FieldBindings | undefined {
	const bindings = props.fieldBindings;
	if (bindings === null || typeof bindings !== 'object' || Array.isArray(bindings)) return undefined;
	const entries = Object.entries(bindings).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
	return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** Every form key a field writes, in binding order. `fieldBindings` wins over `name`. */
export function getFieldKeys(props: FieldBindingProps): string[] {
	const bindings = getFieldBindings(props);
	if (bindings) return Object.values(bindings);
	return typeof props.name === 'string' ? [props.name] : [];
}

/** The field's value. A bound value is `undefined` until at least one of its keys is set. */
export function readFieldValue(props: FieldBindingProps, values: Record<string, unknown>): unknown {
	const bindings = getFieldBindings(props);
	if (!bindings) return typeof props.name === 'string' ? values[props.name] : undefined;

	const parts = Object.entries(bindings).map(([part, key]) => [part, values[key]] as const);
	return parts.some(([, value]) => value !== undefined && value !== null) ? Object.fromEntries(parts) : undefined;
}

/**
 * The form keys to write for a new value. A part missing from a bound value is
 * written as `null`, so clearing a component clears every column behind it.
 */
export function writeFieldValue(props: FieldBindingProps, value: unknown): Record<string, unknown> {
	const bindings = getFieldBindings(props);
	if (!bindings) return typeof props.name === 'string' ? { [props.name]: value } : {};

	const parts = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	return Object.fromEntries(Object.entries(bindings).map(([part, key]) => [key, parts[part] ?? null]));
}
