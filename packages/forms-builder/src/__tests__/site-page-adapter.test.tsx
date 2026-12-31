import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createDocument, safeParseDocument, type UIDocument } from 'blocks-schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
	buildFormShareUrl,
	createSitePageFormAdapter,
	FormBuilderStudio,
	isFormPageContent,
	normalizeFormSlug,
	parseFormPageContent,
	stripFormPageSlug,
	toFormPageContent,
	toFormPageSlug,
	type ConstructiveSitePagesClient,
	type FormPageStoreAdapter,
} from '..';

interface StoredPageRow {
	id: string;
	databaseId: string;
	siteId: string;
	slug: string;
	commitId: string | null;
	content: unknown;
	updatedAt: string | null;
}

function createFakeSdkClient(initial?: {
	pages?: StoredPageRow[];
	activeCommitId?: string | null;
	failNextCreate?: string;
	failNextSiteUpdate?: string;
}) {
	const pages: StoredPageRow[] = [...(initial?.pages ?? [])];
	let activeCommitId: string | null = initial?.activeCommitId ?? null;
	let seq = 1;
	let failNextCreate = initial?.failNextCreate;
	let failNextSiteUpdate = initial?.failNextSiteUpdate;

	const spies = {
		pageCreate: vi.fn(),
		pageUpdate: vi.fn(),
		pageFindMany: vi.fn(),
		pageFindOne: vi.fn(),
		siteFindOne: vi.fn(),
		siteUpdate: vi.fn(),
		pagePublished: vi.fn(),
	};

	const client: ConstructiveSitePagesClient = {
		page: {
			findMany(args) {
				spies.pageFindMany(args);
				return {
					async execute() {
						const siteFilter = args.where?.siteId?.equalTo;
						const slugFilter = args.where?.slug?.equalTo;
						const nodes = pages.filter(
							(row) =>
								(!siteFilter || row.siteId === siteFilter) &&
								(!slugFilter || row.slug === slugFilter),
						);
						return { ok: true as const, data: { pages: { nodes } } };
					},
				};
			},
			findOne(args) {
				spies.pageFindOne(args);
				return {
					async execute() {
						const found = pages.find((row) => row.id === args.id) ?? null;
						return { ok: true as const, data: { page: found } };
					},
				};
			},
			create(args) {
				spies.pageCreate(args);
				return {
					async execute() {
						if (failNextCreate) {
							const msg = failNextCreate;
							failNextCreate = undefined;
							return { ok: false as const, errors: [{ message: msg }] };
						}
						const row: StoredPageRow = {
							id: `page-${seq}`,
							databaseId: args.data.databaseId,
							siteId: args.data.siteId,
							slug: args.data.slug,
							commitId: `commit-${seq}`,
							content: args.data.content,
							updatedAt: '2026-12-31T00:00:00Z',
						};
						seq += 1;
						pages.push(row);
						return { ok: true as const, data: { createPage: { page: row } } };
					},
				};
			},
			update(args) {
				spies.pageUpdate(args);
				return {
					async execute() {
						const row = pages.find((item) => item.id === args.where.id);
						if (!row) {
							return { ok: false as const, errors: [{ message: 'Page not found' }] };
						}
						if (args.data.slug !== undefined) row.slug = args.data.slug;
						if (args.data.content !== undefined) row.content = args.data.content;
						row.commitId = `commit-${seq++}`;
						row.updatedAt = '2026-12-31T00:01:00Z';
						return { ok: true as const, data: { updatePage: { page: { ...row } } } };
					},
				};
			},
		},
		site: {
			findOne(args) {
				spies.siteFindOne(args);
				return {
					async execute() {
						return {
							ok: true as const,
							data: { site: { id: args.id, activeCommitId } },
						};
					},
				};
			},
			update(args) {
				spies.siteUpdate(args);
				return {
					async execute() {
						if (failNextSiteUpdate) {
							const msg = failNextSiteUpdate;
							failNextSiteUpdate = undefined;
							return { ok: false as const, errors: [{ message: msg }] };
						}
						activeCommitId = args.data.activeCommitId ?? null;
						return {
							ok: true as const,
							data: { updateSite: { site: { id: args.where.id, activeCommitId } } },
						};
					},
				};
			},
		},
		query: {
			pagePublished(args) {
				spies.pagePublished(args);
				return {
					async execute() {
						const found = pages.find(
							(row) =>
								row.siteId === args.targetSiteId &&
								row.slug === args.pageSlug &&
								row.commitId === activeCommitId,
						);
						return { ok: true as const, data: { pagePublished: found?.content ?? null } };
					},
				};
			},
		},
	};

	return {
		client,
		pages,
		spies,
		getActiveCommitId: () => activeCommitId,
	};
}

