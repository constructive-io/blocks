import { buildSchema, graphql } from 'graphql';
import { describe, expect, it } from 'vitest';

import {
	buildBulkCreateDocument,
	buildBulkUpsertDocument,
	buildDownloadUrlsDocument,
	buildListDocument,
	buildSampleIdsDocument,
	buildTotalCountDocument,
	buildUploadDocument,
	createTableModelResolver,
	loadMeta,
	META_CAPABILITY_INTROSPECTION_SOURCE,
	probeMetaCapabilities,
	type GraphQLExecutor,
	type MetaschemaTable,
	type ModelDocument,
} from '../index';

const schema = buildSchema(`
	scalar BigInt
	type Asset { key: ID!, region: String!, bytes: BigInt, signedUrl: String }
	type Assets { nodes: [Asset], totalCount: Int }
	input IDs { in: [ID!], equalTo: ID }
	input AssetFilter { and: [AssetFilter!], key: IDs }
	enum AssetOrder { REGION_ASC REGION_DESC }
	type Query { assets(first: Int, matching: AssetFilter, order: [AssetOrder!]): Assets }
	input AssetRow { key: ID!, region: String!, bytes: BigInt }
	enum AssetConstraint { KEY_REGION }
	enum AssetColumn { REGION BYTES }
	enum ConflictAction { IGNORE }
	input CreateConflict { constraint: AssetConstraint, action: ConflictAction! }
	input UpsertConflict { constraint: AssetConstraint!, updateColumns: [AssetColumn!] }
	input BulkCreateAssetInput { values: [AssetRow!]!, onConflict: CreateConflict }
	input BulkUpsertAssetInput { records: [AssetRow!]!, onConflict: UpsertConflict! }
	type BulkCreated { affectedCount: Int, items: [Asset] }
	type BulkUpserted { affectedCount: Int }
	input UploadInput { owner: ID! }
	type UploadPayload { url: String, path: String }
	type Mutation {
		addMany(batch: BulkCreateAssetInput!): BulkCreated
		writeMany(input: BulkUpsertAssetInput!): BulkUpserted
		upload(details: UploadInput!): UploadPayload
	}
`);

const assets: MetaschemaTable = {
	name: 'Asset',
	query: { all: 'assets' },
	fields: [
		{ name: 'key', isPrimaryKey: true, type: { gqlType: 'ID', pgType: 'uuid', isArray: false } },
		{ name: 'region', isPrimaryKey: true, type: { gqlType: 'String', pgType: 'text', isArray: false } },
		{ name: 'bytes', type: { gqlType: 'BigInt', pgType: 'int8', isArray: false } },
	],
	storage: { isFilesTable: true, isBucketsTable: false, downloadUrlField: 'signedUrl' },
};
const rows = [
	{ key: 'a', region: 'west', bytes: '25', signedUrl: 'https://example.com/a' },
	{ key: 'b', region: 'east', bytes: '42', signedUrl: null },
];
const rootValue = {
	assets: ({ first }: { first?: number }) => ({ nodes: rows.slice(0, first ?? rows.length), totalCount: 2 }),
	addMany: ({ batch }: { batch: { values: unknown[] } }) => ({ items: batch.values, affectedCount: batch.values.length }),
	writeMany: ({ input }: { input: { records: unknown[] } }) => ({ affectedCount: input.records.length }),
	upload: ({ details }: { details: { owner: string } }) => ({ url: 'https://example.com/upload', path: details.owner }),
};

const execute: GraphQLExecutor = async <T>(source: string, variables?: Record<string, unknown>) => {
	const result = await graphql({ schema, source, variableValues: variables, rootValue });
	if (result.errors?.length) throw new Error(result.errors.map((error) => error.message).join('\n'));
	return result.data as T;
};
const resolve = () => createTableModelResolver([assets]).resolve(execute, assets.name);
const run = (doc: ModelDocument<unknown, Record<string, unknown>>) => execute(doc.source, doc.variables);

