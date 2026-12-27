import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	CsvImportProposalCard,
	type CsvProposalView,
	CsvWorkbookResultCard,
	CsvWorkbookReviewCard,
	type CsvWorkbookView,
	DiffViewer,
	ToolConfirmInline
} from '../src/components/coding-agent';

// jsdom can't host the diff renderer's shadow root; the stand-in only shows which file it was given.
vi.mock('@pierre/diffs/react', () => ({
	FileDiff: ({ fileDiff }: { fileDiff: { name: string } }) => <div data-testid="diff">{fileDiff.name}</div>,
	MultiFileDiff: () => null,
	File: () => null
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement;

beforeEach(() => {
	vi.useFakeTimers();
	container = document.createElement('div');
	document.body.appendChild(container);
});

afterEach(() => {
	act(() => root?.unmount());
	container.remove();
	vi.useRealTimers();
});

async function render(node: React.ReactNode) {
	root ??= createRoot(container);
	await act(async () => root!.render(node));
}

afterEach(() => {
	root = undefined;
});

const button = (name: string) => {
	const found = [...container.querySelectorAll('button')].find(
		(element) => element.textContent === name || element.getAttribute('aria-label') === name
	);
	if (!found) throw new Error(`No button "${name}"`);
	return found;
};
const click = (element: HTMLElement) => act(async () => element.click());

describe('tool confirm', () => {
	it('cannot be approved by a click already on its way, then reports the answer', async () => {
		const onAnswer = vi.fn();
		await render(<ToolConfirmInline title="Delete 2 records?" destructive onAnswer={onAnswer} />);
		await click(button('Delete'));
		expect(onAnswer).not.toHaveBeenCalled();
		await act(async () => vi.advanceTimersByTime(600));
		await click(button('Delete'));
		expect(onAnswer).toHaveBeenCalledWith({ approved: true });
		await click(button('Skip'));
		expect(onAnswer).toHaveBeenLastCalledWith({ approved: false });
	});
});

describe('diff viewer', () => {
	it('draws a patch or two versions, and says when there is nothing or it cannot be read', async () => {
		await render(<DiffViewer source={{ name: 'a.ts', before: 'one\n', after: 'two\n' }} />);
		// The renderer is imported on first use.
		await act(async () => void (await vi.dynamicImportSettled()));
		expect(container.querySelector('[data-testid="diff"]')?.textContent).toBe('a.ts');
		await render(<DiffViewer source={{ name: 'b.ts', patch: '--- a/b.ts\n+++ b/b.ts\n@@ -1 +1 @@\n-one\n+two\n' }} />);
		expect(container.querySelector('[data-testid="diff"]')?.textContent).toBe('b.ts');
		await render(<DiffViewer source={{ name: 'a.ts', before: 'one\n', after: 'one\n' }} />);
		expect(container.textContent).toBe('No changes');
		await render(<DiffViewer source={{ name: 'a.ts', patch: 'not a diff' }} />);
		expect(container.querySelector('[data-testid="diff"]')).toBeNull();
		expect(container.textContent).not.toBe('');
		expect(container.textContent).not.toBe('No changes');
	});
});

const proposal: CsvProposalView = {
	file: { name: 'people.csv', rows: 10 },
	table: 'people',
	tables: [{ name: 'people', label: 'People' }],
	fields: [{ name: 'email', label: 'Email', kind: 'email', required: true }],
	columns: [{ header: 'Mail', sample: 'ada@example.com', field: 'email', suggested: true }],
	dateOrder: 'mdy',
	dateQuestion: null,
	problems: [{ row: 4, column: 'Mail', value: 'nope', reason: 'Not an email address' }],
	problemRows: 1,
	ready: 9,
	missingRequired: [],
	ownerNote: false,
	preview: []
};

describe('CSV import proposal', () => {
	it('counts what will be written and blocks an import the host has blocked', async () => {
		const onConfirm = vi.fn();
		const card = (view: CsvProposalView) => <CsvImportProposalCard view={view} onConfirm={onConfirm} onCancel={() => {}} />;
		await render(card(proposal));
		await click(button('Show'));
		expect(container.textContent).toContain('Not an email address');
		await click(button('Import 9 rows'));
		expect(onConfirm).toHaveBeenCalledTimes(1);
		// With duplicate counts, matched rows are still sent; only invalid ones are not.
		await render(card({ ...proposal, duplicatePreview: { added: 5, matched: 3, invalid: 2 } }));
		expect(button('Import 8 rows').disabled).toBe(false);
		await render(card({ ...proposal, blocked: 'You cannot add rows here.' }));
		expect(button('Import 9 rows').disabled).toBe(true);
	});
});

const workbook: CsvWorkbookView = {
	tables: [{ table: 'people', label: 'People', rows: 10, sheets: [{ name: 'people.csv', columns: [] }] }],
	links: [],
	ready: 7,
	missingParentRows: 3,
	problemRows: 0,
	problems: [],
	createMissingParents: true,
	dateOrder: 'mdy'
};

describe('CSV workbook import', () => {
	it('answers once with what the person chose, and again only for a new view', async () => {
		const onConfirm = vi.fn();
		const card = (view: CsvWorkbookView) => <CsvWorkbookReviewCard view={view} onConfirm={onConfirm} onCancel={() => {}} />;
		await render(card(workbook));
		await click(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!);
		await click(button('Import 7 rows'));
		await click(button('Import 7 rows'));
		expect(onConfirm.mock.calls).toEqual([[{ createMissingParents: false, dateOrder: 'mdy' }]]);
		await render(card({ ...workbook }));
		expect(button('Import 10 rows').disabled).toBe(false);
	});

	it('rolls back only after a second confirmation', async () => {
		const onRollback = vi.fn();
		await render(
			<CsvWorkbookResultCard
				report={{
					outcome: 'done',
					tables: [{ table: 'people', label: 'People', total: 10, added: 10, parentsCreated: 0, failed: 0, notSent: 0 }],
					sheets: []
				}}
				rollback={{ phase: 'ready' }}
				onRollback={onRollback}
			/>
		);
		await click(button('Roll back import'));
		expect(onRollback).not.toHaveBeenCalled();
		await click(button('Confirm rollback'));
		expect(onRollback).toHaveBeenCalledTimes(1);
	});
});
