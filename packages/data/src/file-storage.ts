// Where a file column's uploads go: the files table, the bucket, and the owner. Every client
// (Sheets, generated apps) decides with these rules; each reads `_meta` and the buckets tables its
// own way and hands the facts in.

/** The `_meta` facts the resolver reads from a files table. */
export interface FilesTableMeta {
	name: string;
	fields?: ReadonlyArray<{ name: string } | null> | null;
	storage?: { upload?: { requiresOwnerId?: boolean | null } | null } | null;
}

/** The `_meta` facts the resolver reads from any table. */
export interface ScopedTableMeta {
	scope?: { scope?: string | null; keyColumn?: string | null } | null;
}

/** What a file column is bound to: by `_meta` (`MetaField.file`), or by the host for that column. */
export interface FileStorageBinding {
	filesType?: string | null;
	bucketKey?: string | null;
}

export interface ResolveFilesTableInput<T extends FilesTableMeta> {
	binding: FileStorageBinding;
	/** The files tables an upload can go to. */
	filesTables: readonly T[];
	/** The tables `_meta` lists beside them, to tell the platform's files tables apart. */
	tables: readonly ScopedTableMeta[];
	/**
	 * Whether the files table's buckets hold a bucket with this key that the user can see. A
	 * rejection fails the whole lookup: an unreadable buckets table is never read as "no".
	 */
	holdsBucket: (table: T, bucketKey: string) => Promise<boolean>;
	/** The host's files table, for a column bound to neither a files table nor a bucket, or to a bucket several files tables hold. */
	fallbackFilesType?: string | null;
}

export type FilesTableResolution<T> = { status: 'found'; table: T } | { status: 'unavailable'; reason: string };

const missingStore = (filesType: string) => `The storage service does not offer the file store "${filesType}".`;

/**
 * The platform's own files tables (a site's files): they carry the key column of a table the
 * platform scopes to the database itself.
 */
function isPlatformFilesTable(table: FilesTableMeta, tables: readonly ScopedTableMeta[]): boolean {
	const keys = new Set(tables.flatMap(({ scope }) => (scope?.scope === 'database' && scope.keyColumn ? [scope.keyColumn] : [])));
	return (table.fields ?? []).some((field) => Boolean(field && keys.has(field.name)));
}

/**
 * The files table a column uploads into, in this order:
 * 1. the files table the binding names;
 * 2. the only files table;
 * 3. for a bucket binding, the files table whose buckets hold that bucket, else the host's files table;
 * 4. for an unbound column, the app's own files table: never the platform's, and when several
 *    remain, the one that needs no owner (the column names none); else the host's files table.
 */
export async function resolveFilesTable<T extends FilesTableMeta>({
	binding,
	filesTables,
	tables,
	holdsBucket,
	fallbackFilesType,
}: ResolveFilesTableInput<T>): Promise<FilesTableResolution<T>> {
	const byType = (name: string) => filesTables.find((table) => table.name === name);
	const found = (table: T): FilesTableResolution<T> => ({ status: 'found', table });
	const fallback = fallbackFilesType ? byType(fallbackFilesType) : undefined;

	if (binding.filesType) {
		const named = byType(binding.filesType);
		return named ? found(named) : { status: 'unavailable', reason: missingStore(binding.filesType) };
	}
	const { bucketKey } = binding;
	if (bucketKey) {
		if (filesTables.length === 1) return found(filesTables[0]!);
		const holds = await Promise.all(filesTables.map((table) => holdsBucket(table, bucketKey)));
		const holding = filesTables.filter((_, index) => holds[index]);
		if (holding.length === 1) return found(holding[0]!);
		if (fallback && (holding.length > 0 ? holding : filesTables).includes(fallback)) return found(fallback);
		return {
			status: 'unavailable',
			reason: holding.length > 0
				? `${holding.length} file stores have a bucket named “${bucketKey}”, and none is chosen.`
				: `No file store has a bucket named “${bucketKey}” that you can upload to.`,
		};
	}
	const own = filesTables.filter((table) => !isPlatformFilesTable(table, tables));
	if (own.length === 1) return found(own[0]!);
	const unowned = own.filter((table) => !table.storage?.upload?.requiresOwnerId);
	if (own.length > 1 && unowned.length === 1) return found(unowned[0]!);
	if (fallbackFilesType) return fallback ? found(fallback) : { status: 'unavailable', reason: missingStore(fallbackFilesType) };
	return {
		status: 'unavailable',
		reason: own.length === 0 ? 'No file store is available.' : 'The storage service has several file stores, and none is chosen for this column.',
	};
}

/** The owner of an upload: the entity in the row's scope key, else the host's (the active workspace). Null when neither names one. */
export function uploadOwner(rowOwner: unknown, hostOwner: unknown): string | null {
	for (const owner of [rowOwner, hostOwner]) if (typeof owner === 'string' && owner) return owner;
	return null;
}

/** The bucket part of an upload's input: the bucket key, or without one, which default bucket. */
export function uploadBucket({ bucketKey, isPublic }: { bucketKey?: string | null; isPublic?: boolean | null }): { bucketKey: string } | { isPublic: boolean | undefined } {
	return bucketKey ? { bucketKey } : { isPublic: isPublic ?? undefined };
}
