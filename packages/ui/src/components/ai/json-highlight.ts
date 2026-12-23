'use client';

const TOKEN =
	/("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g;

/** True for the language labels that CodeBlock renders with highlightJson. */
export function isJsonLanguage(language?: string): boolean {
	return language?.toLowerCase().trim() === 'json';
}

function escapeHtml(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function token(kind: string, text: string): string {
	return `<span class="sh__token--${kind}" style="color:var(--sh-${kind})">${escapeHtml(text)}</span>`;
}

function highlightLine(line: string): string {
	let html = '';
	let last = 0;
	for (const match of line.matchAll(TOKEN)) {
		const [whole, string, colon, number, literal, sign] = match;
		html += escapeHtml(line.slice(last, match.index));
		if (string !== undefined) {
			html += colon === undefined ? token('string', string) : token('property', string);
			if (colon !== undefined) html += token('sign', colon);
		} else if (number !== undefined) {
			html += token('class', number);
		} else if (literal !== undefined) {
			html += token('keyword', literal);
		} else {
			html += token('sign', sign);
		}
		last = match.index + whole.length;
	}
	return html + escapeHtml(line.slice(last));
}

/** The HTML of `code` as sugar-high lines: keys, strings, numbers, literals, and signs. */
export function highlightJson(code: string): string {
	return code
		.split('\n')
		.map((line) => `<span class="sh__line">${highlightLine(line)}</span>`)
		.join('\n');
}
