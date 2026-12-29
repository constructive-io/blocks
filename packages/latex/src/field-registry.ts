import { createReactFormFieldRegistry, defineReactFormField, type ReactFormFieldPlugin } from 'blocks-renderer';
import { Sigma } from 'lucide-react';

import { latexSyntaxError } from './diagnostics';
import { LatexFormulaField } from './formula-field';
import { formulaContent, readFormula, type LatexFormulaValue } from './value';

const latexColumnTypes = ['text', 'varchar', 'jsonb', 'json'];
const scalarColumnTypes = new Set([...latexColumnTypes, 'character varying', 'string']);

export const latexFormulaField = defineReactFormField<Record<string, unknown>, LatexFormulaValue>({
	type: 'latex:FormulaField',
	category: 'field',
	component: LatexFormulaField,
	defaultValue: () => '',
	validate(value, _props, { required }) {
		const formula = readFormula(value);
		if (!formula.source.trim()) return required ? 'LaTeX source is required.' : null;
		return latexSyntaxError(formulaContent(formula));
	},
	supportedColumnTypes: latexColumnTypes,
	match({ format, columnName, pgType, udtName, gqlType, subtype, nodeType, jsonSchema, isArray }) {
		if (isArray || jsonSchema?.type === 'array' || !(/^(?:latex|tex)$/i.test(format ?? '') ||
			/(?:latex|formula)|(?:^|[^a-z])tex(?:$|[^a-z])/i.test(columnName ?? ''))) return false;
		const types = [pgType, udtName, gqlType, subtype, nodeType].flatMap((value) => {
			const type = value?.trim().toLowerCase().replace(/^pg_catalog\./, '').replace(/\(\d+\)$/, '').replace(/!$/, '');
			return type ? [type] : [];
		});
		if (types.some((type) => !scalarColumnTypes.has(type))) return false;
		const json = types.some((type) => type === 'json' || type === 'jsonb') || jsonSchema?.type === 'object';
		return json ? { matched: true, props: { storage: 'object' } } : true;
	},
	toColumns({ props }) {
		return props.name ? [{ name: props.name, pgType: props.storage === 'object' ? 'jsonb' : 'text', nullable: !props.required }] : [];
	},
	palette: {
		label: 'LaTeX formula',
		description: 'Author LaTeX math and interactive macros with live preview.',
		icon: Sigma,
		category: 'field',
		keywords: ['latex', 'tex', 'math', 'formula', 'equation'],
	},
});

export const latexFormFieldPlugin: ReactFormFieldPlugin = { name: 'latex', fields: [latexFormulaField] };

export function createLatexFormFieldRegistry() {
	return createReactFormFieldRegistry([latexFormFieldPlugin]);
}
