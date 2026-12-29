'use client';

/**
 * Logic & scheduling widget nodes → `@constructive-io/ui` controls.
 *
 * Kept in its own module so the core widget registry stays modular and hosts
 * can selectively compose or override these controls. Every adapter passes an
 * explicit controlled value derived from `field.value` so fields without a
 * document `defaultValue` never display phantom demo values omitted from form
 * submissions.
 */

import { useState } from 'react';
import {
	AvailabilitySlots,
	ConditionBuilder,
	DurationPicker,
	FieldMapping,
	FormulaField,
	KeyValuePairs,
	PermissionsMatrix,
	RangeSlider,
	RecordTree,
	SignaturePad,
	SlugField,
	TimeZoneOverlap,
	WeeklySchedule,
	type AvailabilitySlot,
	type ConditionFieldOption,
	type ConditionGroupValue,
	type ConditionOperatorOption,
	type DurationValue,
	type FieldMappingEdge,
	type FieldMappingNode,
	type FormulaToken,
	type FormulaVariable,
	type KeyValuePair,
	type PermissionAction,
	type PermissionRole,
	type PermissionsMatrixValue,
	type RangeSliderValue,
	type RecordTreeNode,
	type SignatureMode,
	type SignatureValue,
	type TimeZoneWindow,
	type WeeklyScheduleValue,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, useNodeField } from './field';

