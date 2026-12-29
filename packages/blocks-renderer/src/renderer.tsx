'use client';

import { pageContext, type PageContextScopeInfo } from '@constructive-io/data/page-context';
import {
	applyReactiveChanges,
	buildSubmissionValues,
	checkFields,
	collectConditionDependencies,
	collectDefaultValues,
	computeInitialValues,
	getFieldKeys,
	isEmptyValue,
	isNodeVisible,
	isWidgetNodeType,
	readRepeaterRows,
	repeaterItemScope,
	resolveNodeRuleProps,
	validateDocumentValues,
	walkFormNodes,
	type CrossFieldValidationRule,
	type FormFieldRegistry,
	type UIAction,
	type UIDocument,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { readPath, resolveNodeProps, type BindingScope } from './bindings';
import { RendererProvider, useRenderer } from './context';
import { resolveBlock } from './registry';
import { isMissingPlugin, missingPluginMessage, UnknownBlock } from './unknown-block';
import type { BlockRegistry, RenderMode, RendererContextValue, ValuesPatch } from './types';

function identifier(value: unknown) {
	if (typeof value === 'string') return value.trim() ? value : undefined;
	if (typeof value === 'number' && Number.isFinite(value)) return String(value);
}

function identityFromRow(row: unknown, keys: string[]) {
	if (!row || typeof row !== 'object' || keys.length === 0) return;
	const entries: [string, string][] = [];
	for (const key of keys) {
		const value = identifier((row as Record<string, unknown>)[key]);
		if (value === undefined) return;
		entries.push([key, value]);
	}
	return entries.length === 1 ? entries[0][1] : Object.fromEntries(entries);
}

function blockPageContext(node: UINode, props: UINodeProps, scope: BindingScope, inDetail: boolean, isField: boolean) {
	const table = identifier(props.table);
	if (node.type === 'DataTable' || node.type === 'RelationList') {
		return table ? pageContext.collection({ entity: table }) : undefined;
	}
	if (node.type === 'DetailPanel' || node.type === 'Form') {
		const entity = table ?? identifier(props.name);
		if (!entity) return;
		const keys = Array.isArray(props.rowKey) ? props.rowKey.filter((key): key is string => typeof key === 'string') : ['id'];
		const explicitId = props.recordId ?? props.id ?? scope.recordId;
		const id = identifier(explicitId)
			?? identityFromRow(explicitId, keys)
			?? identityFromRow(scope.row, keys)
			?? identityFromRow(scope.params, keys)
			?? identifier(scope.id);
		return id === undefined
			? pageContext.view({ view: `${entity}-${node.type === 'Form' ? 'form' : 'detail'}` })
			: pageContext.record({ entity, id });
	}
	const name = identifier(props.name);
	if (name && (isField || inDetail)) return pageContext.field({ field: name });
}

/**
 * Renders one node and, recursively, its children: resolve the node type in the
 * registry, resolve bindings against the current scope, render children first,
 * fall back to {@link UnknownBlock}.
 */
export function BlockRenderer({ node }: { node: UINode }) {
	return <RenderNode node={node} inDetail={false} />;
}

function RenderNode({ node, inDetail }: { node: UINode; inDetail: boolean }) {
	const { registry, fieldRegistry, scope, values, disabled, readOnly } = useRenderer();
	const Component = resolveBlock(registry, node.type);
	const isField = isWidgetNodeType(node.type, fieldRegistry);
	const boundProps = resolveNodeProps(node, scope);
	const ruleProps = resolveNodeRuleProps(node, values, boundProps, scope);
	if (!Component) {
		return ruleProps.hidden === true ? null : <UnknownBlock node={node} props={ruleProps} fieldRegistry={fieldRegistry} />;
	}

	const props =
		(disabled || readOnly) && isField
			? { ...ruleProps, disabled: disabled || ruleProps.disabled, readOnly: readOnly || ruleProps.readOnly }
			: ruleProps;

	if (props.hidden && (boundProps.visibleWhen !== undefined || !isField)) {
		return null;
	}

	const children = node.children?.length
		? node.children.map((child) => <RenderNode key={child.key} node={child} inDetail={inDetail || node.type === 'DetailPanel'} />)
		: undefined;

	const attributes = props.hidden ? undefined : blockPageContext(node, props, scope, inDetail, isField);
	const rendered = <Component node={node} props={props}>{children}</Component>;
	return attributes ? <div style={{ display: 'contents' }} {...attributes}>{rendered}</div> : rendered;
}

export interface DocumentRendererProps {
	document: UIDocument;
	registry: BlockRegistry;
	fieldRegistry?: FormFieldRegistry;
	initialValues?: Record<string, unknown>;
	/** Extra data for binding expressions, e.g. `{ row, user, params }`. */
	scope?: Record<string, unknown>;
	/** Scope pointers for the visible document, overriding matching binding-scope values. */
	pageContext?: PageContextScopeInfo;
	/** Exclude hidden fields from submitted payloads unless a field overrides `omitWhenHidden: false`. */
	omitWhenHidden?: boolean;
	onSubmit?: (values: Record<string, unknown>) => void;
	onChange?: (values: Record<string, unknown>) => void;
	onAction?: (action: UIAction, event: string) => void;
	mode?: RenderMode;
	className?: string;
}

function collectValidationDependents(root: UINode): Map<string, Set<string>> {
	const dependents = new Map<string, Set<string>>();
	for (const node of walkFormNodes(root)) {
		// A bound field reports its rule errors on its first key.
		const name = getFieldKeys(node.props)[0];
		if (!name) continue;
		const rules: CrossFieldValidationRule[] = [
			...(Array.isArray(node.props.validateWhen) ? (node.props.validateWhen as CrossFieldValidationRule[]) : []),
			...(Array.isArray(node.props.rules) ? (node.props.rules as CrossFieldValidationRule[]) : []),
		];
		for (const rule of rules) {
			for (const dep of [
				...collectConditionDependencies(rule.when),
				...collectConditionDependencies(rule.invalidWhen),
			]) {
				if (dep === name) continue;
				let set = dependents.get(dep);
				if (!set) {
					set = new Set<string>();
					dependents.set(dep, set);
				}
				set.add(name);
			}
		}
	}
	return dependents;
}

function collectMissingPluginErrors(
	root: UINode,
	registry: BlockRegistry,
	fieldRegistry: FormFieldRegistry | undefined,
	values: Record<string, unknown>,
	scope: BindingScope,
): Record<string, string> {
	const errors = new Map<string, string>();
	const visit = (node: UINode, currentValues: Record<string, unknown>, currentScope: BindingScope, prefix: string) => {
		const props = resolveNodeProps(node, currentScope);
		if (!isNodeVisible(node, currentValues, props, currentScope)) return;

		if (!resolveBlock(registry, node.type) && isMissingPlugin(node, props, fieldRegistry)) {
			const resolvedKeys = getFieldKeys(props);
			const keys = resolvedKeys.length ? resolvedKeys : getFieldKeys(node.props);
			const message = missingPluginMessage(node.type);
			for (const key of keys.length ? keys.map((name) => prefix + name) : ['_form']) {
				if (!errors.has(key)) errors.set(key, message);
			}
		}

		if (node.type === 'RepeaterGroup') {
			const { name } = props;
			if (typeof name !== 'string') return;
			for (const [index, item] of readRepeaterRows(currentValues[name]).entries()) {
				const itemScope = repeaterItemScope(node, currentValues, item, index, currentScope, fieldRegistry);
				for (const child of node.children ?? []) visit(child, item, itemScope, `${prefix}${name}.${index}.`);
			}
			return;
		}

		for (const child of node.children ?? []) visit(child, currentValues, currentScope, prefix);
	};

	visit(root, values, scope, '');
	return Object.fromEntries(errors);
}

/** `undefined`, `null`, and `''` are all an empty field. */
function sameValue(left: unknown, right: unknown): boolean {
	return Object.is(left ?? '', right ?? '');
}

export function DocumentRenderer({
	document,
	registry,
	fieldRegistry,
	initialValues,
	scope: externalScope,
	pageContext: explicitScope,
	omitWhenHidden,
	onSubmit,
	onChange,
	onAction,
	mode = 'preview',
	className,
}: DocumentRendererProps) {
	const defaults = useMemo(() => collectDefaultValues(document.page, fieldRegistry), [document, fieldRegistry]);
	const validationDependents = useMemo(() => collectValidationDependents(document.page), [document]);

	const [values, setValues] = useState<Record<string, unknown>>(() =>
		computeInitialValues(document.page, { ...defaults, ...initialValues }, externalScope, fieldRegistry),
	);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const valuesRef = useRef(values);
	valuesRef.current = values;
	const clearedFieldsRef = useRef<Set<string>>(new Set());
	const prevSeedRef = useRef({ document, initialValues });

	useEffect(() => {
		if (prevSeedRef.current.document !== document || prevSeedRef.current.initialValues !== initialValues) {
			prevSeedRef.current = { document, initialValues };
			clearedFieldsRef.current.clear();
		}
		setValues((previous) => {
			const seeded: Record<string, unknown> = {};
			for (const [key, val] of Object.entries({ ...defaults, ...initialValues })) {
				if (!clearedFieldsRef.current.has(key)) {
					seeded[key] = val;
				}
			}
			const merged = computeInitialValues(
				document.page,
				{ ...seeded, ...previous },
				externalScope,
				fieldRegistry,
			);
			valuesRef.current = merged;
			return merged;
		});
	}, [document, defaults, initialValues, externalScope, fieldRegistry]);

	const setError = useCallback((name: string, error: string | null) => {
		setErrors((previous) => {
			if (error) return { ...previous, [name]: error };
			if (!(name in previous)) return previous;
			const next = { ...previous };
			delete next[name];
			return next;
		});
	}, []);

	const applyValues = useCallback(
		(patch: ValuesPatch) => {
			const prev = valuesRef.current;
			const changes = typeof patch === 'function' ? patch(prev) : patch;
			const next = applyReactiveChanges(document.page, prev, changes, { fallbackScope: externalScope, fieldRegistry });
			for (const key of Object.keys(prev)) {
				if (!(key in next) || next[key] === undefined) {
					clearedFieldsRef.current.add(key);
				}
			}
			for (const key of Object.keys(next)) {
				if (next[key] !== undefined) {
					clearedFieldsRef.current.delete(key);
				}
			}
			valuesRef.current = next;
			setValues(next);
			onChange?.(next);

			const changedKeys = Object.keys(changes);
			const before = new Map(
				checkFields(document.page, prev, externalScope, fieldRegistry).map(({ key, value }) => [key, value]),
			);
			const checks = checkFields(document.page, next, externalScope, fieldRegistry).filter(({ error }) => error);

			setErrors((previous) => {
				const updated: Record<string, string> = {};
				for (const { key, value, error } of checks) {
					if (!error || key in updated) continue;
					// Filling in one bound column, or adding an item, says nothing about the keys beside it.
					const edited =
						changedKeys.length === 1 && key === changedKeys[0]
							? true
							: changedKeys.some((changed) => key === changed || key.startsWith(`${changed}.`)) &&
								!sameValue(before.get(key), value);
					// A dependent field is re-checked once it carries a value.
					const dependent =
						!isEmptyValue(next[key]) && changedKeys.some((changed) => validationDependents.get(changed)?.has(key));
					if (key in previous || edited || dependent) updated[key] = error;
				}
				return updated;
			});
		},
		[document.page, externalScope, fieldRegistry, onChange, validationDependents],
	);

	const setValue = useCallback((name: string, value: unknown) => applyValues({ [name]: value }), [applyValues]);

	const handleAction = useCallback(
		(action: UIAction, event: string) => {
			if (event === 'submit') {
				const currentValues = valuesRef.current;
				const missing = collectMissingPluginErrors(
					document.page, registry, fieldRegistry, currentValues, { ...externalScope, values: currentValues, ...currentValues },
				);
				if (Object.keys(missing).length > 0) {
					setErrors(missing);
					return;
				}

				if (onSubmit) {
					const failures = validateDocumentValues(document.page, currentValues, externalScope, fieldRegistry);
					if (Object.keys(failures).length > 0) {
						setErrors(failures);
						return;
					}

					setErrors({});
					const payload = buildSubmissionValues(document.page, currentValues, {
						omitWhenHidden,
						fallbackScope: externalScope,
						fieldRegistry,
					});
					onSubmit(payload);
				}
			}

			onAction?.(action, event);
		},
		[onSubmit, onAction, document.page, registry, fieldRegistry, externalScope, omitWhenHidden],
	);

	const contextValue: RendererContextValue = useMemo(
		() => ({
			document,
			registry,
			fieldRegistry,
			mode,
			values,
			errors,
			setValue,
			setValues: applyValues,
			setError,
			scope: { ...externalScope, values, ...values },
			onAction: handleAction,
		}),
		[document, registry, fieldRegistry, mode, values, errors, setValue, applyValues, setError, externalScope, handleAction],
	);

	const pageScope = {
		api: explicitScope?.api ?? identifier(externalScope?.api),
		databaseId: explicitScope?.databaseId ?? identifier(externalScope?.databaseId),
		orgId: explicitScope?.orgId ?? identifier(externalScope?.orgId),
		extra: explicitScope?.extra,
	};
	const hasScope = Boolean(explicitScope || pageScope.api || pageScope.databaseId || pageScope.orgId);
	const kind = identifier(document.meta?.kind);
	const table = identifier(document.meta?.table);
	const view = identifier(document.id) ?? (table && kind ? `${table}-${kind}` : table ?? kind);
	const viewAttributes = view ? pageContext.view({
		view,
		label: identifier(readPath(document.page.props, 'title')),
	}) : undefined;
	const block = <BlockRenderer node={document.page} />;

	return (
		<RendererProvider value={contextValue}>
			{hasScope ? (
				<div className={className} {...pageContext.scope(pageScope)}>
					{viewAttributes ? <div style={{ display: 'contents' }} {...viewAttributes}>{block}</div> : block}
				</div>
			) : <div className={className} {...viewAttributes}>{block}</div>}
		</RendererProvider>
	);
}
