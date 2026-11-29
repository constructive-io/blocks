// Which files table a file column uploads into: `resolveFilesTable` over the storage service's
// `_meta`, with the binding the server gives the column (`MetaField.file`) and the host's choices
// for it (`SheetsConfig.upload`). A column bound to a bucket only uses the bucket the upload goes
// to: the host's bucket for the column, else the bound one.

import { metaTablesOf, resolveFilesTable, type ColumnModel } from '@constructive-io/data';

import type { SheetsBackendAdapter } from '../adapter/sheets-adapter';
import type { SheetsStorageTransport } from '../context/sheets-context';
import { planeHoldsBucket } from './bucket-limits';
import { loadPlaneDetails, type StorageCatalog, type StoragePlane } from './storage-catalog';
import type { ResolvedUploadChoices } from './upload-config';

export type UploadBinding =
	| { status: 'plane'; plane: StoragePlane }
	/** The storage `_meta` names no upload mutation: the fallback discovery decides (one plane only). */
	| { status: 'discovery' }
	| { status: 'unavailable'; reason: string };

export async function resolveUploadBinding(
	storage: SheetsStorageTransport,
	adapter: Pick<SheetsBackendAdapter, 'fetchTableModel' | 'listRows'>,
	column: Pick<ColumnModel, 'value'>,
	catalog: StorageCatalog,
	choices: ResolvedUploadChoices,
): Promise<UploadBinding> {
	const file = column.value.file;
	if (!file) return { status: 'unavailable', reason: 'This column does not hold files.' };
	if (catalog.source === 'discovery') return { status: 'discovery' };
	const tables = metaTablesOf(catalog.meta);
	const planes = new Map(catalog.planes.map((plane) => [plane.filesType, plane]));
	const resolution = await resolveFilesTable({
		binding: { filesType: file.filesType ?? choices.filesType, bucketKey: file.bucketKey ? choices.bucketKey : null },
		filesTables: tables.filter((table) => planes.has(table.name)),
		tables,
		holdsBucket: async (table, bucketKey) =>
			planeHoldsBucket(storage, adapter, await loadPlaneDetails(storage, adapter, catalog, planes.get(table.name)!), bucketKey),
		fallbackFilesType: choices.defaultFilesType,
	});
	return resolution.status === 'found' ? { status: 'plane', plane: planes.get(resolution.table.name)! } : resolution;
}
