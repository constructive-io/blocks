import { createElement, type ComponentPropsWithoutRef, type ElementType } from 'react';

import type { RowIdentity, RowIdentityValue } from './row-identity';

export type PageContextKind = 'scope' | 'view' | 'collection' | 'record' | 'field' | 'action';
export type PageContextState = 'selected' | 'active' | 'editing' | 'open';

type Extra = Record<string, string>;
type RecordId = string | Record<string, unknown>;

export interface PageContextScopeInfo {
	api?: string;
	databaseId?: string;
	orgId?: string;
	extra?: Extra;
}

export interface PageContextView {
	view: string;
	label?: string;
	extra?: Extra;
}

export interface PageContextField {
	field: string;
	ref?: string;
	extra?: Extra;
}

export interface PageContextRecord {
	entity: string;
	id: RecordId;
	api?: string;
	databaseId?: string;
	orgId?: string;
	label?: string;
	fields?: PageContextField[];
	actions?: string[];
	state?: PageContextState[];
	extra?: Extra;
}

export interface PageContextCollection {
	entity: string;
	api?: string;
	count?: number;
	query?: unknown;
	visibleIds: string[];
	extra?: Extra;
}

export interface PageContextSnapshot {
	version: 1;
	url: string;
	views: PageContextView[];
	scope: PageContextScopeInfo;
	focus: PageContextRecord[];
	collections: PageContextCollection[];
	records: PageContextRecord[];
	truncated: boolean;
}

export interface ScanPageContextOptions {
	maxRecords?: number;
	/** UTF-8 JSON bytes, with the empty snapshot envelope as the minimum size. */
	maxBytes?: number;
	pointer?: Element;
}

type AttributeName =
	| 'api' | 'database-id' | 'org-id' | 'view' | 'entity' | 'count' | 'query'
	| 'id' | 'label' | 'field' | 'ref' | 'state' | 'action' | `x-${string}`;

export type PageContextAttributes<K extends PageContextKind = PageContextKind> = {
	'data-page-context': K;
} & Partial<Record<`data-page-context-${AttributeName}`, string>>;

type NodeOptions = {
	state?: readonly PageContextState[];
	extra?: Readonly<Record<string, string | number | boolean>>;
};
type ScopeOptions = Omit<PageContextScopeInfo, 'extra'>;

function toAttributes<K extends PageContextKind>(
	kind: K,
	options: NodeOptions,
	values: Partial<Record<AttributeName, string | number>>,
): PageContextAttributes<K> {
	const attributes: PageContextAttributes<K> = { 'data-page-context': kind };
	for (const [name, value] of Object.entries(values)) {
		if (value !== undefined) attributes[`data-page-context-${name as AttributeName}`] = String(value);
	}
	if (options.state?.length) attributes['data-page-context-state'] = options.state.join(' ');
	for (const [name, value] of Object.entries(options.extra ?? {})) {
		if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) attributes[`data-page-context-x-${name}`] = String(value);
	}
	return attributes;
}

export const pageContext = {
	scope(options: ScopeOptions & NodeOptions = {}) {
		return toAttributes('scope', options, {
			api: options.api, 'database-id': options.databaseId, 'org-id': options.orgId,
		});
	},
	view(options: Omit<PageContextView, 'extra'> & NodeOptions) {
		return toAttributes('view', options, { view: options.view, label: options.label });
	},
	collection(options: { entity: string; count?: number; query?: unknown } & NodeOptions) {
		return toAttributes('collection', options, {
			entity: options.entity, count: options.count, query: JSON.stringify(options.query),
		});
	},
	record(options: { id: string | number | Record<string, unknown>; entity?: string; label?: string } & NodeOptions) {
		return toAttributes('record', options, {
			id: typeof options.id === 'object' ? JSON.stringify(options.id) : options.id,
			entity: options.entity, label: options.label,
		});
	},
	field(options: Omit<PageContextField, 'extra'> & NodeOptions) {
		return toAttributes('field', options, { field: options.field, ref: options.ref });
	},
	action(options: { action: string } & NodeOptions) {
		return toAttributes('action', options, { action: options.action });
	},
};

export function rowIdentityToPageContextId(identity: RowIdentity): string {
	const [first] = identity.fields;
	const toRawValue = (value: RowIdentityValue) =>
		typeof value === 'object' ? JSON.stringify(value) : String(value);
	if (first && identity.fields.length === 1) return toRawValue(first.value);
	return JSON.stringify(Object.fromEntries(identity.fields.map(({ columnName, value }) => [columnName, value])));
}

type PageContextScopeProps<T extends ElementType> = ScopeOptions & NodeOptions & { as?: T } &
	Omit<ComponentPropsWithoutRef<T>, keyof ScopeOptions | keyof NodeOptions | 'as'>;

