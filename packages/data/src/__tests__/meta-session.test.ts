import { buildSchema, graphql } from 'graphql';
import { describe, expect, it, vi } from 'vitest';

import {
	META_CONTRACT_REQUIREMENTS,
	META_OPTIONAL_CAPABILITIES,
	TableModelError,
	buildScopeWhere,
	createMetaSession,
	findMetaByKeys,
	findMetaRecord,
	findTableByRef,
	getMetaSession,
	listMetaPage,
	readFieldPath,
	resolveDisplayRoles,
	resolveFieldPaths,
	selectionForFieldPaths,
	type GraphQLExecutor,
	type MetaQuery,
	type MetaschemaTable,
} from '../index';

const schema = buildSchema(`
	scalar JSON
	type Profile { id: ID!, displayName: String, handle: String, avatar: JSON }
	type User { id: ID!, email: String, profile: Profile }
	type Org { id: ID!, name: String, slug: String }
	type OrgMember {
		id: ID!
		orgId: ID!
		role: String
		user: User
		org: Org
	}
	type PageInfo { hasNextPage: Boolean!, hasPreviousPage: Boolean!, startCursor: String, endCursor: String }
	type OrgMembersConnection { nodes: [OrgMember]!, totalCount: Int!, pageInfo: PageInfo! }
	type UsersConnection { nodes: [User]!, totalCount: Int!, pageInfo: PageInfo! }
	type ProfilesConnection { nodes: [Profile]! }
	type BadgesConnection { nodes: [Badge]! }
	type Badge { badgeNo: Int!, title: String }

	input IDFilter { equalTo: ID, in: [ID!] }
	input IntFilter { equalTo: Int }
	input StringFilter { equalTo: String, includesInsensitive: String }
	input ProfileFilter { and: [ProfileFilter!], or: [ProfileFilter!], displayName: StringFilter, handle: StringFilter }
	input UserFilter { and: [UserFilter!], or: [UserFilter!], id: IDFilter, email: StringFilter, profile: ProfileFilter }
	input OrgFilter { and: [OrgFilter!], or: [OrgFilter!], id: IDFilter, name: StringFilter }
	input OrgMemberFilter {
		and: [OrgMemberFilter!]
		or: [OrgMemberFilter!]
		id: IDFilter
		orgId: IDFilter
		role: StringFilter
		user: UserFilter
		org: OrgFilter
	}
	input BadgeFilter { and: [BadgeFilter!], or: [BadgeFilter!], badgeNo: IntFilter, title: StringFilter }
	enum OrgMemberOrderBy { NATURAL PRIMARY_KEY_ASC PRIMARY_KEY_DESC ROLE_ASC ROLE_DESC }

	type Query {
		orgMembers(first: Int, after: String, where: OrgMemberFilter, orderBy: [OrgMemberOrderBy!]): OrgMembersConnection
		users(first: Int, after: String, where: UserFilter): UsersConnection
		profiles(first: Int, where: ProfileFilter): ProfilesConnection
		badges(first: Int, where: BadgeFilter): BadgesConnection
	}
`);

const text = { gqlType: 'String', pgType: 'text', isArray: false };
const idType = { gqlType: 'ID', pgType: 'uuid', isArray: false };

const profileTable: MetaschemaTable = {
	name: 'Profile',
	tableName: 'user_profiles',
	schemaName: 'app_public',
	query: { all: 'profiles' },
	inflection: { filterType: 'ProfileFilter' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'displayName', columnName: 'display_name', type: text },
		{ name: 'handle', type: text },
		{ name: 'avatar', type: { gqlType: 'JSON', pgType: 'jsonb', isArray: false } },
	],
};

const userTable: MetaschemaTable = {
	name: 'User',
	tableName: 'users',
	schemaName: 'app_public',
	query: { all: 'users' },
	inflection: { filterType: 'UserFilter' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'email', type: text },
	],
	relations: {
		hasOne: [
			{
				fieldName: 'profile',
				isUnique: true,
				type: 'Profile',
				referencedBy: { name: 'Profile' },
			},
		],
	},
};

