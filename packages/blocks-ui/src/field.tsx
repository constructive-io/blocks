'use client';

/**
 * The field plumbing every widget shares: a node's props are presentation
 * (`label`, `description`, `required`), while its value lives in the renderer's
 * form state keyed by `props.name`. Widgets therefore never own state; they read
 * and write the document's.
 */

import { Field } from '@constructive-io/ui';
import { useBlockField } from 'blocks-renderer';
import { UI_TONES, type UINodeProps, type UITone } from 'blocks-schema';
import { useId } from 'react';
import type { ReactNode } from 'react';

const KNOWN_TONES = new Set<string>(UI_TONES);

/** The value/error wiring for one widget node, plus a stable control id. */
export function useNodeField(props: UINodeProps) {
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error: fieldError, setValue, mode } = useBlockField(name);
	const id = useId();
	const error = fieldError ?? (typeof props.error === 'string' && props.error.length > 0 ? props.error : undefined);

	return {
		name,
		id,
		value,
		error,
		setValue,
		/** `edit` is the authoring surface, so widgets are inert there. */
		disabled: Boolean(props.disabled) || mode === 'edit',
		readOnly: Boolean(props.readOnly),
		required: Boolean(props.required),
		placeholder: typeof props.placeholder === 'string' ? props.placeholder : undefined,
	};
}

export interface FieldShellProps {
	props: UINodeProps;
	id: string;
	error?: string;
	children: ReactNode;
}

/**
 * Label, description, and error chrome around a control. `hidden` fields stay
 * in the document (they still carry a value) but render nothing.
 */
export function FieldShell({ props, id, error, children }: FieldShellProps) {
	if (props.hidden) return null;

	const label = typeof props.label === 'string' ? props.label : (props.name as string | undefined) ?? '';

	return (
		<Field
			label={label}
			htmlFor={id}
			required={Boolean(props.required)}
			{...(typeof props.description === 'string' ? { description: props.description } : {})}
			{...(error ? { error } : {})}
			{...(typeof props.className === 'string' ? { className: props.className } : {})}
		>
			{children}
		</Field>
	);
}

/** `{ label, value, tone?, ... }[]`, however the document spelled the options. */
export interface WidgetOption {
	label: string;
	value: string;
	subtitle?: string;
	description?: string;
	badge?: string;
	group?: string;
	tone?: UITone;
	icon?: string;
	avatarUrl?: string;
	imageUrl?: string;
	initials?: string;
	href?: string;
	table?: string;
	disabled?: boolean;
}

export function readOptionList(options: unknown): WidgetOption[] {
	if (!Array.isArray(options)) return [];

	return options.map((option) => {
		if (option !== null && typeof option === 'object') {
			const entry = option as unknown as Record<string, unknown>;
			const value = String(entry.value ?? '');
			const tone = typeof entry.tone === 'string' && KNOWN_TONES.has(entry.tone) ? (entry.tone as UITone) : undefined;
			return {
				label: String(entry.label ?? value),
				value,
				...(typeof entry.subtitle === 'string' ? { subtitle: entry.subtitle } : {}),
				...(typeof entry.description === 'string' ? { description: entry.description } : {}),
				...(typeof entry.badge === 'string' ? { badge: entry.badge } : {}),
				...(typeof entry.group === 'string' ? { group: entry.group } : {}),
				...(tone ? { tone } : {}),
				...(typeof entry.icon === 'string' ? { icon: entry.icon } : {}),
				...(typeof entry.avatarUrl === 'string' ? { avatarUrl: entry.avatarUrl } : {}),
				...(typeof entry.imageUrl === 'string' ? { imageUrl: entry.imageUrl } : {}),
				...(typeof entry.initials === 'string' ? { initials: entry.initials } : {}),
				...(typeof entry.href === 'string' ? { href: entry.href } : {}),
				...(typeof entry.table === 'string' ? { table: entry.table } : {}),
				...(typeof entry.disabled === 'boolean' ? { disabled: entry.disabled } : {}),
			};
		}
		const value = String(option ?? '');
		return { label: value, value };
	});
}

export function readOptions(props: UINodeProps): WidgetOption[] {
	return readOptionList(props.options);
}

/** Controlled inputs cannot take `undefined`, and `null` means "cleared". */
export function textValue(value: unknown): string {
	if (value === undefined || value === null) return '';
	return typeof value === 'string' ? value : String(value);
}
