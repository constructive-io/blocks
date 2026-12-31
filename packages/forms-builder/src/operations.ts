import type { ReactFormFieldRegistry } from 'blocks-renderer';
import {
	createDocument,
	detectRuleCycles,
	getFieldBindings,
	isContainerNode,
	isWidgetNode,
	safeParseDocument,
	walkFieldNodes,
	walkNodes,
	type FormFieldColumnMeta,
	type FormFieldColumnSpec,
	type RuleCondition,
	type UIDocument,
	type UINode,
	type UINodeProps,
} from 'blocks-schema';
import { blocksToMetaColumns, type MetaField, type MetaTable } from 'meta-to-blocks';

import { getCatalogItem, getOrdinaryLabel } from './catalog';

export interface FieldSummary {
	key: string;
	name: string;
	label: string;
	type: string;
	pgType: string;
}

export interface BuilderValidationIssue {
	severity: 'error' | 'warning';
	message: string;
	nodeKey?: string;
}

export function cloneDocument(doc: UIDocument): UIDocument {
	return JSON.parse(JSON.stringify(doc)) as UIDocument;
}

export function cloneNode(node: UINode): UINode {
	return JSON.parse(JSON.stringify(node)) as UINode;
}

/**
 * Create a clean, empty canonical `UIDocument` (`Page > Form`) with no demo
 * default values.
 */
export function createEmptyFormDocument(options?: {
	id?: string;
	title?: string;
	tableName?: string;
	submitLabel?: string;
}): UIDocument {
	const title = options?.title ?? 'Untitled Form';
	const tableName = options?.tableName ?? slugifyIdentifier(title, 'form_entries');
	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: { title },
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {
						name: tableName,
						submitLabel: options?.submitLabel ?? 'Submit',
					},
					children: [],
				},
			],
		},
		{
			id: options?.id ?? `${tableName}-form`,
			meta: { title, source: 'form-builder', table: tableName, kind: 'form' },
		},
	);
}

export function slugifyIdentifier(input: string, fallback = 'field'): string {
	const slug = input
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '');
	if (!slug) return fallback;
	return /^[0-9]/.test(slug) ? `${fallback}_${slug}` : slug;
}

export function findNode(root: UINode, key: string): UINode | null {
	if (root.key === key) return root;
	for (const child of root.children) {
		const found = findNode(child, key);
		if (found) return found;
	}
	return null;
}

export function findParent(root: UINode, key: string): { parent: UINode; index: number } | null {
	for (let i = 0; i < root.children.length; i++) {
		const child = root.children[i];
		if (child?.key === key) return { parent: root, index: i };
		if (child) {
			const nested = findParent(child, key);
			if (nested) return nested;
		}
	}
	return null;
}

export function findFormNode(doc: UIDocument): UINode {
	for (const node of walkNodes(doc.page)) {
		if (node.type === 'Form') return node;
	}
	return doc.page;
}

export function isDescendant(root: UINode, ancestorKey: string, candidateKey: string): boolean {
	if (ancestorKey === candidateKey) return true;
	const ancestor = findNode(root, ancestorKey);
	if (!ancestor) return false;
	return findNode(ancestor, candidateKey) !== null;
}

export function collectAllKeys(root: UINode): Set<string> {
	const keys = new Set<string>();
	for (const node of walkNodes(root)) keys.add(node.key);
	return keys;
}

export function collectUsedColumnNames(root: UINode, pluginRegistry?: ReactFormFieldRegistry): Set<string> {
	const names = new Set<string>();
	for (const node of walkFieldNodes(root, pluginRegistry)) {
		const bindings = getFieldBindings(node.props);
		if (bindings) {
			for (const col of Object.values(bindings)) {
				if (col) names.add(col);
			}
		} else if (typeof node.props.name === 'string' && node.props.name) {
			names.add(node.props.name);
		}
	}
	return names;
}

export function uniqueKey(root: UINode, base: string): string {
	const used = collectAllKeys(root);
	const clean = slugifyIdentifier(base, 'node').replace(/_/g, '-');
	if (!used.has(clean)) return clean;
	let i = 2;
	while (used.has(`${clean}-${i}`)) i++;
	return `${clean}-${i}`;
}

