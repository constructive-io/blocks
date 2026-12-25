// Download URLs for stored files, read in batches through the model of the
// files table: its list field, its filter argument, its key column and the
// download URL field `_meta.storage` names. One request per batch with the
// key's `in` operator; one request per file when the key filter has only
// `equalTo`. A file the reader cannot see, or a field the schema lacks, simply
// has no URL: the cell then shows the file's name.

import { buildDownloadUrlsDocument, type TableModel } from '@constructive-io/data';

import type { SheetsStorageTransport } from '../context/sheets-context';
import type { SheetsExecuteFn } from '../context/sheets-execute';
import { fileKeyField, type PlaneDetails } from './storage-catalog';

/** Where download URLs are read: an executor and the files table model on that API. */
export interface DownloadUrlSource {
	execute: SheetsExecuteFn;
	files: TableModel;
	/** Field on the files type that returns the URL; checked against the schema by the caller. */
	downloadUrlField: string;
}

/** The download URL source of a storage plane, or null when its previews cannot be signed. */
export function downloadUrlSourceOf(storage: SheetsStorageTransport, details: PlaneDetails): DownloadUrlSource | null {
	if (!details.files || !details.hasDownloadUrl || !details.plane.downloadUrlField) return null;
	const source = { execute: storage.execute, files: details.files, downloadUrlField: details.plane.downloadUrlField };
	return documentFor(source, []) ? source : null;
}

function documentFor({ files, downloadUrlField }: DownloadUrlSource, ids: readonly string[]) {
	const keyField = fileKeyField(files);
	return keyField ? buildDownloadUrlsDocument(files, ids, { keyField, downloadUrlField }) : null;
}

/** Download URLs by file id. Ids without a URL have no entry. */
export async function fetchDownloadUrls(source: DownloadUrlSource, ids: readonly string[], signal?: AbortSignal): Promise<Map<string, string>> {
	const urls = new Map<string, string>();
	const options = signal ? { signal } : undefined;
	if (ids.length === 0) return urls;
	const query = documentFor(source, ids);
	if (!query) return urls;
	if (query.operator === 'in') {
		return query.read(await source.execute(query.document, query.variables, options));
	}
	const results = await Promise.allSettled(ids.map((id) => source.execute(query.document, query.variablesFor([id]), options)));
	for (const result of results) {
		if (result.status === 'fulfilled') for (const [id, url] of query.read(result.value)) urls.set(id, url);
	}
	return urls;
}