describe('canonical meta loader failures', () => {
	it.each([
		[null, 'META_CONTRACT_UNAVAILABLE'],
		[{ queryType: { name: 'Query', fields: [{ name: '_meta' }] } }, 'META_CONTRACT_INCOMPATIBLE'],
	] as const)('reports missing contracts without trying to read _meta (%j)', async (response, code) => {
		const calls: string[] = [];
		const unavailable: GraphQLExecutor = async <T>(source: string) => {
			calls.push(source);
			return response as T;
		};
		await expect(loadMeta(unavailable)).rejects.toMatchObject({ code });
		expect(calls).toEqual([META_CAPABILITY_INTROSPECTION_SOURCE]);
	});

	it('preserves a transport error rather than mistaking it for an unsupported contract', async () => {
		const failure = new Error('request failed');
		const offline: GraphQLExecutor = async () => { throw failure; };
		await expect(probeMetaCapabilities(offline)).rejects.toBe(failure);
	});
});

describe('dynamic documents over a model resolved from an executable schema', () => {
	it('uses discovered bulk names and encodes rows without requiring a single-create operation', async () => {
		const model = await resolve();
		expect(model.operations.create).toBeNull();
		const create = buildBulkCreateDocument(model, [{ key: 'a', region: 'west', bytes: 25 }], {
			onConflict: { constraint: 'KEY_REGION' },
			returning: ['key', 'bytes'],
		});
		expect(create.variables).toEqual({
			input: { values: [{ key: 'a', region: 'west', bytes: '25' }], onConflict: { constraint: 'KEY_REGION', action: 'IGNORE' } },
		});
		expect(create.read(await run(create))).toEqual({ affectedCount: 1, rows: [{ key: 'a', bytes: '25' }] });
		expect(create.read(null)).toEqual({ affectedCount: null, rows: [] });
		const empty = buildBulkCreateDocument(model, []);
		expect(empty.read(await run(empty))).toEqual({ affectedCount: 0, rows: [] });

		const upsert = buildBulkUpsertDocument(model, [{ key: 'b', region: 'east', bytes: 42 }], {
			onConflict: { constraint: 'KEY_REGION', updateColumns: ['BYTES'] },
		});
		expect(upsert.variables).toEqual({
			input: { records: [{ key: 'b', region: 'east', bytes: '42' }], onConflict: { constraint: 'KEY_REGION', updateColumns: ['BYTES'] } },
		});
		expect(upsert.read(await run(upsert))).toEqual({ affectedCount: 1, rows: [] });
		expect(() => buildBulkUpsertDocument(model, [], {
			onConflict: { constraint: 'KEY_REGION', updateColumns: ['BYTES'] },
			returning: ['key'],
		})).toThrow(expect.objectContaining({ code: 'OPERATION_UNAVAILABLE' }));
		expect(() => buildBulkCreateDocument(model, [{ nonexistent: 1 }])).toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));
		expect(() => buildBulkCreateDocument(model, [], { returning: ['signedUrl'] })).toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));
		const disabled = { ...model, operations: { ...model.operations, bulkCreate: null, bulkUpsert: null } };
		expect(() => buildBulkCreateDocument(disabled, [])).toThrow(expect.objectContaining({ code: 'OPERATION_UNAVAILABLE' }));
		expect(() => buildBulkUpsertDocument(disabled, [], { onConflict: { constraint: 'KEY_REGION', updateColumns: [] } }))
			.toThrow(expect.objectContaining({ code: 'OPERATION_UNAVAILABLE' }));
	});

	it('selects only the total or requested keys, respecting filter, sort and page arguments', async () => {
		const model = await resolve();
		const where = { key: { equalTo: 'a' } };
		const count = buildTotalCountDocument(model, { where });
		expect(count.variables).toEqual({ where });
		const countData = await run(count);
		expect(countData).toEqual({ assets: { totalCount: 2 } });
		expect(count.read(countData)).toBe(2);
		expect(count.read(null)).toBeNull();
		expect(() => buildTotalCountDocument({ ...model, operations: { ...model.operations, list: null } }))
			.toThrow(expect.objectContaining({ code: 'OPERATION_UNAVAILABLE' }));

		const sample = buildSampleIdsDocument(model, {
			first: 1, where, orderBy: [{ field: 'region', direction: 'desc' }],
		});
		expect(sample.variables).toEqual({ first: 1, where, orderBy: ['REGION_DESC'] });
		const result = await run(sample);
		expect(result).toEqual({ assets: { nodes: [{ key: 'a', region: 'west' }] } });
		expect(sample.read(result)).toEqual([{ key: 'a', region: 'west' }]);
		expect(sample.read(null)).toEqual([]);
		expect(() => sample.read(null, [{ message: 'unavailable' }])).toThrow('unavailable');
		const alternate = buildSampleIdsDocument(model, { keyFields: ['region'], first: 1 });
		expect(alternate.read(await run(alternate))).toEqual([{ region: 'west' }]);
		expect(() => buildSampleIdsDocument(model, { keyFields: ['signedUrl'] }))
			.toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));
		expect(() => buildSampleIdsDocument({ ...model, primaryKey: [] }))
			.toThrow(expect.objectContaining({ code: 'KEY_INCOMPLETE' }));
	});

	it('reads computed fields and signed URLs without requesting other row data', async () => {
		const model = await resolve();
		const list = buildListDocument(model, { columns: [], extraFields: ['signedUrl'], first: 1 });
		expect(list.read(await run(list)).rows).toEqual([{ key: 'a', region: 'west', signedUrl: 'https://example.com/a' }]);
		expect(() => buildListDocument(model, { extraFields: ['x { key }'] }))
			.toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));

		expect(buildDownloadUrlsDocument(model, ['a', 'b'])).toBeNull();
		const download = buildDownloadUrlsDocument(model, ['a', 'b'], { keyField: 'key' })!;
		expect(download.operator).toBe('in');
		expect(download.variables).toEqual({ first: 2, where: { key: { in: ['a', 'b'] } } });
		const data = await run(download);
		expect(data).toEqual({ assets: { nodes: [{ key: 'a', signedUrl: 'https://example.com/a' }, { key: 'b', signedUrl: null }] } });
		expect(download.read(data)).toEqual(new Map([['a', 'https://example.com/a']]));
		expect(download.read(null)).toEqual(new Map());
		expect(download.read({ assets: { nodes: [null, { key: 'a', signedUrl: '' }] } })).toEqual(new Map());
		expect(download.variablesFor([])).toEqual({ first: 0, where: { key: { in: [] } } });
		expect(buildDownloadUrlsDocument(model, ['a'], { keyField: 'region' })).toBeNull();
		expect(buildDownloadUrlsDocument({ ...model, storage: null }, ['a'])).toBeNull();
		const equality = {
			...model,
			primaryKey: ['key'],
			columns: model.columns.map((column) => column.filter ? {
				...column,
				filter: { ...column.filter, operators: column.filter.operators.filter(({ name }) => name === 'equalTo') },
			} : column),
		};
		const single = buildDownloadUrlsDocument(equality, ['a'], { downloadUrlField: 'signedUrl' })!;
		expect(single.operator).toBe('equalTo');
		expect(single.variablesFor(['b'])).toEqual({ first: 1, where: { key: { equalTo: 'b' } } });
	});

	it('builds an upload from the introspected descriptor and uses the requested payload projection', async () => {
		const operation = { field: 'upload', argName: 'details', argType: 'UploadInput!', payloadFields: new Set(['url', 'path']) };
		const upload = buildUploadDocument(operation, { owner: 'entity-1' });
		expect(upload.read(await run(upload))).toEqual({ url: 'https://example.com/upload', path: 'entity-1' });
		expect(upload.read({ upload: null })).toBeNull();
		const selective = buildUploadDocument(operation, { owner: 'entity-1' }, { selection: ['path'] });
		expect(selective.read(await run(selective))).toEqual({ path: 'entity-1' });
		expect(() => buildUploadDocument(operation, {}, { selection: ['unknown'] }))
			.toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));
		const empty = buildUploadDocument({ ...operation, payloadFields: [] }, { owner: 'entity-1' });
		expect(empty.read(await run(empty))).toEqual({ __typename: 'UploadPayload' });
	});

	it('selects nested multi-hop relations via NestedRelationSelection in buildListDocument', async () => {
		const nestedSchema = buildSchema(`
			type UserProfile { id: ID!, displayName: String, avatar: String }
			type User { id: ID!, email: String, profile: UserProfile }
			type Membership { id: ID!, role: String, user: User }
			type MembershipsConnection { nodes: [Membership]!, totalCount: Int }
			type UsersConnection { nodes: [User]! }
			type UserProfilesConnection { nodes: [UserProfile]! }
			type Query {
				memberships(first: Int): MembershipsConnection
				users(first: Int): UsersConnection
				userProfiles(first: Int): UserProfilesConnection
			}
		`);
		const text = { gqlType: 'String', pgType: 'text', isArray: false };
		const idType = { gqlType: 'ID', pgType: 'uuid', isArray: false };
		const profileMeta: MetaschemaTable = {
			name: 'UserProfile',
			query: { all: 'userProfiles' },
			fields: [
				{ name: 'id', isPrimaryKey: true, type: idType },
				{ name: 'displayName', type: text },
				{ name: 'avatar', type: text },
			],
		};
		const userMeta: MetaschemaTable = {
			name: 'User',
			query: { all: 'users' },
			fields: [
				{ name: 'id', isPrimaryKey: true, type: idType },
				{ name: 'email', type: text },
			],
			relations: {
				hasOne: [{ fieldName: 'profile', isUnique: true, referencedBy: { name: 'UserProfile' }, keys: [{ name: 'userId', type: idType }] }],
			},
		};
		const membershipMeta: MetaschemaTable = {
			name: 'Membership',
			query: { all: 'memberships' },
			fields: [
				{ name: 'id', isPrimaryKey: true, type: idType },
				{ name: 'userId', type: idType },
				{ name: 'role', type: text },
			],
			relations: {
				belongsTo: [{ fieldName: 'user', isUnique: false, references: { name: 'User' }, keys: [{ name: 'userId', type: idType }] }],
			},
		};
		const nestedRoot = {
			memberships: () => ({
				nodes: [
					{
						id: 'mem-1',
						role: 'admin',
						user: {
							id: 'u-1',
							email: 'ada@analytical.io',
							profile: { id: 'p-1', displayName: 'Ada Lovelace', avatar: 'file-1' },
						},
					},
				],
				totalCount: 1,
			}),
		};
		const nestedExec: GraphQLExecutor = async <T>(source: string, variables?: Record<string, unknown>) => {
			const res = await graphql({ schema: nestedSchema, source, variableValues: variables, rootValue: nestedRoot });
			if (res.errors?.length) throw new Error(res.errors.map((e) => e.message).join('\n'));
			return res.data as T;
		};
		const resolver = createTableModelResolver([membershipMeta, userMeta, profileMeta]);
		const membershipModel = await resolver.resolve(nestedExec, 'Membership');
		const userModel = await resolver.resolve(nestedExec, 'User');
		const profileModel = await resolver.resolve(nestedExec, 'UserProfile');

		const doc = buildListDocument(membershipModel, {
			columns: ['id', 'role'],
			relations: [
				{
					fieldName: 'user',
					model: userModel,
					columns: ['id', 'email'],
					relations: [
						{
							fieldName: 'profile',
							model: profileModel,
							columns: ['displayName', 'avatar'],
						},
					],
				},
			],
		});
		const result = doc.read(await nestedExec(doc.source, doc.variables));
		expect(result.rows).toEqual([
			{
				id: 'mem-1',
				role: 'admin',
				user: {
					id: 'u-1',
					email: 'ada@analytical.io',
					profile: {
						id: 'p-1',
						displayName: 'Ada Lovelace',
						avatar: 'file-1',
					},
				},
			},
		]);

		expect(() =>
			buildListDocument(membershipModel, {
				columns: ['id'],
				relations: [{ fieldName: 'user', model: profileModel, columns: ['displayName'] }],
			}),
		).toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD' }));
	});
});