export function uniqueColumnName(
	root: UINode,
	base: string,
	pluginRegistry?: ReactFormFieldRegistry,
): string {
	const used = collectUsedColumnNames(root, pluginRegistry);
	const clean = slugifyIdentifier(base, 'field');
	if (!used.has(clean)) return clean;
	let i = 2;
	while (used.has(`${clean}_${i}`)) i++;
	return `${clean}_${i}`;
}

export function canAcceptChildren(node: UINode, pluginRegistry?: ReactFormFieldRegistry): boolean {
	if (node.type === 'Page' || node.type === 'Form') return true;
	const item = getCatalogItem(node.type, pluginRegistry);
	if (item?.acceptsChildren) return true;
	return isContainerNode(node);
}

export function createNodeFromCatalog(
	doc: UIDocument,
	type: string,
	pluginRegistry?: ReactFormFieldRegistry,
	overrides?: Partial<UINodeProps>,
): UINode {
	const item = getCatalogItem(type, pluginRegistry);
	const isField = item?.section === 'fields' || isWidgetNode({ type, key: '', props: {}, children: [] }, pluginRegistry);
	const baseName = slugifyIdentifier(item?.label ?? type, 'field');
	const columnName = isField ? uniqueColumnName(doc.page, baseName, pluginRegistry) : '';
	const defaultProps = item?.createDefaultProps ? item.createDefaultProps(columnName) : isField ? { name: columnName, label: getOrdinaryLabel(type, pluginRegistry) } : {};

	return {
		type,
		key: uniqueKey(doc.page, isField ? columnName : type.toLowerCase()),
		props: {
			...defaultProps,
			...overrides,
		},
		children: [],
	};
}

export function createNodeFromMetaField(
	doc: UIDocument,
	field: MetaField,
	type: string,
	pluginRegistry?: ReactFormFieldRegistry,
): UINode {
	const label = field.name
		.replace(/[_-]+/g, ' ')
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/\b\w/g, (char) => char.toUpperCase());
	const options = field.enumValues?.values?.filter((v): v is string => typeof v === 'string');
	const item = getCatalogItem(type, pluginRegistry);

	return {
		type,
		key: uniqueKey(doc.page, field.name),
		props: {
			name: field.name,
			label,
			width: field.width ?? item?.defaultWidth ?? 'medium',
			...(field.isNotNull ? { required: true } : {}),
			...(field.description ? { description: field.description } : {}),
			...(options && options.length > 0 ? { options } : {}),
		},
		children: [],
	};
}

export function insertNode(
	doc: UIDocument,
	parentKey: string,
	node: UINode,
	index?: number,
): UIDocument {
	const next = cloneDocument(doc);
	const parent = findNode(next.page, parentKey);
	if (!parent) return doc;
	const targetIndex = index === undefined ? parent.children.length : Math.max(0, Math.min(index, parent.children.length));
	parent.children.splice(targetIndex, 0, cloneNode(node));
	return next;
}

export function removeNode(doc: UIDocument, key: string): UIDocument {
	const next = cloneDocument(doc);
	const parentInfo = findParent(next.page, key);
	if (!parentInfo) return doc;
	parentInfo.parent.children.splice(parentInfo.index, 1);
	return next;
}

function rekeySubtree(node: UINode, usedKeys: Set<string>, usedNames: Set<string>, pluginRegistry?: ReactFormFieldRegistry): UINode {
	const baseKey = node.key.replace(/-\d+$/, '');
	let nextKey = `${baseKey}-copy`;
	let i = 2;
	while (usedKeys.has(nextKey)) {
		nextKey = `${baseKey}-copy-${i++}`;
	}
	usedKeys.add(nextKey);

	const nextProps: UINodeProps = { ...node.props };
	if (isWidgetNode(node, pluginRegistry)) {
		const bindings = getFieldBindings(nextProps);
		if (bindings) {
			const nextBindings: Record<string, string> = {};
			for (const [part, col] of Object.entries(bindings)) {
				let candidate = `${col}_copy`;
				let c = 2;
				while (usedNames.has(candidate)) candidate = `${col}_copy_${c++}`;
				usedNames.add(candidate);
				nextBindings[part] = candidate;
			}
			nextProps.fieldBindings = nextBindings;
		} else if (typeof nextProps.name === 'string' && nextProps.name) {
			let candidate = `${nextProps.name}_copy`;
			let c = 2;
			while (usedNames.has(candidate)) candidate = `${nextProps.name}_copy_${c++}`;
			usedNames.add(candidate);
			nextProps.name = candidate;
		}
	}

	return {
		...node,
		key: nextKey,
		props: nextProps,
		children: node.children.map((child) => rekeySubtree(child, usedKeys, usedNames, pluginRegistry)),
	};
}

