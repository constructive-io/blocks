// A file or pasted text, read into a header and records.

import { readDelimitedTable, type DelimitedTable, type Delimiter } from './delimited-text';
import { NOT_UTF8_WARNING } from './files';

export interface ImportSource {
	/** The file name, or "Pasted text". */
	name: string;
	text: string | null;
	table: DelimitedTable;
	/** Problems that do not stop the import, such as characters that could not be read. */
	warnings: readonly string[];
}

/** What a UTF-8 reader puts in place of bytes it cannot decode. */
const REPLACEMENT_CHARACTER = '\uFFFD';

/** The rows of the text, or why it cannot be imported. */
export function readSource(text: string, name: string, delimiter?: Delimiter, allowHeaderOnly = false): ImportSource | string {
	const table = readDelimitedTable(text, delimiter);
	if (table.header.every((cell) => cell.trim() === '')) return 'There are no rows to import. The first row must name the columns.';
	if (!allowHeaderOnly && table.records.length === 0) return 'There is a header row, but no rows under it to import.';
	if (table.unclosedQuoteRow !== null) {
		return `A quoted value that starts on row ${table.unclosedQuoteRow} is never closed. Check the quotes in the file and try again.`;
	}
	return { name, text, table, warnings: text.includes(REPLACEMENT_CHARACTER) ? [NOT_UTF8_WARNING] : [] };
}

/** The sheet name of a file: its name without the extension. */
export const sheetNameOf = (fileName: string): string => fileName.replace(/\.(csv|tsv|txt)$/i, '');
