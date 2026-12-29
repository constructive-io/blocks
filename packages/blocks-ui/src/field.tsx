'use client';

/**
 * The field plumbing every widget shares: a node's props are presentation
 * (`label`, `description`, `required`), while its value lives in the renderer's
 * form state keyed by `props.name`. Widgets therefore never own state; they read
 * and write the document's.
 */

import { Field } from '@constructive-io/ui';
import { useBlockField } from 'blocks-renderer';
import { INPUT_APPEARANCES, UI_TONES, type InputAppearance, type UINodeProps, type UITone } from 'blocks-schema';
import { createContext, useContext, useId } from 'react';
import type { ReactNode } from 'react';

const KNOWN_TONES = new Set<string>(UI_TONES);
const KNOWN_APPEARANCES = new Set<string>(INPUT_APPEARANCES);

export function readAppearance(props: UINodeProps): InputAppearance {
	return typeof props.appearance === 'string' && KNOWN_APPEARANCES.has(props.appearance)
		? (props.appearance as InputAppearance)
		: 'outline';
}

/**
 * Set by a widget that wraps another field node (`TranslationsField`): the inner
 * field takes this control id and drops its own label and error chrome.
 */
export const WrappedFieldContext = createContext<string | null>(null);

/** The value/error wiring for one widget node, plus a stable control id. */
export function useNodeField(props: UINodeProps) {
	const name = typeof props.name === 'string' ? props.name : undefined;
	const { value, error: fieldError, setValue, mode } = useBlockField(name);
	const generatedId = useId();
	const id = useContext(WrappedFieldContext) ?? generatedId;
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
	counter?: string;
	children: ReactNode;
}

/**
 * Label, description, and error chrome around a control. `hidden` fields stay
 * in the document (they still carry a value) but render nothing.
 */
<<<<<<< HEAD
export function FieldShell({ props, id, error, children }: FieldShellProps) {
	const wrapped = useContext(WrappedFieldContext) !== null;
||||||| parent of 2c646400 (feat(ui,blocks): add TokenAmount, SwapPair, InlineSubmit, SliderInput fields and input appearance variants)
export function FieldShell({ props, id, error, children }: FieldShellProps) {
=======
export function FieldShell({ props, id, error, counter, children }: FieldShellProps) {
>>>>>>> 2c646400 (feat(ui,blocks): add TokenAmount, SwapPair, InlineSubmit, SliderInput fields and input appearance variants)
	if (props.hidden) return null;
	if (wrapped) return <>{children}</>;

	const label = typeof props.label === 'string' ? props.label : (props.name as string | undefined) ?? '';
	const appearance = readAppearance(props);
	const success = typeof props.success === 'string' && props.success.length > 0 ? props.success : undefined;

	return (
		<Field
			label={label}
			htmlFor={id}
			appearance={appearance}
			required={Boolean(props.required)}
			{...(typeof props.description === 'string' ? { description: props.description } : {})}
			{...(error ? { error } : {})}
			{...(success ? { success } : {})}
			{...(counter ? { counter } : {})}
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
