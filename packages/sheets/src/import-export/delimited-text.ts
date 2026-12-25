import {
	detectDelimiter,
	parseDelimited as parseRecords,
	readDelimitedTable as readTable,
	writeCsv,
	type DelimitedRecord,
	type DelimitedTable,
	type Delimiter,
} from '@constructive-io/tabular-import';

export { DELIMITERS, detectDelimiter, writeDelimited } from '@constructive-io/tabular-import';
export type { DelimitedRecord, DelimitedTable, Delimiter } from '@constructive-io/tabular-import';

function isNonEmptyRecord({ fields }: DelimitedRecord): boolean {
	return fields.length > 1 || fields[0] !== '';
}

/** Sheets treats a single quoted empty field as a blank line. */
export function parseDelimited(text: string, delimiter: Delimiter): DelimitedRecord[] {
	return parseRecords(text, delimiter).filter(isNonEmptyRecord);
}

export function readDelimitedTable(text: string, delimiter: Delimiter = detectDelimiter(text)): DelimitedTable {
	const table = readTable(text, delimiter);
	const records = table.records.filter(isNonEmptyRecord);
	if (table.header.length === 1 && table.header[0] === '') {
		const [header, ...rest] = records;
		return { ...table, header: header?.fields ?? [], records: rest };
	}
	return { ...table, records };
}

export function csvFileText(records: readonly (readonly string[])[]): string {
	return writeCsv(records, { protectFormulas: false });
}
