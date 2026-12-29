'use client';

import { pageContext, type PageContextScopeInfo } from '@constructive-io/data/page-context';
import {
	collectDefaultValues,
	collectFieldConstraints,
	collectFieldNames,
	isWidgetNodeType,
	validateField,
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
	const { registry, scope } = useRenderer();
	const Component = resolveBlock(registry, node.type);

	if (!Component) {
		return <UnknownBlock node={node} />;
	}

	const children = node.children?.length
		? node.children.map((child) => <RenderNode key={child.key} node={child} inDetail={inDetail || node.type === 'DetailPanel'} />)
		: undefined;

	const props = resolveNodeProps(node, scope);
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
	onSubmit?: (values: Record<string, unknown>) => void;
	onChange?: (values: Record<string, unknown>) => void;
	onAction?: (action: UIAction, event: string) => void;
	mode?: RenderMode;
	className?: string;
}

export function DocumentRenderer({
	document,
	registry,
	initialValues,
	scope: externalScope,
	pageContext: explicitScope,
	onSubmit,
	onChange,
	onAction,
	mode = 'preview',
	className,
}: DocumentRendererProps) {
	const defaults = useMemo(() => collectDefaultValues(document.page), [document]);
	const constraints = useMemo(() => collectFieldConstraints(document.page), [document]);

	const [values, setValues] = useState<Record<string, unknown>>(() => ({ ...defaults, ...initialValues }));
	const latestValues = useRef(values);
	const [errors, setErrors] = useState<Record<string, string>>({});

	useEffect(() => {
		latestValues.current = { ...defaults, ...initialValues, ...latestValues.current };
		setValues(latestValues.current);
	}, [defaults, initialValues]);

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
			const next = { ...latestValues.current, [name]: value };
			latestValues.current = next;
			setValues(next);
			onChange?.(next);

			const field = constraints[name];
			if (field) {
				setError(name, validateField(value, field.constraints, field.required));
			}
		},
		[onChange, constraints, setError],
	);

	const handleAction = useCallback(
		(action: UIAction, event: string) => {
			if (event === 'submit' && onSubmit) {
				const failures: Record<string, string> = {};
				for (const name of collectFieldNames(document.page)) {
					const field = constraints[name];
					if (!field) continue;
					const error = validateField(values[name], field.constraints, field.required);
					if (error) failures[name] = error;
				}

				if (Object.keys(failures).length > 0) {
					setErrors(failures);
					return;
				}

				onSubmit(values);
			}

			onAction?.(action, event);
		},
		[onSubmit, onAction, values, document.page, constraints],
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