const orgTable: MetaschemaTable = {
	name: 'Org',
	tableName: 'orgs',
	schemaName: 'app_public',
	query: { all: 'orgs' },
	inflection: { filterType: 'OrgFilter' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'name', type: text },
		{ name: 'slug', type: text },
	],
};

const orgMemberTable: MetaschemaTable = {
	name: 'OrgMember',
	tableName: 'org_members',
	schemaName: 'app_public',
	query: { all: 'orgMembers' },
	inflection: { filterType: 'OrgMemberFilter', orderByType: 'OrgMemberOrderBy' },
	scope: { scope: 'org', tier: 'entity', keyColumn: 'org_id' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'orgId', columnName: 'org_id', isForeignKey: true, type: idType },
		{ name: 'role', type: text },
	],
	relations: {
		belongsTo: [
			{ fieldName: 'user', isUnique: false, type: 'User', references: { name: 'User' } },
			{ fieldName: 'org', isUnique: false, type: 'Org', references: { name: 'Org' } },
		],
	},
};

const badgeTable: MetaschemaTable = {
	name: 'Badge',
	tableName: 'badges',
	schemaName: 'app_public',
	query: { all: 'badges' },
	inflection: { filterType: 'BadgeFilter' },
	fields: [
		{ name: 'badgeNo', columnName: 'badge_no', isPrimaryKey: true, type: { gqlType: 'Int', pgType: 'int4', isArray: false } },
		{ name: 'title', type: text },
	],
};

const metaPayload: MetaQuery = {
	_meta: {
		tables: [orgMemberTable, userTable, profileTable, orgTable, badgeTable],
	},
};

interface MemberRow {
	id: string;
	orgId: string;
	role: string;
	user: { id: string; email: string; profile: { id: string; displayName: string; handle: string; avatar: unknown } };
	org: { id: string; name: string; slug: string };
}

const memberRows: MemberRow[] = [
	{
		id: 'm1',
		orgId: 'org-1',
		role: 'owner',
		user: { id: 'u1', email: 'ada@acme.io', profile: { id: 'p1', displayName: 'Ada Lovelace', handle: 'ada', avatar: 'https://cdn.test/ada.png' } },
		org: { id: 'org-1', name: 'Acme Labs', slug: 'acme' },
	},
	{
		id: 'm2',
		orgId: 'org-1',
		role: 'member',
		user: { id: 'u2', email: 'alan@acme.io', profile: { id: 'p2', displayName: 'Alan Turing', handle: 'turing', avatar: null } },
		org: { id: 'org-1', name: 'Acme Labs', slug: 'acme' },
	},
	{
		id: 'm3',
		orgId: 'org-2',
		role: 'admin',
		user: { id: 'u1', email: 'ada@acme.io', profile: { id: 'p1', displayName: 'Ada Lovelace', handle: 'ada', avatar: 'https://cdn.test/ada.png' } },
		org: { id: 'org-2', name: 'Beta Corp', slug: 'beta' },
	},
];

const badgeRows = [
	{ badgeNo: 7, title: 'Pioneer' },
	{ badgeNo: 42, title: 'Architect' },
];

function matchesWhere(obj: Record<string, unknown>, where: Record<string, unknown> = {}): boolean {
	return Object.entries(where).every(([key, value]) => {
		if (key === 'and') return (value as Record<string, unknown>[]).every((part) => matchesWhere(obj, part));
		if (key === 'or') return (value as Record<string, unknown>[]).some((part) => matchesWhere(obj, part));
		const cell = obj[key];
		if (value && typeof value === 'object') {
			const ops = value as Record<string, unknown>;
			if ('equalTo' in ops || 'in' in ops || 'includesInsensitive' in ops) {
				if (ops.equalTo !== undefined && cell !== ops.equalTo) return false;
				if (Array.isArray(ops.in) && !ops.in.includes(cell)) return false;
				if (typeof ops.includesInsensitive === 'string') {
					if (!String(cell ?? '').toLowerCase().includes(ops.includesInsensitive.toLowerCase())) return false;
				}
				return true;
			}
			if (cell && typeof cell === 'object') return matchesWhere(cell as Record<string, unknown>, ops);
			return false;
		}
		return true;
	});
}

