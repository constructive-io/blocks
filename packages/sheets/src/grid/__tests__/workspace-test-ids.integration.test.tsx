/* @vitest-environment jsdom */

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';

import { SheetsTablePicker } from '../sheets.table-picker';
import { SheetsWorkspace } from '../sheets.workspace';
import { createPostGraphileAdapter } from '../../adapter/postgraphile-adapter';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('keeps default test IDs and lets hosts distinguish repeated workspaces and pickers', async () => {
	const container = document.createElement('div');
	const root = createRoot(container);
	const pickerProps = { tables: [], selected: '', onSelect: () => {} };
	const workspaceProps = {
		adapter: createPostGraphileAdapter(),
		endpoint: 'https://example.com/graphql',
		databaseId: 'test',
		getToken: () => null,
		userId: null,
		tables: [],
		selected: '',
		onSelectedChange: () => {},
	};

	try {
		await act(async () => {
			root.render(
				<>
					<SheetsWorkspace {...workspaceProps} />
					<SheetsWorkspace {...workspaceProps} data-testid='secondary-sheets' />
					<SheetsTablePicker {...pickerProps} data-testid='toolbar-table-picker' />
				</>,
			);
		});

		expect(container.querySelectorAll('[data-testid="sheets-block"]')).toHaveLength(1);
		expect(
			container.querySelector('[data-testid="secondary-sheets"] button[data-testid="sheets-table-picker"]')
				?.textContent,
		).toBe('Select a table');
		expect(container.querySelectorAll('button[data-testid="sheets-table-picker"]')).toHaveLength(2);
		expect(container.querySelector('button[data-testid="toolbar-table-picker"]')?.textContent).toBe(
			'Select a table',
		);
	} finally {
		await act(async () => root.unmount());
	}
});
