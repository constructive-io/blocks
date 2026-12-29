'use client';

/**
 * Searchable relational, polymorphic reference, avatar/people, media-option,
 * and autocomplete widget blocks for `blocks-schema` documents.
 */

import {
	AutocompleteField,
	HasManyPickerField,
	HasOnePickerField,
	HierarchyPickerField,
	ManyToManyPickerField,
	MediaOptionPickerField,
	PolymorphicRefField,
	RelationPickerField,
	SpatialRelationPickerField,
	type HierarchyOption,
	type JunctionFieldDef,
	type ManyToManyLinkItem,
	type PickerFetchPageHandler,
	type PickerSearchHandler,
	type PolymorphicRefValue,
	type PolymorphicTarget,
	type RelationQueryParams,
	type SpatialOperator,
	type SpatialRelationValue,
} from '@constructive-io/ui';
import { type BlockProps, useRenderer } from 'blocks-renderer';

import { FieldShell, readOptionList, readOptions, textValue, useNodeField } from './field';
import {
	UserPicker,
	type UserAvatarUrlResolver,
	type UserDirectoryFetchHandler,
	type UserDirectoryResolveByIdsHandler,
	type UserDirectorySearchHandler,
} from './user-directory';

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

function readFetchPageHandler(value: unknown): PickerFetchPageHandler | undefined {
	return typeof value === 'function' ? (value as PickerFetchPageHandler) : undefined;
}

function readQueryParams(props: Record<string, unknown>, relation?: Record<string, unknown>): RelationQueryParams | undefined {
	const raw =
		(props.queryParams && typeof props.queryParams === 'object' ? props.queryParams : undefined) ??
		(relation?.queryParams && typeof relation.queryParams === 'object' ? relation.queryParams : undefined);
	if (!raw) return undefined;
	const obj = raw as Record<string, unknown>;
	return {
		...(Array.isArray(obj.selectFields) ? { selectFields: obj.selectFields.map(String) } : {}),
		...(typeof obj.first === 'number' ? { first: obj.first } : {}),
		...(typeof obj.subselectionCount === 'number' ? { subselectionCount: obj.subselectionCount } : {}),
		...(typeof obj.orderBy === 'string' || Array.isArray(obj.orderBy)
			? { orderBy: Array.isArray(obj.orderBy) ? obj.orderBy.map(String) : obj.orderBy }
			: {}),
		...(obj.filter && typeof obj.filter === 'object' ? { filter: obj.filter as Record<string, unknown> } : {}),
	};
}

function readStringArray(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const list = value.map((item) => String(item ?? '')).filter((item) => item.length > 0);
	return list.length > 0 ? list : undefined;
}

function readJunctionFields(value: unknown): JunctionFieldDef[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const defs: JunctionFieldDef[] = [];
	for (const entry of value) {
		if (!entry || typeof entry !== 'object') continue;
		const item = entry as Record<string, unknown>;
		if (typeof item.name !== 'string' || item.name.length === 0) continue;
		defs.push({
			name: item.name,
			...(typeof item.label === 'string' ? { label: item.label } : {}),
			...(item.type === 'text' || item.type === 'number' || item.type === 'select' || item.type === 'boolean'
				? { type: item.type }
				: {}),
			...(Array.isArray(item.options) ? { options: item.options.map(String) } : {}),
			...(typeof item.placeholder === 'string' ? { placeholder: item.placeholder } : {}),
		});
	}
	return defs.length > 0 ? defs : undefined;
}

function readSpatialValue(value: unknown): SpatialRelationValue | null {
	if (!value || typeof value !== 'object') return null;
	const candidate = value as Record<string, unknown>;
	if (typeof candidate.targetId === 'string' && candidate.targetId.length > 0 && typeof candidate.operator === 'string') {
		return {
			targetId: candidate.targetId,
			operator: candidate.operator as SpatialOperator,
			...(typeof candidate.distance === 'number' ? { distance: candidate.distance } : {}),
			...(candidate.unit === 'm' || candidate.unit === 'km' || candidate.unit === 'mi' ? { unit: candidate.unit } : {}),
		};
	}
	return null;
}

