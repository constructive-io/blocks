import {
	admin as adminSdk,
	api as apiSdk,
	auth as authSdk,
	modules as modulesSdk,
} from '@constructive-io/react';

import {
	defineSchemaBuilderAdapter,
	type SchemaBuilderAdapter,
	type SchemaBuilderOperationContext,
	type SchemaBuilderVariables,
} from '../types';

export interface ConstructiveSchemaBuilderClients {
	api: apiSdk.OrmClientInstance;
	modules: modulesSdk.OrmClientInstance;
	auth?: authSdk.OrmClientInstance;
	admin?: adminSdk.OrmClientInstance;
}

interface ListQueryVariables {
	selection?: {
		fields?: Record<string, unknown>;
		where?: Record<string, unknown>;
		orderBy?: unknown[];
		first?: number;
		last?: number;
		offset?: number;
		after?: string;
		before?: string;
	};
}

interface SingleQueryVariables {
	id?: string;
	selection?: {
		fields?: Record<string, unknown>;
	};
}

function asRecord(variables: SchemaBuilderVariables): Record<string, unknown> {
	return variables as Record<string, unknown>;
}

function requireSelection<TSelection>(
	context: SchemaBuilderOperationContext,
	operation: string,
): TSelection {
	if (!context.selection) {
		throw new Error(`Schema builder adapter operation "${operation}" requires a result selection`);
	}

	return context.selection as unknown as TSelection;
}

function requireId(variables: SchemaBuilderVariables, operation: string): string {
	const id = asRecord(variables).id;
	if (typeof id !== 'string' || id.length === 0) {
		throw new Error(`Schema builder adapter operation "${operation}" requires a string "id"`);
	}

	return id;
}

function requirePatch<TPatch extends object>(
	variables: SchemaBuilderVariables,
	patchName: string,
	operation: string,
): TPatch {
	const patch = asRecord(variables)[patchName];
	if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
		throw new Error(
			`Schema builder adapter operation "${operation}" requires an object "${patchName}"`,
		);
	}

	return patch as TPatch;
}

function toListArgs<TArgs>(variables: SchemaBuilderVariables): TArgs {
	const listVariables = variables as ListQueryVariables;
	const selection = listVariables.selection;
	const fields = selection?.fields ?? { id: true };
	return {
		select: fields,
		...(selection?.where !== undefined ? { where: selection.where } : {}),
		...(selection?.orderBy !== undefined ? { orderBy: selection.orderBy } : {}),
		...(selection?.first !== undefined ? { first: selection.first } : {}),
		...(selection?.last !== undefined ? { last: selection.last } : {}),
		...(selection?.after !== undefined ? { after: selection.after } : {}),
		...(selection?.before !== undefined ? { before: selection.before } : {}),
		...(selection?.offset !== undefined ? { offset: selection.offset } : {}),
	} as TArgs;
}

/**
 * Creates a `SchemaBuilderAdapter` backed by typed `@constructive-io/react` ORM clients.
 */
