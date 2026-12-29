import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
	createTableModelResolver,
	type GraphQLExecutor,
	type MetaschemaTable,
	type StorageTransport,
	type StorageUploadPayload,
} from '@constructive-io/data';
import { CardStackProvider, CardStackViewport } from '@constructive-io/ui/stack';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { buildSchema, graphql } from 'graphql';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	ConstructiveAvatarUpload,
	ConstructiveUserDirectoryProvider,
	createConstructiveAvatarUploadAdapter,
	createConstructiveUserDirectoryAdapter,
	UserProfileAvatar,
} from '../connected';
import { defaultBlockRegistry, UserPicker } from '../index';

const ADA_PHOTO = '11111111-1111-4111-8111-111111111111';
const NEW_PHOTO = '22222222-2222-4222-8222-222222222222';
const MANUAL = '33333333-3333-4333-8333-333333333333';

const schema = buildSchema(`
	scalar JSON
	type OrgMember { memberId: ID!, fullName: String, username: String, workEmail: String, active: Boolean, photo: JSON }
	type PageInfo { hasNextPage: Boolean!, hasPreviousPage: Boolean!, startCursor: String, endCursor: String }
	type OrgMembersConnection { nodes: [OrgMember]!, totalCount: Int!, pageInfo: PageInfo! }
	input IDFilter { equalTo: ID, in: [ID!] }
	input StringFilter { equalTo: String, includesInsensitive: String }
	input BooleanFilter { equalTo: Boolean }
	input OrgMemberFilter {
		and: [OrgMemberFilter!]
		or: [OrgMemberFilter!]
		memberId: IDFilter
		fullName: StringFilter
		username: StringFilter
		workEmail: StringFilter
		active: BooleanFilter
	}
	enum OrgMemberOrderBy { NATURAL PRIMARY_KEY_ASC PRIMARY_KEY_DESC MEMBER_ID_ASC MEMBER_ID_DESC FULL_NAME_ASC FULL_NAME_DESC }
	type Badge { badgeNo: Int!, holder: String }
	type BadgesConnection { nodes: [Badge]! }
	input IntFilter { equalTo: Int, in: [Int!] }
	input BadgeFilter { and: [BadgeFilter!], badgeNo: IntFilter, holder: StringFilter }
	type Query {
		orgMembers(first: Int, after: String, where: OrgMemberFilter, orderBy: [OrgMemberOrderBy!]): OrgMembersConnection
		badges(first: Int, where: BadgeFilter): BadgesConnection
	}
`);

const text = { gqlType: 'String', pgType: 'text', isArray: false };
const orgMember: MetaschemaTable = {
	name: 'OrgMember',
	schemaName: 'app_public',
	query: { all: 'orgMembers' },
	fields: [
		{ name: 'memberId', isPrimaryKey: true, type: { gqlType: 'ID', pgType: 'uuid', isArray: false } },
		{ name: 'fullName', type: text },
		{ name: 'username', type: text },
		{ name: 'workEmail', type: text },
		{ name: 'active', type: { gqlType: 'Boolean', pgType: 'bool', isArray: false } },
		{ name: 'photo', type: { gqlType: 'JSON', pgType: 'jsonb', isArray: false } },
	],
};

// `holder` is the GraphQL name of the SQL column `person_label`.
const badge: MetaschemaTable = {
	name: 'Badge',
	schemaName: 'app_public',
	query: { all: 'badges' },
	fields: [
		{ name: 'badgeNo', isPrimaryKey: true, type: { gqlType: 'Int', pgType: 'int4', isArray: false } },
		{ name: 'holder', columnName: 'person_label', type: text },
	],
};

type Member = { memberId: string; fullName: string | null; username: string; workEmail: string; active: boolean; photo: unknown };
const members: Member[] = [
	{ memberId: 'm1', fullName: 'Ada Lovelace', username: 'countess', workEmail: 'ada@analytical.io', active: true, photo: { id: ADA_PHOTO, key: 'k1' } },
	{ memberId: 'm2', fullName: 'Alan Turing', username: 'prof', workEmail: 'alan@bletchley.uk', active: true, photo: 'https://cdn.test/alan.png' },
	{ memberId: 'm3', fullName: 'Grace Hopper', username: 'amazing', workEmail: 'grace@navy.mil', active: true, photo: null },
	{ memberId: 'm4', fullName: 'Retired Ada', username: 'ada0', workEmail: 'old@analytical.io', active: false, photo: null },
];

interface Where {
	and?: Where[];
	or?: Where[];
	[field: string]: unknown;
}
function matches(row: Member, where: Where = {}): boolean {
	return Object.entries(where).every(([key, value]) => {
		if (key === 'and') return (value as Where[]).every((part) => matches(row, part));
		if (key === 'or') return (value as Where[]).some((part) => matches(row, part));
		const cell = row[key as keyof Member];
		const ops = value as { equalTo?: unknown; in?: unknown[]; includesInsensitive?: string };
		return (
			(ops.equalTo === undefined || cell === ops.equalTo) &&
			(!ops.in || ops.in.includes(cell)) &&
			(!ops.includesInsensitive || String(cell).toLowerCase().includes(ops.includesInsensitive.toLowerCase()))
		);
	});
}