function createHarness() {
	let metaLoads = 0;
	let failNextMeta = false;

	const rootValue = {
		orgMembers({ first = 100, after, where, orderBy }: { first?: number; after?: string; where?: Record<string, unknown>; orderBy?: string[] }) {
			let rows = memberRows.filter((row) => matchesWhere(row as unknown as Record<string, unknown>, where));
			if (orderBy?.includes('ROLE_ASC')) rows = [...rows].sort((a, b) => a.role.localeCompare(b.role));
			if (orderBy?.includes('ROLE_DESC')) rows = [...rows].sort((a, b) => b.role.localeCompare(a.role));
			const start = after ? rows.findIndex((row) => row.id === after) + 1 : 0;
			const nodes = rows.slice(start, start + first);
			return {
				nodes,
				totalCount: rows.length,
				pageInfo: {
					hasNextPage: start + nodes.length < rows.length,
					hasPreviousPage: start > 0,
					startCursor: nodes[0]?.id ?? null,
					endCursor: nodes[nodes.length - 1]?.id ?? null,
				},
			};
		},
		badges({ where }: { where?: { badgeNo?: { equalTo?: number } } }) {
			return {
				nodes: badgeRows.filter((row) => where?.badgeNo?.equalTo === undefined || row.badgeNo === where.badgeNo.equalTo),
			};
		},
	};

	const compatibleContract: Record<string, { name: string; fields: Array<{ name: string }> }> = {};
	for (const source of [META_CONTRACT_REQUIREMENTS, META_OPTIONAL_CAPABILITIES]) {
		for (const [alias, requirement] of Object.entries(source)) {
			const existing = compatibleContract[alias];
			const merged = new Set([...(existing?.fields.map((f) => f.name) ?? []), ...requirement.fields]);
			compatibleContract[alias] = {
				name: requirement.typeName,
				fields: [...merged].map((name) => ({ name })),
			};
		}
	}

	const execute: GraphQLExecutor = vi.fn(async (source, variables) => {
		if (source.includes('ConstructiveMetaContract')) {
			return compatibleContract;
		}
		if (source.includes('query ConstructiveMeta')) {
			metaLoads += 1;
			if (failNextMeta) {
				failNextMeta = false;
				throw new Error('temporary network outage');
			}
			return metaPayload;
		}
		const result = await graphql({ schema, source, rootValue, variableValues: variables });
		if (result.errors?.length) throw new Error(result.errors.map((e) => e.message).join('; '));
		return result.data;
	}) as unknown as GraphQLExecutor;

	return {
		execute,
		getMetaLoads: () => metaLoads,
		failNextMetaOnce: () => {
			failNextMeta = true;
		},
	};
}

