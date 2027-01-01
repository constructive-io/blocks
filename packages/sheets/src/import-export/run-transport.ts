// The writes of an import that can be undone, for one table. Reads and writes go
// through the sheets adapter, so every document comes from the table model. Row
// ids are the primary key as text, so a manifest stays plain JSON.

import { CELL_ERRORS_KEY, getErrorCode, isAuthenticationError, TableModelError, type ColumnModel, type TableModel } from '@constructive-io/data';
import { defaultClassifyError, type ClassifiedError, type ImportRunTransport } from '@constructive-io/tabular-import';

import type { AdapterTableContext, SheetsBackendAdapter } from '../adapter/sheets-adapter';
import { parseColumnInput } from '../cell-types/column-value';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import { writeErrorMessages } from '../grid/feedback/write-errors';

type Values = Record<string, unknown>;

export interface RunTransport extends ImportRunTransport {
	runId: string;
	/** The manifest's table name: `TableModel.key`. */
	table: string;
	primaryKey: readonly string[];
	/** The id of a returned row, or '' when it lacks its key. */
	idOf: (row: Values) => string;
}

/** A column that takes `remote` of the parent record whose id it is given. */
export interface ReferencedValue {
	column: string;
	remote: string;
	parent: RunTransport;
}

const CANCELLED = Symbol('cancelled before the write was sent');

export const newImportRunId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const isNetworkError = (error: unknown) =>
	getErrorCode(error) === 'NETWORK_ERROR' || /\b(?:load failed|failed to fetch|fetch failed|networkerror)\b/i.test(String(error));

/** A write that may have committed although it failed here. */
export const isAmbiguousWrite = (error: unknown) => isNetworkError(error) || defaultClassifyError(error).kind === 'unconfirmed';

/** Refused sign-ins stop a run; a lost response is never sent again. */
export function classifyWriteError(error: unknown, operation: 'create' | 'delete' = 'create'): ClassifiedError {
	if (error === CANCELLED) return { kind: 'not_sent', message: '' };
	const message = writeErrorMessages(error, operation).join(' ');
	if (isAuthenticationError(error) || getErrorCode(error) === 'ACCESS_SUSPENDED') return { kind: 'fatal', message };
	if (isAmbiguousWrite(error)) return { kind: 'unconfirmed', message };
	return { ...defaultClassifyError(error), message };
}

/** Whether the writes of an import into this table can be recorded and undone. */
export function canTrackImport(model: TableModel, updates: boolean): boolean {
	const { list, create, update, delete: remove } = model.operations;
	return Boolean(model.primaryKey.length && list?.filter && create && remove && (!updates || update));
}

/** The filter that matches rows having exactly these column values. */
function equalWhere(model: TableModel, values: Values): Values {
	return Object.fromEntries(Object.entries(values).map(([name, value]) => {
		const column = model.columns.find((candidate) => candidate.name === name);
		const operators = column?.filter?.operators.map((operator) => operator.name) ?? [];
		const operator = ['equalTo', 'eq', 'in'].find((candidate) => operators.includes(candidate));
		if (!column?.filter || !operator) throw new Error(`Records of ${model.name} cannot be looked up by ${name}.`);
		const parsed = typeof value === 'string' ? parseColumnInput(column, value, { fromText: true }) : null;
		if (parsed?.ok === false) throw new Error(parsed.reason);
		const wanted = parsed ? parsed.value : value;
		return [column.filter.field, { [operator]: operator === 'in' ? [wanted] : wanted }];
	}));
}

/** An integer column takes a number; a parent's id arrives as text. */
function coerce(columns: readonly ColumnModel[], values: Values): Values {
	return Object.fromEntries(Object.entries(values).map(([name, value]) => {
		const integer = columns.find((column) => column.name === name)?.value.kind === 'integer';
		return [name, integer && typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value];
	}));
}

export function createRunTransport(
	ctx: AdapterTableContext,
	adapter: SheetsBackendAdapter,
	execute: SheetsExecuteFn,
	runId: string,
	referenced: readonly ReferencedValue[] = [],
	signal?: AbortSignal,
): RunTransport {
	const { model } = ctx;
	const primaryKey = model.primaryKey;
	const readable = model.columns.filter((column) => column.readable);

	const idOf = (row: Values): string => {
		if (primaryKey.some((name) => row[name] === null || row[name] === undefined)) return '';
		return primaryKey.length === 1
			? String(row[primaryKey[0]!])
			: JSON.stringify(Object.fromEntries(primaryKey.map((name) => [name, row[name]])));
	};
	const keyOf = (id: string): Record<string, string | number> => primaryKey.length === 1
		? coerce(model.columns, { [primaryKey[0]!]: id }) as Record<string, string | number>
		: JSON.parse(id) as Record<string, string | number>;
	const find = async (where: Values, columns: readonly string[]) =>
		(await adapter.listRows(ctx, { where, columns, limit: 2, includeTotalCount: false }, execute)).rows;
	// A cell the API could not serve reads as null; left out, it is never overwritten or restored.
	const readRow = async (id: string) => {
		const row = (await find(equalWhere(model, keyOf(id)), readable.map((column) => column.name)))[0];
		if (!row) return null;
		const unserved = row[CELL_ERRORS_KEY] as Values | undefined;
		return Object.fromEntries(Object.entries(row).filter(([name]) => !unserved?.[name]));
	};

	const withReferenced = async (values: Values): Promise<Values> => {
		const next = { ...values };
		for (const { column, remote, parent } of referenced) {
			if (next[column] === undefined || next[column] === null) continue;
			// Nothing is written yet, so a failed read refuses the row rather than leaving it unconfirmed.
			const value = (await parent.readRow!(String(next[column])).catch((): null => null))?.[remote];
			if (value === undefined || value === null) throw new Error(`The referenced ${remote} of the parent record could not be read.`);
			next[column] = value;
		}
		return next;
	};

	return {
		runId,
		table: model.key,
		primaryKey,
		idOf,
		async createOne(values) {
			const resolved = await withReferenced(values);
			if (signal?.aborted) throw CANCELLED;
			const row = await adapter.createRow<Values>(ctx, coerce(model.columns, resolved), execute);
			return row ? idOf(row) : '';
		},
		async findByMatchKey(values) {
			const rows = await find(equalWhere(model, values), [...primaryKey]);
			if (rows.length > 1) throw new Error(`More than one record of ${model.name} matches.`);
			return rows[0] ? idOf(rows[0]) : null;
		},
		readRow,
		async updateOne(id, patch) {
			const resolved = await withReferenced(patch);
			if (signal?.aborted) throw CANCELLED;
			await adapter.updateRow(ctx, keyOf(id), coerce(model.columns, resolved), execute);
		},
		async deleteOne(id) {
			try {
				await adapter.deleteRow(ctx, keyOf(id), execute);
			} catch (error) {
				// A row that is already gone, for example by a cascade, is deleted.
				if (!(error instanceof TableModelError && error.code === 'WRITE_NOT_APPLIED') || await readRow(id) !== null) throw error;
			}
		},
	};
}
