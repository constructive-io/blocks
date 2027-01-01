// The rows of a file that were not imported, as a file to correct and import
// again: the original columns and cells, and a last column with the reasons.

import { writeCsv } from '@constructive-io/tabular-import';

import type { DelimitedTable } from './delimited-text';
import { NOT_SENT_REASON } from './files';
import { protectFormulaText, type CsvExportOptions } from './formula-protection';

export const FAILED_ROW_REASON_COLUMN = 'Import error';

export interface FailedRowIssue {
	/** Row number of the file (the header is row 1). */
	row: number;
	/** The column, or '' for a problem of the whole row. */
	column: string;
	reason: string;
}

/**
 * Cells are written as they were read, so that a corrected file imports the same
 * values; `protectFormulas` changes cells that start like a formula. The reasons
 * are always protected. The reasons of an earlier import are replaced.
 */
export function failedRowsCsv(
	table: Pick<DelimitedTable, 'header' | 'records'>,
	issues: readonly FailedRowIssue[],
	notSent: readonly number[] = [],
	{ protectFormulas = false }: CsvExportOptions = {},
): string {
	const reasons = new Map<number, Set<string>>();
	const add = (row: number, reason: string) => reasons.set(row, (reasons.get(row) ?? new Set()).add(/[.!?]$/.test(reason) ? reason : `${reason}.`));
	for (const { row, column, reason } of issues) add(row, column ? `${column}: ${reason}` : reason);
	for (const row of notSent) add(row, NOT_SENT_REASON);

	const failed = table.records.filter(({ row }) => reasons.has(row));
	const width = Math.max(table.header.length, ...failed.map(({ fields }) => fields.length));
	const earlier = table.header.indexOf(FAILED_ROW_REASON_COLUMN);
	const cellsOf = (fields: readonly string[]) => Array.from({ length: width }, (_, index) => fields[index] ?? '')
		.filter((_, index) => index !== earlier)
		.map((cell) => protectFormulas ? protectFormulaText(cell) : cell);
	return writeCsv([
		[...cellsOf(table.header), FAILED_ROW_REASON_COLUMN],
		...failed.map(({ row, fields }) => [...cellsOf(fields), protectFormulaText([...reasons.get(row)!].join(' '))]),
	], { protectFormulas: false });
}
