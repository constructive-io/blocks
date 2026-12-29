type PageContextKind = 'view' | 'collection' | 'record' | 'field' | 'action';
export type PageContextState = 'selected' | 'active' | 'editing' | 'open';

type AttributeName =
	| 'view' | 'entity' | 'count' | 'query'
	| 'id' | 'label' | 'field' | 'ref' | 'state' | 'action' | `x-${string}`;

type PageContextAttributes<K extends PageContextKind> = {
	'data-page-context': K;
} & Partial<Record<`data-page-context-${AttributeName}`, string>>;

type NodeOptions = {
	state?: readonly PageContextState[];
	extra?: Readonly<Record<string, string | number | boolean>>;
};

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
	view(options: { view: string; label?: string } & NodeOptions) {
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
	field(options: { field: string; ref?: string } & NodeOptions) {
		return toAttributes('field', options, { field: options.field, ref: options.ref });
	},
	action(options: { action: string } & NodeOptions) {
		return toAttributes('action', options, { action: options.action });
	},
};
