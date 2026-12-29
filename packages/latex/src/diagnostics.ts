import Latex2JS from 'latex2js';

const Parser = (Latex2JS as typeof Latex2JS & { default?: typeof Latex2JS }).default ?? Latex2JS;

export function latexSyntaxError(source: string): string | null {
	try {
		const parser = new Parser();
		parser.escapeHtml = true;
		parser.parse(source);
		return parser.lastDiagnostics.find(({ severity, message }) =>
			severity === 'error' ||
			/^(?:unclosed (?:environment |\\begin\{)|unexpected \\end\{|\\end\{[^}]+\} does not match \\begin\{)/.test(message)
		)?.message ?? null;
	} catch (error) {
		return error instanceof Error ? error.message : 'Invalid LaTeX source.';
	}
}
