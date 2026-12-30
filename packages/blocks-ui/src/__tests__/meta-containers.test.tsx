import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
	META_CONTRACT_REQUIREMENTS,
	META_OPTIONAL_CAPABILITIES,
	createMetaSession,
	type GraphQLExecutor,
	type MetaQuery,
	type MetaschemaTable,
	type StorageTransport,
} from '@constructive-io/data';
import { buildSchema, graphql } from 'graphql';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
	ConstructiveUserDirectoryProvider,
	MetaProvider,
	UserProfileAvatar,
	createMetaOptionsAdapter,
	useMetaList,
	useMetaOptions,
	useMetaRecord,
} from '../connected';
import { UserPicker } from '../index';

const ADA_PHOTO = '11111111-1111-4111-8111-111111111111';

const schema = buildSchema(`
	scalar JSON
	type Profile { id: ID!, displayName: String, avatar: JSON }
	type User { id: ID!, email: String, profile: Profile }
	type OrgMember { id: ID!, orgId: ID!, role: String, user: User }
	type PageInfo { hasNextPage: Boolean!, hasPreviousPage: Boolean!, startCursor: String, endCursor: String }
	type OrgMembersConnection { nodes: [OrgMember]!, totalCount: Int!, pageInfo: PageInfo! }
	type UsersConnection { nodes: [User]!, totalCount: Int!, pageInfo: PageInfo! }

	type ProfilesConnection { nodes: [Profile]! }

	input IDFilter { equalTo: ID, in: [ID!] }
	input StringFilter { equalTo: String, includesInsensitive: String }
	input ProfileFilter { and: [ProfileFilter!], or: [ProfileFilter!], displayName: StringFilter }
	input UserFilter { and: [UserFilter!], or: [UserFilter!], id: IDFilter, email: StringFilter, profile: ProfileFilter }
	input OrgMemberFilter {
		and: [OrgMemberFilter!]
		or: [OrgMemberFilter!]
		id: IDFilter
		orgId: IDFilter
		role: StringFilter
		user: UserFilter
	}
	enum OrgMemberOrderBy { NATURAL PRIMARY_KEY_ASC ROLE_ASC }
	enum UserOrderBy { NATURAL PRIMARY_KEY_ASC EMAIL_ASC }

	type Query {
		orgMembers(first: Int, after: String, where: OrgMemberFilter, orderBy: [OrgMemberOrderBy!]): OrgMembersConnection
		users(first: Int, after: String, where: UserFilter, orderBy: [UserOrderBy!]): UsersConnection
		profiles(first: Int, where: ProfileFilter): ProfilesConnection
	}
`);

const text = { gqlType: 'String', pgType: 'text', isArray: false };
const idType = { gqlType: 'ID', pgType: 'uuid', isArray: false };

const profileTable: MetaschemaTable = {
	name: 'Profile',
	tableName: 'profiles',
	schemaName: 'app_public',
	query: { all: 'profiles' },
	inflection: { filterType: 'ProfileFilter' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'displayName', type: text },
		{ name: 'avatar', type: { gqlType: 'JSON', pgType: 'jsonb', isArray: false } },
	],
};

const userTable: MetaschemaTable = {
	name: 'User',
	tableName: 'users',
	schemaName: 'app_public',
	query: { all: 'users' },
	inflection: { filterType: 'UserFilter', orderByType: 'UserOrderBy' },
	fields: [
		{ name: 'id', isPrimaryKey: true, type: idType },
		{ name: 'email', type: text },
	],
	relations: {
		hasOne: [{ fieldName: 'profile', isUnique: true, type: 'Profile', referencedBy: { name: 'Profile' } }],
	},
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
		{ name: 'orgId', columnName: 'org_id', type: idType },
		{ name: 'role', type: text },
	],
	relations: {
		belongsTo: [{ fieldName: 'user', isUnique: false, type: 'User', references: { name: 'User' } }],
	},
};

const metaPayload: MetaQuery = {
	_meta: { tables: [orgMemberTable, userTable, profileTable] },
};

const usersData = [
	{ id: 'u1', email: 'ada@acme.io', profile: { id: 'p1', displayName: 'Ada Lovelace', avatar: { id: ADA_PHOTO } } },
	{ id: 'u2', email: 'alan@acme.io', profile: { id: 'p2', displayName: 'Alan Turing', avatar: 'https://cdn.test/alan.png' } },
];

const membersData = [
	{ id: 'm1', orgId: 'org-1', role: 'owner', user: usersData[0]! },
	{ id: 'm2', orgId: 'org-2', role: 'member', user: usersData[1]! },
];

function matches(obj: Record<string, unknown>, where: Record<string, unknown> = {}): boolean {
	return Object.entries(where).every(([key, value]) => {
		if (key === 'and') return (value as Record<string, unknown>[]).every((part) => matches(obj, part));
		if (key === 'or') return (value as Record<string, unknown>[]).some((part) => matches(obj, part));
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
			if (cell && typeof cell === 'object') return matches(cell as Record<string, unknown>, ops);
			return false;
		}
		return true;
	});
}

