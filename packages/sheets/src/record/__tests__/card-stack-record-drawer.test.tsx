/* @vitest-environment jsdom */
//
// Host record-drawer integration: verifies `<Sheets renderRecordDrawer={renderCardStackRecordDrawer()} />`
// pushes root and linked records onto `@constructive-io/ui/stack`'s CardStackProvider
// without mounting the built-in right-side Sheet, and keeps dismissal in sync with
// `onRecordOpenChange`.

import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';

import type { SheetsConfig } from '../../context/sheets-context';
import { SheetsProvider } from '../../context/sheets-provider';
import { Sheets } from '../../grid/sheets';
import type { SheetsHandle } from '../../grid/sheets.types';
import type { SheetsRowIdentifier } from '../../row-identity';
import { createTortureBackend, type TortureBackend } from '../../adapter/__tests__/torture-backend';
import { renderCardStackRecordDrawer } from '../card-stack-record-drawer';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() }));
vi.mock('@constructive-io/ui/toast', () => ({ toast }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function settle(ms = 20) {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, ms));
	});
}

async function waitUntil<T>(read: () => T | null | undefined | false, what: string): Promise<T> {
	for (let attempt = 0; attempt < 100; attempt += 1) {
		const found = read();
		if (found) return found;
		await settle();
	}
	throw new Error(`Timed out waiting for ${what}`);
}

describe('Sheets renderRecordDrawer with CardStackProvider', () => {
	let backend: TortureBackend;
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		backend = createTortureBackend();
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(async () => {
		await act(async () => {
			root.unmount();
		});
		container.remove();
	});

	it('renders the record panel inside CardStackProvider instead of the built-in Sheet and syncs close', async () => {
		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		const config: SheetsConfig = {
			endpoint: 'http://test.local/graphql',
			execute: backend.execute,
			auth: { mode: 'embedded', getToken: () => 'test-token' },
		};
		const handleRef = createRef<SheetsHandle>();
		const onRecordOpenChange = vi.fn();

		await act(async () => {
			root.render(
				<QueryClientProvider client={queryClient}>
					<CardStackProvider>
						<SheetsProvider config={config}>
							<div style={{ height: 600 }}>
								<Sheets
									ref={handleRef}
									tableName='Project'
									onRecordOpenChange={onRecordOpenChange}
									renderRecordDrawer={renderCardStackRecordDrawer({ width: 520 })}
								/>
							</div>
						</SheetsProvider>
						<CardStackViewport />
					</CardStackProvider>
				</QueryClientProvider>,
			);
		});

		await waitUntil(() => container.querySelector('[role="grid"]'), 'grid render');

		const firstId = backend.rows.Project[0]!.id as SheetsRowIdentifier;

		await act(async () => {
			handleRef.current?.openRecord(firstId);
		});

		// Record content should render inside a CardStack card, NOT the built-in Sheet.
		const stackCard = await waitUntil(
			() => document.querySelector<HTMLElement>('[data-slot="sheets-record-stack-card"]'),
			'record stack card',
		);
		expect(document.querySelector('[data-slot="record-panel"]')).toBeNull();
		expect(stackCard.querySelector('[data-slot="record-view"]')).toBeTruthy();
		expect(onRecordOpenChange).toHaveBeenCalledWith(firstId);

		// Closing via the imperative handle dismisses the card and notifies the host.
		await act(async () => {
			handleRef.current?.closeRecord();
		});

		await waitUntil(
			() => document.querySelector('[data-slot="sheets-record-stack-card"]') === null,
			'record stack card dismissed',
		);
		expect(onRecordOpenChange).toHaveBeenLastCalledWith(null);
	});
});
