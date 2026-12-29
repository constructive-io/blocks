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