export function duplicateNode(
	doc: UIDocument,
	key: string,
	pluginRegistry?: ReactFormFieldRegistry,
): { doc: UIDocument; duplicatedKey: string | null } {
	const next = cloneDocument(doc);
	const parentInfo = findParent(next.page, key);
	if (!parentInfo) return { doc, duplicatedKey: null };
	const original = parentInfo.parent.children[parentInfo.index];
	if (!original) return { doc, duplicatedKey: null };

	const usedKeys = collectAllKeys(next.page);
	const usedNames = collectUsedColumnNames(next.page, pluginRegistry);
	const copy = rekeySubtree(cloneNode(original), usedKeys, usedNames, pluginRegistry);
	parentInfo.parent.children.splice(parentInfo.index + 1, 0, copy);
	return { doc: next, duplicatedKey: copy.key };
}

export function reorderSibling(doc: UIDocument, key: string, direction: 'up' | 'down'): UIDocument {
	const next = cloneDocument(doc);
	const parentInfo = findParent(next.page, key);
	if (!parentInfo) return doc;
	const { parent, index } = parentInfo;
	const targetIndex = direction === 'up' ? index - 1 : index + 1;
	if (targetIndex < 0 || targetIndex >= parent.children.length) return doc;
	const [moved] = parent.children.splice(index, 1);
	if (!moved) return doc;
	parent.children.splice(targetIndex, 0, moved);
	return next;
}

export function moveNode(
	doc: UIDocument,
	sourceKey: string,
	targetParentKey: string,
	targetIndex?: number,
): UIDocument {
	if (sourceKey === targetParentKey) return doc;
	if (isDescendant(doc.page, sourceKey, targetParentKey)) return doc;

	const sourceNode = findNode(doc.page, sourceKey);
	const sourceParentInfo = findParent(doc.page, sourceKey);
	if (!sourceNode || !sourceParentInfo) return doc;

	const next = cloneDocument(doc);
	const nextSourceParent = findParent(next.page, sourceKey);
	if (!nextSourceParent) return doc;
	const [removed] = nextSourceParent.parent.children.splice(nextSourceParent.index, 1);
	if (!removed) return doc;

	const targetParent = findNode(next.page, targetParentKey);
	if (!targetParent) return doc;

	let insertAt = targetIndex ?? targetParent.children.length;
	if (nextSourceParent.parent.key === targetParent.key && nextSourceParent.index < insertAt) {
		insertAt = Math.max(0, insertAt - 1);
	}
	insertAt = Math.max(0, Math.min(insertAt, targetParent.children.length));
	targetParent.children.splice(insertAt, 0, removed);
	return next;
}

const RULE_PROP_KEYS = [
	'visibleWhen',
	'disabledWhen',
	'readOnlyWhen',
	'requiredWhen',
	'resetWhen',
	'computed',
	'optionsWhen',
	'validateWhen',
] as const;

function rewriteRuleValue(value: unknown, renames: ReadonlyMap<string, string>): unknown {
	if (Array.isArray(value)) {
		return value.map((item) => rewriteRuleValue(item, renames));
	}
	if (!value || typeof value !== 'object') return value;

	const record = value as Record<string, unknown>;
	const next: Record<string, unknown> = {};
	for (const [k, v] of Object.entries(record)) {
		if ((k === 'field' || k === 'otherField' || k === 'fieldRef') && typeof v === 'string' && renames.has(v)) {
			next[k] = renames.get(v)!;
		} else {
			next[k] = rewriteRuleValue(v, renames);
		}
	}
	return next;
}

