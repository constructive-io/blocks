'use client';

import { getFieldKeys, isWidgetNodeType, type FormFieldRegistry, type UINode, type UINodeProps } from 'blocks-schema';

export function isMissingPlugin(node: UINode, props: UINodeProps, fieldRegistry?: FormFieldRegistry): boolean {
	return node.type.includes(':') || isWidgetNodeType(node.type, fieldRegistry)
		|| getFieldKeys(node.props).length > 0 || getFieldKeys(props).length > 0;
}

export function missingPluginMessage(type: string): string {
	return `The required plugin for ${type} is not installed.`;
}

/**
 * Rendered when no registry layer satisfies a node type. A document may name
 * blocks a given host has not installed, so an unknown type is a visible gap,
 * never a thrown render.
 */
export function UnknownBlock({
	node,
	props = node.props,
	fieldRegistry,
}: {
	node: UINode;
	props?: UINodeProps;
	fieldRegistry?: FormFieldRegistry;
}) {
	if (isMissingPlugin(node, props, fieldRegistry)) {
		return (
			<div data-block-unknown={node.type} data-block-missing-plugin={node.type} role="alert">
				{missingPluginMessage(node.type)}
			</div>
		);
	}

	return (
		<div data-block-unknown={node.type} role="note">
			Unknown block: {node.type}
		</div>
	);
}
