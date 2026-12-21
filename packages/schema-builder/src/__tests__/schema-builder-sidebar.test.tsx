import type { ReactElement, ReactNode } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DbLightSchema, TableDefinition } from '../schema/schema-builder-core/lib/schema';
import type { UseSchemaBuilderSelectorsResult } from '../schema/schema-builder-core/lib/gql/hooks/schema-builder/use-schema-builder-selectors';

const sidebarMocks = vi.hoisted(() => ({
	selectTable: vi.fn(),
	refetch: vi.fn(async () => undefined),
	selectors: {} as UseSchemaBuilderSelectorsResult,
}));

vi.mock('@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder', () => ({
	useSchemaBuilderSelectors: () => sidebarMocks.selectors,
}));

vi.mock('@/blocks/schema/schema-builder-core/store/app-store', () => ({
	useSidebarSections: () => ({ app: true, system: false }),
	useSidebarSectionActions: () => ({ toggleSidebarSection: vi.fn() }),
}));

vi.mock('@constructive-io/ui/stack', () => ({
	useCardStack: () => ({ push: vi.fn(), pop: vi.fn(), clear: vi.fn() }),
}));

vi.mock('@constructive-io/ui/tooltip', () => ({
	TooltipProvider: ({ children }: { children: ReactNode }) => children,
	Tooltip: ({ children }: { children: ReactNode }) => <div data-testid='table-name-tooltip'>{children}</div>,
	TooltipTrigger: ({ render: renderEl }: { render: ReactElement }) => renderEl,
	TooltipContent: ({ children }: { children: ReactNode }) => <div role='tooltip'>{children}</div>,
}));

vi.mock('@/blocks/schema/schema-builder-tables/components/tables', () => ({
	CreateTableCard: () => null,
	DeleteTableDialog: () => null,
}));

import { SchemaBuilderSidebar } from '../schema/schema-builder-tables/components/schemas/schema-builder-sidebar';

class MockResizeObserver {
	static instances: MockResizeObserver[] = [];
	readonly callback: ResizeObserverCallback;
	readonly observed = new Set<Element>();

	constructor(callback: ResizeObserverCallback) {
		this.callback = callback;
		MockResizeObserver.instances.push(this);
	}

	observe(target: Element) {
		this.observed.add(target);
	}

	unobserve(target: Element) {
		this.observed.delete(target);
	}

	disconnect() {
		this.observed.clear();
	}

	static triggerFor(target: Element) {
		for (const instance of MockResizeObserver.instances) {
			if (instance.observed.has(target)) {
				instance.callback([], instance as unknown as ResizeObserver);
			}
		}
	}

	static reset() {
		MockResizeObserver.instances = [];
	}
}

function makeTable(id: string, name: string): TableDefinition {
	return { id, name, category: 'APP', fields: [] };
}

function setWidths(el: HTMLElement, clientWidth: number, scrollWidth: number) {
	Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
	Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
}

describe('SchemaBuilderSidebar table names', () => {
	const originalResizeObserver = globalThis.ResizeObserver;

	beforeEach(() => {
		MockResizeObserver.reset();
		globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

		const tables = [
			makeTable('t-1', 'attachments'),
			makeTable('t-2', 'deal_contacts'),
			makeTable('t-3', 'org_agent_resource_chunks_archive'),
		];
		const schema: DbLightSchema = {
			id: 'schema-1',
			name: 'public',
			version: '1',
			tables,
			relationships: [],
		};
		sidebarMocks.selectors = {
			availableSchemas: [],
			currentSchemaInfo: null,
			currentSchema: schema,
			currentTable: tables[0],
			selectedTableId: tables[0].id,
			selectedSchemaKey: 'schema-1',
			hasResolvedDatabaseLookup: true,
			isLoading: false,
			isFetching: false,
			error: null,
			refetch: sidebarMocks.refetch,
			selectTable: sidebarMocks.selectTable,
		} as unknown as UseSchemaBuilderSelectorsResult;
	});

	afterEach(() => {
		cleanup();
		globalThis.ResizeObserver = originalResizeObserver;
	});

	it('renders full table names verbatim and toggles tooltip only on genuine overflow', () => {
		render(<SchemaBuilderSidebar />);

		const shortItem = screen.getByRole('button', { name: 'attachments' });
		const longItem = screen.getByRole('button', { name: 'org_agent_resource_chunks_archive' });
		const shortLabel = within(shortItem).getByText('attachments');
		const longLabel = within(longItem).getByText('org_agent_resource_chunks_archive');

		expect(shortLabel.textContent).toBe('attachments');
		expect(longLabel.textContent).toBe('org_agent_resource_chunks_archive');
		expect(within(shortItem).queryByRole('tooltip')).toBeNull();
		expect(within(longItem).queryByRole('tooltip')).toBeNull();

		// 1px subpixel difference should not trigger overflow tooltip
		act(() => {
			setWidths(shortLabel, 180, 181);
			MockResizeObserver.triggerFor(shortLabel);
		});
		expect(within(shortItem).queryByRole('tooltip')).toBeNull();

		// Genuine overflow activates tooltip while keeping full text verbatim (no middle truncation)
		act(() => {
			setWidths(longLabel, 120, 240);
			MockResizeObserver.triggerFor(longLabel);
		});
		expect(within(longItem).getByRole('tooltip').textContent).toBe('org_agent_resource_chunks_archive');

		// Widening the sidebar back clears the overflow tooltip on the live element
		const remountedLongLabel = within(longItem).getByText('org_agent_resource_chunks_archive', {
			selector: 'span.truncate',
		});
		expect(remountedLongLabel.textContent).toBe('org_agent_resource_chunks_archive');
		act(() => {
			setWidths(remountedLongLabel, 260, 240);
			MockResizeObserver.triggerFor(remountedLongLabel);
		});
		expect(within(longItem).queryByRole('tooltip')).toBeNull();
	});
});
