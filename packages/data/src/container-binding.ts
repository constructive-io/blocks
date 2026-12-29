import type { ColumnModel, ColumnOption, ColumnSemantic, ColumnValueKind, TableModel } from './table-model';

export interface FieldBindingSpec {
	name?: string;
	preferredNames?: readonly string[];
	semantic?: ColumnSemantic;
	valueKind?: ColumnValueKind;
	required?: boolean;
	fallback?: unknown;
	/** Convert a presentational value to a row value before building a mutation. */
	parse?: (value: unknown) => unknown;
	/** Convert a value read from a row to a presentational value. */
	format?: (value: unknown) => unknown;
}

type BindingRow = Readonly<Record<string, unknown>>;
type ProjectedFields<TSlots extends string> = Record<TSlots, unknown>;

export interface ResolvedFieldBinding {
	column: ColumnModel;
	/** GraphQL row field name, not the physical SQL column name. */
	columnName: string;
	label: string;
	valueKind: ColumnValueKind;
	semantic: ColumnSemantic | null;
	/** Whether the presentational slot requires a binding. */
	required: boolean;
	readOnly: boolean;
	options: readonly ColumnOption[] | null;
	read(row: BindingRow): unknown;
	/** Returns field values for a mutation builder, or undefined for a read-only field. */
	write(value: unknown): Record<string, unknown> | undefined;
}

export interface ContainerBindingContext<TSlots extends string, TExtra> {
	table: TableModel;
	row: BindingRow;
	fields: ProjectedFields<TSlots>;
	bindings: Record<TSlots, ResolvedFieldBinding | null>;
	extra: TExtra | undefined;
}

export interface ContainerBindingSpec<TSlots extends string, TProps = ProjectedFields<TSlots>, TExtra = unknown> {
	fields: Record<TSlots, FieldBindingSpec>;
	toPresentationProps?: (context: ContainerBindingContext<TSlots, TExtra>) => TProps;
}

type MappedContainerBindingSpec<TSlots extends string, TProps, TExtra> =
	ContainerBindingSpec<TSlots, TProps, TExtra> & {
		toPresentationProps: (context: ContainerBindingContext<TSlots, TExtra>) => TProps;
	};

export function defineContainerBinding<TSlots extends string, TProps, TExtra = unknown>(
	spec: MappedContainerBindingSpec<TSlots, TProps, TExtra>,
): MappedContainerBindingSpec<TSlots, TProps, TExtra>;
export function defineContainerBinding<TSlots extends string, TProps = ProjectedFields<TSlots>, TExtra = unknown>(
	spec: ContainerBindingSpec<TSlots, TProps, TExtra>,
): ContainerBindingSpec<TSlots, TProps, TExtra>;
export function defineContainerBinding<TSlots extends string, TProps = ProjectedFields<TSlots>, TExtra = unknown>(
	spec: ContainerBindingSpec<TSlots, TProps, TExtra>,
): ContainerBindingSpec<TSlots, TProps, TExtra> {
	return spec;
}

function resolveColumn(columns: readonly ColumnModel[], slot: string, spec: FieldBindingSpec, override?: string) {
	const named = (name: string) =>
		columns.find((column) => column.name === name) ?? columns.find((column) => column.columnName === name);
	if (override !== undefined) return named(override);
	for (const name of [...(spec.name === undefined ? [] : [spec.name]), ...(spec.preferredNames ?? []), slot]) {
		const column = named(name);
		if (column) return column;
	}
	return (spec.semantic ? columns.find((column) => column.value.semantic === spec.semantic) : undefined)
		?? (spec.valueKind ? columns.find((column) => column.value.kind === spec.valueKind) : undefined);
}

function bindField(column: ColumnModel, spec: FieldBindingSpec): ResolvedFieldBinding {
	const readOnly = !column.write.create && !column.write.update;
	const words = (column.columnName ?? column.name).replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_+/g, ' ');
	return {
		column,
		columnName: column.name,
		label: words.charAt(0).toUpperCase() + words.slice(1),
		valueKind: column.value.kind,
		semantic: column.value.semantic,
		required: spec.required ?? false,
		readOnly,
		options: column.value.options,
		read: (row) => {
			const value = Object.hasOwn(row, column.name) ? row[column.name] : undefined;
			return value === undefined ? spec.fallback : spec.format ? spec.format(value) : value;
		},
		write: (value) => readOnly ? undefined : { [column.name]: spec.parse ? spec.parse(value) : value },
	};
}

export interface ResolvedContainerBinding<TSlots extends string, TProps = ProjectedFields<TSlots>, TExtra = unknown> {
	fields: Record<TSlots, ResolvedFieldBinding | null>;
	missingRequired: readonly TSlots[];
	projectRow(row: BindingRow): ProjectedFields<TSlots>;
	toPresentationProps(row: BindingRow, extra?: TExtra): TProps;
}

export function bindContainerToMeta<TSlots extends string, TProps, TExtra = unknown>(
	table: TableModel,
	spec: MappedContainerBindingSpec<TSlots, TProps, TExtra>,
	overrides?: Partial<Record<TSlots, string>>,
): ResolvedContainerBinding<TSlots, TProps, TExtra>;
export function bindContainerToMeta<TSlots extends string, TProps = ProjectedFields<TSlots>, TExtra = unknown>(
	table: TableModel,
	spec: ContainerBindingSpec<TSlots, TProps, TExtra>,
	overrides?: Partial<Record<TSlots, string>>,
): ResolvedContainerBinding<TSlots, TProps | ProjectedFields<TSlots>, TExtra>;
export function bindContainerToMeta<TSlots extends string, TProps, TExtra>(
	table: TableModel,
	spec: ContainerBindingSpec<TSlots, TProps, TExtra>,
	overrides: Partial<Record<TSlots, string>> = {},
): ResolvedContainerBinding<TSlots, TProps | ProjectedFields<TSlots>, TExtra> {
	const slots = Object.keys(spec.fields) as TSlots[];
	const readable = table.columns.filter((column) => column.readable);
	const fields = Object.fromEntries(slots.map((slot) => {
		const field = spec.fields[slot];
		const column = resolveColumn(readable, slot, field, Object.hasOwn(overrides, slot) ? overrides[slot] : undefined);
		return [slot, column ? bindField(column, field) : null];
	})) as Record<TSlots, ResolvedFieldBinding | null>;
	const missingRequired = slots.filter((slot) => spec.fields[slot].required && fields[slot] === null);
	const projectRow = (row: BindingRow): ProjectedFields<TSlots> =>
		Object.fromEntries(slots.map((slot) => {
			const binding = fields[slot];
			return [slot, binding ? binding.read(row) : spec.fields[slot].fallback];
		})) as ProjectedFields<TSlots>;

	return {
		fields,
		missingRequired,
		projectRow,
		toPresentationProps(row: BindingRow, extra?: TExtra): TProps | ProjectedFields<TSlots> {
			const projected = projectRow(row);
			return spec.toPresentationProps
				? spec.toPresentationProps({ table, row, fields: projected, bindings: fields, extra })
				: projected;
		},
	};
}
