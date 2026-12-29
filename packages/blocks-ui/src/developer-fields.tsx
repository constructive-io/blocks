'use client';

/**
 * Developer infrastructure widget nodes → `@constructive-io/ui` controls.
 *
 * Kept in a dedicated module so hosts and registries can compose or override
 * these fields independently of the core form widgets.
 */

import {
	BranchPickerField,
	CronScheduleField,
	EnvVarsField,
	JsonSchemaField,
	ReleaseRolloutField,
	RetryPolicyField,
	SecretRefField,
	WebhookField,
	type BranchOption,
	type CronScheduleValue,
	type EnvVarEntry,
	type JsonSchemaProperty,
	type ReleaseRolloutValue,
	type RetryPolicyValue,
	type SecretRefValue,
	type SecretVaultOption,
	type WebhookValue,
} from '@constructive-io/ui';
import type { BlockProps } from 'blocks-renderer';

import { FieldShell, useNodeField } from './field';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStringArray(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	return value.filter((item): item is string => typeof item === 'string');
}

function readCronValue(value: unknown): CronScheduleValue | undefined {
	if (isRecord(value) && typeof value.expression === 'string') {
		return {
			expression: value.expression,
			timezone: typeof value.timezone === 'string' ? value.timezone : 'UTC',
		};
	}
	if (typeof value === 'string' && value.trim()) {
		return { expression: value, timezone: 'UTC' };
	}
	return undefined;
}

export function CronScheduleFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const timezones = readStringArray(props.timezones);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<CronScheduleField
				id={field.id}
				value={readCronValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(timezones ? { timezones } : {})}
			/>
		</FieldShell>
	);
}

export function EnvVarsFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const entries = Array.isArray(field.value) ? (field.value as EnvVarEntry[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<EnvVarsField
				id={field.id}
				value={entries}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(typeof props.addLabel === 'string' ? { addLabel: props.addLabel } : {})}
			/>
		</FieldShell>
	);
}

export function JsonSchemaFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const properties = Array.isArray(field.value) ? (field.value as JsonSchemaProperty[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<JsonSchemaField
				id={field.id}
				value={properties}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(typeof props.defaultExpanded === 'boolean' ? { defaultExpanded: props.defaultExpanded } : {})}
			/>
		</FieldShell>
	);
}

function readWebhookValue(value: unknown): WebhookValue | undefined {
	if (!isRecord(value)) return undefined;
	const method = value.method;
	if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH' && method !== 'GET') return undefined;
	return {
		method,
		url: typeof value.url === 'string' ? value.url : '',
		events: Array.isArray(value.events)
			? value.events.filter((item): item is string => typeof item === 'string')
			: [],
	};
}

export function WebhookFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<WebhookField
				id={field.id}
				value={readWebhookValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(typeof props.urlPlaceholder === 'string' ? { urlPlaceholder: props.urlPlaceholder } : {})}
				{...(typeof props.eventPlaceholder === 'string' ? { eventPlaceholder: props.eventPlaceholder } : {})}
			/>
		</FieldShell>
	);
}

export function BranchPickerFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const branches = Array.isArray(props.branches) ? (props.branches as BranchOption[]) : undefined;

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<BranchPickerField
				id={field.id}
				value={typeof field.value === 'string' ? field.value : undefined}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(branches ? { branches } : {})}
			/>
		</FieldShell>
	);
}

function readSecretRefValue(value: unknown): SecretRefValue | undefined {
	if (!isRecord(value) || !Array.isArray(value.path)) return undefined;
	const path = value.path.filter((item): item is string => typeof item === 'string');
	if (path.length === 0) return undefined;
	return {
		path,
		version: typeof value.version === 'string' ? value.version : 'Latest',
	};
}

function readSecretOptions(value: unknown): SecretVaultOption[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const parsed: SecretVaultOption[] = [];
	for (const item of value) {
		if (!isRecord(item) || !Array.isArray(item.path)) continue;
		const path = item.path.filter((part): part is string => typeof part === 'string');
		if (path.length === 0) continue;
		const versions = readStringArray(item.versions);
		parsed.push(versions ? { path, versions } : { path });
	}
	return parsed;
}

export function SecretRefFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);
	const options = readSecretOptions(props.secrets ?? props.options);
	const versions = readStringArray(props.versions);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<SecretRefField
				id={field.id}
				value={readSecretRefValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(options ? { options } : {})}
				{...(versions ? { versions } : {})}
			/>
		</FieldShell>
	);
}

function readRetryPolicyValue(value: unknown): RetryPolicyValue | undefined {
	if (!isRecord(value)) return undefined;
	const strategy = value.strategy;
	if (strategy !== 'exponential' && strategy !== 'linear' && strategy !== 'fixed') return undefined;
	return {
		strategy,
		attempts: typeof value.attempts === 'number' ? value.attempts : 4,
		baseDelaySeconds: typeof value.baseDelaySeconds === 'number' ? value.baseDelaySeconds : 1,
	};
}

export function RetryPolicyFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<RetryPolicyField
				id={field.id}
				value={readRetryPolicyValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(typeof props.minAttempts === 'number' ? { minAttempts: props.minAttempts } : {})}
				{...(typeof props.maxAttempts === 'number' ? { maxAttempts: props.maxAttempts } : {})}
				{...(typeof props.showParameters === 'boolean' ? { showParameters: props.showParameters } : {})}
			/>
		</FieldShell>
	);
}

function readReleaseRolloutValue(value: unknown): ReleaseRolloutValue | undefined {
	if (!isRecord(value) || typeof value.percentage !== 'number') return undefined;
	const strategy = value.strategy;
	return {
		percentage: value.percentage,
		strategy:
			strategy === 'canary' || strategy === 'linear' || strategy === 'all-at-once'
				? strategy
				: 'canary',
	};
}

export function ReleaseRolloutFieldBlock({ props }: BlockProps) {
	const field = useNodeField(props);

	return (
		<FieldShell props={props} id={field.id} error={field.error}>
			<ReleaseRolloutField
				id={field.id}
				value={readReleaseRolloutValue(field.value)}
				onChange={(next) => field.setValue(next)}
				disabled={field.disabled}
				{...(typeof props.columns === 'number' ? { columns: props.columns } : {})}
				{...(typeof props.rows === 'number' ? { rows: props.rows } : {})}
				{...(typeof props.step === 'number' ? { step: props.step } : {})}
			/>
		</FieldShell>
	);
}
