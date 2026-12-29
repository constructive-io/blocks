export interface PageContextScopeInfo {
	api?: string;
	databaseId?: string;
	orgId?: string;
	extra?: Record<string, string>;
}

function attributes(kind: string, values: Record<string, string | undefined>) {
	return {
		'data-page-context': kind,
		...Object.fromEntries(
			Object.entries(values).flatMap(([name, value]) =>
				value === undefined ? [] : [[`data-page-context-${name}`, value]],
			),
		),
	};
}

export const pageContext = {
	scope({ api, databaseId, orgId, extra }: PageContextScopeInfo) {
		const extensions = Object.fromEntries(
			Object.entries(extra ?? {}).flatMap(([name, value]) =>
				/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) ? [[`x-${name}`, value]] : [],
			),
		);
		return attributes('scope', { api, 'database-id': databaseId, 'org-id': orgId, ...extensions });
	},
	view({ view, label }: { view: string; label?: string }) {
		return attributes('view', { view, label });
	},
	collection({ entity }: { entity: string }) {
		return attributes('collection', { entity });
	},
	record({ entity, id }: { entity: string; id: string | Record<string, unknown> }) {
		return attributes('record', { entity, id: typeof id === 'string' ? id : JSON.stringify(id) });
	},
	field({ field }: { field: string }) {
		return attributes('field', { field });
	},
};
