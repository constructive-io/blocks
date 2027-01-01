// The importer without its dialog, for command-line tools, desktop processes and
// plugins: `@constructive-io/sheets/import`. Nothing here loads React.

import { readSource, sheetNameOf } from './read-source';
import type { WorkbookSheet } from './workbook-import';

export { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';
export type { SheetsBackendAdapter } from '../adapter/sheets-adapter';
export type { SheetsExecuteFn } from '../context/sheets-execute';
export type { DelimitedTable, Delimiter } from './delimited-text';
export { FAILED_ROW_REASON_COLUMN, failedRowsCsv, type FailedRowIssue } from './failed-rows';
export type { ImportMapping } from './import-targets';
export { defaultSplitKey, detectSplits, splittableRelations, uniqueKeysIn, type SheetSplit, type SplitConflicts, type UniqueKeys } from './sheet-split';
export {
	matchSheets,
	planWorkbookWrite,
	type SheetMatch,
	type WorkbookSheet,
	type WorkbookTableWrite,
	type WorkbookWriteInput,
	type WorkbookWritePlan,
} from './workbook-import';
export {
	executeWorkbookWrite,
	prepareWorkbookWrite,
	undoImport,
	workbookDuplicates,
	workbookFailedRows,
	type ExecuteWorkbookWriteOptions,
	type FailedRowsFile,
	type ImportBackend,
	type PrepareWorkbookOptions,
} from './workbook-run';
export type { DuplicateMode, ImportRunManifest, RollbackResult, WorkbookExecutionResult, WorkbookTableResult } from '@constructive-io/tabular-import';

/** Read delimited text as a sheet named after its file. Throws when it holds no table. */
export function readSheet(text: string, fileName: string): WorkbookSheet {
	const source = readSource(text, fileName, undefined, true);
	if (typeof source === 'string') throw new Error(`${fileName}: ${source}`);
	return { name: sheetNameOf(fileName), table: source.table };
}
