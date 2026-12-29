import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DocumentRenderer } from 'blocks-renderer';
import { parseDocument, type UIDocument, type UINode } from 'blocks-schema';
import { describe, expect, it, vi } from 'vitest';

import {
	defaultBlockRegistry,
	UserDirectoryProvider,
	UserPicker,
	type UserDirectoryFetchHandler,
} from '../index';

function formDoc(...children: UINode[]): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'user-picker-test-doc',
		page: {
			type: 'Page',
			key: 'page',
			props: { title: 'Profile & Assignment' },
			children: [{ type: 'Form', key: 'form', props: {}, children }],
		},
	};
}

describe('UserDirectoryProvider & UserPicker', () => {
	it('falls back gracefully to static options when no UserDirectoryProvider is mounted', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={formDoc({
					type: 'UserPicker',
					key: 'owner',
					props: {
						name: 'owner_id',
						label: 'Owner',
						options: [
							{ value: 'u1', label: 'Ada Lovelace', subtitle: 'ada@analytical.io' },
							{ value: 'u2', label: 'Grace Hopper', subtitle: 'grace@navy.mil' },
						],
					},
					children: [],
				})}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		fireEvent.click(screen.getByRole('combobox'));
		expect(screen.getByRole('option', { name: /Ada Lovelace/ })).toBeDefined();
		fireEvent.click(screen.getByRole('option', { name: /Grace Hopper/ }));

		expect(onChange).toHaveBeenCalledWith({ owner_id: 'u2' });
	});

	it('supports Relay cursor pagination, custom table/field mappings, queryParams, and resolveAvatarUrl via UserDirectoryProvider', async () => {
		const fetchUsers = vi.fn<UserDirectoryFetchHandler>(async ({ table, after, first, query }) => {
			expect(table).toBe('org_members');
			expect(first).toBe(2);
			if (!after) {
				const items = [
					{
						member_id: 'm1',
						full_name: 'Ada Lovelace',
						work_email: 'ada@constructive.io',
						photo_key: 'avatars/ada.png',
					},
					{
						member_id: 'm2',
						full_name: 'Grace Hopper',
						work_email: 'grace@constructive.io',
						photo_key: 'avatars/grace.png',
					},
				].filter((u) => !query || u.full_name.toLowerCase().includes(query.toLowerCase()));
				return {
					items,
					pageInfo: { hasNextPage: !query, endCursor: 'cursor-page-1', totalCount: 3 },
				};
			}
			return {
				items: [
					{
						member_id: 'm3',
						full_name: 'Alan Turing',
						work_email: 'alan@constructive.io',
						photo_key: 'avatars/alan.png',
					},
				],
				pageInfo: { hasNextPage: false, endCursor: 'cursor-page-2', totalCount: 3 },
			};
		});

		const resolveAvatarUrl = vi.fn((key: string) => `https://storage.constructive.test/${key}`);
		const onChange = vi.fn();

		render(
			<UserDirectoryProvider
				table="users"
				fetchUsers={fetchUsers}
				resolveAvatarUrl={resolveAvatarUrl}
			>
				<DocumentRenderer
					document={formDoc({
						type: 'UserPicker',
						key: 'reviewers',
						props: {
							name: 'reviewer_ids',
							label: 'Reviewers',
							multiple: true,
							userSource: 'org_members',
							idField: 'member_id',
							nameField: 'full_name',
							subtitleField: 'work_email',
							avatarField: 'photo_key',
							queryParams: {
								first: 2,
								selectFields: ['member_id', 'full_name', 'work_email', 'photo_key'],
								orderBy: 'FULL_NAME_ASC',
								filter: { active: { equalTo: true } },
							},
						},
						children: [],
					})}
					registry={defaultBlockRegistry}
					onChange={onChange}
				/>
			</UserDirectoryProvider>,
		);

		fireEvent.click(screen.getByRole('combobox'));

		await waitFor(() => {
			expect(screen.getByRole('option', { name: /Ada Lovelace/ })).toBeDefined();
		});

		expect(fetchUsers).toHaveBeenCalledWith(
			expect.objectContaining({
				table: 'org_members',
				first: 2,
				after: null,
				selectFields: ['member_id', 'full_name', 'work_email', 'photo_key'],
				orderBy: 'FULL_NAME_ASC',
				filter: { active: { equalTo: true } },
			}),
		);

		// Verify Storage API resolveAvatarUrl resolved the avatar image src
		const adaImg = screen.getByRole('img', { name: 'Ada Lovelace' }) as HTMLImageElement;
		expect(adaImg.src).toBe('https://storage.constructive.test/avatars/ada.png');

		// Load next cursor page
		const loadMoreBtn = screen.getByRole('button', { name: /Load more \(2 of 3\)/ });
		fireEvent.click(loadMoreBtn);

		await waitFor(() => {
			expect(screen.getByRole('option', { name: /Alan Turing/ })).toBeDefined();
		});
		expect(fetchUsers).toHaveBeenLastCalledWith(
			expect.objectContaining({ after: 'cursor-page-1' }),
		);

		// Select multiple users
		fireEvent.click(screen.getByRole('option', { name: /Ada Lovelace/ }));
		fireEvent.click(screen.getByRole('option', { name: /Alan Turing/ }));
		expect(onChange).toHaveBeenLastCalledWith({ reviewer_ids: ['m1', 'm3'] });
	});

	it('hydrates pre-selected user IDs via resolveUsersByIds before the popover opens', async () => {
		const resolveUsersByIds = vi.fn(async (ids: readonly string[]) =>
			ids.map((id) => ({
				id,
				name: 'Katherine Johnson',
				email: 'katherine@nasa.gov',
			})),
		);

		render(
			<UserDirectoryProvider resolveUsersByIds={resolveUsersByIds}>
				<UserPicker value="usr_kj" onChange={() => {}} />
			</UserDirectoryProvider>,
		);

		await waitFor(() => {
			expect(screen.getByText('Katherine Johnson')).toBeDefined();
		});
		expect(resolveUsersByIds).toHaveBeenCalledWith(['usr_kj'], expect.objectContaining({ table: 'users' }));
	});
});