function resolveRelationMapping(props: Record<string, unknown>) {
	const relation = props.relation && typeof props.relation === 'object' ? (props.relation as Record<string, unknown>) : undefined;
	return {
		relation,
		targetTable:
			typeof props.targetTable === 'string'
				? props.targetTable
				: typeof relation?.table === 'string'
					? relation.table
					: undefined,
		valueField:
			typeof props.valueField === 'string'
				? props.valueField
				: typeof relation?.valueField === 'string'
					? relation.valueField
					: typeof relation?.field === 'string'
						? relation.field
						: undefined,
		labelField:
			typeof props.labelField === 'string'
				? props.labelField
				: typeof relation?.labelField === 'string'
					? relation.labelField
					: undefined,
		subtitleField:
			typeof props.subtitleField === 'string'
				? props.subtitleField
				: typeof relation?.subtitleField === 'string'
					? relation.subtitleField
					: undefined,
		avatarField:
			typeof props.avatarField === 'string'
				? props.avatarField
				: typeof relation?.avatarField === 'string'
					? relation.avatarField
					: undefined,
		imageField:
			typeof props.imageField === 'string'
				? props.imageField
				: typeof relation?.imageField === 'string'
					? relation.imageField
					: undefined,
		queryParams: readQueryParams(props, relation),
		scopeFields: readStringArray(props.scopeFields ?? relation?.scopeFields),
	};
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
	const {
		targetTable,
		valueField,
		labelField,
		subtitleField,
		avatarField,
		imageField,
		queryParams,
		scopeFields,
	} = resolveRelationMapping(props);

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
				scopeFields={scopeFields}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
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
	const records = readRecords(props.records);
	const multiple = Boolean(props.multiple);
	const maxVisible = typeof props.maxVisible === 'number' ? props.maxVisible : 4;
	const clearable = props.clearable !== false;
	const { targetTable, valueField, labelField, subtitleField, avatarField, queryParams } =
		resolveRelationMapping(props);

	const table = typeof props.userSource === 'string' ? props.userSource : targetTable;
	const idField = typeof props.idField === 'string' ? props.idField : valueField;
	const nameField = typeof props.nameField === 'string' ? props.nameField : labelField;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<UserPicker
				id={field.id}
				multiple={multiple}
				value={multiple ? stringArrayValue(field.value) : textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				table={table}
				source={typeof props.userSource === 'string' ? props.userSource : undefined}
				idField={idField}
				nameField={nameField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				queryParams={queryParams}
				fetchUsers={typeof props.fetchUsers === 'function' ? (props.fetchUsers as UserDirectoryFetchHandler) : undefined}
				searchUsers={typeof props.searchUsers === 'function' ? (props.searchUsers as UserDirectorySearchHandler) : undefined}
				resolveUsersByIds={
					typeof props.resolveUsersByIds === 'function'
						? (props.resolveUsersByIds as UserDirectoryResolveByIdsHandler)
						: undefined
				}
				resolveAvatarUrl={
					typeof props.resolveAvatarUrl === 'function'
						? (props.resolveAvatarUrl as UserAvatarUrlResolver)
						: undefined
				}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
				onSearch={readSearchHandler(props.onSearch)}
				showSourceBadge={Boolean(props.showSourceBadge)}
				maxVisible={maxVisible}
				clearable={clearable}
				disabled={field.disabled}
				readOnly={field.readOnly}
				invalid={Boolean(field.error)}
				placeholder={field.placeholder ?? (multiple ? 'Add people…' : 'Select person…')}
				searchPlaceholder={typeof props.searchPlaceholder === 'string' ? props.searchPlaceholder : 'Search people…'}
				emptyMessage={typeof props.emptyMessage === 'string' ? props.emptyMessage : 'No matching people.'}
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

export function HasOnePickerBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const options = readOptions(props);
	const records = readRecords(props.records);
	const { targetTable, valueField, labelField, subtitleField, avatarField, imageField, queryParams } =
		resolveRelationMapping(props);
	const openAction = node.actions?.open;
	const createAction = node.actions?.create;
	const allowCreate = Boolean(props.allowCreate || createAction);
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<HasOnePickerField
				id={field.id}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				targetTable={targetTable}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
				onOpenRecord={openAction ? () => onAction?.(openAction, 'open') : undefined}
				allowCreate={allowCreate}
				createLabel={typeof props.createLabel === 'string' ? props.createLabel : undefined}
				onCreateNew={createAction ? () => onAction?.(createAction, 'create') : undefined}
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

export function HasManyPickerBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const options = readOptions(props);
	const records = readRecords(props.records);
	const { relation, targetTable, valueField, labelField, subtitleField, avatarField, imageField, queryParams } =
		resolveRelationMapping(props);
	const openAction = node.actions?.open;
	const createAction = node.actions?.create;
	const allowCreate = Boolean(props.allowCreate || createAction);
	const foreignKeyField =
		typeof props.foreignKeyField === 'string'
			? props.foreignKeyField
			: typeof relation?.field === 'string'
				? relation.field
				: undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<HasManyPickerField
				id={field.id}
				value={stringArrayValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				targetTable={targetTable}
				foreignKeyField={foreignKeyField}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
				onOpenRecord={openAction ? () => onAction?.(openAction, 'open') : undefined}
				allowCreate={allowCreate}
				createLabel={typeof props.createLabel === 'string' ? props.createLabel : undefined}
				onCreateNew={createAction ? () => onAction?.(createAction, 'create') : undefined}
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

export function ManyToManyPickerBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { onAction } = useRenderer();
	const options = readOptions(props);
	const records = readRecords(props.records);
	const { relation, targetTable, valueField, labelField, subtitleField, avatarField, imageField, queryParams } =
		resolveRelationMapping(props);
	const createAction = node.actions?.create;
	const allowCreate = Boolean(props.allowCreate || createAction);
	const junctionTable =
		typeof props.junctionTable === 'string'
			? props.junctionTable
			: typeof relation?.junctionTable === 'string'
				? relation.junctionTable
				: undefined;
	const junctionFields = readJunctionFields(props.junctionFields);
	const rawVal = Array.isArray(field.value) ? (field.value as Array<string | ManyToManyLinkItem>) : [];

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ManyToManyPickerField
				id={field.id}
				value={rawVal}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				targetTable={targetTable}
				junctionTable={junctionTable}
				junctionFields={junctionFields}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
				allowCreate={allowCreate}
				createLabel={typeof props.createLabel === 'string' ? props.createLabel : undefined}
				onCreateNew={createAction ? () => onAction?.(createAction, 'create') : undefined}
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

export function HierarchyPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const rawOptions = Array.isArray(props.options) ? props.options : [];
	const parsedOptions = readOptions(props);
	const hierarchyOptions: HierarchyOption[] = parsedOptions.map((opt, idx) => {
		const raw = rawOptions[idx] as unknown as Record<string, unknown> | undefined;
		const parentId =
			raw && typeof raw === 'object' && typeof raw.parentId === 'string'
				? raw.parentId
				: null;
		return { ...opt, parentId };
	});
	const records = readRecords(props.records);
	const { relation, targetTable, valueField, labelField, subtitleField, avatarField, imageField, queryParams } =
		resolveRelationMapping(props);
	const parentField =
		typeof props.parentField === 'string'
			? props.parentField
			: typeof relation?.parentField === 'string'
				? relation.parentField
				: 'parent_id';
	const currentRecordId = typeof props.currentRecordId === 'string' ? props.currentRecordId : undefined;
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<HierarchyPickerField
				id={field.id}
				value={textValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={hierarchyOptions}
				records={records}
				targetTable={targetTable}
				parentField={parentField}
				currentRecordId={currentRecordId}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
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

export function SpatialRelationPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readOptions(props);
	const records = readRecords(props.records);
	const { relation, targetTable, valueField, labelField, subtitleField, avatarField, imageField, queryParams } =
		resolveRelationMapping(props);
	const sourceGeometryField =
		typeof props.sourceGeometryField === 'string'
			? props.sourceGeometryField
			: typeof relation?.sourceGeometryField === 'string'
				? relation.sourceGeometryField
				: undefined;
	const targetGeometryField =
		typeof props.targetGeometryField === 'string'
			? props.targetGeometryField
			: typeof relation?.targetGeometryField === 'string'
				? relation.targetGeometryField
				: undefined;
	const defaultOperator =
		typeof props.defaultOperator === 'string'
			? (props.defaultOperator as SpatialOperator)
			: typeof relation?.operator === 'string'
				? (relation.operator as SpatialOperator)
				: undefined;
	const allowedOperators = Array.isArray(props.allowedOperators)
		? (props.allowedOperators.map(String) as SpatialOperator[])
		: undefined;
	const clearable = props.clearable !== false;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SpatialRelationPickerField
				id={field.id}
				value={readSpatialValue(field.value)}
				onChange={(next) => field.setValue(next)}
				options={options}
				records={records}
				targetTable={targetTable}
				sourceGeometryField={sourceGeometryField}
				targetGeometryField={targetGeometryField}
				defaultOperator={defaultOperator}
				allowedOperators={allowedOperators}
				queryParams={queryParams}
				valueField={valueField}
				labelField={labelField}
				subtitleField={subtitleField}
				avatarField={avatarField}
				imageField={imageField}
				onSearch={readSearchHandler(props.onSearch)}
				onFetchPage={readFetchPageHandler(props.onFetchPage)}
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
