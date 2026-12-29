'use client';

/**
 * Searchable relational, polymorphic reference, avatar/people, media-option,
 * and autocomplete widget blocks for `blocks-schema` documents.
 */

import {
	AutocompleteField,
	AvatarPickerField,
	MediaOptionPickerField,
	PolymorphicRefField,
	RelationPickerField,
	type PickerSearchHandler,
	type PolymorphicRefValue,
	type PolymorphicTarget,
} from '@constructive-io/ui';
import { type BlockProps, useRenderer } from 'blocks-renderer';

import { FieldShell, readOptionList, readOptions, textValue, useNodeField } from './field';

function stringArrayValue(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	return value.map((item) => String(item ?? '')).filter((item) => item.length > 0);
}

function readRecords(value: unknown): Record<string, unknown>[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object');
}

function readSearchHandler(value: unknown): PickerSearchHandler | undefined {
	return typeof value === 'function' ? (value as PickerSearchHandler) : undefined;
}

function readPolymorphicValue(value: unknown): PolymorphicRefValue | null {
	if (!value || typeof value !== 'object') return null;
	const candidate = value as Record<string, unknown>;
	if (typeof candidate.table === 'string' && candidate.table.length > 0 && typeof candidate.id === 'string' && candidate.id.length > 0) {
		return { table: candidate.table, id: candidate.id };
	}
	return null;
}

function readPolymorphicTargets(rawTargets: unknown): PolymorphicTarget[] {
	if (!Array.isArray(rawTargets)) return [];
	const targets: PolymorphicTarget[] = [];
	for (const entry of rawTargets) {
		if (!entry || typeof entry !== 'object') continue;
		const item = entry as Record<string, unknown>;
		if (typeof item.table !== 'string' || item.table.length === 0) continue;
		targets.push({
			table: item.table,
			...(typeof item.label === 'string' ? { label: item.label } : {}),
			...(typeof item.valueField === 'string' ? { valueField: item.valueField } : {}),
			...(typeof item.labelField === 'string' ? { labelField: item.labelField } : {}),
			...(typeof item.subtitleField === 'string' ? { subtitleField: item.subtitleField } : {}),
			...(typeof item.avatarField === 'string' ? { avatarField: item.avatarField } : {}),
			...(typeof item.imageField === 'string' ? { imageField: item.imageField } : {}),
			...(Array.isArray(item.options) ? { options: readOptionList(item.options) } : {}),
			...(Array.isArray(item.records) ? { records: readRecords(item.records) } : {}),
			...(typeof item.onSearch === 'function' ? { onSearch: item.onSearch as PickerSearchHandler } : {}),
		});
	}
	return targets;
}

export function RelationPickerBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const options = readOptions(props);
	const records = readRecords(props.records);
	const multiple = Boolean(props.multiple);
	const relation = props.relation && typeof props.relation === 'object' ? (props.relation as Record<string, unknown>) : undefined;

	const targetTable =
		typeof props.targetTable === 'string'
			? props.targetTable
			: typeof relation?.table === 'string'
				? relation.table
				: undefined;
	const valueField =
		typeof props.valueField === 'string'
			? props.valueField
			: typeof relation?.valueField === 'string'
				? relation.valueField
				: typeof relation?.field === 'string'
					? relation.field
					: undefined;
	const labelField =
		typeof props.labelField === 'string'
			? props.labelField
			: typeof relation?.labelField === 'string'
				? relation.labelField
				: undefined;
	const subtitleField =
		typeof props.subtitleField === 'string'
			? props.subtitleField
			: typeof relation?.subtitleField === 'string'
				? relation.subtitleField
				: undefined;
	const avatarField =
		typeof props.avatarField === 'string'
			? props.avatarField
			: typeof relation?.avatarField === 'string'
				? relation.avatarField
				: undefined;
	const imageField =
		typeof props.imageField === 'string'
			? props.imageField
			: typeof relation?.imageField === 'string'
				? relation.imageField
				: undefined;

	const openAction = node.actions?.open;
	const createAction = node.actions?.create;
	const allowCreate = Boolean(props.allowCreate || createAction);
	const maxVisible = typeof props.maxVisible === 'number' ? props.maxVisible : undefined;
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RelationPickerField
				id={field.id}
				multiple={multiple}
				value={multiple ? stringArrayValue(field.value) : textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				targetTable={targetTable}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onOpenRecord={
					openAction
						? () => {
								onAction?.(openAction, 'open');
							}
						: undefined
				}
				allowCreate={allowCreate}
				createLabel={typeof props.createLabel === 'string' ? props.createLabel : undefined}
				onCreateNew={
					createAction
						? () => {
								onAction?.(createAction, 'create');
							}
						: undefined
				}
				clearable={clearable}
				maxVisible={maxVisible}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string' ? { searchPlaceholder: props.searchPlaceholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}

export function PolymorphicRefBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const targets = readPolymorphicTargets(props.targets);
	const openAction = node.actions?.open;
	const createAction = node.actions?.create;
	const allowCreate = Boolean(props.allowCreate || createAction);
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<PolymorphicRefField
				id={field.id}
				value={readPolymorphicValue(field.value)}
				onChange={(next) => field.setValue(next)}
				targets={targets}
				onOpenRecord={
					openAction
						? () => {
								onAction?.(openAction, 'open');
							}
						: undefined
				}
				allowCreate={allowCreate}
				onCreateNew={
					createAction
						? () => {
								onAction?.(createAction, 'create');
							}
						: undefined
				}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string' ? { searchPlaceholder: props.searchPlaceholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}

export function AvatarPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);
	const multiple = Boolean(props.multiple);
	const maxVisible = typeof props.maxVisible === 'number' ? props.maxVisible : 4;
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AvatarPickerField
				id={field.id}
				multiple={multiple}
				value={multiple ? stringArrayValue(field.value) : textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				onSearch={readSearchHandler(props.onSearch)}
				maxVisible={maxVisible}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string' ? { searchPlaceholder: props.searchPlaceholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}

export const PeoplePickerBlock = AvatarPickerBlock;

export function MediaOptionPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);
	const multiple = Boolean(props.multiple);
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<MediaOptionPickerField
				id={field.id}
				multiple={multiple}
				value={multiple ? stringArrayValue(field.value) : textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				onSearch={readSearchHandler(props.onSearch)}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.searchPlaceholder === 'string' ? { searchPlaceholder: props.searchPlaceholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}

export function AutocompleteBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const options = readOptions(props);
	const createAction = node.actions?.create;
	const creatable = Boolean(props.creatable || props.allowCreate || createAction);
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AutocompleteField
				id={field.id}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				onSearch={readSearchHandler(props.onSearch)}
				creatable={creatable}
				createLabel={typeof props.createLabel === 'string' ? props.createLabel : undefined}
				onCreateOption={
					createAction
						? () => {
								onAction?.(createAction, 'create');
							}
						: undefined
				}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				{...(field.placeholder ? { placeholder: field.placeholder } : {})}
				{...(typeof props.emptyMessage === 'string' ? { emptyMessage: props.emptyMessage } : {})}
			/>
		</FieldShell>
	);
}