const rootValue = {
	badges: ({ where }: { where?: { badgeNo?: { in?: number[] } } }) => ({
		nodes: [{ badgeNo: 7, holder: 'Katherine Johnson' }].filter(({ badgeNo }) => where?.badgeNo?.in?.includes(badgeNo) ?? true),
	}),
	orgMembers({ first = 100, after, where, orderBy }: { first?: number; after?: string; where?: Where; orderBy?: string[] }) {
		const rows = members
			.filter((row) => matches(row, where))
			.sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)) * (orderBy?.[0] === 'FULL_NAME_DESC' ? -1 : 1));
		const start = after ? rows.findIndex((row) => row.memberId === after) + 1 : 0;
		const nodes = rows.slice(start, start + first);
		return {
			nodes,
			totalCount: rows.length,
			pageInfo: {
				hasNextPage: start + first < rows.length,
				hasPreviousPage: start > 0,
				startCursor: nodes[0]?.memberId,
				endCursor: nodes.at(-1)?.memberId,
			},
		};
	},
};

const execute: GraphQLExecutor = async <T,>(source: string, variables?: Record<string, unknown>) => {
	const result = await graphql({ schema, source, variableValues: variables, rootValue });
	if (result.errors?.length) throw new Error(result.errors[0]!.message);
	return result.data as T;
};

function fakeStorage(overrides: Partial<StorageTransport> = {}): StorageTransport {
	return {
		listBuckets: async () => [
			{ id: 'b1', key: 'avatars', visibility: 'public', isPublic: true, allowCustomKeys: false },
		],
		listObjects: async () => [
			{
				id: MANUAL,
				bucketId: 'b1',
				key: 'k-manual',
				filename: 'manual.pdf',
				mimeType: 'application/pdf',
				size: 10,
				isPublic: true,
				createdAt: '2026-01-01T00:00:00Z',
			},
			{
				id: ADA_PHOTO,
				bucketId: 'b1',
				key: 'k1',
				filename: 'ada.png',
				mimeType: 'image/png',
				size: 10,
				isPublic: true,
				createdAt: '2026-01-01T00:00:00Z',
			},
		],
		uploadObject: async ({ file }) =>
			({ file: { id: NEW_PHOTO, key: 'k-new', mime: file.type, filename: file.name } }) as StorageUploadPayload,
		getDownloadUrl: async (id) => `https://storage.test/${id}`,
		getImageUrls: async (ids, options) =>
			new Map(ids.map((id) => [id, `https://storage.test/${id}?w=${options?.width}`])),
		deleteObject: async () => {},
		...overrides,
	};
}

const mapping = { idField: 'member_id', nameField: 'full_name', subtitleField: 'work_email', avatarField: 'photo' };

function directoryOver(options: Partial<Parameters<typeof createConstructiveUserDirectoryAdapter>[0]> = {}) {
	return createConstructiveUserDirectoryAdapter({
		execute,
		resolver: createTableModelResolver([orgMember]),
		table: 'org_members',
		fieldMapping: mapping,
		queryParams: { first: 2, orderBy: 'FULL_NAME_ASC', filter: { active: { equalTo: true } } },
		storage: fakeStorage(),
		...options,
	});
}

function formDocument(...children: UINode[]): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'people',
		page: { type: 'Page', key: 'page', props: {}, children: [{ type: 'Form', key: 'form', props: {}, children }] },
	};
}

const optionNames = () => screen.getAllByRole('option').map((option) => option.textContent);

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: false, media: query, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
	}));
	URL.createObjectURL = () => 'blob:local-preview';
	URL.revokeObjectURL = () => {};
});
afterEach(() => vi.unstubAllGlobals());

