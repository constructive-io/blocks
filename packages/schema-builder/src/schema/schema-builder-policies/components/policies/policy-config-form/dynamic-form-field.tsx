'use client';

import { useEffect, useMemo, useState } from 'react';
import {
	Combobox,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxPopup,
} from '@constructive-io/ui/combobox';
import { Input } from '@constructive-io/ui/input';
import { Label } from '@constructive-io/ui/label';
import {
	Select,
	SelectContent,
	SelectFieldItem,
	SelectRichItem,
	SelectTrigger,
	SelectValue,
} from '@constructive-io/ui/select';
import { MultiSelect } from '@constructive-io/ui/multi-select';
import { Switch } from '@constructive-io/ui/switch';
import { Info } from 'lucide-react';

import { MEMBERSHIP_TYPES } from '@/blocks/schema/schema-builder-core/lib/constants/membership-types';
import type { PolicyTableData } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/policies/use-database-policies';
import type { CapabilityKind, CapabilityNode } from '../../../lib/gql/hooks/schema-builder/policies/use-capabilities';
import { useCapabilities } from '../../../lib/gql/hooks/schema-builder/policies/use-capabilities';

import { MultiValueFieldEditor } from '../multi-value-field-editor';
import { StringListInput } from './string-list-input';
import type { FormFieldSchema } from '@/blocks/schema/schema-builder-core/components/policies/policy-types';

interface DynamicFormFieldProps {
	field: FormFieldSchema;
	value: unknown;
	onChange: (value: unknown) => void;
	disabled?: boolean;
	/** Available tables for populating table/field dropdowns */
	tables?: PolicyTableData[];
	/** All current form values (for resolving dependent field options) */
	formData?: Record<string, unknown>;
}

const MEMBERSHIP_TYPE_OPTIONS = [
	{ value: '1', label: 'App Member', description: 'Check membership to the application' },
	{ value: '2', label: 'Organization Member', description: 'Check membership to an organization' },
	{ value: '3', label: 'Group Member', description: 'Check membership to a group' },
];

const MEMBERSHIP_LABEL_MAP: Record<string, string> = {
	'1': 'App Member',
	'2': 'Organization Member',
	'3': 'Group Member',
};

const normalizeFieldType = (type: string | null | undefined) => (type ?? '').toLowerCase();
const isUuidType = (type: string | null | undefined) => {
	const t = normalizeFieldType(type);
	return (t === 'uuid' || t === 'uuid!') && !t.includes('[');
};
const isUuidArrayType = (type: string | null | undefined) => {
	const t = normalizeFieldType(type);
	return t === 'uuid[]' || t === 'uuid[]!' || t.startsWith('uuid[');
};

const findTable = (tables: PolicyTableData[], nameOrId: string) =>
	tables.find((t) => t.id === nameOrId) ?? tables.find((t) => t.name === nameOrId);

function getFieldsFromTable(tables: PolicyTableData[], tableName: string) {
	const table = findTable(tables, tableName);
	return (
		table?.fields
			?.slice()
			.sort((a, b) => (a.fieldOrder ?? 0) - (b.fieldOrder ?? 0))
			.map((f) => ({ name: f.name, type: f.type ?? null })) ?? []
	);
}

/**
 * Table select using searchable Combobox
 */
