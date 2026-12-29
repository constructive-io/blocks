'use client';

import { pageContext, type PageContextScopeInfo } from '@constructive-io/data/page-context';
import {
	applyReactiveRules,
	buildSubmissionValues,
	collectConditionDependencies,
	collectDefaultValues,
	computeInitialValues,
	isEmptyValue,
	isWidgetNodeType,
	resolveNodeRuleProps,
	validateDocumentValues,
	walkNodes,
	type CrossFieldValidationRule,
	type UIAction,
	type UIDocument,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { readPath, resolveNodeProps, type BindingScope } from './bindings';
import { RendererProvider, useRenderer } from './context';
import { resolveBlock } from './registry';
import { UnknownBlock } from './unknown-block';
import type { BlockRegistry, RenderMode, RendererContextValue } from './types';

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

function blockPageContext(node: UINode, props: UINodeProps, scope: BindingScope, inDetail: boolean) {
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
	if (name && (isWidgetNodeType(node.type) || inDetail)) return pageContext.field({ field: name });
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
	const { registry, scope, values } = useRenderer();
	const Component = resolveBlock(registry, node.type);

	if (!Component) {
		return <UnknownBlock node={node} />;
	}

	const boundProps = resolveNodeProps(node, scope);
	const props = resolveNodeRuleProps(node, values, boundProps, scope);

	if (props.hidden && (boundProps.visibleWhen !== undefined || !isWidgetNodeType(node.type))) {
		return null;
	}

	const children = node.children?.length
		? node.children.map((child) => <RenderNode key={child.key} node={child} inDetail={inDetail || node.type === 'DetailPanel'} />)
		: undefined;

	const attributes = props.hidden ? undefined : blockPageContext(node, props, scope, inDetail);
	const rendered = <Component node={node} props={props}>{children}</Component>;
	return attributes ? <div style={{ display: 'contents' }} {...attributes}>{rendered}</div> : rendered;
}

export interface DocumentRendererProps {
	document: UIDocument;
	registry: BlockRegistry;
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
	for (const node of walkNodes(root)) {
		const name = typeof node.props.name === 'string' ? node.props.name : undefined;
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

export function DocumentRenderer({
	document,
	registry,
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
	const defaults = useMemo(() => collectDefaultValues(document.page), [document]);
	const validationDependents = useMemo(() => collectValidationDependents(document.page), [document]);

	const [values, setValues] = useState<Record<string, unknown>>(() =>
		computeInitialValues(document.page, { ...defaults, ...initialValues }, externalScope),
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
			);
			valuesRef.current = merged;
			return merged;
		});
	}, [document, defaults, initialValues, externalScope]);

	const setError = useCallback((name: string, error: string | null) => {
		setErrors((previous) => {
			if (error) return { ...previous, [name]: error };
			if (!(name in previous)) return previous;
			const next = { ...previous };
			delete next[name];
			return next;
		});
	}, []);

	const setValue = useCallback(
		(name: string, value: unknown) => {
			const prev = valuesRef.current;
			const next = applyReactiveRules(document.page, prev, name, value, {
				fallbackScope: externalScope,
			});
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

			const allFailures = validateDocumentValues(document.page, next, externalScope);
			const crossDeps = validationDependents.get(name);

			setErrors((previous) => {
				const updated: Record<string, string> = {};
				// Re-check any field that previously had an error (clears errors when fixed or hidden).
				for (const fieldName of Object.keys(previous)) {
					if (allFailures[fieldName]) {
						updated[fieldName] = allFailures[fieldName];
					}
				}
				// Always reflect the changed field's current validation status.
				if (allFailures[name]) {
					updated[name] = allFailures[name];
				} else {
					delete updated[name];
				}
				// Re-check cross-field dependents that already carry a value.
				if (crossDeps) {
					for (const depName of crossDeps) {
						if (!isEmptyValue(next[depName]) && allFailures[depName]) {
							updated[depName] = allFailures[depName];
						} else if (!allFailures[depName]) {
							delete updated[depName];
						}
					}
				}
				return updated;
			});
		},
		[document.page, externalScope, onChange, validationDependents],
	);

	const handleAction = useCallback(
		(action: UIAction, event: string) => {
			if (event === 'submit' && onSubmit) {
				const currentValues = valuesRef.current;
				const failures = validateDocumentValues(document.page, currentValues, externalScope);

				if (Object.keys(failures).length > 0) {
					setErrors(failures);
					return;
				}

				setErrors({});
				const payload = buildSubmissionValues(document.page, currentValues, {
					omitWhenHidden,
					fallbackScope: externalScope,
				});
				onSubmit(payload);
			}

			onAction?.(action, event);
		},
		[onSubmit, onAction, document.page, externalScope, omitWhenHidden],
	);

	const contextValue: RendererContextValue = useMemo(
		() => ({
			document,
			registry,
			mode,
			values,
			errors,
			setValue,
			setError,
			scope: { ...externalScope, values, ...values },
			onAction: handleAction,
		}),
		[document, registry, mode, values, errors, setValue, setError, externalScope, handleAction],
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