describe('AvatarUploadField & AvatarUploadBlock', () => {
	it('starts empty (null) with initials fallback, uploads via injectable onUpload hook, supports external URL toggle, and removes cleanly', async () => {
		const uploadAvatar = vi.fn(async (file: File) => ({
			url: `https://storage.constructive.test/uploads/${file.name}`,
		}));
		const onChange = vi.fn();

		const { container } = render(
			<UserDirectoryProvider uploadAvatar={uploadAvatar}>
				<DocumentRenderer
					document={formDoc({
						type: 'AvatarUpload',
						key: 'avatar',
						props: {
							name: 'avatar_url',
							label: 'Profile Photo',
							avatarSize: 'lg',
							fallbackName: 'Ada Lovelace',
							allowExternalUrl: true,
						},
						children: [],
					})}
					registry={defaultBlockRegistry}
					initialValues={{ avatar_url: null }}
					onChange={onChange}
				/>
			</UserDirectoryProvider>,
		);

		// Empty state shows derived initials fallback "AL" and semantic size "lg"
		expect(screen.getByText('AL')).toBeDefined();
		expect(container.querySelector('[data-slot="avatar-upload-field"]')?.getAttribute('data-size')).toBe('lg');

		// Upload via file input -> calls injectable Storage API hook
		const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
		const file = new File(['avatar-bytes'], 'ada.png', { type: 'image/png' });
		fireEvent.change(fileInput, { target: { files: [file] } });

		await waitFor(() => {
			expect(uploadAvatar).toHaveBeenCalledWith(file);
			expect(onChange).toHaveBeenLastCalledWith({
				avatar_url: 'https://storage.constructive.test/uploads/ada.png',
			});
		});

		// Replace and Remove actions appear once an avatar is set
		expect(screen.getByRole('button', { name: 'Replace' })).toBeDefined();
		expect(screen.getByRole('button', { name: 'Remove' })).toBeDefined();

		// Use External Link toggle validates and applies URL
		fireEvent.click(screen.getByRole('button', { name: 'Use External Link' }));
		const urlInput = screen.getByLabelText('External avatar URL');
		fireEvent.change(urlInput, { target: { value: 'not-a-url' } });
		fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
		expect(screen.getByRole('alert').textContent).toMatch(/valid/i);

		fireEvent.change(urlInput, { target: { value: 'https://cdn.example.com/ada-v2.webp' } });
		fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
		expect(onChange).toHaveBeenLastCalledWith({
			avatar_url: 'https://cdn.example.com/ada-v2.webp',
		});

		// Remove resets value to null and restores initials fallback
		fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
		expect(onChange).toHaveBeenLastCalledWith({ avatar_url: null });
		expect(screen.getByText('AL')).toBeDefined();
	});

	it('accepts drag-and-drop image upload', async () => {
		const onUpload = vi.fn(async (file: File) => `https://storage.constructive.test/drop/${file.name}`);
		const onChange = vi.fn();

		const { container } = render(
			<DocumentRenderer
				document={formDoc({
					type: 'AvatarUpload',
					key: 'avatar',
					props: {
						name: 'avatar_url',
						label: 'Profile Photo',
						initials: 'GH',
						onUpload,
					},
					children: [],
				})}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		const dropzone = container.querySelector('[data-slot="avatar-upload-field"]') as HTMLElement;
		const file = new File(['img'], 'grace.webp', { type: 'image/webp' });
		fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });

		await waitFor(() => {
			expect(onUpload).toHaveBeenCalledWith(file);
			expect(onChange).toHaveBeenLastCalledWith({
				avatar_url: 'https://storage.constructive.test/drop/grace.webp',
			});
		});
	});
});

describe('blocks-schema canonical validation for UserPicker and AvatarUpload', () => {
	it('parses canonical UserPicker and AvatarUpload nodes and rejects raw CSS props', () => {
		const valid = parseDocument(
			formDoc(
				{
					type: 'UserPicker',
					key: 'assignee',
					props: {
						name: 'assignee_id',
						label: 'Assignee',
						userSource: 'org_members',
						idField: 'member_id',
						nameField: 'full_name',
						subtitleField: 'email',
						avatarField: 'avatar_url',
						queryParams: { first: 15, orderBy: 'FULL_NAME_ASC' },
					},
					children: [],
				},
				{
					type: 'AvatarUpload',
					key: 'avatar',
					props: {
						name: 'avatar_url',
						label: 'Avatar',
						avatarSize: 'md',
						initials: 'AL',
						allowExternalUrl: true,
						maxSizeBytes: 5_000_000,
						defaultValue: null,
					},
					children: [],
				},
			),
		);
		expect(valid.id).toBe('user-picker-test-doc');

		expect(() =>
			parseDocument(
				formDoc({
					type: 'AvatarUpload',
					key: 'bad',
					props: { name: 'avatar_url', className: 'rounded-full' },
					children: [],
				}),
			),
		).toThrow();
	});
});
