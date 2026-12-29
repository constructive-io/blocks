export interface LatexFormulaDocument {
	source: string;
	displayMode?: boolean;
	macros?: Record<string, string>;
}

export type LatexFormulaValue = string | LatexFormulaDocument;

export function readFormula(value: unknown): LatexFormulaDocument {
	if (typeof value === 'string') return { source: value };
	if (!value || typeof value !== 'object' || !('source' in value) || typeof value.source !== 'string') {
		return { source: '' };
	}
	const displayMode = 'displayMode' in value && typeof value.displayMode === 'boolean' ? value.displayMode : undefined;
	const macros = 'macros' in value && value.macros && typeof value.macros === 'object'
		? Object.fromEntries(Object.entries(value.macros).filter((entry): entry is [string, string] =>
			/^\\?[a-z]+$/i.test(entry[0]) && typeof entry[1] === 'string'))
		: undefined;
	return {
		source: value.source,
		...(displayMode === undefined ? {} : { displayMode }),
		...(macros ? { macros } : {}),
	};
}

export function formulaContent({ source, displayMode, macros }: LatexFormulaDocument): string {
	const body = displayMode === undefined ? source : displayMode ? '$$' + source + '$$' : '$' + source + '$';
	const definitions = Object.entries(macros ?? {}).map(([name, replacement]) =>
		'\\newcommand{\\' + name.replace(/^\\/, '') + '}{' + replacement + '}');
	return definitions.length ? '$' + definitions.join('') + '$\n' + body : body;
}
