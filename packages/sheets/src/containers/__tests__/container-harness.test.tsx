/* @vitest-environment jsdom */

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';

import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';
import { useSheetsAdapter } from '../../adapter/use-sheets-adapter';
import { getSheetsAuthClient } from '../../auth/auth-execute';
import { useSheetsContext, type SheetsConfig } from '../../context/sheets-context';
import { SheetsProvider } from '../../context/sheets-provider';
import { uploadToFilesTable, type UploadToFilesTableOptions } from '../../uploads/upload-to-files-table';
import { createSheetsContainerHarness } from '../binding-harness';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const options = {
	endpoint: 'https://data.example.test/graphql',
	auth: { mode: 'embedded' as const, getToken: () => null },
	adapter: createPostGraphileAdapter(),
};

it('requires an explicit adapter when a container uses the provider', async () => {
	function Probe() {
		useSheetsAdapter();
		return null;
	}

	const { adapter: _, ...missingAdapter } = options;
	const root = createRoot(document.createElement('div'));
	try {
		await expect(act(async () => {
			root.render(<SheetsProvider config={missingAdapter as SheetsConfig}><Probe /></SheetsProvider>);
		})).rejects.toThrow('SheetsConfig.adapter');
	} finally {
		await act(async () => root.unmount());
	}
});

it('requires an explicit standalone auth client', async () => {
	await expect(getSheetsAuthClient({ ...options, auth: { mode: 'standalone' } }))
		.rejects.toThrow('SheetsConfig.authClient');
});

it('requires an explicit adapter when uploading outside the provider', async () => {
	const upload = { filesTable: 'File', file: new File(['content'], 'note.txt') };
	await expect(uploadToFilesTable(upload as UploadToFilesTableOptions)).rejects.toThrow('adapter');
	const harness = createSheetsContainerHarness(options);
	await expect(harness.uploadToFilesTable(upload)).rejects.toThrow('storage');
});

it('binds the adapter and field configuration while allowing provider overrides', async () => {
	const fieldTypeOverrides = { 'Project.notes': 'textarea' };
	const displayFields = { Project: ['title'] };
	const harness = createSheetsContainerHarness({ ...options, fieldTypeOverrides, displayFields });
	const { Provider } = harness;
	const element = document.createElement('div');
	const root = createRoot(element);
	function Probe() {
		const adapter = useSheetsAdapter();
		const { config } = useSheetsContext();
		return <span>{[
			adapter === options.adapter ? 'bound' : 'unbound',
			config.fieldTypeOverrides?.['Project.notes'],
			config.displayFields?.Project?.[0],
			config.databaseId,
		].join(':')}</span>;
	}
	try {
		await act(async () => root.render(<Provider overrides={{ databaseId: 'tenant' }}><Probe /></Provider>));
		expect(element.textContent).toBe('bound:textarea:title:tenant');
		expect(harness.adapter).toBe(options.adapter);
		expect(harness.config).toMatchObject({ fieldTypeOverrides, displayFields });
		expect(harness.config.databaseId).toBeUndefined();
	} finally {
		await act(async () => root.unmount());
	}
});
