import {
	admin as adminSdk,
	api as apiSdk,
	auth as authSdk,
	modules as modulesSdk,
} from '@constructive-io/react';
import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@constructive-io/ui/stack', () => ({
	CardStackProvider: ({ children }: { children: ReactNode }) => children,
	CardStackViewport: () => null,
}));
vi.mock('../schema/schema-builder/components/client-only', () => ({
	ClientOnly: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('../schema/schema-builder-core/lib/gql/hooks/schema-builder', () => ({
	SchemaBuilderDataProvider: ({ children }: { children: ReactNode }) => children,
}));

const capturedAdapters: unknown[] = [];
vi.mock('../schema/schema-builder/components/schemas/schemas-route', async () => {
	const { useSchemaBuilder } = await import('../core/context');
	return {
		SchemasRoute: () => {
			const ctx = useSchemaBuilder();
			capturedAdapters.push(ctx.adapter);
			return <div data-testid="schemas-route-mounted">{ctx.scope.databaseId}</div>;
		},
	};
});

import {
	ConstructiveSchemaBuilder,
	createConstructiveSchemaBuilderAdapter,
} from '../connected';

afterEach(() => {
	cleanup();
	capturedAdapters.length = 0;
});

function createRecordingAdapter<TData>(data: TData) {
	const execute = vi.fn().mockResolvedValue({ ok: true, data });
	return { adapter: { execute }, execute };
}

describe('ConstructiveSchemaBuilder and createConstructiveSchemaBuilderAdapter', () => {
	it('routes typed queries and mutations to the matching domain ORM clients', async () => {
		const apiRec = createRecordingAdapter({
			tables: { nodes: [{ id: 'tbl-1', name: 'posts' }] },
		});
		const modulesRec = createRecordingAdapter({
			relationProvisions: { nodes: [{ id: 'rel-1' }] },
		});
		const authRec = createRecordingAdapter({
			users: { nodes: [{ id: 'usr-1', username: 'alice' }] },
		});
		const adminRec = createRecordingAdapter({
			appCapabilities: { nodes: [{ id: 'cap-1', name: 'read' }] },
		});

		const adapter = createConstructiveSchemaBuilderAdapter({
			api: apiSdk.createClient({ adapter: apiRec.adapter }),
			modules: modulesSdk.createClient({ adapter: modulesRec.adapter }),
			auth: authSdk.createClient({ adapter: authRec.adapter }),
			admin: adminSdk.createClient({ adapter: adminRec.adapter }),
		});

		const scope = { orgId: 'org-1', databaseId: 'db-1' };

		await adapter.core.tables({ selection: { fields: { id: true, name: true } } }, { scope });
		await adapter.relationships.relationProvisions(
			{ selection: { fields: { id: true } } },
			{ scope },
		);
		await adapter.core.users({ selection: { fields: { id: true } } }, { scope });
		await adapter.policies.appCapabilities({ selection: { fields: { id: true } } }, { scope });

		expect(apiRec.execute).toHaveBeenCalledTimes(1);
		expect(modulesRec.execute).toHaveBeenCalledTimes(1);
		expect(authRec.execute).toHaveBeenCalledTimes(1);
		expect(adminRec.execute).toHaveBeenCalledTimes(1);
	});

	it('resolves clients from ConstructiveClientProvider contexts without global configure()', () => {
		const apiClient = apiSdk.createClient({
			adapter: createRecordingAdapter({ tables: { nodes: [] } }).adapter,
		});
		const modulesClient = modulesSdk.createClient({
			adapter: createRecordingAdapter({ relationProvisions: { nodes: [] } }).adapter,
		});

		const { getByTestId } = render(
			<apiSdk.ConstructiveClientProvider client={apiClient}>
				<modulesSdk.ConstructiveClientProvider client={modulesClient}>
					<ConstructiveSchemaBuilder scope={{ orgId: 'org-1', databaseId: 'db-context' }} />
				</modulesSdk.ConstructiveClientProvider>
			</apiSdk.ConstructiveClientProvider>,
		);

		expect(getByTestId('schemas-route-mounted').textContent).toBe('db-context');
		expect(capturedAdapters).toHaveLength(1);
	});

	it('keeps side-by-side providers isolated when rendering multiple instances', async () => {
		const apiA = createRecordingAdapter({ tables: { nodes: [{ id: 'a' }] } });
		const apiB = createRecordingAdapter({ tables: { nodes: [{ id: 'b' }] } });
		const modA = createRecordingAdapter({ relationProvisions: { nodes: [] } });
		const modB = createRecordingAdapter({ relationProvisions: { nodes: [] } });

		render(
			<div>
				<apiSdk.ConstructiveClientProvider client={apiSdk.createClient({ adapter: apiA.adapter })}>
					<modulesSdk.ConstructiveClientProvider
						client={modulesSdk.createClient({ adapter: modA.adapter })}
					>
						<ConstructiveSchemaBuilder scope={{ orgId: 'org-a', databaseId: 'db-a' }} />
					</modulesSdk.ConstructiveClientProvider>
				</apiSdk.ConstructiveClientProvider>
				<apiSdk.ConstructiveClientProvider client={apiSdk.createClient({ adapter: apiB.adapter })}>
					<modulesSdk.ConstructiveClientProvider
						client={modulesSdk.createClient({ adapter: modB.adapter })}
					>
						<ConstructiveSchemaBuilder scope={{ orgId: 'org-b', databaseId: 'db-b' }} />
					</modulesSdk.ConstructiveClientProvider>
				</apiSdk.ConstructiveClientProvider>
			</div>,
		);

		expect(capturedAdapters).toHaveLength(2);
		const [adapterA, adapterB] = capturedAdapters as [
			ReturnType<typeof createConstructiveSchemaBuilderAdapter>,
			ReturnType<typeof createConstructiveSchemaBuilderAdapter>,
		];

		await adapterA.core.tables(
			{ selection: { fields: { id: true } } },
			{ scope: { orgId: 'org-a', databaseId: 'db-a' } },
		);
		expect(apiA.execute).toHaveBeenCalledTimes(1);
		expect(apiB.execute).toHaveBeenCalledTimes(0);

		await adapterB.core.tables(
			{ selection: { fields: { id: true } } },
			{ scope: { orgId: 'org-b', databaseId: 'db-b' } },
		);
		expect(apiB.execute).toHaveBeenCalledTimes(1);
	});

	it('throws a descriptive error when required api client is missing', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
		try {
			expect(() =>
				render(<ConstructiveSchemaBuilder scope={{ orgId: 'org-1', databaseId: 'db-1' }} />),
			).toThrow(/ConstructiveSchemaBuilder requires an `api` ORM client/);
		} finally {
			spy.mockRestore();
		}
	});
});