describe('MetaSession and query recipes', () => {
	it('coalesces concurrent _meta loads, shares one session per executor, and recovers from transient failures', async () => {
		const harness = createHarness();
		harness.failNextMetaOnce();

		const sharedA = getMetaSession(harness.execute);
		const sharedB = getMetaSession(harness.execute);
		expect(sharedA).toBe(sharedB);

		await expect(sharedA.model('org_members')).rejects.toThrow('temporary network outage');

		const [bySql, byType, byListField] = await Promise.all([
			sharedA.model('org_members'),
			sharedB.model('OrgMember'),
			sharedA.model('orgMembers'),
		]);
		expect(bySql).toBe(byType);
		expect(bySql).toBe(byListField);
		expect(harness.getMetaLoads()).toBe(2); // 1 failed + 1 succeeded

		sharedA.invalidate();
		await sharedA.model('org_members');
		expect(harness.getMetaLoads()).toBe(3);
	});

	it('resolves table refs across SQL name, list field, type name, and schema.Type, and reports ambiguity', () => {
		const tables: MetaschemaTable[] = [
			orgMemberTable,
			{ ...orgMemberTable, schemaName: 'other_schema' },
		];
		expect(findTableByRef([orgMemberTable], 'org_members').name).toBe('OrgMember');
		expect(findTableByRef([orgMemberTable], 'orgMembers').name).toBe('OrgMember');
		expect(findTableByRef([orgMemberTable], 'app_public.OrgMember').name).toBe('OrgMember');
		expect(() => findTableByRef(tables, 'org_members')).toThrow(TableModelError);
		expect(() => findTableByRef([orgMemberTable], 'missing_table')).toThrow(TableModelError);
	});

	it('builds branching to-one relation selections and executes paged search + scope + sort recipes', async () => {
		const harness = createHarness();
		const session = createMetaSession(harness.execute);
		const model = await session.model('org_members');

		const paths = await resolveFieldPaths(session, model, [
			'id',
			'role',
			'user.email',
			'user.profile.displayName',
			'org.name',
		]);
		const selection = selectionForFieldPaths(paths);
		expect(selection.columns).toEqual(['id', 'role']);
		expect(selection.relations?.map((rel) => rel.fieldName)).toEqual(['user', 'org']);
		const profileRel = selection.relations?.[0]?.relations?.[0];
		expect(typeof profileRel === 'object' ? profileRel.fieldName : profileRel).toBe('profile');

		const page = await listMetaPage(session, 'org_members', {
			fields: ['id', 'role', 'user.email', 'user.profile.displayName', 'org.name'],
			search: 'turing',
			searchFields: ['user.profile.displayName', 'user.email'],
			scopeEntityId: 'org-1',
			orderBy: 'ROLE_ASC',
			first: 10,
		});
		expect(page.rows).toHaveLength(1);
		expect(readFieldPath(page.rows[0]!, paths[3]!)).toBe('Alan Turing');
		expect(readFieldPath(page.rows[0]!, paths[4]!)).toBe('Acme Labs');
		expect(buildScopeWhere(model, 'org-1')).toEqual({ orgId: { equalTo: 'org-1' } });
	});

	it('coerces integer keys, falls back to equalTo, and deduplicates nested relation key lookups', async () => {
		const harness = createHarness();
		const session = createMetaSession(harness.execute);

		// Badge filter only supports equalTo on Int primary key
		const badges = await findMetaByKeys(session, 'badges', ['7', '42', 'not-a-number'], {
			fields: ['badgeNo', 'title'],
		});
		expect(badges.rows).toEqual([
			{ badgeNo: 7, title: 'Pioneer' },
			{ badgeNo: 42, title: 'Architect' },
		]);

		const single = await findMetaRecord(session, 'badges', 42, { fields: ['title'] });
		expect(single.row).toEqual({ badgeNo: 42, title: 'Architect' });

		// Lookup by nested relation key user.id matches m1 and m3 for u1, deduplicated to one row
		const byNested = await findMetaByKeys(session, 'org_members', ['u1'], {
			keyField: 'user.id',
			fields: ['id', 'user.id', 'user.email'],
		});
		expect(byNested.rows).toHaveLength(1);
		expect(readFieldPath(byNested.rows[0]!, ['user', 'email'])).toBe('ada@acme.io');
	});

	it('resolves display roles for default and person presets with overrides', async () => {
		const harness = createHarness();
		const session = createMetaSession(harness.execute);
		const profileModel = await session.model('user_profiles');

		const personRoles = resolveDisplayRoles(profileModel, { preset: 'person' });
		expect(personRoles.label).toContain('displayName');
		expect(personRoles.subtitle).toContain('handle');
		expect(personRoles.image).toContain('avatar');

		const overridden = resolveDisplayRoles(profileModel, {
			overrides: { label: 'handle', subtitle: 'display_name' },
		});
		expect(overridden.label).toEqual(['handle']);
		expect(overridden.subtitle).toEqual(['displayName']);
	});
});
