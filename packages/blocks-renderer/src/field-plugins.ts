import {
	createFormFieldRegistry,
	type FormFieldCategory,
	type FormFieldDefinition,
	type FormFieldRegistry,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import type { ComponentType } from 'react';

import type { BlockComponent, BlockRegistry } from './types';

export interface FormFieldPaletteMeta {
	label: string;
	description?: string;
	icon?: ComponentType<{ className?: string; size?: number }>;
	category?: FormFieldCategory;
	keywords?: string[];
}

export interface FormFieldInspectorProps {
	node: UINode;
	props: UINodeProps;
	onChange: (patch: Partial<UINodeProps>) => void;
}

export interface ReactFormFieldDefinition<TConfig = Record<string, unknown>, TValue = unknown>
	extends FormFieldDefinition<TConfig, TValue> {
	component: BlockComponent;
	palette?: FormFieldPaletteMeta;
	inspector?: ComponentType<FormFieldInspectorProps>;
}

type AnyReactFormField = ReactFormFieldDefinition<any, any>;

export interface ReactFormFieldPlugin {
	name: string;
	fields: AnyReactFormField[];
}

export function defineReactFormField<TConfig = Record<string, unknown>, TValue = unknown>(
	def: ReactFormFieldDefinition<TConfig, TValue>,
): ReactFormFieldDefinition<TConfig, TValue> {
	return def;
}

export interface ReactFormFieldRegistry extends FormFieldRegistry {
	get(type: string): AnyReactFormField | undefined;
	list(): AnyReactFormField[];
	listByCategory(category: FormFieldCategory): AnyReactFormField[];
	toBlockRegistry(): BlockRegistry;
}

export function createReactFormFieldRegistry(
	input: Array<AnyReactFormField | ReactFormFieldPlugin> = [],
): ReactFormFieldRegistry {
	const core = createFormFieldRegistry(input) as Pick<ReactFormFieldRegistry, keyof FormFieldRegistry>;
	const registry: ReactFormFieldRegistry = {
		...core,
		toBlockRegistry: () => toBlockRegistry(registry),
	};
	return registry;
}

export function mergeReactFormFieldRegistries(
	...registries: Array<ReactFormFieldRegistry | undefined>
): ReactFormFieldRegistry {
	return createReactFormFieldRegistry(registries.flatMap((registry) => registry?.list() ?? []));
}

export function toBlockRegistry(registry: ReactFormFieldRegistry): BlockRegistry {
	return Object.fromEntries(registry.list().map(({ type, component }) => [type, component]));
}