function makeSampleFormDoc(title = 'Support Intake', tableName = 'support_requests'): UIDocument {
	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: { title },
			children: [
				{
					type: 'Form',
					key: 'form',
					props: { name: tableName, submitLabel: 'Send' },
					children: [
						{
							type: 'Input',
							key: 'email',
							props: { name: 'email', label: 'Email', required: true },
							children: [],
						},
					],
				},
			],
		},
		{ id: `${tableName}-form`, meta: { title } },
	);
}

describe('site-page form helpers', () => {
	it('normalizes form slugs, page paths, and share URLs without double slashes', () => {
		expect(normalizeFormSlug('Support Requests')).toBe('support-requests');
		expect(normalizeFormSlug('support_requests')).toBe('support-requests');
		expect(normalizeFormSlug('/forms/Support Requests/')).toBe('support-requests');
		expect(normalizeFormSlug('   !!!   ', 'intake')).toBe('intake');

		expect(toFormPageSlug('support_requests')).toBe('/forms/support-requests');
		expect(toFormPageSlug('/forms/support-requests')).toBe('/forms/support-requests');
		expect(stripFormPageSlug('/forms/support-requests')).toBe('support-requests');

		expect(buildFormShareUrl('https://acme.example.com/', 'support_requests')).toBe(
			'https://acme.example.com/forms/support-requests',
		);
		expect(buildFormShareUrl('https://acme.example.com', '/forms/support-requests')).toBe(
			'https://acme.example.com/forms/support-requests',
		);
	});

	it('wraps a UIDocument into block_document page content carrying meta.table and meta.kind=form', () => {
		const content = toFormPageContent(makeSampleFormDoc(), { schemaName: 'app_public' });

		expect(content.kind).toBe('block_document');
		expect(content.title).toBe('Support Intake');
		expect(content.document.meta?.kind).toBe('form');
		expect(content.document.meta?.table).toBe('support_requests');
		expect(content.document.meta?.schema).toBe('app_public');
		expect(safeParseDocument(content.document).success).toBe(true);

		expect(parseFormPageContent(content)).toEqual(content);
		expect(isFormPageContent(content)).toBe(true);
		// Prose pages and invalid payloads must not parse as form block documents.
		expect(parseFormPageContent({ title: 'Terms', body: 'Clause 1' })).toBeNull();
		expect(isFormPageContent({ kind: 'block_document', title: 'Broken', document: {} })).toBe(false);
	});
});

describe('createSitePageFormAdapter', () => {
	it('creates, updates, lists, publishes via site.activeCommitId, and reads published form pages', async () => {
		const fake = createFakeSdkClient({
			pages: [
				{
					id: 'prose-1',
					databaseId: 'db-1',
					siteId: 'site-1',
					slug: '/terms',
					commitId: 'commit-0',
					content: { title: 'Terms', body: 'Prose text' },
					updatedAt: '2026-12-30T00:00:00Z',
				},
			],
		});

		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com/',
		});

		const contentV1 = toFormPageContent(makeSampleFormDoc('Support Intake', 'support_requests'));
		const created = await adapter.saveFormPage({ slug: 'support-intake', content: contentV1 });

		expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
		expect(created.slug).toBe('/forms/support-intake');
		expect(created.formSlug).toBe('support-intake');
		expect(created.commitId).toBe('commit-1');

		// Updating an existing page row calls db.page.update rather than creating a duplicate.
		const contentV2 = toFormPageContent(makeSampleFormDoc('Support Intake v2', 'support_requests'));
		const updated = await adapter.saveFormPage({
			id: created.id,
			slug: 'support-intake',
			content: contentV2,
		});
		expect(fake.spies.pageUpdate).toHaveBeenCalledTimes(1);
		expect(updated.id).toBe(created.id);
		expect(updated.commitId).toBe('commit-2');

		// Publishing points site.activeCommitId at the saved commit and returns the share URL.
		const published = await adapter.publishFormPage({
			pageId: updated.id,
			slug: updated.slug,
			commitId: updated.commitId!,
		});
		expect(fake.spies.siteUpdate).toHaveBeenCalledTimes(1);
		expect(fake.getActiveCommitId()).toBe('commit-2');
		expect(published.activeCommitId).toBe('commit-2');
		expect(published.shareUrl).toBe('https://acme.example.com/forms/support-intake');

		// listFormPages returns only form block_document pages (prose /terms is excluded).
		const listed = await adapter.listFormPages!();
		expect(listed).toHaveLength(1);
		expect(listed[0]?.slug).toBe('/forms/support-intake');

		// loadPublishedFormPage queries db.query.pagePublished for the published commit.
		const live = await adapter.loadPublishedFormPage!('support-intake');
		expect(live?.title).toBe('Support Intake v2');
	});

	it('throws when the SDK returns ok: false instead of swallowing errors', async () => {
		const fake = createFakeSdkClient({ failNextCreate: 'permission denied for table pages' });
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
		});

		await expect(
			adapter.saveFormPage({
				slug: 'blocked-form',
				content: toFormPageContent(makeSampleFormDoc()),
			}),
		).rejects.toThrow(/permission denied for table pages/);
	});
});

