'use client';

import { QueryClient } from '@tanstack/react-query';
import { type ComponentProps, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import type { SheetsConfig, SheetsTransport } from '../context/sheets-context';
import { SheetsProvider } from '../context/sheets-provider';
import { sheetsQueryKeys, tableKeySegments } from '../hooks/query-keys';
import { useSheetsStore } from '../store/sheets-store';
import { cn } from '../utils/cn';
import { Sheets } from './sheets';
import { SheetsTablePicker, type SheetsTablePickerItem } from './sheets.table-picker';
import type { SheetsHandle } from './sheets.types';

/** Default CSV export options with formula-injection protection enabled. */
export const SAFE_SHEETS_CSV_EXPORT = { protectFormulas: true } satisfies NonNullable<
	ComponentProps<typeof Sheets>['csvExport']
>;

/** Host-driven notification that a table's rows changed outside the grid. */
export interface SheetsRefetchSignal {
	nonce: number;
	tableName: string;
}

export interface SheetsWorkspaceProps {
	adapter: SheetsConfig['adapter'];
	endpoint: string;
	/** Storage plane for media uploads; without it media cells stay read-only. */
	storageEndpoint?: string | null;
	databaseId: string;
	/** Custom transport for GraphQL and upload requests; omits to use default fetch. */
	transport?: SheetsTransport;
	getToken: () => string | null;
	/** Signed-in identity key scoping the grid cache. */
	userId: string | null;
	/** Upload files type name for media columns (e.g. `'AppFile'`). */
	filesType?: string;
	tables: readonly SheetsTablePickerItem[];
	selected: string;
	onSelectedChange: (table: string) => void;
	onAuthError?: () => void;
	onError?: SheetsConfig['onError'];
	logger?: SheetsConfig['logger'];
	refetchSignal?: SheetsRefetchSignal | null;
	/**
	 * Incremented when the database schema changes so the grid invalidates and
	 * reloads metadata/rows in place without dropping unsaved draft rows.
	 */
	schemaVersion?: number;
	/** Called after each successful grid mutation with the written table name. */
	onSaved?: (tableName: string) => void;
	/** Reports the total number of unsaved draft rows across all tables. */
	onDraftsChange?: (count: number) => void;
	/** Optional accessory rendered on the right side of the header bar (e.g. `SheetsAccountMenu`). */
	headerAccessory?: ReactNode;
	/**
	 * Optional overlay shown over the grid (e.g. database sign-in form). The grid
	 * stays mounted underneath so unsaved drafts survive, and refetches when the
	 * overlay clears.
	 */
	overlay?: ReactNode;
	/** Override CSV export options (defaults to `SAFE_SHEETS_CSV_EXPORT`). */
	csvExport?: ComponentProps<typeof Sheets>['csvExport'];
	infiniteScroll?: boolean;
	className?: string;
	'data-testid'?: string;
}

const GRID_QUERY_DEFAULTS = {
	queries: { staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000, retry: 1 },
} as const;

function writtenTable(key: readonly unknown[] | undefined): string | null {
	if (!key || key[0] !== 'sheets' || key[2] !== 'table' || !key.includes('mutation')) return null;
	return typeof key[3] === 'string' ? key[3] : null;
}

function DraftCountObserver({ onChange }: { onChange: (count: number) => void }): null {
	const count = useSheetsStore((state) =>
		Object.values(state.draftRowsByTable).reduce((sum, table) => sum + (table?.order.length ?? 0), 0),
	);
	useEffect(() => onChange(count), [count, onChange]);
	useEffect(() => () => onChange(0), [onChange]);
	return null;
}

/**
 * Host-agnostic Sheets workspace chrome: header bar with `SheetsTablePicker`,
 * managed `QueryClient` with `schemaVersion` invalidation and `refetchSignal`
 * handling, draft-count tracking, safe CSV export, and draft-preserving overlay.
 */
export function SheetsWorkspace({
	adapter,
	endpoint,
	storageEndpoint,
	databaseId,
	transport,
	getToken,
	userId,
	filesType,
	tables,
	selected,
	onSelectedChange,
	onAuthError,
	onError,
	logger,
	refetchSignal,
	schemaVersion = 0,
	onSaved,
	onDraftsChange,
	headerAccessory,
	overlay,
	csvExport = SAFE_SHEETS_CSV_EXPORT,
	infiniteScroll = true,
	className,
	'data-testid': dataTestId = 'sheets-block',
}: SheetsWorkspaceProps) {
	const gridRef = useRef<SheetsHandle>(null);
	const [queryClient] = useState(() => new QueryClient({ defaultOptions: GRID_QUERY_DEFAULTS }));
	const onSavedRef = useRef(onSaved);
	onSavedRef.current = onSaved;

	useEffect(
		() =>
			queryClient.getMutationCache().subscribe((event) => {
				if (event.type !== 'updated' || event.action.type !== 'success') return;
				const table = writtenTable(event.mutation.options.mutationKey);
				if (table) onSavedRef.current?.(table);
			}),
		[queryClient],
	);

	const seenSchemaRef = useRef(schemaVersion);
	useEffect(() => {
		if (seenSchemaRef.current === schemaVersion) return;
		seenSchemaRef.current = schemaVersion;
		void queryClient.invalidateQueries({ queryKey: sheetsQueryKeys.root });
	}, [queryClient, schemaVersion]);

	const handledNonceRef = useRef(0);
	const covered = Boolean(overlay);
	const coveredRef = useRef(covered);

	useEffect(() => {
		if (!refetchSignal || refetchSignal.nonce === handledNonceRef.current) return;
		handledNonceRef.current = refetchSignal.nonce;
		if (refetchSignal.tableName === selected) {
			gridRef.current?.refetch();
			return;
		}
		const segments = tableKeySegments(refetchSignal.tableName);
		void queryClient.invalidateQueries({
			predicate: (query) => {
				const key = query.queryKey;
				if (key[0] !== 'sheets') return false;
				const kind = key[2];
				if (kind !== 'table' && kind !== 'infinite-table' && kind !== 'cursor-table') return false;
				return segments.every((segment, index) => key[3 + index] === segment);
			},
		});
	}, [queryClient, refetchSignal, selected]);

	useEffect(() => {
		if (coveredRef.current && !covered) gridRef.current?.refetch();
		coveredRef.current = covered;
	}, [covered]);

	const config = useMemo<SheetsConfig>(
		() => ({
			endpoint,
			databaseId,
			adapter,
			auth: { mode: 'embedded', getToken, getIdentityKey: () => userId },
			transport,
			storage: storageEndpoint ? { endpoint: storageEndpoint } : undefined,
			upload: filesType ? { filesType } : undefined,
			onAuthError,
			onError,
			logger,
			queryClient,
		}),
		[adapter, endpoint, storageEndpoint, databaseId, transport, getToken, userId, filesType, onAuthError, onError, logger, queryClient],
	);

	return (
		<div
			className={cn('relative flex h-full min-h-0 flex-col overflow-clip', className)}
			data-testid={dataTestId}
		>
			<div className={cn('flex min-h-0 flex-1 flex-col', covered && 'invisible')}>
				<div className='flex shrink-0 items-center gap-2 border-b border-border px-3 py-2'>
					<span className='text-xs font-medium tracking-wide text-muted-foreground uppercase'>Table</span>
					<SheetsTablePicker tables={tables} selected={selected} onSelect={onSelectedChange} />
					{headerAccessory && (
						<div className='ml-auto flex min-w-0 items-center'>{headerAccessory}</div>
					)}
				</div>
				<div className='flex min-h-0 flex-1 flex-col overflow-clip p-2'>
					{selected ? (
						<SheetsProvider config={config}>
							<Sheets
								ref={gridRef}
								tableName={selected}
								infiniteScroll={infiniteScroll}
								csvExport={csvExport}
							/>
							{onDraftsChange && <DraftCountObserver onChange={onDraftsChange} />}
						</SheetsProvider>
					) : null}
				</div>
			</div>
			{covered && <div className='absolute inset-0 flex flex-col'>{overlay}</div>}
		</div>
	);
}
