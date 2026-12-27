// Undo of one import run. A partly undone run keeps what remains, so it can be
// tried again.

import { useCallback, useRef, useState } from 'react';

import type { TableModel } from '@constructive-io/data';
import { rollbackImportRun, type ImportRunManifest, type RollbackResult } from '@constructive-io/tabular-import';

import { useSheetsAdapter } from '../adapter/use-sheets-adapter';
import { useSheetsContext } from '../context/sheets-context';
import { classifyWriteError, createRunTransport } from './run-transport';

export interface ImportUndo {
	/** Whether the run wrote something that can still be undone. */
	available: boolean;
	running: boolean;
	/** Totals over every attempt, with the failures of the last one. */
	result: RollbackResult | null;
	undo: () => Promise<void>;
}

const hasWrites = (manifest: ImportRunManifest) => manifest.tables.some((table) => table.created.length || table.updated.length);

export function useImportUndo(onUndone: (models: readonly TableModel[]) => Promise<unknown>) {
	const adapter = useSheetsAdapter();
	const { execute } = useSheetsContext();
	const [run, setRun] = useState<{ manifest: ImportRunManifest; models: ReadonlyMap<string, TableModel> } | null>(null);
	const [result, setResult] = useState<RollbackResult | null>(null);
	const [running, setRunning] = useState(false);
	const busyRef = useRef(false);

	const track = useCallback((manifest: ImportRunManifest | undefined, models: ReadonlyMap<string, TableModel>) => {
		setResult(null);
		setRun(manifest ? { manifest, models } : null);
	}, []);

	const manifest = result?.remaining ?? run?.manifest;
	const available = Boolean(run && manifest && hasWrites(manifest) && manifest.tables.every(({ table, updated }) => {
		const operations = run.models.get(table)?.operations;
		return operations?.delete && (!updated.length || operations.update);
	}));

	const undo = useCallback(async () => {
		if (!run || !manifest || busyRef.current) return;
		busyRef.current = true;
		setRunning(true);
		try {
			const next = await rollbackImportRun(manifest, (table) => {
				const model = run.models.get(table)!;
				return createRunTransport({ model, tableName: table }, adapter, execute, manifest.runId);
			}, { classifyError: (error) => classifyWriteError(error, 'delete') });
			setResult((previous) => ({
				...next,
				deleted: next.deleted + (previous?.deleted ?? 0),
				restored: next.restored + (previous?.restored ?? 0),
			}));
			await onUndone(manifest.tables.flatMap<TableModel>(({ table }) => run.models.get(table) ?? []));
		} finally {
			busyRef.current = false;
			setRunning(false);
		}
	}, [adapter, execute, manifest, onUndone, run]);

	return { track, undo: { available, running, result, undo } satisfies ImportUndo };
}
