'use client';

import { applyReactiveChanges, readRepeaterRows, repeaterItemRoot, repeaterItemScope, type UINode } from 'blocks-schema';
import { useCallback, useMemo } from 'react';

import { RendererProvider, useRenderer } from './context';
import { BlockRenderer } from './renderer';
import type { RendererContextValue, ValuesPatch } from './types';

export interface ItemRendererProps {
	/** Form key of the array the item lives in. */
	name: string;
	index: number;
	/** The `RepeaterGroup`. Field names in its children are keys of the item. */
	node: UINode;
	/** Locks every field of the item, as on the repeater itself. */
	disabled?: boolean;
	readOnly?: boolean;
}

/**
 * Renders a repeater's children against one of its items. The nested context reads
 * and writes that item, so every widget (including another repeater) works
 * inside it unchanged, and `computed` and reset rules run within the item.
 * Bindings can read `{{ item.sku }}` and `{{ index }}`.
 */
export function ItemRenderer({ name, index, node, disabled, readOnly }: ItemRendererProps) {
	const parent = useRenderer();
	const { setValues: setParentValues, setError: setParentError, scope: parentScope, fieldRegistry } = parent;
	const prefix = `${name}.${index}.`;
	const item = readRepeaterRows(parent.values[name])[index] ?? {};

	const setValues = useCallback(
		(patch: ValuesPatch) => {
			setParentValues((previous) => {
				const rows = readRepeaterRows(previous[name]);
				const current = rows[index] ?? {};
				const changes = typeof patch === 'function' ? patch(current) : patch;
				const next = applyReactiveChanges(repeaterItemRoot(node), current, changes, {
					fallbackScope: (values) => repeaterItemScope(node, previous, values, index, parentScope, fieldRegistry),
					fieldRegistry,
				});
				return { [name]: rows.map((row, position) => (position === index ? next : row)) };
			});
		},
		[setParentValues, parentScope, fieldRegistry, name, index, node],
	);

	const errors = useMemo(
		() =>
			Object.fromEntries(
				Object.entries(parent.errors).flatMap(([key, error]) =>
					key.startsWith(prefix) ? [[key.slice(prefix.length), error]] : [],
				),
			),
		[parent.errors, prefix],
	);

	const context: RendererContextValue = {
		...parent,
		values: item,
		errors,
		setValues,
		setValue: (key, value) => setValues({ [key]: value }),
		setError: (key, error) => setParentError(prefix + key, error),
		scope: repeaterItemScope(node, parent.values, item, index, parentScope, fieldRegistry),
		disabled: parent.disabled || disabled,
		readOnly: parent.readOnly || readOnly,
	};

	return (
		<RendererProvider value={context}>
			{node.children.map((child) => (
				<BlockRenderer key={child.key} node={child} />
			))}
		</RendererProvider>
	);
}