function isObject(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const EMPTY_WEEKLY_SCHEDULE: WeeklyScheduleValue = { days: [], startTime: '09:00', endTime: '17:00' };
const EMPTY_DURATION: DurationValue = { hours: 0, minutes: 0, seconds: 0 };
const EMPTY_CONDITIONS: ConditionGroupValue = { combinator: 'AND', rules: [] };
const EMPTY_PERMISSIONS: PermissionsMatrixValue = {};

export function WeeklyScheduleBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = isObject(field.value) ? (field.value as unknown as WeeklyScheduleValue) : EMPTY_WEEKLY_SCHEDULE;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<WeeklySchedule
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				stepMinutes={typeof props.stepMinutes === 'number' ? props.stepMinutes : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function TimeZoneOverlapBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = Array.isArray(field.value) ? (field.value as TimeZoneWindow[]) : [];

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<TimeZoneOverlap
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				minHour={typeof props.minHour === 'number' ? props.minHour : undefined}
				maxHour={typeof props.maxHour === 'number' ? props.maxHour : undefined}
				step={typeof props.step === 'number' ? props.step : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function AvailabilitySlotsBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = Array.isArray(field.value) ? (field.value as string[]) : [];
	const slots = Array.isArray(props.slots) ? (props.slots as AvailabilitySlot[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<AvailabilitySlots
				id={field.id}
				slots={slots}
				value={val}
				onChange={(next) => field.setValue(next)}
				multiple={Boolean(props.multiple)}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function DurationPickerBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = isObject(field.value) ? (field.value as unknown as DurationValue) : EMPTY_DURATION;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<DurationPicker
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				maxHours={typeof props.maxHours === 'number' ? props.maxHours : undefined}
				showSeconds={typeof props.showSeconds === 'boolean' ? props.showSeconds : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function ConditionBuilderBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = isObject(field.value) ? (field.value as unknown as ConditionGroupValue) : EMPTY_CONDITIONS;
	const fields = Array.isArray(props.fields) ? (props.fields as ConditionFieldOption[]) : undefined;
	const operators = Array.isArray(props.operators) ? (props.operators as ConditionOperatorOption[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ConditionBuilder
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				fields={fields}
				operators={operators}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function FormulaFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = Array.isArray(field.value) ? (field.value as FormulaToken[]) : [];
	const variables = Array.isArray(props.variables) ? (props.variables as FormulaVariable[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<FormulaField
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				variables={variables}
				currencyPrefix={typeof props.currencyPrefix === 'string' ? props.currencyPrefix : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function FieldMappingBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = Array.isArray(field.value) ? (field.value as FieldMappingEdge[]) : [];
	const sources = Array.isArray(props.sources) ? (props.sources as FieldMappingNode[]) : undefined;
	const targets = Array.isArray(props.targets) ? (props.targets as FieldMappingNode[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<FieldMapping
				id={field.id}
				sources={sources}
				targets={targets}
				value={val}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function PermissionsMatrixBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = isObject(field.value) ? (field.value as PermissionsMatrixValue) : EMPTY_PERMISSIONS;
	const roles = Array.isArray(props.roles) ? (props.roles as PermissionRole[]) : undefined;
	const permissions = Array.isArray(props.permissions) ? (props.permissions as PermissionAction[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<PermissionsMatrix
				id={field.id}
				roles={roles}
				permissions={permissions}
				value={val}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function serializeJsonValue(value: unknown): string {
	if (value == null) return '';
	return typeof value === 'string' ? value : JSON.stringify(value);
}

function recordToKeyValuePairs(record: Record<string, unknown>): KeyValuePair[] {
	return Object.entries(record).map(([key, value], index) => ({
		id: `kv-${index}-${key}`,
		key,
		value: serializeJsonValue(value),
	}));
}

function keyValuePairsToRecord(
	pairs: KeyValuePair[],
	previous?: Record<string, unknown>,
): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const pair of pairs) {
		const k = pair.key.trim();
		if (k.length > 0) {
			if (previous && Object.prototype.hasOwnProperty.call(previous, k) && serializeJsonValue(previous[k]) === pair.value) {
				out[k] = previous[k];
			} else {
				out[k] = pair.value;
			}
		}
	}
	return out;
}

function findDuplicateKey(pairs: KeyValuePair[]): string | undefined {
	const seen = new Set<string>();
	for (const pair of pairs) {
		const k = pair.key.trim();
		if (!k) continue;
		if (seen.has(k)) return k;
		seen.add(k);
	}
	return undefined;
}

export function KeyValuePairsBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const objectMode = props.objectMode === true || isPlainObject(field.value);
	const [draftPairs, setDraftPairs] = useState<KeyValuePair[] | null>(null);

	const val: KeyValuePair[] = objectMode
		? draftPairs ?? (isPlainObject(field.value) ? recordToKeyValuePairs(field.value) : [])
		: Array.isArray(field.value)
			? (field.value as KeyValuePair[])
			: [];

	const duplicateKey = objectMode ? findDuplicateKey(val) : undefined;
	const error = field.error ?? (duplicateKey ? `Duplicate key "${duplicateKey}"` : undefined);

	return (
		<FieldShell props={props} id={field.id} error={error}>
			<KeyValuePairs
				id={field.id}
				value={val}
				onChange={(next) => {
					if (objectMode) {
						setDraftPairs(next);
						const prev = isPlainObject(field.value) ? field.value : undefined;
						field.setValue(keyValuePairsToRecord(next, prev));
					} else {
						field.setValue(next);
					}
				}}
				keyPlaceholder={typeof props.keyPlaceholder === 'string' ? props.keyPlaceholder : undefined}
				valuePlaceholder={typeof props.valuePlaceholder === 'string' ? props.valuePlaceholder : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function RecordTreeBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = Array.isArray(field.value) ? (field.value as string[]) : [];
	const nodes = Array.isArray(props.nodes) ? (props.nodes as RecordTreeNode[]) : undefined;
	const defaultExpanded = Array.isArray(props.defaultExpanded) ? (props.defaultExpanded as string[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RecordTree
				id={field.id}
				nodes={nodes}
				value={val}
				onChange={(next) => field.setValue(next)}
				defaultExpanded={defaultExpanded}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function RangeSliderBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const min = typeof props.min === 'number' ? props.min : 0;
	const max = typeof props.max === 'number' ? props.max : 100;
	const val: RangeSliderValue =
		Array.isArray(field.value) && field.value.length === 2
			? [Number(field.value[0]), Number(field.value[1])]
			: [min, max];

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RangeSlider
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				min={min}
				max={max}
				step={typeof props.step === 'number' ? props.step : undefined}
				prefix={typeof props.prefix === 'string' ? props.prefix : undefined}
				suffix={typeof props.suffix === 'string' ? props.suffix : undefined}
				showInputs={typeof props.showInputs === 'boolean' ? props.showInputs : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function SignaturePadBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = isObject(field.value) ? (field.value as unknown as SignatureValue) : null;
	const modes = Array.isArray(props.modes) ? (props.modes as SignatureMode[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SignaturePad
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				modes={modes}
				showPrintName={typeof props.showPrintName === 'boolean' ? props.showPrintName : undefined}
				showSaveToggle={typeof props.showSaveToggle === 'boolean' ? props.showSaveToggle : undefined}
				placeholder={field.placeholder}
				height={typeof props.height === 'number' ? props.height : undefined}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}

export function SlugFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const val = typeof field.value === 'string' ? field.value : '';

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SlugField
				id={field.id}
				value={val}
				onChange={(next) => field.setValue(next)}
				prefix={typeof props.prefix === 'string' ? props.prefix : undefined}
				source={typeof props.source === 'string' ? props.source : undefined}
				placeholder={field.placeholder}
				disabled={field.disabled}
			/>
		</FieldShell>
	);
}