export function createConstructiveSchemaBuilderAdapter(
	clients: ConstructiveSchemaBuilderClients,
): SchemaBuilderAdapter {
	const { api, modules, auth, admin } = clients;

	const loadApiSchemas = (variables: SchemaBuilderVariables) =>
		api.apiSchema
			.findMany(toListArgs<Parameters<typeof api.apiSchema.findMany>[0]>(variables))
			.unwrap();

	const loadApis = (variables: SchemaBuilderVariables) =>
		api.api.findMany(toListArgs<Parameters<typeof api.api.findMany>[0]>(variables)).unwrap();

	const loadDatabases = (variables: SchemaBuilderVariables) =>
		api.database
			.findMany(toListArgs<Parameters<typeof api.database.findMany>[0]>(variables))
			.unwrap();

	const loadFields = (variables: SchemaBuilderVariables) =>
		api.field
			.findMany(toListArgs<Parameters<typeof api.field.findMany>[0]>(variables))
			.unwrap();

	const loadForeignKeyConstraints = (variables: SchemaBuilderVariables) =>
		api.foreignKeyConstraint
			.findMany(toListArgs<Parameters<typeof api.foreignKeyConstraint.findMany>[0]>(variables))
			.unwrap();

	const loadIndices = (variables: SchemaBuilderVariables) =>
		api.index
			.findMany(toListArgs<Parameters<typeof api.index.findMany>[0]>(variables))
			.unwrap();

	const loadPolicies = (variables: SchemaBuilderVariables) =>
		api.policy
			.findMany(toListArgs<Parameters<typeof api.policy.findMany>[0]>(variables))
			.unwrap();

	const loadPrimaryKeyConstraints = (variables: SchemaBuilderVariables) =>
		api.primaryKeyConstraint
			.findMany(toListArgs<Parameters<typeof api.primaryKeyConstraint.findMany>[0]>(variables))
			.unwrap();

	const loadSchemas = (variables: SchemaBuilderVariables) =>
		api.schema
			.findMany(toListArgs<Parameters<typeof api.schema.findMany>[0]>(variables))
			.unwrap();

	const loadTable = (variables: SchemaBuilderVariables) => {
		const id = requireId(variables, 'table');
		const single = variables as SingleQueryVariables;
		const select = (single.selection?.fields ?? { id: true }) as apiSdk.TableSelect;
		return api.table.findOne({ id, select }).unwrap();
	};

	const loadTables = (variables: SchemaBuilderVariables) =>
		api.table
			.findMany(toListArgs<Parameters<typeof api.table.findMany>[0]>(variables))
			.unwrap();

	const loadUniqueConstraints = (variables: SchemaBuilderVariables) =>
		api.uniqueConstraint
			.findMany(toListArgs<Parameters<typeof api.uniqueConstraint.findMany>[0]>(variables))
			.unwrap();

	const loadUsers = (variables: SchemaBuilderVariables) => {
		if (!auth) {
			return Promise.resolve({ users: { nodes: [] } });
		}
		return auth.user
			.findMany(toListArgs<Parameters<typeof auth.user.findMany>[0]>(variables))
			.unwrap();
	};

	const loadRelationProvisions = (variables: SchemaBuilderVariables) =>
		modules.relationProvision
			.findMany(toListArgs<Parameters<typeof modules.relationProvision.findMany>[0]>(variables))
			.unwrap();

	const loadAppCapabilities = (variables: SchemaBuilderVariables) => {
		if (!admin) {
			return Promise.resolve({ appCapabilities: { nodes: [] } });
		}
		return admin.appCapability
			.findMany(toListArgs<Parameters<typeof admin.appCapability.findMany>[0]>(variables))
			.unwrap();
	};

	const loadOrgCapabilities = (variables: SchemaBuilderVariables) => {
		if (!admin) {
			return Promise.resolve({ orgCapabilities: { nodes: [] } });
		}
		return admin.orgCapability
			.findMany(toListArgs<Parameters<typeof admin.orgCapability.findMany>[0]>(variables))
			.unwrap();
	};

	const createField = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.FieldSelect>(context, 'createField');
		const data = variables as apiSdk.CreateFieldInput['field'];
		return api.field.create({ data, select: selection }).unwrap();
	};

	const updateField = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updateField');
		const data = requirePatch<apiSdk.FieldPatch>(variables, 'fieldPatch', 'updateField');
		const selection = requireSelection<apiSdk.FieldSelect>(context, 'updateField');
		return api.field.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deleteField = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deleteField');
		const selection = requireSelection<apiSdk.FieldSelect>(context, 'deleteField');
		return api.field.delete({ where: { id }, select: selection }).unwrap();
	};

	const createPrimaryKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.PrimaryKeyConstraintSelect>(
			context,
			'createPrimaryKeyConstraint',
		);
		const data = variables as apiSdk.CreatePrimaryKeyConstraintInput['primaryKeyConstraint'];
		return api.primaryKeyConstraint.create({ data, select: selection }).unwrap();
	};

	const updatePrimaryKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updatePrimaryKeyConstraint');
		const data = requirePatch<apiSdk.PrimaryKeyConstraintPatch>(
			variables,
			'primaryKeyConstraintPatch',
			'updatePrimaryKeyConstraint',
		);
		const selection = requireSelection<apiSdk.PrimaryKeyConstraintSelect>(
			context,
			'updatePrimaryKeyConstraint',
		);
		return api.primaryKeyConstraint.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deletePrimaryKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deletePrimaryKeyConstraint');
		const selection = requireSelection<apiSdk.PrimaryKeyConstraintSelect>(
			context,
			'deletePrimaryKeyConstraint',
		);
		return api.primaryKeyConstraint.delete({ where: { id }, select: selection }).unwrap();
	};

	const createUniqueConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.UniqueConstraintSelect>(
			context,
			'createUniqueConstraint',
		);
		const data = variables as apiSdk.CreateUniqueConstraintInput['uniqueConstraint'];
		return api.uniqueConstraint.create({ data, select: selection }).unwrap();
	};

	const deleteUniqueConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deleteUniqueConstraint');
		const selection = requireSelection<apiSdk.UniqueConstraintSelect>(
			context,
			'deleteUniqueConstraint',
		);
		return api.uniqueConstraint.delete({ where: { id }, select: selection }).unwrap();
	};

	const createForeignKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.ForeignKeyConstraintSelect>(
			context,
			'createForeignKeyConstraint',
		);
		const data = variables as apiSdk.CreateForeignKeyConstraintInput['foreignKeyConstraint'];
		return api.foreignKeyConstraint.create({ data, select: selection }).unwrap();
	};

	const updateForeignKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updateForeignKeyConstraint');
		const data = requirePatch<apiSdk.ForeignKeyConstraintPatch>(
			variables,
			'foreignKeyConstraintPatch',
			'updateForeignKeyConstraint',
		);
		const selection = requireSelection<apiSdk.ForeignKeyConstraintSelect>(
			context,
			'updateForeignKeyConstraint',
		);
		return api.foreignKeyConstraint.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deleteForeignKeyConstraint = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deleteForeignKeyConstraint');
		const selection = requireSelection<apiSdk.ForeignKeyConstraintSelect>(
			context,
			'deleteForeignKeyConstraint',
		);
		return api.foreignKeyConstraint.delete({ where: { id }, select: selection }).unwrap();
	};

	const createIndex = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.IndexSelect>(context, 'createIndex');
		const data = variables as apiSdk.CreateIndexInput['index'];
		return api.index.create({ data, select: selection }).unwrap();
	};

	const updateIndex = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updateIndex');
		const data = requirePatch<apiSdk.IndexPatch>(variables, 'indexPatch', 'updateIndex');
		const selection = requireSelection<apiSdk.IndexSelect>(context, 'updateIndex');
		return api.index.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deleteIndex = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deleteIndex');
		const selection = requireSelection<apiSdk.IndexSelect>(context, 'deleteIndex');
		return api.index.delete({ where: { id }, select: selection }).unwrap();
	};

	const createTableGrant = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.TableGrantSelect>(context, 'createTableGrant');
		const data = variables as apiSdk.CreateTableGrantInput['tableGrant'];
		return api.tableGrant.create({ data, select: selection }).unwrap();
	};

	const updatePolicy = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updatePolicy');
		const data = requirePatch<apiSdk.PolicyPatch>(variables, 'policyPatch', 'updatePolicy');
		const selection = requireSelection<apiSdk.PolicySelect>(context, 'updatePolicy');
		return api.policy.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deletePolicy = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deletePolicy');
		const selection = requireSelection<apiSdk.PolicySelect>(context, 'deletePolicy');
		return api.policy.delete({ where: { id }, select: selection }).unwrap();
	};

	const createTable = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<apiSdk.TableSelect>(context, 'createTable');
		const data = variables as apiSdk.CreateTableInput['table'];
		return api.table.create({ data, select: selection }).unwrap();
	};

	const updateTable = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'updateTable');
		const data = requirePatch<apiSdk.TablePatch>(variables, 'tablePatch', 'updateTable');
		const selection = requireSelection<apiSdk.TableSelect>(context, 'updateTable');
		return api.table.update({ where: { id }, data, select: selection }).unwrap();
	};

	const deleteTable = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const id = requireId(variables, 'deleteTable');
		const selection = requireSelection<apiSdk.TableSelect>(context, 'deleteTable');
		return api.table.delete({ where: { id }, select: selection }).unwrap();
	};

	const createRelationProvision = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<modulesSdk.RelationProvisionSelect>(
			context,
			'createRelationProvision',
		);
		const data = variables as modulesSdk.CreateRelationProvisionInput['relationProvision'];
		return modules.relationProvision.create({ data, select: selection }).unwrap();
	};

	const createSecureTableProvision = (
		variables: SchemaBuilderVariables,
		context: SchemaBuilderOperationContext,
	) => {
		const selection = requireSelection<modulesSdk.SecureTableProvisionSelect>(
			context,
			'createSecureTableProvision',
		);
		const data = variables as modulesSdk.CreateSecureTableProvisionInput['secureTableProvision'];
		return modules.secureTableProvision.create({ data, select: selection }).unwrap();
	};

	return defineSchemaBuilderAdapter({
		core: {
			apiSchemas: loadApiSchemas,
			apis: loadApis,
			databases: loadDatabases,
			fields: loadFields,
			foreignKeyConstraints: loadForeignKeyConstraints,
			indices: loadIndices,
			policies: loadPolicies,
			primaryKeyConstraints: loadPrimaryKeyConstraints,
			schemas: loadSchemas,
			table: loadTable,
			tables: loadTables,
			uniqueConstraints: loadUniqueConstraints,
			users: loadUsers,
		},
		fields: {
			createField,
			createPrimaryKeyConstraint,
			createUniqueConstraint,
			deleteField,
			deletePrimaryKeyConstraint,
			deleteUniqueConstraint,
			updateField,
			updatePrimaryKeyConstraint,
		},
		relationships: {
			createField,
			createForeignKeyConstraint,
			createPrimaryKeyConstraint,
			createRelationProvision,
			createTable,
			createUniqueConstraint,
			deleteForeignKeyConstraint,
			relationProvisions: loadRelationProvisions,
			updateForeignKeyConstraint,
		},
		indexes: {
			createIndex,
			deleteIndex,
			updateIndex,
		},
		policies: {
			appCapabilities: loadAppCapabilities,
			createField,
			createSecureTableProvision,
			createTable,
			createTableGrant,
			deletePolicy,
			fields: loadFields,
			orgCapabilities: loadOrgCapabilities,
			tables: loadTables,
			updatePolicy,
		},
		tables: {
			deleteTable,
			updateTable,
		},
	});
}
