import { createElement, useMemo, type ReactElement, type ReactNode } from 'react';

import { createPostGraphileAdapter } from '../adapter/postgraphile-adapter';
import type { CellTypePlugin } from '../cell-types/define-cell-type';
import type { SheetsConfig, SheetsStorageTransport } from '../context/sheets-context';
import { resolveStorageTransport } from '../context/sheets-execute';
import { SheetsProvider } from '../context/sheets-provider';
import { uploadToFilesTable, type UploadedFile, type UploadToFilesTableOptions } from '../uploads/upload-to-files-table';

export interface SheetsContainerHarnessOptions extends SheetsConfig {
	/** Cell types registered at the provider level. */
	cellTypes?: CellTypePlugin['cellTypes'];
}

export type PostGraphileContainerHarnessOptions = Omit<SheetsContainerHarnessOptions, 'adapter'>;

export interface SheetsContainerProviderProps {
	children: ReactNode;
	overrides?: Partial<SheetsConfig>;
}

export type SheetsContainerUploadOptions = Omit<UploadToFilesTableOptions, 'adapter' | 'storage'> & {
	/** Supplies or replaces the storage transport for this call. */
	storage?: SheetsStorageTransport;
};

export interface SheetsContainerHarness {
	adapter: SheetsConfig['adapter'];
	config: SheetsConfig;
	Provider: (props: SheetsContainerProviderProps) => ReactElement;
	uploadToFilesTable(options: SheetsContainerUploadOptions): Promise<UploadedFile>;
}

export function createSheetsContainerHarness({ cellTypes, ...config }: SheetsContainerHarnessOptions): SheetsContainerHarness {
	const { adapter, auth } = config;
	if (cellTypes?.length) {
		config.plugins = [...(config.plugins ?? []), { name: 'sheets-container', cellTypes }];
	}

	let storage: SheetsStorageTransport | undefined;
	let storageIdentity: string | null | undefined;
	function boundStorage() {
		if (auth.mode === 'standalone') {
			// The provider owns its standalone session; a headless upload cannot borrow it.
			if (!config.storage?.execute) return undefined;
			return storage ??= resolveStorageTransport(config, () => null);
		}

		const identity = auth.getIdentityKey?.() ?? auth.getToken();
		if (!storage || storageIdentity !== identity) {
			storage = resolveStorageTransport(config, auth.getToken);
			storageIdentity = identity;
		}
		return storage;
	}

	function Provider({ children, overrides }: SheetsContainerProviderProps) {
		const instanceConfig = useMemo(() => overrides ? { ...config, ...overrides } : config, [overrides]);
		return createElement(SheetsProvider, { config: instanceConfig, children });
	}

	return {
		adapter,
		config,
		Provider,
		async uploadToFilesTable({ storage: override, ...options }) {
			const transport = override ?? boundStorage();
			if (!transport) {
				throw new Error('Sheets container uploads require storage; standalone uploads need an explicit storage executor.');
			}
			return uploadToFilesTable({
				bucketKey: config.upload?.bucketKey,
				isPublic: config.upload?.isPublic,
				ownerId: config.upload?.ownerId,
				databaseId: config.databaseId,
				...options,
				adapter,
				storage: transport,
			});
		},
	};
}

export function createPostGraphileContainerHarness(options: PostGraphileContainerHarnessOptions): SheetsContainerHarness {
	return createSheetsContainerHarness({ ...options, adapter: createPostGraphileAdapter() });
}
