import { api as apiSdk, modules as modulesSdk } from '@constructive-io/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConstructiveSchemaBuilder } from '../connected';
import { DEFAULT_SCHEMA_BUILDER_PREFERENCES, SchemaBuilder } from '../index';
import { useSchemaBuilderSelectors } from '../schema/schema-builder-core/lib/gql/hooks/schema-builder';
import { useCreateField, useUpdateField } from '../schema/schema-builder-fields/lib/gql/hooks/schema-builder/use-field-mutations';
import { createNoopSchemaBuilderAdapter } from '../testing';

vi.mock('@constructive-io/ui/stack', () => ({
	CardStackProvider: ({ children }: { children: ReactNode }) => children,
	CardStackViewport: () => null,
}));
vi.mock('../schema/schema-builder/components/schemas/schemas-route', () => ({
	SchemasRoute: () => <BindingProbe />,
}));

const fieldTypes = ['email', 'url', 'image', 'upload'] as const;

function BindingProbe() {
	const { currentDatabase } = useSchemaBuilderSelectors();
	const create = useCreateField();
	const update = useUpdateField();

	return (
		<>
			<output aria-label="Target schema">
				{currentDatabase ? currentDatabase.schemaId ?? 'No schema' : 'Loading'}
			</output>
			{fieldTypes.map((type) => {
				const input = {
					field: { id: type, name: type, type, constraints: {} },
					databaseId: 'db',
					tableId: 'table',
					tableName: 'contacts',
				};
				return (
					<div key={type}>
						<button onClick={() => create.mutate(input)}>Create {type}</button>
						<button onClick={() => update.mutate({ ...input, id: type })}>Update {type}</button>
					</div>
				);
			})}
		</>
	);
}

const scope = { orgId: 'org', databaseId: 'db' };
const databases = { nodes: [{ id: 'db', name: 'db' }] };
const schemaNodes = ['custom', 'app_public', 'public'].map((name) => ({
	id: `schema-${name}`,
	name,
	schemaName: name,
	databaseId: 'db',
}));

function renderBuilder(builder: ReactNode) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(<QueryClientProvider client={queryClient}>{builder}</QueryClientProvider>);
}

afterEach(cleanup);

describe('Schema Builder container bindings', () => {
	it.each([
		{ label: 'generic public default', nodes: schemaNodes, target: 'schema-public' },
		{ label: 'first available schema', nodes: schemaNodes.slice(0, 1), target: 'schema-custom' },
		{ label: 'empty schema list', nodes: [], target: 'No schema' },
	])('uses $label without requiring pgpm domains', async ({ nodes, target }) => {
		const adapter = createNoopSchemaBuilderAdapter();
		adapter.core.databases = async () => ({ databases });
		adapter.core.schemas = async () => ({ schemas: { nodes } });
		const create = vi.fn(async () => ({ createField: { field: { id: 'field', name: 'field' } } }));
		const update = vi.fn(async () => ({ updateField: { field: { id: 'field' } } }));
		adapter.fields.createField = create;
		adapter.fields.updateField = update;

		renderBuilder(<SchemaBuilder
			adapter={adapter}
			scope={scope}
			colorMode="light"
			preferences={DEFAULT_SCHEMA_BUILDER_PREFERENCES}
			onPreferencesChange={vi.fn()}
			activeTab="editor"
			onActiveTabChange={vi.fn()}
		/>);
		await waitFor(() => expect(screen.getByLabelText('Target schema').textContent).toBe(target));
		if (target !== 'schema-public') return;

		for (const [type, backend] of [['email', 'citext'], ['url', 'text'], ['image', 'jsonb'], ['upload', 'jsonb']]) {
			fireEvent.click(screen.getByRole('button', { name: `Create ${type}` }));
			fireEvent.click(screen.getByRole('button', { name: `Update ${type}` }));
			const expected = expect.objectContaining({ name: type, type: { name: backend }, smartTags: { pgAlias: type } });
			await waitFor(() => {
				expect(create).toHaveBeenCalledWith(expected, expect.anything());
				expect(update).toHaveBeenCalledWith({ id: type, fieldPatch: expected }, expect.anything());
			});
		}
	});

	it.each([
		{ label: 'uses the defaults', preferences: {}, target: 'schema-app_public', backend: 'email', smartTags: undefined },
		{
			label: 'honors host overrides',
			preferences: { preferredSchemaNames: ['missing', 'custom'], domainTypes: new Set<string>() },
			target: 'schema-custom',
			backend: 'citext',
			smartTags: { pgAlias: 'email' },
		},
	])('$label in the Constructive container', async ({ preferences, target, backend, smartTags }) => {
		const data = {
			databases,
			schemas: { nodes: schemaNodes },
			createField: { field: { id: 'email', name: 'email' } },
		};
		const execute = vi.fn().mockResolvedValue({ ok: true, data });
		const adapter = { execute };
		const clients = { api: apiSdk.createClient({ adapter }), modules: modulesSdk.createClient({ adapter }) };

		renderBuilder(<ConstructiveSchemaBuilder clients={clients} scope={{ ...scope, ...preferences }} />);
		await waitFor(() => expect(screen.getByLabelText('Target schema').textContent).toBe(target));
		fireEvent.click(screen.getByRole('button', { name: 'Create email' }));
		await waitFor(() => {
			expect(execute).toHaveBeenCalledWith(expect.stringContaining('createField'), expect.objectContaining({
				input: expect.objectContaining({
					field: expect.objectContaining({ type: { name: backend }, smartTags }),
				}),
			}));
		});
	});
});