function createTestBackend() {
	let metaCount = 0;

	const rootValue = {
		orgMembers({ first = 50, where }: { first?: number; where?: Record<string, unknown> }) {
			const rows = membersData.filter((row) => matches(row as unknown as Record<string, unknown>, where)).slice(0, first);
			return {
				nodes: rows,
				totalCount: rows.length,
				pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: rows[0]?.id ?? null, endCursor: rows[rows.length - 1]?.id ?? null },
			};
		},
		users({ first = 50, where }: { first?: number; where?: Record<string, unknown> }) {
			const rows = usersData.filter((row) => matches(row as unknown as Record<string, unknown>, where)).slice(0, first);
			return {
				nodes: rows,
				totalCount: rows.length,
				pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: rows[0]?.id ?? null, endCursor: rows[rows.length - 1]?.id ?? null },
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
			metaCount += 1;
			return metaPayload;
		}
		const result = await graphql({ schema, source, rootValue, variableValues: variables });
		if (result.errors?.length) throw new Error(result.errors.map((e) => e.message).join('; '));
		return result.data;
	}) as unknown as GraphQLExecutor;

	const storage: StorageTransport = {
		listBuckets: vi.fn(async () => []),
		listObjects: vi.fn(async () => []),
		uploadObject: vi.fn(),
		getDownloadUrl: vi.fn(async () => null),
		getImageUrls: vi.fn(async (ids: readonly string[]) => new Map(ids.map((id) => [id, `https://img.test/${id}.webp`]))),
		deleteObject: vi.fn(async () => {}),
	};

	return { execute, storage, getMetaCount: () => metaCount };
}

function DashboardProbe() {
	const list = useMetaList('org_members', {
		fields: ['id', 'role', 'user.profile.displayName'],
		scopeEntityId: 'org-1',
	});
	const record = useMetaRecord('users', 'u2', {
		fields: ['id', 'email', 'profile.displayName'],
	});
	const options = useMetaOptions('users', {
		fieldMapping: { labelField: 'profile.displayName', subtitleField: 'email', avatarField: 'profile.avatar' },
	});

	return (
		<div>
			<div data-testid="list-count">{list.data?.rows.length ?? 'loading'}</div>
			<div data-testid="record-email">{(record.data?.row?.email as string) ?? 'loading'}</div>
			<div data-testid="options-summary">
				{options.data?.items.map((item) => `${item.label}|${item.avatarUrl ?? ''}`).join(',') ?? 'loading'}
			</div>
		</div>
	);
}

describe('MetaProvider, React Query hooks, and headless MetaOptionsAdapter', () => {
	it('shares a single _meta load across hooks and auto-wired ConstructiveUserDirectoryProvider', async () => {
		const backend = createTestBackend();

		render(
			<MetaProvider execute={backend.execute} storage={backend.storage} scopeKey="tenant-1">
				<DashboardProbe />
				<ConstructiveUserDirectoryProvider table="org_members">
					<UserProfileAvatar userId="m1" />
					<UserPicker value="" onChange={() => {}} />
				</ConstructiveUserDirectoryProvider>
			</MetaProvider>,
		);

		await waitFor(() => {
			expect(screen.getByTestId('list-count').textContent).toBe('1');
			expect(screen.getByTestId('record-email').textContent).toBe('alan@acme.io');
			expect(screen.getByTestId('options-summary').textContent).toBe(
				`Ada Lovelace|https://img.test/${ADA_PHOTO}.webp,Alan Turing|https://cdn.test/alan.png`,
			);
		});

		// Open the auto-wired UserPicker to confirm it also reuses the shared MetaSession
		fireEvent.click(screen.getByRole('combobox'));
		await waitFor(() => {
			expect(screen.getByText('Alan Turing')).toBeTruthy();
		});

		expect(backend.getMetaCount()).toBe(1);
	});

	it('supports headless createMetaOptionsAdapter for paged search and resolveByIds', async () => {
		const backend = createTestBackend();
		const session = createMetaSession(backend.execute);
		const adapter = createMetaOptionsAdapter({
			session,
			table: 'users',
			fieldMapping: {
				labelField: 'profile.displayName',
				subtitleField: 'email',
				avatarField: 'profile.avatar',
			},
			storage: backend.storage,
		});

		const page = await adapter.fetchPage({ query: 'ada', first: 5 });
		expect(page.items).toHaveLength(1);
		expect(page.items[0]).toMatchObject({
			value: 'u1',
			label: 'Ada Lovelace',
			subtitle: 'ada@acme.io',
			avatarUrl: `https://img.test/${ADA_PHOTO}.webp`,
		});

		const resolved = await adapter.resolveByIds(['u2']);
		expect(resolved).toHaveLength(1);
		expect(resolved[0]?.label).toBe('Alan Turing');
		expect(backend.getMetaCount()).toBe(1);
	});
});
