function readPostgresArray(text: string): unknown[] | null {
	if (!text.endsWith('}')) return null;
	const body = text.slice(1, -1);
	if (!body.trim()) return [];
	const items: unknown[] = [];
	const element = /\s*(?:"((?:\\[\s\S]|[^"\\])*)"|((?:\\[\s\S]|[^"\\{},])+?))\s*(,|$)/y;

	while (element.lastIndex < body.length) {
		const match = element.exec(body);
		if (!match) return null;
		const [, quoted, unquoted, separator] = match;
		if (unquoted !== undefined && !unquoted.trim()) return null;
		const raw = quoted ?? unquoted!;
		items.push(quoted === undefined && /^null$/i.test(raw) ? null : raw.replace(/\\([\s\S])/g, '$1'));
		if (separator && element.lastIndex === body.length) return null;
	}
	return items;
}

export function readArrayValue(value: unknown): unknown[] | null {
	if (Array.isArray(value)) return value;
	if (typeof value !== 'string') return null;
	const text = value.trim();
	if (text.startsWith('{')) return readPostgresArray(text);
	if (text.startsWith('[')) {
		try {
			const parsed: unknown = JSON.parse(text);
			return Array.isArray(parsed) ? parsed : null;
		} catch {
			return null;
		}
	}
	return null;
}