describe('ConstructiveUserDirectoryProvider', () => {
	it('pages by cursor, keeps the filter while searching, and shows stored files and URLs as avatars', async () => {
		const onChange = vi.fn();
		render(
			<ConstructiveUserDirectoryProvider directory={directoryOver()}>
				<UserPicker onChange={onChange} />
			</ConstructiveUserDirectoryProvider>,
		);
		fireEvent.click(screen.getByRole('combobox'));

		const ada = await screen.findByRole('option', { name: /Ada Lovelace/ });
		expect(ada.textContent).toContain('ada@analytical.io');
		expect((within(ada).getByRole('img') as HTMLImageElement).src).toBe(`https://storage.test/${ADA_PHOTO}?w=96`);
		const alan = screen.getByRole('option', { name: /Alan Turing/ });
		expect((within(alan).getByRole('img') as HTMLImageElement).src).toBe('https://cdn.test/alan.png');
		expect(screen.queryByRole('option', { name: /Grace Hopper/ })).toBeNull();

		fireEvent.click(screen.getByRole('button', { name: /Load more \(2 of 3\)/ }));
		await screen.findByRole('option', { name: /Grace Hopper/ });
		expect(optionNames()).toHaveLength(3);
		expect(screen.queryByRole('button', { name: /Load more/ })).toBeNull();

		// "analytical" is only in emails, and the inactive user also has it.
		fireEvent.change(screen.getByPlaceholderText('Search users…'), { target: { value: 'ANALYTICAL' } });
		await waitFor(() => expect(optionNames()).toHaveLength(1));
		fireEvent.click(screen.getByRole('option', { name: /Ada Lovelace/ }));
		expect(onChange).toHaveBeenCalledWith('m1');
	});

	it('offers a named group as its own source in a document, and finds people by username', async () => {
		const retired = directoryOver({ queryParams: { filter: { active: { equalTo: false } } } });
		const picker = (key: string, props: Record<string, unknown>): UINode => ({
			type: 'UserPicker', key, props: { name: key, label: key, ...props }, children: [],
		});
		render(
			<ConstructiveUserDirectoryProvider directory={directoryOver()} sources={{ retired }}>
				<DocumentRenderer
					document={formDocument(picker('owner', {}), picker('alumni', { userSource: 'retired' }))}
					registry={defaultBlockRegistry}
				/>
			</ConstructiveUserDirectoryProvider>,
		);
		const [owner, alumni] = screen.getAllByRole('combobox');
		fireEvent.click(alumni!);
		await screen.findByRole('option', { name: /Retired Ada/ });
		expect(optionNames()).toHaveLength(1);
		fireEvent.click(alumni!);

		fireEvent.click(owner!);
		fireEvent.change(await screen.findByPlaceholderText('Search users…'), { target: { value: 'countess' } });
		await waitFor(() => expect(optionNames()).toHaveLength(1));
		expect(screen.getByRole('option', { name: /Ada Lovelace/ })).toBeDefined();
	});

	it('names a selected user who no longer matches the filter', async () => {
		render(
			<ConstructiveUserDirectoryProvider directory={directoryOver()}>
				<UserPicker value="m4" />
			</ConstructiveUserDirectoryProvider>,
		);
		expect(await screen.findByText('Retired Ada')).toBeDefined();
	});

	it('names a saved user with a numeric id, through a column renamed in GraphQL', async () => {
		const directory = createConstructiveUserDirectoryAdapter({
			execute,
			resolver: createTableModelResolver([badge]),
			table: 'badges',
			fieldMapping: { idField: 'badge_no', nameField: 'person_label' },
		});
		render(
			<ConstructiveUserDirectoryProvider directory={directory}>
				<UserPicker value="7" />
			</ConstructiveUserDirectoryProvider>,
		);
		expect(await screen.findByText('Katherine Johnson')).toBeDefined();
	});

	it('accepts the sorts every table has', async () => {
		const orderBys: unknown[] = [];
		const spy: GraphQLExecutor = (source, variables) => {
			if (variables?.first) orderBys.push(variables.orderBy);
			return execute(source, variables);
		};
		const { fetchUsers } = directoryOver({ execute: spy });
		for (const orderBy of ['PRIMARY_KEY_DESC', 'NATURAL']) {
			const page = await fetchUsers({ table: 'org_members', fieldMapping: mapping, query: '', first: 5, orderBy });
			expect(page.items).toHaveLength(4);
		}
		expect(orderBys).toEqual([['MEMBER_ID_DESC'], undefined]);
	});

	it('returns the selected fields in the requested order', async () => {
		const page = await directoryOver().fetchUsers({
			table: 'app_public.OrgMember',
			fieldMapping: mapping,
			query: '',
			first: 1,
			selectFields: ['active'],
			orderBy: ['FULL_NAME_DESC'],
		});
		expect(page.items).toMatchObject([{ value: 'm4', label: 'Retired Ada', raw: { active: false } }]);
		expect(page.pageInfo).toEqual({ hasNextPage: true, endCursor: 'm4', totalCount: 4 });
	});

	it('still lists users when storage fails, and reports the error', async () => {
		const onError = vi.fn();
		const failure = new Error('storage is down');
		const directory = directoryOver({ onError, storage: fakeStorage({ getImageUrls: async () => { throw failure; } }) });
		const page = await directory.fetchUsers({ table: 'org_members', fieldMapping: mapping, query: 'ada@', first: 5 });
		expect(page.items).toMatchObject([{ value: 'm1', label: 'Ada Lovelace' }]);
		expect(page.items[0]).not.toHaveProperty('avatarUrl');
		expect(onError).toHaveBeenCalledWith(failure);
	});

	it('reports unknown tables, unknown columns and unsearchable columns instead of showing the wrong rows', async () => {
		const onError = vi.fn();
		const base = { table: 'org_members', fieldMapping: mapping, query: '', first: 5 };
		const { fetchUsers } = directoryOver({ onError });
		await expect(fetchUsers({ ...base, table: 'nobody' })).rejects.toMatchObject({ code: 'TABLE_NOT_FOUND' });
		await expect(fetchUsers({ ...base, fieldMapping: { ...mapping, nameField: 'nickname' } })).rejects.toMatchObject({
			code: 'UNKNOWN_FIELD',
		});
		await expect(
			directoryOver({ onError, searchFields: ['active'] }).fetchUsers({ ...base, query: 'ada' }),
		).rejects.toMatchObject({ code: 'FILTER_UNAVAILABLE' });
		expect(onError).toHaveBeenCalledTimes(3);
	});

	it('loads `_meta` again after a failed first load', async () => {
		const offline = vi.fn(async () => { throw new Error('offline'); });
		const { fetchUsers } = directoryOver({ resolver: undefined, execute: offline as unknown as GraphQLExecutor });
		const params = { table: 'org_members', fieldMapping: mapping, query: '', first: 5 };
		await expect(fetchUsers(params)).rejects.toThrow('offline');
		await expect(fetchUsers(params)).rejects.toThrow('offline');
		expect(offline).toHaveBeenCalledTimes(2);
	});
});