function collectOtherColumnNames(
	root: UINode,
	excludeKey: string,
	pluginRegistry?: ReactFormFieldRegistry,
): Set<string> {
	const names = new Set<string>();
	for (const candidate of walkFieldNodes(root, pluginRegistry)) {
		if (candidate.key === excludeKey) continue;
		if (typeof candidate.props.name === 'string' && candidate.props.name) {
			names.add(candidate.props.name);
		}
		const bindings = getFieldBindings(candidate.props);
		if (bindings) {
			for (const col of Object.values(bindings)) {
				if (col) names.add(col);
			}
		}
	}
	return names;
}

function rewriteDocumentColumnReferences(
	root: UINode,
	renames: ReadonlyMap<string, string>,
): void {
	if (renames.size === 0) return;

	function visit(candidate: UINode): void {
		let changed = false;
		const nextProps: UINodeProps = { ...candidate.props };

		for (const ruleKey of RULE_PROP_KEYS) {
			if (nextProps[ruleKey] !== undefined) {
				(nextProps as Record<string, unknown>)[ruleKey] = rewriteRuleValue(nextProps[ruleKey], renames);
				changed = true;
			}
		}

		if (Array.isArray(nextProps.dependsOn)) {
			nextProps.dependsOn = nextProps.dependsOn.map((dep) =>
				typeof dep === 'string' && renames.has(dep) ? renames.get(dep)! : dep,
			);
			changed = true;
		}

		if (changed) {
			candidate.props = nextProps;
		}

		// RepeaterGroup children have item-scoped field names, not top-level form columns.
		if (candidate.type === 'RepeaterGroup') return;
		for (const child of candidate.children ?? []) {
			visit(child);
		}
	}

	visit(root);
}

function isInsideRepeaterGroup(root: UINode, targetKey: string, inRepeater = false): boolean {
	if (root.key === targetKey) return inRepeater;
	const nextInRepeater = inRepeater || root.type === 'RepeaterGroup';
	for (const child of root.children ?? []) {
		if (isInsideRepeaterGroup(child, targetKey, nextInRepeater)) {
			return true;
		}
	}
	return false;
}

export function updateNodeProps(
	doc: UIDocument,
	key: string,
	patch: Partial<UINodeProps>,
	pluginRegistry?: ReactFormFieldRegistry,
): UIDocument {
	const next = cloneDocument(doc);
	const node = findNode(next.page, key);
	if (!node) return doc;

	const otherColumnNames = collectOtherColumnNames(next.page, key, pluginRegistry);
	const renames = new Map<string, string>();
	if (
		typeof patch.name === 'string' &&
		typeof node.props.name === 'string' &&
		patch.name &&
		patch.name !== node.props.name &&
		!otherColumnNames.has(node.props.name)
	) {
		renames.set(node.props.name, patch.name);
	}
	if (patch.fieldBindings && typeof patch.fieldBindings === 'object') {
		const prevBindings = getFieldBindings(node.props) ?? {};
		const nextBindings = patch.fieldBindings as Record<string, string>;
		for (const [part, nextCol] of Object.entries(nextBindings)) {
			const prevCol = prevBindings[part];
			if (prevCol && nextCol && prevCol !== nextCol && !otherColumnNames.has(prevCol)) {
				renames.set(prevCol, nextCol);
			}
		}
	}

	const merged: UINodeProps = { ...node.props };
	for (const [propKey, value] of Object.entries(patch)) {
		if (value === undefined) {
			delete merged[propKey];
		} else {
			merged[propKey] = value;
		}
	}
	node.props = merged;

	if (renames.size > 0 && !isInsideRepeaterGroup(next.page, key)) {
		rewriteDocumentColumnReferences(next.page, renames);
	}

	return next;
}

