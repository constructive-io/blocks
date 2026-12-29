'use client';

/** Nodes that arrange other nodes inside a form: groups, repeaters, and dividers. */

import { FieldError } from '@constructive-io/ui';
import {
	Divider,
	FormFieldGroup,
	FormRepeater,
	isFormGroupIconName,
	type FormFieldGroupVariant,
} from '@constructive-io/ui/form-groups';
import { ItemRenderer, useRenderer } from 'blocks-renderer';
import type { BlockProps } from 'blocks-renderer';
import {
	collectDefaultValues,
	collectFieldNames,
	computeInitialValues,
	DIVIDER_SPACINGS,
	DIVIDER_VARIANTS,
	FIELD_GROUP_VARIANTS,
	readRepeaterRows,
	repeaterItemRoot,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import { useEffect, useMemo, useState } from 'react';

import { useNodeField } from './field';

function text(value: unknown): string | undefined {
	return typeof value === 'string' && value ? value : undefined;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
	return allowed.find((entry) => entry === value);
}

function headingProps(props: UINodeProps) {
	return {
		title: text(props.title) ?? text(props.label),
		description: text(props.description),
		icon: isFormGroupIconName(props.icon) ? props.icon : undefined,
		variant: oneOf<FormFieldGroupVariant>(props.variant, FIELD_GROUP_VARIANTS),
	};
}

/** Whether any field in the subtree, or in an item of a repeater there, has an error. */
function useHasError(node: UINode): boolean {
	const { errors, fieldRegistry } = useRenderer();
	const names = useMemo(() => collectFieldNames(node, fieldRegistry), [node, fieldRegistry]);
	return Object.keys(errors).some((key) => names.some((name) => key === name || key.startsWith(`${name}.`)));
}

export function FieldGroupBlock({ node, props, children }: BlockProps) {
	const collapsible = node.type === 'CollapsibleGroup' || props.collapsible === true;
	const [open, setOpen] = useState(props.defaultOpen !== false);
	const hasError = useHasError(node);

	// A failed submit must not leave its error inside a closed group.
	useEffect(() => {
		if (hasError) setOpen(true);
	}, [hasError]);

	if (props.hidden) return null;

	return (
		<FormFieldGroup {...headingProps(props)} collapsible={collapsible} open={open} onOpenChange={setOpen}>
			{children}
		</FormFieldGroup>
	);
}

export function RepeaterGroupBlock({ node, props }: BlockProps) {
	const field = useNodeField(props);
	const { setValues, scope, fieldRegistry } = useRenderer();
	const itemRoot = repeaterItemRoot(node);
	const rows = readRepeaterRows(field.value);
	const { name } = field;
	if (props.hidden || !name) return null;

	const update = (change: (rows: Record<string, unknown>[]) => Record<string, unknown>[]) =>
		setValues((previous) => ({ [name]: change(readRepeaterRows(previous[name])) }));

	return (
		<div className="flex w-full min-w-0 flex-col gap-2">
			<FormRepeater
				{...headingProps(props)}
				count={rows.length}
				renderItem={(index) => (
					<ItemRenderer name={name} index={index} node={node} disabled={field.disabled} readOnly={field.readOnly} />
				)}
				onAdd={() => update((items) => [
					...items, computeInitialValues(itemRoot, collectDefaultValues(itemRoot, fieldRegistry), scope, fieldRegistry),
				])}
				onRemove={(index) => update((items) => items.filter((_, position) => position !== index))}
				onMove={(from, to) =>
					update((items) => {
						const next = [...items];
						next.splice(to, 0, ...next.splice(from, 1));
						return next;
					})
				}
				itemLabel={text(props.itemLabel)}
				addLabel={text(props.addLabel)}
				emptyLabel={text(props.emptyLabel)}
				minItems={props.minItems}
				maxItems={props.maxItems}
				disabled={field.disabled || field.readOnly}
				invalid={Boolean(field.error)}
			/>
			{field.error && <FieldError>{field.error}</FieldError>}
		</div>
	);
}

export function DividerBlock({ props }: BlockProps) {
	if (props.hidden) return null;
	return (
		<Divider
			label={text(props.label)}
			variant={oneOf(props.variant, DIVIDER_VARIANTS)}
			align={props.align === 'start' ? 'start' : 'center'}
			spacing={oneOf(props.spacing, DIVIDER_SPACINGS)}
		/>
	);
}