function Field(props: Partial<React.ComponentProps<typeof ConstructiveAvatarUpload>> & { storage?: Partial<StorageTransport>; valueFormat?: 'fileId' | 'url' }) {
	const { storage, valueFormat, onChange, value: initial = null, ...rest } = props;
	const [adapter] = React.useState(() =>
		createConstructiveAvatarUploadAdapter({ transport: fakeStorage(storage), databaseId: 'db', bucketKey: 'avatars', valueFormat }),
	);
	const [value, setValue] = React.useState(initial);
	return (
		<ConstructiveAvatarUpload
			{...rest}
			adapter={adapter}
			value={value}
			onChange={(next) => {
				setValue(next);
				onChange?.(next);
			}}
		/>
	);
}

function upload(container: HTMLElement) {
	const file = new File(['bytes'], 'me.png', { type: 'image/png' });
	fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
	return file;
}

const pickFile = async (name: RegExp) => {
	fireEvent.click(screen.getByRole('button', { name: 'Choose from Files' }));
	fireEvent.click(await screen.findByRole('option', { name }));
	fireEvent.click(await screen.findByRole('button', { name: /Use photo/ }));
};

describe('ConstructiveAvatarUpload', () => {
	it('uploads to the bucket, stores the file id and previews the photo before the server confirms it', async () => {
		const uploadObject = vi.fn(fakeStorage().uploadObject);
		const onChange = vi.fn();
		const onFileChange = vi.fn();
		const { container } = render(
			<Field onChange={onChange} onFileChange={onFileChange} storage={{ uploadObject, getImageUrls: async () => new Map() }} />,
		);
		const file = upload(container);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith(NEW_PHOTO));
		expect(uploadObject).toHaveBeenCalledWith(expect.objectContaining({ databaseId: 'db', bucketKey: 'avatars', file }));
		expect(onFileChange).toHaveBeenCalledWith({ id: NEW_PHOTO, key: 'k-new', mime: 'image/png', filename: 'me.png' });
		expect((screen.getByRole('img') as HTMLImageElement).src).toBe('blob:local-preview');

		fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
		expect(onChange).toHaveBeenLastCalledWith(null);
		expect(onFileChange).toHaveBeenLastCalledWith(null);
	});

	it('shows a stored file projection as a thumbnail', async () => {
		render(<Field value={{ id: ADA_PHOTO, key: 'k1' }} />);
		expect(((await screen.findByRole('img')) as HTMLImageElement).src).toBe(`https://storage.test/${ADA_PHOTO}?w=192`);
	});

	it('waits for the permanent link in url format, and refuses a link that expires', async () => {
		vi.useFakeTimers();
		try {
			const onChange = vi.fn();
			const getDownloadUrl = vi.fn<StorageTransport['getDownloadUrl']>()
				.mockResolvedValueOnce(null)
				.mockResolvedValueOnce('https://cdn.test/me.png')
				.mockResolvedValueOnce('https://s3.test/me.png?X-Amz-Signature=abc');
			const { container } = render(<Field valueFormat="url" onChange={onChange} storage={{ getDownloadUrl }} />);
			upload(container);
			await act(() => vi.advanceTimersByTimeAsync(500));
			expect(onChange).not.toHaveBeenCalled();
			await act(() => vi.advanceTimersByTimeAsync(1_000));
			expect(onChange).toHaveBeenCalledWith('https://cdn.test/me.png');

			upload(container);
			await act(() => vi.advanceTimersByTimeAsync(10));
			expect(screen.getByRole('alert').textContent).toMatch(/public bucket/);
			expect(onChange).toHaveBeenCalledTimes(1);
		} finally {
			vi.useRealTimers();
		}
	});

	it('reports a projection only once the server has confirmed the file', async () => {
		vi.useFakeTimers();
		try {
			const onFileChange = vi.fn();
			const getDownloadUrl = vi.fn<StorageTransport['getDownloadUrl']>().mockResolvedValueOnce(null).mockResolvedValue('https://cdn.test/me.png');
			const { container } = render(<Field onFileChange={onFileChange} storage={{ getDownloadUrl }} />);
			upload(container);
			await act(() => vi.advanceTimersByTimeAsync(500));
			expect(onFileChange).not.toHaveBeenCalled();
			await act(() => vi.advanceTimersByTimeAsync(1_000));
			expect(onFileChange).toHaveBeenCalledWith(expect.objectContaining({ id: NEW_PHOTO }));
		} finally {
			vi.useRealTimers();
		}
	});

	it('refuses an oversized upload inside Files before it reaches storage', async () => {
		const uploadObject = vi.fn(fakeStorage().uploadObject);
		render(<Field maxSizeBytes={3} storage={{ uploadObject }} />);
		fireEvent.click(screen.getByRole('button', { name: 'Choose from Files' }));
		await screen.findByRole('option', { name: /ada\.png/ });
		upload(screen.getByRole('dialog'));
		expect(await screen.findByText(/Image must be 3 B or smaller/)).toBeDefined();
		expect(uploadObject).not.toHaveBeenCalled();
	});

	it('shows an upload error and keeps the current photo', async () => {
		const onChange = vi.fn();
		const { container } = render(
			<Field onChange={onChange} storage={{ uploadObject: async () => { throw new Error('Bucket is full'); } }} />,
		);
		upload(container);
		expect((await screen.findByRole('alert')).textContent).toBe('Bucket is full');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('chooses an existing photo from Files, and refuses a file that is not an image', async () => {
		const onChange = vi.fn();
		const onFileChange = vi.fn();
		render(<Field onChange={onChange} onFileChange={onFileChange} />);
		await pickFile(/manual\.pdf/);
		expect((await screen.findByRole('alert')).textContent).toMatch(/Unsupported file type/);
		expect(onChange).not.toHaveBeenCalled();

		await pickFile(/ada\.png/);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith(ADA_PHOTO));
		expect(onFileChange).toHaveBeenCalledWith(expect.objectContaining({ id: ADA_PHOTO, key: 'k1', mime: 'image/png' }));
	});

	it('opens Files as a card when the page has a CardStack', async () => {
		const onChange = vi.fn();
		render(
			<CardStackProvider>
				<Field onChange={onChange} />
				<CardStackViewport />
			</CardStackProvider>,
		);
		await pickFile(/ada\.png/);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith(ADA_PHOTO));
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('serves AvatarUpload document nodes from the provider', async () => {
		const node: UINode = { type: 'AvatarUpload', key: 'a', props: { name: 'avatar', label: 'Photo' }, children: [] };
		const onChange = vi.fn();
		const avatarUpload = createConstructiveAvatarUploadAdapter({ transport: fakeStorage(), databaseId: 'db' });
		render(
			<ConstructiveUserDirectoryProvider avatarUpload={avatarUpload}>
				<DocumentRenderer document={formDocument(node)} registry={defaultBlockRegistry} onChange={onChange} />
			</ConstructiveUserDirectoryProvider>,
		);
		await pickFile(/ada\.png/);
		await waitFor(() => expect(onChange).toHaveBeenCalledWith({ avatar: ADA_PHOTO }));
		expect(((await screen.findByRole('img')) as HTMLImageElement).src).toBe(`https://storage.test/${ADA_PHOTO}?w=192`);
	});
});

describe('profile relation traversal and batched UserProfileAvatar', () => {
	const ALAN_PHOTO = '44444444-4444-4444-8444-444444444444';

	const profileSchema = buildSchema(`
		scalar JSON
		type UserProfile {
			id: ID!
			userId: ID!
			displayName: String
			handle: String
			bio: String
			avatar: JSON
		}
		type User {
			id: ID!
			username: String
			email: String
			profile: UserProfile
		}
		type OrgMembership {
			id: ID!
			userId: ID!
			role: String
			user: User
		}
		type PageInfo { hasNextPage: Boolean!, hasPreviousPage: Boolean!, startCursor: String, endCursor: String }
		type UsersConnection { nodes: [User]!, totalCount: Int!, pageInfo: PageInfo! }
		type UserProfilesConnection { nodes: [UserProfile]!, totalCount: Int!, pageInfo: PageInfo! }
		type OrgMembershipsConnection { nodes: [OrgMembership]!, totalCount: Int!, pageInfo: PageInfo! }
		input IDFilter { equalTo: ID, in: [ID!] }
		input StringFilter { equalTo: String, includesInsensitive: String }
		input UserProfileFilter {
			and: [UserProfileFilter!]
			or: [UserProfileFilter!]
			id: IDFilter
			userId: IDFilter
			displayName: StringFilter
			handle: StringFilter
			bio: StringFilter
		}
		input UserFilter {
			and: [UserFilter!]
			or: [UserFilter!]
			id: IDFilter
			username: StringFilter
			email: StringFilter
			profile: UserProfileFilter
		}
		input OrgMembershipFilter {
			and: [OrgMembershipFilter!]
			or: [OrgMembershipFilter!]
			id: IDFilter
			userId: IDFilter
			role: StringFilter
			user: UserFilter
		}
		enum UserOrderBy { NATURAL PRIMARY_KEY_ASC PRIMARY_KEY_DESC USERNAME_ASC EMAIL_ASC }
		enum OrgMembershipOrderBy { NATURAL PRIMARY_KEY_ASC PRIMARY_KEY_DESC ROLE_ASC }
		type Query {
			users(first: Int, after: String, where: UserFilter, orderBy: [UserOrderBy!]): UsersConnection
			userProfiles(first: Int, where: UserProfileFilter): UserProfilesConnection
			orgMemberships(first: Int, after: String, where: OrgMembershipFilter, orderBy: [OrgMembershipOrderBy!]): OrgMembershipsConnection
		}
	`);

	const idType = { gqlType: 'ID', pgType: 'uuid', isArray: false };
	const jsonType = { gqlType: 'JSON', pgType: 'jsonb', isArray: false };

	const userProfileMeta: MetaschemaTable = {
		name: 'UserProfile',
		schemaName: 'app_public',
		query: { all: 'userProfiles' },
		fields: [
			{ name: 'id', isPrimaryKey: true, type: idType },
			{ name: 'userId', type: idType },
			{ name: 'displayName', type: text },
			{ name: 'handle', type: text },
			{ name: 'bio', type: text },
			{ name: 'avatar', type: jsonType },
		],
	};

	const userMeta: MetaschemaTable = {
		name: 'User',
		schemaName: 'app_public',
		query: { all: 'users' },
		fields: [
			{ name: 'id', isPrimaryKey: true, type: idType },
			{ name: 'username', type: text },
			{ name: 'email', type: text },
		],
		relations: {
			hasOne: [{ fieldName: 'profile', isUnique: true, referencedBy: { name: 'UserProfile' }, keys: [{ name: 'userId', type: idType }] }],
		},
	};

	const orgMembershipMeta: MetaschemaTable = {
		name: 'OrgMembership',
		schemaName: 'app_public',
		query: { all: 'orgMemberships' },
		fields: [
			{ name: 'id', isPrimaryKey: true, type: idType },
			{ name: 'userId', type: idType },
			{ name: 'role', type: text },
		],
		relations: {
			belongsTo: [{ fieldName: 'user', isUnique: false, references: { name: 'User' }, keys: [{ name: 'userId', type: idType }] }],
		},
	};

	interface ProfileRow {
		id: string;
		userId: string;
		displayName: string | null;
		handle: string | null;
		bio: string | null;
		avatar: unknown;
	}
	interface UserRow {
		id: string;
		username: string;
		email: string;
		profile: ProfileRow | null;
	}
	interface MembershipRow {
		id: string;
		userId: string;
		role: string;
		user: UserRow;
	}

	const userRows: UserRow[] = [
		{
			id: 'u1',
			username: 'countess',
			email: 'ada@analytical.io',
			profile: {
				id: 'p1',
				userId: 'u1',
				displayName: 'Ada Lovelace',
				handle: '@ada',
				bio: 'Analytical engine architect',
				avatar: { id: ADA_PHOTO, key: 'avatars/ada.png' },
			},
		},
		{
			id: 'u2',
			username: 'enigma',
			email: 'alan@bletchley.uk',
			profile: {
				id: 'p2',
				userId: 'u2',
				displayName: 'Alan Turing',
				handle: '@turing',
				bio: 'Universal machine theorist',
				avatar: { id: ALAN_PHOTO, key: 'avatars/alan.png' },
			},
		},
		{
			id: 'u3',
			username: 'cobol_queen',
			email: 'grace@navy.mil',
			profile: null,
		},
	];

	const membershipRows: MembershipRow[] = [
		{ id: 'mem1', userId: 'u1', role: 'owner', user: userRows[0] },
		{ id: 'mem2', userId: 'u2', role: 'admin', user: userRows[1] },
		{ id: 'mem3', userId: 'u3', role: 'member', user: userRows[2] },
	];

	function matchesNested(record: Record<string, unknown> | null | undefined, where: Where = {}): boolean {
		return Object.entries(where).every(([key, value]) => {
			if (key === 'and') return (value as Where[]).every((part) => matchesNested(record, part));
			if (key === 'or') return (value as Where[]).some((part) => matchesNested(record, part));
			if (!record) return false;
			const cell = record[key];
			if (
				cell &&
				typeof cell === 'object' &&
				!Array.isArray(cell) &&
				value &&
				typeof value === 'object' &&
				!('equalTo' in value) &&
				!('in' in value) &&
				!('includesInsensitive' in value)
			) {
				return matchesNested(cell as Record<string, unknown>, value as Where);
			}
			if (cell === null && value && typeof value === 'object' && !('equalTo' in value) && !('in' in value) && !('includesInsensitive' in value)) {
				return false;
			}
			const ops = value as { equalTo?: unknown; in?: unknown[]; includesInsensitive?: string };
			return (
				(ops.equalTo === undefined || cell === ops.equalTo) &&
				(!ops.in || ops.in.includes(cell)) &&
				(!ops.includesInsensitive || (cell != null && String(cell).toLowerCase().includes(ops.includesInsensitive.toLowerCase())))
			);
		});
	}

	function createProfileHarness() {
		const queries: Array<{ source: string; variables?: Record<string, unknown> }> = [];
		const root = {
			users({ first = 100, where }: { first?: number; where?: Where }) {
				const nodes = userRows.filter((row) => matchesNested(row as unknown as Record<string, unknown>, where)).slice(0, first);
				return {
					nodes,
					totalCount: nodes.length,
					pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: nodes[0]?.id ?? null, endCursor: nodes.at(-1)?.id ?? null },
				};
			},
			userProfiles({ first = 100, where }: { first?: number; where?: Where }) {
				const profiles = userRows.map((u) => u.profile).filter((p): p is ProfileRow => p !== null);
				const nodes = profiles.filter((row) => matchesNested(row as unknown as Record<string, unknown>, where)).slice(0, first);
				return {
					nodes,
					totalCount: nodes.length,
					pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: nodes[0]?.id ?? null, endCursor: nodes.at(-1)?.id ?? null },
				};
			},
			orgMemberships({ first = 100, where }: { first?: number; where?: Where }) {
				const nodes = membershipRows.filter((row) => matchesNested(row as unknown as Record<string, unknown>, where)).slice(0, first);
				return {
					nodes,
					totalCount: nodes.length,
					pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: nodes[0]?.id ?? null, endCursor: nodes.at(-1)?.id ?? null },
				};
			},
		};
		const execute: GraphQLExecutor = async <T,>(source: string, variables?: Record<string, unknown>) => {
			if (!source.includes('__type') && !source.includes('__schema')) queries.push({ source, variables });
			const res = await graphql({ schema: profileSchema, source, variableValues: variables, rootValue: root });
			if (res.errors?.length) throw new Error(res.errors.map((e) => e.message).join('\n'));
			return res.data as T;
		};
		const getImageUrls = vi.fn(async (ids: readonly string[], options?: { width?: number }) => {
			return new Map(ids.map((id) => [id, `https://storage.test/${id}?w=${options?.width ?? 0}`]));
		});
		const storage: StorageTransport = fakeStorage({
			getImageUrls,
		});
		const resolver = createTableModelResolver([userMeta, userProfileMeta, orgMembershipMeta]);
		return { execute, queries, storage, getImageUrls, resolver };
	}

	const defaultFieldMapping = { idField: 'id', nameField: 'name' };

	it('auto-detects users -> profile (hasOne), resolves Storage API avatars, and searches across user and profile fields', async () => {
		const { execute, storage, getImageUrls, resolver } = createProfileHarness();
		const adapter = createConstructiveUserDirectoryAdapter({
			execute,
			table: 'User',
			storage,
			avatarWidth: 160,
			resolver,
		});

		const all = await adapter.fetchUsers({ table: 'User', query: '', first: 20, fieldMapping: defaultFieldMapping });
		expect(all.items).toEqual([
			expect.objectContaining({
				value: 'u1',
				label: 'Ada Lovelace',
				subtitle: 'ada@analytical.io',
				avatarUrl: `https://storage.test/${ADA_PHOTO}?w=160`,
			}),
			expect.objectContaining({
				value: 'u2',
				label: 'Alan Turing',
				subtitle: 'alan@bletchley.uk',
				avatarUrl: `https://storage.test/${ALAN_PHOTO}?w=160`,
			}),
			expect.objectContaining({
				value: 'u3',
				label: 'cobol_queen',
				subtitle: 'grace@navy.mil',
			}),
		]);
		expect(all.items[2]).not.toHaveProperty('avatarUrl');
		expect(getImageUrls).toHaveBeenCalledWith([ADA_PHOTO, ALAN_PHOTO], { width: 160 });

		// Search by profile bio (lives on UserProfile, not User)
		const byBio = await adapter.fetchUsers({ table: 'User', query: 'Analytical engine', first: 20, fieldMapping: defaultFieldMapping });
		expect(byBio.items.map((item) => item.value)).toEqual(['u1']);

		// Search by profile handle
		const byHandle = await adapter.fetchUsers({ table: 'User', query: '@turing', first: 20, fieldMapping: defaultFieldMapping });
		expect(byHandle.items.map((item) => item.value)).toEqual(['u2']);

		// Search by base user email (lives on User, even when profile is null)
		const byEmail = await adapter.fetchUsers({ table: 'User', query: 'grace@navy', first: 20, fieldMapping: defaultFieldMapping });
		expect(byEmail.items.map((item) => item.value)).toEqual(['u3']);
	});

	it('auto-detects org_members -> user -> profile 2-level traversal and searches across nested user and profile fields', async () => {
		const { execute, storage, resolver } = createProfileHarness();
		const adapter = createConstructiveUserDirectoryAdapter({
			execute,
			table: 'OrgMembership',
			storage,
			avatarWidth: 128,
			resolver,
		});

		const all = await adapter.fetchUsers({ table: 'OrgMembership', query: '', first: 20, fieldMapping: defaultFieldMapping });
		expect(all.items).toEqual([
			expect.objectContaining({
				value: 'mem1',
				label: 'Ada Lovelace',
				subtitle: 'ada@analytical.io',
				avatarUrl: `https://storage.test/${ADA_PHOTO}?w=128`,
			}),
			expect.objectContaining({
				value: 'mem2',
				label: 'Alan Turing',
				subtitle: 'alan@bletchley.uk',
				avatarUrl: `https://storage.test/${ALAN_PHOTO}?w=128`,
			}),
			expect.objectContaining({
				value: 'mem3',
				label: 'cobol_queen',
				subtitle: 'grace@navy.mil',
			}),
		]);

		// Search by 2-hop nested profile field
		const byNestedBio = await adapter.fetchUsers({ table: 'OrgMembership', query: 'Universal machine', first: 20, fieldMapping: defaultFieldMapping });
		expect(byNestedBio.items.map((item) => item.value)).toEqual(['mem2']);

		// Search by 1-hop nested user email
		const byNestedEmail = await adapter.fetchUsers({ table: 'OrgMembership', query: 'ada@analytical', first: 20, fieldMapping: defaultFieldMapping });
		expect(byNestedEmail.items.map((item) => item.value)).toEqual(['mem1']);

		// Disabling profileRelation skips UserProfile traversal and falls back to User fields
		const withoutProfile = createConstructiveUserDirectoryAdapter({
			execute,
			table: 'OrgMembership',
			profileRelation: false,
			storage,
			resolver,
		});
		const noProfileResults = await withoutProfile.fetchUsers({ table: 'OrgMembership', query: '', first: 20, fieldMapping: defaultFieldMapping });
		expect(noProfileResults.items[0]).toEqual(
			expect.objectContaining({
				value: 'mem1',
				label: 'countess',
				subtitle: 'ada@analytical.io',
			}),
		);
		expect(noProfileResults.items[0]).not.toHaveProperty('avatarUrl');
	});

	it('batches 20 UserProfileAvatar lookups into one GraphQL query and one Storage getImageUrls call', async () => {
		const { execute, queries, storage, getImageUrls, resolver } = createProfileHarness();
		const adapter = createConstructiveUserDirectoryAdapter({
			execute,
			table: 'User',
			storage,
			avatarWidth: 128,
			resolver,
		});

		// 20 rows referencing only 3 distinct users (u1, u2, u3)
		const rowUserIds = Array.from({ length: 20 }, (_, i) => ['u1', 'u2', 'u3'][i % 3]);

		render(
			<ConstructiveUserDirectoryProvider {...adapter}>
				<div>
					{rowUserIds.map((userId, index) => (
						<UserProfileAvatar
							key={index}
							userId={userId}
							showSubtitle
							data-testid={`avatar-row-${index}`}
						/>
					))}
				</div>
			</ConstructiveUserDirectoryProvider>,
		);

		await waitFor(() => {
			expect(screen.getAllByText('Ada Lovelace')).toHaveLength(7);
		});

		// Exactly ONE GraphQL query for all 20 avatars, deduplicated to the 3 unique IDs
		expect(queries).toHaveLength(1);
		expect(getImageUrls).toHaveBeenCalledTimes(1);
		expect(getImageUrls).toHaveBeenCalledWith([ADA_PHOTO, ALAN_PHOTO], { width: 128 });

		// Row 0 (u1): Ada Lovelace with adaptive Storage API avatar + email subtitle
		const row0 = screen.getByTestId('avatar-row-0');
		expect(within(row0).getByText('Ada Lovelace')).toBeDefined();
		expect(within(row0).getByText('ada@analytical.io')).toBeDefined();
		expect((within(row0).getByRole('img', { name: /Ada Lovelace/ }) as HTMLImageElement).src).toBe(
			`https://storage.test/${ADA_PHOTO}?w=128`,
		);

		// Row 2 (u3): Grace has no profile and no avatar -> falls back to username + initials
		const row2 = screen.getByTestId('avatar-row-2');
		expect(within(row2).getByText('cobol_queen')).toBeDefined();
		expect(within(row2).getByText('grace@navy.mil')).toBeDefined();
		expect(within(row2).queryByRole('img')).toBeNull();
	});

	it('renders a preloaded user record with nested profile without issuing a query', async () => {
		const { execute, queries, storage, resolver } = createProfileHarness();
		const adapter = createConstructiveUserDirectoryAdapter({
			execute,
			table: 'User',
			storage,
			resolver,
		});

		render(
			<ConstructiveUserDirectoryProvider {...adapter}>
				<UserProfileAvatar
					user={{
						id: 'u1',
						email: 'ada@analytical.io',
						profile: {
							displayName: 'Ada Lovelace',
							avatarUrl: 'https://cdn.test/ada.png',
						},
					}}
					showSubtitle
				/>
			</ConstructiveUserDirectoryProvider>,
		);

		expect(screen.getByText('Ada Lovelace')).toBeDefined();
		expect(screen.getByText('ada@analytical.io')).toBeDefined();
		expect((screen.getByRole('img', { name: /Ada Lovelace/ }) as HTMLImageElement).src).toBe(
			'https://cdn.test/ada.png',
		);
		expect(queries).toHaveLength(0);
	});
});