export function updateFormMetadata(
	doc: UIDocument,
	patch: { title?: string; tableName?: string; submitLabel?: string },
): UIDocument {
	const next = cloneDocument(doc);
	if (patch.title !== undefined) {
		next.page.props = { ...next.page.props, title: patch.title };
		next.meta = { ...(next.meta ?? {}), title: patch.title };
	}
	const form = findFormNode(next);
	if (form.type === 'Form') {
		if (patch.tableName !== undefined) {
			form.props = { ...form.props, name: patch.tableName };
			next.id = `${slugifyIdentifier(patch.tableName, 'form')}-form`;
			next.meta = { ...(next.meta ?? {}), table: patch.tableName, kind: 'form' };
		}
		if (patch.submitLabel !== undefined) {
			form.props = { ...form.props, submitLabel: patch.submitLabel };
		}
	}
	return next;
}

/**
 * Switch a field node to another compatible input variant while preserving its
 * column binding (`name` / `fieldBindings`), label, width, validation, and rules.
 */
export function changeNodeType(
	doc: UIDocument,
	key: string,
	newType: string,
	pluginRegistry?: ReactFormFieldRegistry,
): UIDocument {
	const next = cloneDocument(doc);
	const node = findNode(next.page, key);
	if (!node || node.type === newType) return doc;

	const targetItem = getCatalogItem(newType, pluginRegistry);
	const currentBindings = getFieldBindings(node.props);
	const previousInferred = blocksToMetaColumns(node, pluginRegistry);
	node.type = newType;

	// Switching a single-column numeric field to CurrencyInput keeps scalar storage
	// so it remains compatible with numeric/integer Postgres columns.
	if (
		newType === 'CurrencyInput' &&
		!currentBindings &&
		previousInferred.length === 1 &&
		previousInferred[0] &&
		['numeric', 'integer', 'int4', 'int2', 'int8', 'bigint', 'decimal', 'real', 'float4', 'float8'].includes(
			previousInferred[0].pgType.toLowerCase(),
		)
	) {
		node.props = { ...node.props, scalar: true };
	}

	// If switching a split multi-column field (e.g. DateRangePicker with fieldBindings) to a
	// scalar single-column input (e.g. DatePicker), collapse fieldBindings onto a single `name`
	// so `writeFieldValue` persists the scalar value instead of clearing every bound part.
	if (currentBindings && !targetItem?.bindingParts?.length) {
		const firstColumn = Object.values(currentBindings).find((col) => Boolean(col));
		const nextProps = { ...node.props };
		delete nextProps.fieldBindings;
		if (firstColumn && !nextProps.name) {
			nextProps.name = firstColumn;
		}
		node.props = nextProps;
	}

	// If switching into a choice input that has no options yet, seed two clean blank-labeled options.
	if (targetItem?.hasOptions && (!Array.isArray(node.props.options) || node.props.options.length === 0)) {
		node.props = {
			...node.props,
			options: [
				{ value: 'option_1', label: 'Option 1' },
				{ value: 'option_2', label: 'Option 2' },
			],
		};
	}

	return next;
}

export function inferNodeColumnMeta(
	node: UINode,
	boundTable?: MetaTable | null,
	pluginRegistry?: ReactFormFieldRegistry,
): FormFieldColumnMeta | null {
	if (!isWidgetNode(node, pluginRegistry)) return null;

	const bindings = getFieldBindings(node.props);
	const primaryName = typeof node.props.name === 'string' ? node.props.name : undefined;

	// Prefer the bound table's authoritative column metadata when present.
	if (boundTable && primaryName) {
		const metaField = (boundTable.fields ?? []).find((f) => f && f.name === primaryName);
		if (metaField?.type) {
			return {
				columnName: metaField.columnName ?? metaField.name,
				pgType: metaField.type.pgType,
				udtName: metaField.type.udtName,
				gqlType: metaField.type.gqlType,
				subtype: metaField.type.subtype,
				nodeType: metaField.type.nodeType ?? metaField.type.encoding?.kind,
				isArray: metaField.type.isArray ?? undefined,
				nullable: !metaField.isNotNull,
			};
		}
	}

	// Otherwise infer directly from blocks-to-meta (`blocksToMetaColumns`).
	const inferred = blocksToMetaColumns(node, pluginRegistry);
	if (inferred.length > 0) {
		const first = inferred[0]!;
		return {
			columnName: first.name,
			pgType: first.pgType,
			isArray: Boolean(first.isArray),
			nullable: first.nullable,
		};
	}

	if (bindings && Object.keys(bindings).length > 0) {
		return { pgType: 'jsonb', isArray: false };
	}

	const item = getCatalogItem(node.type, pluginRegistry);
	if (item?.pgType) {
		return { pgType: item.pgType, isArray: Boolean(item.isArray) };
	}

	return { pgType: 'text', isArray: false };
}