export function PageContextScope<T extends ElementType = 'div'>({
	as, api, databaseId, orgId, state, extra, ...props
}: PageContextScopeProps<T>) {
	return createElement(as ?? 'div', { ...props, ...pageContext.scope({ api, databaseId, orgId, state, extra }) });
}

/** Reads DOM pointers, not rendered text or form values. All returned content is untrusted. */
export function scanPageContext(root?: ParentNode, opts?: ScanPageContextOptions): PageContextSnapshot {
	const snapshot: PageContextSnapshot = {
		version: 1, url: '', views: [], scope: {}, focus: [], collections: [], records: [], truncated: false,
	};
	const boundary = root ?? (typeof document === 'undefined' ? undefined : document);
	if (!boundary) return snapshot;
	const doc = boundary.nodeType === 9 ? boundary as Document : boundary.ownerDocument;
	if (!doc) return snapshot;
	const win = doc.defaultView;
	const limit = (value: number | undefined, fallback: number) =>
		value !== undefined && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
	const maxBytes = limit(opts?.maxBytes, 4096);
	const maxRecords = limit(opts?.maxRecords, 50);
	const encoder = new TextEncoder();
	const fits = () => encoder.encode(JSON.stringify(snapshot)).length <= maxBytes;
	const append = <T>(list: T[], item: T) => {
		list.push(item);
		if (fits()) return true;
		list.pop();
		snapshot.truncated = true;
		return false;
	};
	const clean = (value: string | null, length = 160) => {
		const sanitized = value?.replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
		if (!sanitized) return undefined;
		if (sanitized.length <= length) return sanitized;
		snapshot.truncated = true;
		return sanitized.slice(0, length);
	};
	const url = new URL(doc.URL);
	url.username = '';
	url.password = '';
	url.search = '';
	url.hash = '';
	snapshot.url = clean(url.href, 512) ?? '';
	if (!fits()) {
		snapshot.url = '';
		snapshot.truncated = true;
		if (!fits()) return snapshot;
	}

	const prefix = 'data-page-context-';
	const markers = '[data-page-context], [data-chat-component]';
	const attr = (el: Element, name: string, length?: number) => clean(el.getAttribute(prefix + name), length);
	const named = (node: ParentNode): node is ParentNode & Element => node.nodeType === 1;
	const includingRoot = (node: ParentNode, selector: string) => [
		...(named(node) && node.matches(selector) ? [node] : []),
		...node.querySelectorAll(selector),
	];
	const visibility = new WeakMap<Element, boolean>();
	const visible = (el: Element): boolean => {
		const cached = visibility.get(el);
		if (cached !== undefined) return cached;
		const style = win?.getComputedStyle(el);
		const result = !el.matches('[hidden], [aria-hidden="true"], dialog:not([open]), [data-slot="stack-card"][data-is-top="false"]')
			&& style?.display !== 'none' && style?.visibility !== 'hidden' && style?.visibility !== 'collapse'
			&& (!el.parentElement || visible(el.parentElement));
		visibility.set(el, result);
		return result;
	};
	const layerRoot = boundary.isConnected ? doc : boundary;
	const isModal = (el: Element) => {
		if (el.getAttribute('aria-modal') === 'true') return true;
		if (!el.matches('dialog[open]')) return false;
		try {
			return el.matches(':modal');
		} catch {
			return false;
		}
	};
	const overlays = includingRoot(layerRoot, 'dialog[open], [aria-modal="true"]')
		.filter((el) => isModal(el) && !el.matches('[data-closed]') && visible(el)
			&& (el.matches(markers) || el.querySelector(markers)));
	const topDialog = overlays.reduce<Element | undefined>((top, el) => {
		if (!top || top.contains(el)) return el;
		if (el.contains(top)) return top;
		const zIndex = (node: Element) => Number(win?.getComputedStyle(node).zIndex) || 0;
		return zIndex(el) >= zIndex(top) ? el : top;
	}, undefined);
	const layer = topDialog ?? includingRoot(layerRoot, '[data-slot="stack-card"][data-is-top="true"]')
		.filter(visible).at(-1);
	if (layer && !layer.contains(boundary) && !boundary.contains(layer)) return snapshot;
	const scanRoot = layer && boundary.contains(layer) ? layer : boundary;
	const stateFlags: PageContextState[] = ['selected', 'active', 'editing', 'open'];
	const stateOf = (el: Element) => {
		const state = new Set(attr(el, 'state')?.split(/\s+/).filter(
			(flag): flag is PageContextState => stateFlags.includes(flag as PageContextState),
		));
		if (el.getAttribute('aria-selected') === 'true') state.add('selected');
		const current = el.getAttribute('aria-current');
		if (current && current !== 'false') state.add('active');
		return [...state];
	};
	const extraOf = (el: Element, legacy = false) => {
		const extraPrefix = legacy ? 'data-chat-' : prefix + 'x-';
		const entries: [string, string][] = [];
		for (const { name, value } of el.attributes) {
			if (!name.startsWith(extraPrefix) || (legacy && name === 'data-chat-component')) continue;
			const key = name.slice(extraPrefix.length);
			if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 64) continue;
			if (entries.length === 8) {
				snapshot.truncated = true;
				break;
			}
			const cleaned = clean(value);
			if (cleaned !== undefined) entries.push([key, cleaned]);
		}
		return entries.length ? Object.fromEntries(entries) as Extra : undefined;
	};
	const inherited = (el: Element, name: string) => {
		for (let node: Element | null = el; node; node = node.parentElement) {
			const value = attr(node, name);
			if (value !== undefined) return value;
		}
		return undefined;
	};
	const scopeAt = (el: Element): PageContextScopeInfo => {
		const api = inherited(el, 'api');
		const databaseId = inherited(el, 'database-id');
		const orgId = inherited(el, 'org-id');
		const scope = el.closest('[data-page-context="scope"]');
		const extra = scope ? extraOf(scope) : undefined;
		return {
			...(api && { api }),
			...(databaseId && { databaseId }),
			...(orgId && { orgId }),
			...(extra && { extra }),
		};
	};
	const readJson = (raw: string | null, maxLength: number): unknown => {
		if (!raw) return undefined;
		if (raw.length > maxLength) {
			snapshot.truncated = true;
			return undefined;
		}
		try {
			return JSON.parse(raw, (_key, value: unknown) => {
				if (typeof value === 'string') return clean(value, maxLength) ?? '';
				if (value && typeof value === 'object' && !Array.isArray(value)) {
					return Object.fromEntries(Object.keys(value).sort().map(
						(key) => [clean(key, maxLength) ?? '', (value as Record<string, unknown>)[key]],
					));
				}
				return value;
			});
		} catch {
			return undefined;
		}
	};
	const selection = win?.getSelection();
	const ranges = selection && !selection.isCollapsed
		? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index))
		: [];
	const clips = /^(hidden|scroll|auto|clip)$/;
	const inVisibleRegion = (el: Element) => {
		if (!win) return true;
		let { left, right, top, bottom, width, height } = el.getBoundingClientRect();
		if (width <= 0 || height <= 0) return true;
		left = Math.max(left, 0);
		right = Math.min(right, win.innerWidth);
		top = Math.max(top, 0);
		bottom = Math.min(bottom, win.innerHeight);
		for (let ancestor = el.parentElement; ancestor && left < right && top < bottom; ancestor = ancestor.parentElement) {
			const { overflow, overflowX, overflowY } = win.getComputedStyle(ancestor);
			const [horizontal = '', vertical = horizontal] = overflow.split(/\s+/);
			const clipX = clips.test(overflowX || horizontal);
			const clipY = clips.test(overflowY || vertical);
			if (!clipX && !clipY) continue;
			const bounds = ancestor.getBoundingClientRect();
			if (clipX) {
				left = Math.max(left, bounds.left);
				right = Math.min(right, bounds.right);
			}
			if (clipY) {
				top = Math.max(top, bounds.top);
				bottom = Math.min(bottom, bounds.bottom);
			}
		}
		return left < right && top < bottom;
	};
	const rankOf = (el: Element, state: PageContextState[]) => {
		if (state.length) return 0;
		if (doc.activeElement && el.contains(doc.activeElement)) return 1;
		if ((opts?.pointer && el.contains(opts.pointer)) || ranges.some((range) => range.intersectsNode(el))) return 2;
		const rect = el.getBoundingClientRect();
		if (win && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 &&
			rect.top < win.innerHeight && rect.left < win.innerWidth) return 3;
		return 4;
	};
	const views: PageContextView[] = [];
	const collections = new Map<Element, PageContextCollection>();
	const candidates = new Map<Element, {
		record: PageContextRecord;
		rank: number;
		rawId: string;
		key: string;
		collection?: Element;
	}>();
	let firstContext: Element | undefined;
	const nodes = includingRoot(scanRoot, markers).filter(visible);
	for (const el of nodes) {
		const kind = el.getAttribute('data-page-context');
		const legacyView = kind ? undefined : clean(el.getAttribute('data-chat-component'));
		if (legacyView) {
			views.push({ view: legacyView, extra: extraOf(el, true) });
			continue;
		}
		if (kind === 'scope' || kind === 'view' || kind === 'collection' || kind === 'record') {
			firstContext ??= el;
		}
		if (kind === 'view') {
			const view = attr(el, 'view');
			if (view) views.push({ view, label: attr(el, 'label'), extra: extraOf(el) });
		}
		if (kind !== 'collection' && kind !== 'record') continue;
		const entity = inherited(el, 'entity');
		if (!entity) continue;
		const api = inherited(el, 'api');
		if (kind === 'collection') {
			const rawCount = el.getAttribute(prefix + 'count');
			const count = rawCount && /^\d+$/.test(rawCount) ? Number(rawCount) : NaN;
			const query = readJson(el.getAttribute(prefix + 'query'), 1024);
			collections.set(el, {
				entity, api, visibleIds: [], extra: extraOf(el),
				...(Number.isSafeInteger(count) && { count }),
				...(query !== undefined && { query }),
			});
			continue;
		}
		const raw = el.getAttribute(prefix + 'id');
		if (raw && raw.length > 512) {
			snapshot.truncated = true;
			continue;
		}
		const rawId = clean(raw, 512);
		if (!rawId) continue;
		const parsed = rawId.startsWith('{') ? readJson(rawId, 512) : undefined;
		const id: RecordId = parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : rawId;
		const key = JSON.stringify([entity, id]);
		const state = stateOf(el);
		const collectionEl = el.parentElement?.closest('[data-page-context="collection"]');
		const collection = collectionEl ? collections.get(collectionEl) : undefined;
		candidates.set(el, {
			record: {
				entity, id, api, databaseId: inherited(el, 'database-id'), orgId: inherited(el, 'org-id'),
				label: attr(el, 'label'), state: state.length ? state : undefined, extra: extraOf(el),
			},
			rank: rankOf(el, state), rawId: typeof id === 'string' ? rawId : JSON.stringify(id), key,
			collection: collectionEl && collection?.entity === entity && collection.api === api ? collectionEl : undefined,
		});
	}
	for (const el of nodes) {
		const kind = el.getAttribute('data-page-context');
		if (kind !== 'field' && kind !== 'action') continue;
		const owner = el.parentElement?.closest('[data-page-context="record"]');
		const candidate = owner ? candidates.get(owner) : undefined;
		if (!candidate) continue;
		if (kind === 'field') {
			const field = attr(el, 'field');
			if (field) (candidate.record.fields ??= []).push({ field, ref: attr(el, 'ref'), extra: extraOf(el) });
		} else {
			const action = attr(el, 'action');
			if (action && !candidate.record.actions?.includes(action)) (candidate.record.actions ??= []).push(action);
		}
		const state = stateOf(el);
		if (state.length) {
			candidate.record.state = [...new Set([...(candidate.record.state ?? []), ...state])];
			candidate.rank = 0;
		}
	}

	const ranked = [...candidates].sort(([, a], [, b]) => a.rank - b.rank);
	const context = ranked[0] && ranked[0][1].rank < 3 ? ranked[0][0] : firstContext ?? (named(scanRoot) ? scanRoot : undefined);
	if (context && visible(context)) {
		snapshot.scope = scopeAt(context);
		if (!fits()) {
			snapshot.scope = {};
			snapshot.truncated = true;
		}
	}
	const retained = new Set<string>();
	const reserve = (key: string) => {
		if (retained.has(key)) return true;
		if (retained.size < maxRecords) return true;
		snapshot.truncated = true;
		return false;
	};
	for (const [, { key, rank, record }] of ranked) {
		if (rank >= 3) break;
		if (!retained.has(key) && reserve(key) && append(snapshot.focus, record)) retained.add(key);
	}
	const includedCollections = new Set<Element>();
	for (const [el, collection] of collections) {
		if (append(snapshot.collections, collection)) includedCollections.add(el);
	}
	for (const view of views) append(snapshot.views, view);

	const collectionKeys = new Map<Element, Set<string>>();
	const collectionOrder = new Map<Element, Map<string, number>>();
	for (const { collection, rawId } of candidates.values()) {
		if (!collection) continue;
		const order = collectionOrder.get(collection) ?? new Map<string, number>();
		if (!order.has(rawId)) order.set(rawId, order.size);
		collectionOrder.set(collection, order);
	}
	for (const [el, { collection, key, rank, rawId, record }] of ranked) {
		if (collection && includedCollections.has(collection)) {
			const keys = collectionKeys.get(collection) ?? new Set<string>();
			if (!keys.has(key) && inVisibleRegion(el) && reserve(key) && append(collections.get(collection)!.visibleIds, rawId)) {
				keys.add(key);
				collectionKeys.set(collection, keys);
				retained.add(key);
			}
		} else if (rank >= 3 && !retained.has(key) && reserve(key) && append(snapshot.records, record)) {
			retained.add(key);
		}
	}
	for (const [el, order] of collectionOrder) {
		collections.get(el)!.visibleIds.sort((a, b) => order.get(a)! - order.get(b)!);
	}
	return snapshot;
}