function TableSelectField({
	field,
	value,
	onChange,
	disabled,
	tables,
}: {
	field: FormFieldSchema;
	value: string;
	onChange: (value: unknown) => void;
	disabled?: boolean;
	tables: PolicyTableData[];
}) {
	const tableOptions = useMemo(
		() => tables.filter((t) => t.category === 'APP').map((t) => ({ label: t.name, value: t.id })),
		[tables],
	);

	const storesTableId = field.key.endsWith('_table_id');
	const selectedTable = findTable(tables, value);
	const selectedOption = tableOptions.find((o) => o.value === selectedTable?.id) ?? null;

	return (
		<Combobox
			items={tableOptions}
			value={selectedOption}
			onValueChange={(next) => {
				if (next) {
					const table = tables.find((t) => t.id === next.value);
					if (table) onChange(storesTableId ? table.id : table.name);
				}
			}}
		>
			<ComboboxInput placeholder={field.placeholder ?? 'Search tables...'} showClear={false} />
			<ComboboxPopup>
				<ComboboxEmpty>No tables found</ComboboxEmpty>
				<ComboboxList className='scrollbar-neutral-thin max-h-[180px] overflow-y-auto'>
					{(table: (typeof tableOptions)[number]) => (
						<ComboboxItem key={table.value} value={table}>
							<span className='truncate'>{table.label}</span>
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxPopup>
		</Combobox>
	);
}

/**
 * Determine if a field key expects UUID array type
 */
function expectsUuidArray(key: string) {
	return key === 'owned_table_key';
}

/**
 * Determine if a field key expects UUID type
 */
function expectsUuid(key: string) {
	return key.includes('_key') || key.includes('_ref_key') || key === 'ref_column';
}

/**
 * Field select dropdown, populated from fields of a dependent table
 */
function DependentFieldSelectField({
	field,
	value,
	onChange,
	disabled,
	tables,
	formData,
}: {
	field: FormFieldSchema;
	value: string;
	onChange: (value: unknown) => void;
	disabled?: boolean;
	tables: PolicyTableData[];
	formData: Record<string, unknown>;
}) {
	const dependentTableRef = field.dependsOn ? (formData[field.dependsOn] as string) : '';
	const dependentTableName = dependentTableRef ? (findTable(tables, dependentTableRef)?.name ?? dependentTableRef) : '';

	const isUuidArrayField = expectsUuidArray(field.key);
	const isUuidField = expectsUuid(field.key) && !isUuidArrayField;
	const hasTypeFilter = isUuidField || isUuidArrayField;

	const { fieldOptions, allFieldCount } = useMemo(() => {
		if (!dependentTableRef) return { fieldOptions: [], allFieldCount: 0 };
		const allFields = getFieldsFromTable(tables, dependentTableRef);
		let filtered = allFields;

		if (isUuidArrayField) {
			filtered = allFields.filter((f) => isUuidArrayType(f.type));
		} else if (isUuidField) {
			filtered = allFields.filter((f) => isUuidType(f.type));
		}

		return { fieldOptions: filtered, allFieldCount: allFields.length };
	}, [dependentTableRef, tables, field.key, isUuidArrayField, isUuidField]);

	// A value that is not a column of the chosen table (a stale default) must not stay selected.
	const isStale = Boolean(value) && allFieldCount > 0 && !fieldOptions.some((f) => f.name === value);
	useEffect(() => {
		if (isStale) onChange('');
	}, [isStale, onChange]);

	const isDisabled = disabled || !dependentTableName;
	const placeholder = !dependentTableName ? 'Select table first' : 'Select field';

	const typeLabel = isUuidArrayField ? 'UUID array' : 'UUID';
	const hasHiddenFields = hasTypeFilter && allFieldCount > fieldOptions.length;

	return (
		<Select value={isStale ? '' : value || ''} onValueChange={onChange} disabled={isDisabled}>
			<SelectTrigger>
				<SelectValue placeholder={placeholder} />
			</SelectTrigger>
			<SelectContent className='max-h-48'>
				{!dependentTableName ? (
					<div className='text-muted-foreground py-4 text-center text-xs'>Select a table first</div>
				) : fieldOptions.length === 0 ? (
					<div className='text-muted-foreground py-4 text-center text-xs'>
						{hasTypeFilter ? `No ${typeLabel} fields on "${dependentTableName}"` : 'No fields available'}
					</div>
				) : (
					<>
						{fieldOptions.map((f) => (
							<SelectFieldItem key={f.name} value={f.name} name={f.name} type={f.type ?? undefined} />
						))}
						{hasHiddenFields && (
							<div className='text-muted-foreground flex items-center gap-1.5 border-t px-2 py-1.5 text-xs'>
								<Info className='h-3 w-3 shrink-0' />
								<span>Non-{typeLabel} fields are hidden</span>
							</div>
						)}
					</>
				)}
			</SelectContent>
		</Select>
	);
}

/** Whether two bitstrings of possibly different widths share a set bit. */
function bitsIntersect(a: string, b: string) {
	for (let i = 1; i <= Math.min(a.length, b.length); i += 1) {
		if (a[a.length - i] === '1' && b[b.length - i] === '1') return true;
	}
	return false;
}

/**
 * The names a mask requires, per the catalog it was compiled against.
 *
 * A saved policy stores only the compiled mask, so reopening one has to decode
 * it: each catalog row owns one bit, and a name is required when its bit is set.
 * Nothing is persisted twice — the mask stays the single source of truth.
 */
export function decodeMask(mask: string, capabilities: CapabilityNode[], kind: CapabilityKind) {
	return capabilities
		.filter((capability) => capability.name && capability.kind === kind && capability.bitstr)
		.filter((capability) => bitsIntersect(mask, capability.bitstr as string))
		.map((capability) => capability.name);
}

/**
 * Multi-select over the capability catalog, populated from useCapabilities.
 *
 * The platform merges every selected name into a single bitmask, so both the
 * `capabilities` and `levels` parameters are string arrays. `kind` splits the one
 * catalog into the two: trust-ladder levels are not operator-grantable
 * capabilities, so gating a policy on one from the capability picker is never
 * what an operator means.
 */
function CapabilitySelectField({
	field,
	value,
	onChange,
	disabled,
	formData,
	kind,
}: {
	field: FormFieldSchema;
	value: string[] | undefined;
	onChange: (value: unknown) => void;
	disabled?: boolean;
	formData?: Record<string, unknown>;
	kind: CapabilityKind;
}) {
	const { data: capabilities, isLoading } = useCapabilities();
	const membershipType = formData?.membership_type as number | null | undefined;
	const isAppLevel = membershipType === MEMBERSHIP_TYPES.APP;
	const capabilitiesList = isAppLevel ? capabilities?.appCapabilities || [] : capabilities?.membershipCapabilities || [];

	const options = useMemo(
		() =>
			capabilitiesList
				.filter((capability) => capability.name && capability.kind === kind)
				.map((capability) => ({
					value: capability.name,
					label: capability.name,
					description: capability.description,
				})),
		[capabilitiesList, kind],
	);

	// An unedited policy carries no names, only the mask the parser compiled.
	// Once the operator has touched the picker their selection wins, so clearing
	// it does not snap back to the mask it was opened with.
	const [isTouched, setIsTouched] = useState(false);
	const selected = useMemo(() => {
		if (value) return value;
		const mask = formData?.mask;
		if (isTouched || typeof mask !== 'string') return [];
		return decodeMask(mask, capabilitiesList, kind);
	}, [value, formData?.mask, isTouched, capabilitiesList, kind]);

	const noun = kind === 'level' ? 'levels' : 'capabilities';
	const scope = isAppLevel ? 'app' : 'membership';

	return (
		<MultiSelect
			options={options}
			defaultValue={selected}
			onValueChange={(next) => {
				setIsTouched(true);
				// An empty list is a real value: the parser folds it to the zero
				// mask, so clearing the picker clears the stored requirement.
				onChange(next);
			}}
			disabled={disabled}
			placeholder={isLoading ? 'Loading...' : `Select ${scope} ${noun}`}
			emptyIndicator={`No ${scope} ${noun} defined`}
		/>
	);
}

/**
 * Renders a form field based on its type.
 * When tables data is available, uses proper dropdowns for table/field selection.
 */
export function DynamicFormField({ field, value, onChange, disabled, tables, formData }: DynamicFormFieldProps) {
	const hasTables = tables && tables.length > 0;

	const renderField = () => {
		switch (field.type) {
			case 'table-select':
				if (hasTables) {
					return (
						<TableSelectField
							field={field}
							value={(value as string) ?? ''}
							onChange={onChange}
							disabled={disabled}
							tables={tables}
						/>
					);
				}
				return (
					<Input
						type='text'
						value={(value as string) ?? ''}
						onChange={(e) => onChange(e.target.value)}
						placeholder={field.placeholder}
						disabled={disabled}
					/>
				);

			case 'field-select':
				if (field.dependsOn && hasTables && formData) {
					return (
						<DependentFieldSelectField
							field={field}
							value={(value as string) ?? ''}
							onChange={onChange}
							disabled={disabled}
							tables={tables}
							formData={formData}
						/>
					);
				}
				return (
					<Input
						type='text'
						value={(value as string) ?? ''}
						onChange={(e) => onChange(e.target.value)}
						placeholder={field.placeholder}
						disabled={disabled}
					/>
				);

			case 'field-multi-select':
				return (
					<MultiValueFieldEditor
						value={value}
						onChange={onChange}
						disabled={disabled}
						emptyText='No fields added yet'
						addButtonText='Add field'
						typeBadge={field.pgType}
					/>
				);

			case 'string-list':
				return (
					<StringListInput value={value} onChange={onChange} placeholder={field.placeholder} disabled={disabled} />
				);

			case 'membership-type-select':
				return (
					<Select
						value={value !== null && value !== undefined ? String(value) : ''}
						onValueChange={(v) => onChange(parseInt(v, 10))}
						disabled={disabled}
					>
						<SelectTrigger>
							<SelectValue placeholder='Select scope'>
								{value !== null && value !== undefined
									? (MEMBERSHIP_LABEL_MAP[String(value)] ?? String(value))
									: undefined}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{(field.options ?? MEMBERSHIP_TYPE_OPTIONS).map((opt) => (
								<SelectRichItem key={opt.value} value={opt.value} label={opt.label} description={opt.description} />
							))}
						</SelectContent>
					</Select>
				);

			case 'capability-select':
			case 'level-select':
				return (
					<CapabilitySelectField
						field={field}
						value={(value as string[]) ?? undefined}
						onChange={onChange}
						disabled={disabled}
						formData={formData}
						kind={field.type === 'level-select' ? 'level' : 'permission'}
					/>
				);

			case 'boolean':
				return null; // Rendered inline in the wrapper below

			case 'number':
				return (
					<Input
						type='number'
						value={value !== null && value !== undefined ? String(value) : ''}
						onChange={(e) => onChange(e.target.value ? parseInt(e.target.value, 10) : null)}
						placeholder={field.placeholder}
						disabled={disabled}
					/>
				);

			case 'text':
			default:
				if (field.options) {
					const selectedLabel = field.options.find((o) => o.value === value)?.label;
					return (
						<Select value={(value as string) ?? ''} onValueChange={onChange} disabled={disabled}>
							<SelectTrigger>
								<SelectValue placeholder={field.placeholder ?? 'Select...'}>{selectedLabel}</SelectValue>
							</SelectTrigger>
							<SelectContent>
								{field.options.map((opt) => (
									<SelectRichItem key={opt.value} value={opt.value} label={opt.label} description={opt.description} />
								))}
							</SelectContent>
						</Select>
					);
				}
				return (
					<Input
						type='text'
						value={(value as string) ?? ''}
						onChange={(e) => onChange(e.target.value)}
						placeholder={field.placeholder}
						disabled={disabled}
					/>
				);
		}
	};

	// Boolean fields get a special inline layout
	if (field.type === 'boolean') {
		return (
			<div className='flex items-center justify-between rounded-lg border px-4 py-3 pt-2.5'>
				<div className='space-y-0.5'>
					<Label className='inline-flex items-center text-sm font-medium'>
						{field.label}
						{!field.required && <span className='text-muted-foreground ml-1 text-xs font-normal'>(optional)</span>}
					</Label>
					{field.description && <p className='text-muted-foreground text-xs'>{field.description}</p>}
				</div>
				<Switch checked={value === true || value === 'true'} onCheckedChange={(v) => onChange(v)} disabled={disabled} />
			</div>
		);
	}

	return (
		<div className='space-y-1.5'>
			<Label className='inline-flex items-center'>
				{field.label}
				{!field.required && <span className='text-muted-foreground ml-1 text-xs font-normal'>(optional)</span>}
			</Label>
			{field.description && <p className='text-muted-foreground text-xs mb-2'>{field.description}</p>}
			{renderField()}
		</div>
	);
}