export function formatPgType(meta: FormFieldColumnMeta | FormFieldColumnSpec | null | undefined): string {
	if (!meta) return '';
	const base = ('pgType' in meta && meta.pgType) || ('udtName' in meta && meta.udtName) || ('gqlType' in meta && meta.gqlType) || 'text';
	const cleaned = String(base).trim().toLowerCase().replace(/^_/, '').replace(/\[\]$/, '');
	return meta.isArray ? `${cleaned}[]` : cleaned;
}

export function collectFieldSummaries(
	doc: UIDocument,
	boundTable?: MetaTable | null,
	pluginRegistry?: ReactFormFieldRegistry,
): FieldSummary[] {
	const summaries: FieldSummary[] = [];
	for (const node of walkFieldNodes(doc.page, pluginRegistry)) {
		const bindings = getFieldBindings(node.props);
		const name =
			typeof node.props.name === 'string' && node.props.name
				? node.props.name
				: bindings
					? Object.values(bindings)[0] ?? node.key
					: node.key;
		const label =
			typeof node.props.label === 'string' && node.props.label.trim()
				? node.props.label.trim()
				: getOrdinaryLabel(node.type, pluginRegistry);
		const meta = inferNodeColumnMeta(node, boundTable, pluginRegistry);
		summaries.push({
			key: node.key,
			name,
			label,
			type: node.type,
			pgType: formatPgType(meta),
		});
	}
	return summaries;
}

export function hasAnyRules(node: UINode): boolean {
	return Boolean(
		node.props.visibleWhen ||
			node.props.requiredWhen ||
			node.props.disabledWhen ||
			node.props.readOnlyWhen ||
			node.props.computed ||
			(Array.isArray(node.props.validateWhen) && node.props.validateWhen.length > 0),
	);
}

export function countRules(condition: RuleCondition | undefined): number {
	if (!condition) return 0;
	if ('all' in condition) return condition.all.length;
	if ('any' in condition) return condition.any.length;
	if ('rules' in condition) return condition.rules.length;
	if ('not' in condition) return 1;
	return 1;
}

export function validateBuilderDocument(
	doc: UIDocument,
	pluginRegistry?: ReactFormFieldRegistry,
): BuilderValidationIssue[] {
	const issues: BuilderValidationIssue[] = [];
	const schemaResult = safeParseDocument(doc);
	if (!schemaResult.success) {
		for (const err of schemaResult.error.issues) {
			issues.push({
				severity: 'error',
				message: `${err.path.join('.') || 'document'}: ${err.message}`,
			});
		}
	}

	const seenColumns = new Map<string, string>();
	for (const node of walkFieldNodes(doc.page, pluginRegistry)) {
		const bindings = getFieldBindings(node.props);
		const cols = bindings ? Object.values(bindings).filter(Boolean) : node.props.name ? [String(node.props.name)] : [];
		if (cols.length === 0) {
			issues.push({
				severity: 'warning',
				nodeKey: node.key,
				message: `Field "${node.props.label ?? node.key}" has no column name.`,
			});
			continue;
		}
		for (const col of cols) {
			const prev = seenColumns.get(col);
			if (prev) {
				issues.push({
					severity: 'warning',
					nodeKey: node.key,
					message: `Duplicate column "${col}" (also used by "${prev}").`,
				});
			} else {
				seenColumns.set(col, String(node.props.label ?? node.key));
			}
		}
	}

	const cycles = detectRuleCycles(doc.page);
	for (const cycle of cycles) {
		issues.push({
			severity: 'error',
			message: `Rule dependency cycle: ${cycle.join(' -> ')}`,
		});
	}

	return issues;
}