describe('FormBuilderStudio site-page save, publish, and share wiring', () => {
	const writeText = vi.fn().mockResolvedValue(undefined);

	beforeEach(() => {
		writeText.mockClear();
		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText },
			configurable: true,
		});
	});

	it('saves a form as a site page, publishes to site.activeCommitId, copies the share URL, and marks dirty on subsequent edits', async () => {
		const fake = createFakeSdkClient();
		const adapter: FormPageStoreAdapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});
		const onSave = vi.fn();
		const onPublish = vi.fn();

		render(
			<FormBuilderStudio
				defaultValue={makeSampleFormDoc('Lead Capture', 'leads')}
				onPublish={onPublish}
				onSave={onSave}
				pageAdapter={adapter}
				schemaName="app_public"
			/>,
		);

		// Edit the URL slug in the Form inspector.
		const inspector = screen.getByLabelText('Element inspector');
		fireEvent.change(within(inspector).getByLabelText('Form URL Slug'), {
			target: { value: 'Lead Capture' },
		});

		// Click Save Form -> creates the page row with block_document content and meta.table.
		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));

		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
		});
		expect(fake.pages[0]?.slug).toBe('/forms/lead-capture');
		const savedContent = parseFormPageContent(fake.pages[0]?.content);
		expect(savedContent?.kind).toBe('block_document');
		expect(savedContent?.document.meta?.table).toBe('leads');
		expect(savedContent?.document.meta?.kind).toBe('form');
		expect(onSave).toHaveBeenCalledTimes(1);

		// Click Publish -> updates site.activeCommitId to the saved commit and surfaces the share URL.
		fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));

		await waitFor(() => {
			expect(fake.getActiveCommitId()).toBe('commit-1');
		});
		expect(onPublish).toHaveBeenCalledTimes(1);
		expect(screen.getByText('Published')).toBeTruthy();

		// Copy share link copies <origin>/forms/<slug>.
		const copyLinkButton = screen.getByRole('button', { name: /Copy form share link/i });
		fireEvent.click(copyLinkButton);
		expect(writeText).toHaveBeenCalledWith('https://acme.example.com/forms/lead-capture');

		// Editing after publishing flips status back to Draft so the author knows changes are unpublished.
		fireEvent.change(within(inspector).getByLabelText('Form Title'), {
			target: { value: 'Lead Capture Updated' },
		});
		expect(screen.getByText('Draft')).toBeTruthy();
	});

	it('loads an existing published form page by slug on mount', async () => {
		const storedDoc = makeSampleFormDoc('Event RSVP', 'event_rsvps');
		const fake = createFakeSdkClient({
			activeCommitId: 'commit-live',
			pages: [
				{
					id: 'page-rsvp',
					databaseId: 'db-1',
					siteId: 'site-1',
					slug: '/forms/event-rsvp',
					commitId: 'commit-live',
					content: toFormPageContent(storedDoc),
					updatedAt: '2026-12-31T00:00:00Z',
				},
			],
		});
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		render(<FormBuilderStudio initialPageSlug="event-rsvp" pageAdapter={adapter} />);

		await waitFor(() => {
			expect(screen.getAllByText('Event RSVP').length).toBeGreaterThanOrEqual(1);
		});
		expect(screen.getByText('Published')).toBeTruthy();

		fireEvent.click(screen.getByRole('button', { name: /Copy form share link/i }));
		expect(writeText).toHaveBeenCalledWith('https://acme.example.com/forms/event-rsvp');
	});

	it('saves before publishing when clicking Publish directly on an unsaved form and surfaces SDK errors', async () => {
		const fake = createFakeSdkClient({ failNextSiteUpdate: 'site publish denied' });
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		render(
			<FormBuilderStudio
				defaultValue={makeSampleFormDoc('Quick Feedback', 'feedback')}
				pageAdapter={adapter}
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));

		await waitFor(() => {
			expect(screen.getByRole('alert').textContent).toContain('site publish denied');
		});
		expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
		expect(fake.spies.siteUpdate).toHaveBeenCalledTimes(1);
		expect(screen.getByText('Draft')).toBeTruthy();
	});

	it('saves a fresh commit before publishing if another page published a newer site commit', async () => {
		const fake = createFakeSdkClient();
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		const savedA = await adapter.saveFormPage({
			slug: 'form-a',
			content: toFormPageContent(makeSampleFormDoc('Form A', 'form_a')),
		});
		const savedB = await adapter.saveFormPage({
			slug: 'form-b',
			content: toFormPageContent(makeSampleFormDoc('Form B', 'form_b')),
		});
		await adapter.publishFormPage({
			pageId: savedB.id,
			slug: 'form-b',
			commitId: savedB.commitId!,
		});

		render(<FormBuilderStudio initialPageSlug="form-a" pageAdapter={adapter} />);

		await waitFor(() => {
			expect(screen.getAllByText('Form A').length).toBeGreaterThanOrEqual(1);
		});

		fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));

		await waitFor(() => {
			expect(fake.spies.pageUpdate).toHaveBeenCalledTimes(1);
			expect(fake.getActiveCommitId()).not.toBe(savedB.commitId);
		});
		expect(fake.getActiveCommitId()).not.toBe(savedA.commitId);
		expect(screen.getByText('Published')).toBeTruthy();
	});

	it('refuses to overwrite when another tab already updated and published the same form', async () => {
		const fake = createFakeSdkClient();
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		const initial = await adapter.saveFormPage({
			slug: 'shared-form',
			content: toFormPageContent(makeSampleFormDoc('Version 1', 'shared_form')),
		});
		await adapter.publishFormPage({
			pageId: initial.id,
			slug: 'shared-form',
			commitId: initial.commitId!,
		});

		render(<FormBuilderStudio initialPageSlug="shared-form" pageAdapter={adapter} />);

		await waitFor(() => {
			expect(screen.getAllByText('Version 1').length).toBeGreaterThanOrEqual(1);
		});

		const updatedByOtherTab = await adapter.saveFormPage({
			id: initial.id,
			slug: 'shared-form',
			content: toFormPageContent(makeSampleFormDoc('Version 2', 'shared_form')),
		});
		await adapter.publishFormPage({
			pageId: updatedByOtherTab.id,
			slug: 'shared-form',
			commitId: updatedByOtherTab.commitId!,
		});

		fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));

		await waitFor(() => {
			expect(screen.getByRole('alert').textContent).toContain('updated elsewhere');
		});
		expect(fake.getActiveCommitId()).toBe(updatedByOtherTab.commitId);
		const storedContent = fake.pages[0]?.content as { title?: string };
		expect(storedContent.title).toBe('Version 2');
	});

	it('creates a new page row instead of overwriting the previous form after choosing New form', async () => {
		const fake = createFakeSdkClient();
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		render(
			<FormBuilderStudio
				defaultValue={makeSampleFormDoc('First Form', 'first_form')}
				pageAdapter={adapter}
				tables={[
					{
						name: 'customers',
						schemaName: 'app_public',
						fields: [
							{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true },
							{ name: 'email', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
						],
					},
				]}
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
		});
		const firstPageId = fake.pages[0]?.id;

		const tableSelect = screen.getByLabelText('Import table');
		fireEvent.change(tableSelect, { target: { value: 'customers' } });

		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(2);
		});
		expect(fake.spies.pageUpdate).not.toHaveBeenCalled();
		expect(fake.pages).toHaveLength(2);
		expect(fake.pages[0]?.id).toBe(firstPageId);
		expect(fake.pages[0]?.slug).toBe('/forms/first-form');
		expect(fake.pages[1]?.id).not.toBe(firstPageId);
		expect(fake.pages[1]?.slug).toBe('/forms/customers');

		fireEvent.change(tableSelect, { target: { value: '' } });
		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(3);
		});
		expect(fake.spies.pageUpdate).not.toHaveBeenCalled();
		expect(fake.pages).toHaveLength(3);
	});

	it('preserves edits and slug changes made while a save is in flight', async () => {
		const fake = createFakeSdkClient();
		const baseAdapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		let releaseFirstSave!: () => void;
		let saveCount = 0;
		const deferredAdapter = {
			...baseAdapter,
			saveFormPage: vi.fn(async (input: Parameters<typeof baseAdapter.saveFormPage>[0]) => {
				saveCount += 1;
				if (saveCount === 1) {
					await new Promise<void>((resolve) => {
						releaseFirstSave = resolve;
					});
				}
				return baseAdapter.saveFormPage(input);
			}),
		};

		render(
			<FormBuilderStudio
				defaultValue={makeSampleFormDoc('Initial Title', 'initial_form')}
				pageAdapter={deferredAdapter}
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(deferredAdapter.saveFormPage).toHaveBeenCalledTimes(1);
		});

		const slugInput = screen.getByLabelText('Form URL Slug') as HTMLInputElement;
		fireEvent.change(slugInput, { target: { value: 'updated-slug' } });

		releaseFirstSave();
		await waitFor(() => {
			expect(screen.getByRole('button', { name: /Save Form/i })).toBeTruthy();
		});

		expect(slugInput.value).toBe('updated-slug');

		fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));
		await waitFor(() => {
			expect(deferredAdapter.saveFormPage).toHaveBeenCalledTimes(2);
		});
		expect(fake.pages[0]?.slug).toBe('/forms/updated-slug');
	});

	it('does not overwrite initialPageId if loading that page returns null or fails', async () => {
		const fake = createFakeSdkClient();
		fake.pages.push({
			id: 'page-non-form',
			databaseId: 'db-1',
			siteId: 'site-1',
			slug: '/about',
			commitId: 'commit-about',
			content: { kind: 'markdown', body: '# About us' },
			updatedAt: '2026-12-30T00:00:00.000Z',
		});
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});

		render(<FormBuilderStudio initialPageId="page-non-form" pageAdapter={adapter} />);

		await waitFor(() => {
			expect(fake.spies.pageFindOne).toHaveBeenCalledTimes(1);
		});

		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
		});
		expect(fake.spies.pageUpdate).not.toHaveBeenCalled();
		expect(fake.pages.find((p) => p.id === 'page-non-form')?.content).toEqual({
			kind: 'markdown',
			body: '# About us',
		});
	});

	it('preserves exact imported table name (e.g. _leads) in document.meta.table and companion table when saving', async () => {
		const fake = createFakeSdkClient();
		const adapter = createSitePageFormAdapter({
			client: fake.client,
			databaseId: 'db-1',
			siteId: 'site-1',
			siteOrigin: 'https://acme.example.com',
		});
		const onSave = vi.fn();

		render(
			<FormBuilderStudio
				initialTable={{
					name: '_leads',
					schemaName: 'app_public',
					fields: [
						{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true },
						{ name: 'email', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
					],
				}}
				onSave={onSave}
				pageAdapter={adapter}
				schemaName="override_schema"
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: /Save Form/i }));
		await waitFor(() => {
			expect(fake.spies.pageCreate).toHaveBeenCalledTimes(1);
			expect(onSave).toHaveBeenCalledTimes(1);
		});

		const savedContent = fake.pages[0]?.content as {
			document?: { meta?: Record<string, unknown> };
		};
		expect(savedContent.document?.meta?.table).toBe('_leads');
		expect(savedContent.document?.meta?.kind).toBe('form');
		expect(savedContent.document?.meta?.schema).toBe('app_public');
		expect(onSave.mock.calls[0]?.[1]).toMatchObject({
			name: '_leads',
			schemaName: 'app_public',
		});
	});
});
