import { parseDocument, safeParseDocument, type UIDocument } from 'blocks-schema';
import type { MetaTable } from 'meta-to-blocks';

import { cloneDocument, findFormNode, slugifyIdentifier } from './operations';

/** Stored `pages.content.kind` discriminator for block documents (matches Mantra's `BLOCK_DOCUMENT_KIND`). */
export const FORM_PAGE_CONTENT_KIND = 'block_document' as const;

/** Default site route prefix where `mantra:form` serves published forms. */
export const DEFAULT_FORM_ROUTE_PREFIX = '/forms' as const;

/**
 * Canonical `pages.content` JSON payload for a form stored as a versioned site page.
 *
 * Matches Mantra's `BlockDocumentPage` contract (`{ kind: 'block_document', title, document }`),
 * with the table binding carried inside `document.meta` (`{ kind: 'form', table, schema? }`)
 * so the form layout and its target table version together in the site's merkle store.
 */
export interface FormPageContent {
	kind: typeof FORM_PAGE_CONTENT_KIND;
	title: string;
	document: UIDocument;
	layout?: string | null;
}

/** A form page row as stored in the site's `pages` table. */
export interface FormPageRecord {
	id: string;
	siteId: string;
	/** Full page path stored in `pages.slug` (e.g. `'/forms/support-requests'`). */
	slug: string;
	/** Bare URL slug segment without the route prefix (e.g. `'support-requests'`). */
	formSlug: string;
	/** Merkle commit id created by the `pages` write trigger. */
	commitId: string | null;
	content: FormPageContent;
	updatedAt?: string | null;
}

export interface FormPageSaveInput {
	/** Existing page row id when updating; omit or pass `null` to create a new page row. */
	id?: string | null;
	/** Bare form slug (`'support-requests'`) or full page path (`'/forms/support-requests'`). */
	slug: string;
	content: FormPageContent;
	/** Optional inferred or bound table metadata for hosts that also sync schema state. */
	table?: MetaTable;
}

export interface FormPagePublishInput {
	pageId?: string | null;
	slug: string;
	commitId: string;
}

export interface FormPagePublishResult {
	siteId: string;
	activeCommitId: string;
	shareUrl: string | null;
}

/**
 * Host-agnostic persistence adapter for saving, loading, and publishing forms as
 * versioned Constructive site `pages`.
 */
export interface FormPageStoreAdapter {
	/** Public site origin (e.g. `'https://acme.example.com'`) used to compute `<origin>/forms/<slug>`. */
	siteOrigin?: string;
	/** Route prefix for hosted forms. Defaults to `'/forms'`. */
	routePrefix?: string;
	/** Load an existing form page by row id or slug. */
	loadFormPage(ref: { id?: string; slug?: string }): Promise<FormPageRecord | null>;
	/** Load the currently published form page content at a slug (optional). */
	loadPublishedFormPage?(slug: string): Promise<FormPageContent | null>;
	/** List saved form pages for the site (optional). */
	listFormPages?(): Promise<FormPageRecord[]>;
	/** Create or update a form page row and return its new versioned record (including `commitId`). */
	saveFormPage(input: FormPageSaveInput): Promise<FormPageRecord>;
	/** Publish a saved commit by updating `site.activeCommitId`. */
	publishFormPage(input: FormPagePublishInput): Promise<FormPagePublishResult>;
	/** Read the site's current `activeCommitId` to show Draft vs Published status. */
	getActiveCommitId?(): Promise<string | null>;
}

/** Minimal result shape returned by `.execute()` on generated Constructive ORM QueryBuilders. */
export type OrmExecuteResult<TData> =
	| { ok: true; data: TData }
	| { ok: false; errors?: ReadonlyArray<{ message?: string }> };

export interface OrmExecutable<TData> {
	execute(): Promise<OrmExecuteResult<TData>>;
}

export interface ConstructivePageRow {
	id: string;
	siteId?: string | null;
	slug?: string | null;
	commitId?: string | null;
	content?: unknown;
	updatedAt?: string | null;
}

export interface ConstructiveSiteRow {
	id: string;
	activeCommitId?: string | null;
}

/**
 * Structural subset of a generated Constructive SDK ORM client (`createClient(...)`)
 * needed to save, load, and publish forms as versioned site `pages`.
 *
 * Accepts any `@constructive-io/graphql-codegen` ORM client directly with zero
 * handwritten GraphQL strings.
 */
export interface ConstructiveSitePagesClient {
	page: {
		findMany(args: {
			where?: {
				siteId?: { equalTo?: string };
				slug?: { equalTo?: string };
			};
			first?: number;
			select: {
				id: true;
				siteId: true;
				slug: true;
				commitId: true;
				content: true;
				updatedAt: true;
			};
		}): OrmExecutable<{ pages: { nodes: ReadonlyArray<ConstructivePageRow> } }>;
		findOne(args: {
			id: string;
			select: {
				id: true;
				siteId: true;
				slug: true;
				commitId: true;
				content: true;
				updatedAt: true;
			};
		}): OrmExecutable<{ page: ConstructivePageRow | null }>;
		create(args: {
			data: {
				databaseId: string;
				siteId: string;
				slug: string;
				content: Record<string, unknown>;
			};
			select: {
				id: true;
				siteId: true;
				slug: true;
				commitId: true;
				content: true;
				updatedAt: true;
			};
		}): OrmExecutable<{ createPage?: { page?: ConstructivePageRow | null } | null }>;
		update(args: {
			where: { id: string };
			data: {
				slug?: string;
				content?: Record<string, unknown>;
			};
			select: {
				id: true;
				siteId: true;
				slug: true;
				commitId: true;
				content: true;
				updatedAt: true;
			};
		}): OrmExecutable<{ updatePage?: { page?: ConstructivePageRow | null } | null }>;
	};
	site: {
		findOne(args: {
			id: string;
			select: { id: true; activeCommitId: true };
		}): OrmExecutable<{ site: ConstructiveSiteRow | null }>;
		update(args: {
			where: { id: string };
			data: { activeCommitId?: string | null };
			select: { id: true; activeCommitId: true };
		}): OrmExecutable<{ updateSite?: { site?: ConstructiveSiteRow | null } | null }>;
	};
	query?: {
		pagePublished?: (args: {
			pageSlug: string;
			targetSiteId: string;
		}) => OrmExecutable<{ pagePublished?: unknown }>;
	};
}

export interface CreateSitePageFormAdapterOptions {
	/** Generated Constructive ORM client (`db`). */
	client: ConstructiveSitePagesClient;
	/** Target database id (`database_id` on `pages`). */
	databaseId: string;
	/** Target site id (`site_id` on `pages`, `id` on `sites`). */
	siteId: string;
	/** Public site origin (e.g. `'https://acme.example.com'`) for building `<origin>/forms/<slug>`. */
	siteOrigin?: string;
	/** Route prefix where `mantra:form` is mounted. Defaults to `'/forms'`. */
	routePrefix?: string;
}

const PAGE_SELECT = {
	id: true,
	siteId: true,
	slug: true,
	commitId: true,
	content: true,
	updatedAt: true,
} as const;

function normalizeRoutePrefix(routePrefix: string = DEFAULT_FORM_ROUTE_PREFIX): string {
	const trimmed = routePrefix.trim().replace(/^\/+|\/+$/g, '');
	return trimmed ? `/${trimmed}` : DEFAULT_FORM_ROUTE_PREFIX;
}

/**
 * Normalize a form title, table name, or path into a URL-safe lowercase kebab-case
 * form slug segment (without any leading `/forms/` prefix).
 */
export function normalizeFormSlug(
	input: string,
	fallback = 'form',
	routePrefix: string = DEFAULT_FORM_ROUTE_PREFIX,
): string {
	const prefixBare = normalizeRoutePrefix(routePrefix).slice(1).toLowerCase();
	let candidate = input.trim().replace(/^\/+|\/+$/g, '');
	if (candidate.toLowerCase().startsWith(`${prefixBare}/`)) {
		candidate = candidate.slice(prefixBare.length + 1);
	}
	const slug = candidate
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return slug || fallback;
}

/** Convert a bare form slug or path into the stored site page slug (e.g. `'/forms/support-requests'`). */
export function toFormPageSlug(slug: string, routePrefix: string = DEFAULT_FORM_ROUTE_PREFIX): string {
	const prefix = normalizeRoutePrefix(routePrefix);
	const segment = normalizeFormSlug(slug, 'form', prefix);
	return `${prefix}/${segment}`;
}

/** Extract the bare form slug segment from a stored page slug (e.g. `'/forms/support-requests'` -> `'support-requests'`). */
export function stripFormPageSlug(pageSlug: string, routePrefix: string = DEFAULT_FORM_ROUTE_PREFIX): string {
	return normalizeFormSlug(pageSlug, 'form', routePrefix);
}

/** Build the public copyable share URL (`<origin>/forms/<slug>`) for a form page. */
export function buildFormShareUrl(
	siteOrigin: string,
	slug: string,
	routePrefix: string = DEFAULT_FORM_ROUTE_PREFIX,
): string {
	const origin = siteOrigin.trim().replace(/\/+$/, '');
	const pageSlug = toFormPageSlug(slug, routePrefix);
	return origin ? `${origin}${pageSlug}` : pageSlug;
}

/**
 * Wrap a canonical `UIDocument` into a site `pages.content` payload (`kind: 'block_document'`),
 * ensuring `document.meta` carries `{ kind: 'form', table }` (and `schema` when given) so
 * the table binding is versioned alongside the form layout.
 */
export function toFormPageContent(
	document: UIDocument,
	options?: {
		title?: string;
		tableName?: string;
		schemaName?: string;
		layout?: string | null;
	},
): FormPageContent {
	const next = cloneDocument(document);
	const formNode = findFormNode(next);

	const title =
		options?.title?.trim() ||
		(typeof next.page.props.title === 'string' && next.page.props.title.trim()) ||
		(typeof next.meta?.title === 'string' && next.meta.title.trim()) ||
		'Untitled Form';

	const tableName =
		options?.tableName?.trim() ||
		(formNode.type === 'Form' && typeof formNode.props.name === 'string' && formNode.props.name.trim()) ||
		(typeof next.meta?.table === 'string' && next.meta.table.trim()) ||
		slugifyIdentifier(next.id, 'form_entries');

	const schemaName =
		options?.schemaName?.trim() ||
		(typeof next.meta?.schema === 'string' && next.meta.schema.trim()) ||
		undefined;

	next.meta = {
		...(next.meta ?? {}),
		title,
		kind: 'form',
		table: tableName,
		...(schemaName ? { schema: schemaName } : {}),
	};

	const validated = parseDocument(next);
	return {
		kind: FORM_PAGE_CONTENT_KIND,
		title,
		document: validated,
		...(options?.layout !== undefined ? { layout: options.layout } : {}),
	};
}

/** Parse a stored `pages.content` JSON value as a `FormPageContent`, or return `null` if invalid or prose. */
export function parseFormPageContent(content: unknown): FormPageContent | null {
	if (!content || typeof content !== 'object' || Array.isArray(content)) return null;
	const record = content as Record<string, unknown>;
	if (record.kind !== FORM_PAGE_CONTENT_KIND) return null;

	const parsed = safeParseDocument(record.document);
	if (!parsed.success) return null;

	const title =
		(typeof record.title === 'string' && record.title.trim()) ||
		(typeof parsed.data.page.props.title === 'string' && parsed.data.page.props.title.trim()) ||
		(typeof parsed.data.meta?.title === 'string' && parsed.data.meta.title.trim()) ||
		'Untitled Form';

	const layout =
		typeof record.layout === 'string' || record.layout === null ? record.layout : undefined;

	return {
		kind: FORM_PAGE_CONTENT_KIND,
		title,
		document: parsed.data,
		...(layout !== undefined ? { layout } : {}),
	};
}

/** Return true when `content` is a valid `block_document` page representing a form. */
export function isFormPageContent(content: unknown): boolean {
	const parsed = parseFormPageContent(content);
	if (!parsed) return false;
	if (parsed.document.meta?.kind === 'form') return true;
	return findFormNode(parsed.document).type === 'Form';
}

function unwrapOrmResult<TData>(result: OrmExecuteResult<TData>, context: string): TData {
	if (!result.ok) {
		const message =
			result.errors
				?.map((err) => err?.message)
				.filter((msg): msg is string => Boolean(msg))
				.join('; ') || 'Unknown SDK error';
		throw new Error(`${context}: ${message}`);
	}
	return result.data;
}

function toFormPageRecord(
	row: ConstructivePageRow | null | undefined,
	siteId: string,
	routePrefix: string,
): FormPageRecord | null {
	if (!row?.id || typeof row.slug !== 'string') return null;
	const content = parseFormPageContent(row.content);
	if (!content) return null;
	return {
		id: row.id,
		siteId: row.siteId ?? siteId,
		slug: row.slug,
		formSlug: stripFormPageSlug(row.slug, routePrefix),
		commitId: row.commitId ?? null,
		content,
		updatedAt: row.updatedAt ?? null,
	};
}

/**
 * Create a Constructive SDK-backed `FormPageStoreAdapter` that stores forms as
 * versioned site `pages` rows (`content.kind = 'block_document'`) and publishes
 * them by updating `site.activeCommitId`.
 */
export function createSitePageFormAdapter(
	options: CreateSitePageFormAdapterOptions,
): FormPageStoreAdapter {
	const { client, databaseId, siteId, siteOrigin } = options;
	const routePrefix = normalizeRoutePrefix(options.routePrefix);

	return {
		siteOrigin,
		routePrefix,

		async loadFormPage(ref) {
			if (ref.id) {
				const data = unwrapOrmResult(
					await client.page.findOne({ id: ref.id, select: PAGE_SELECT }).execute(),
					'Failed to load form page',
				);
				return toFormPageRecord(data.page, siteId, routePrefix);
			}
			if (ref.slug) {
				const pageSlug = toFormPageSlug(ref.slug, routePrefix);
				const data = unwrapOrmResult(
					await client.page
						.findMany({
							where: {
								siteId: { equalTo: siteId },
								slug: { equalTo: pageSlug },
							},
							first: 1,
							select: PAGE_SELECT,
						})
						.execute(),
					'Failed to load form page',
				);
				return toFormPageRecord(data.pages.nodes[0], siteId, routePrefix);
			}
			return null;
		},

		async loadPublishedFormPage(slug) {
			if (!client.query?.pagePublished) {
				throw new Error('Constructive SDK client does not expose query.pagePublished');
			}
			const pageSlug = toFormPageSlug(slug, routePrefix);
			const data = unwrapOrmResult(
				await client.query
					.pagePublished({ pageSlug, targetSiteId: siteId })
					.execute(),
				'Failed to load published form page',
			);
			return parseFormPageContent(data.pagePublished);
		},

		async listFormPages() {
			const data = unwrapOrmResult(
				await client.page
					.findMany({
						where: { siteId: { equalTo: siteId } },
						select: PAGE_SELECT,
					})
					.execute(),
				'Failed to list form pages',
			);
			const records: FormPageRecord[] = [];
			for (const row of data.pages.nodes) {
				if (!isFormPageContent(row.content)) continue;
				const record = toFormPageRecord(row, siteId, routePrefix);
				if (record) records.push(record);
			}
			return records;
		},

		async saveFormPage(input) {
			const pageSlug = toFormPageSlug(input.slug, routePrefix);
			const contentRecord: Record<string, unknown> = { ...input.content };
			if (input.id) {
				const data = unwrapOrmResult(
					await client.page
						.update({
							where: { id: input.id },
							data: { slug: pageSlug, content: contentRecord },
							select: PAGE_SELECT,
						})
						.execute(),
					'Failed to update form page',
				);
				const record = toFormPageRecord(data.updatePage?.page, siteId, routePrefix);
				if (!record) {
					throw new Error('Failed to update form page: empty page returned');
				}
				return record;
			}

			const data = unwrapOrmResult(
				await client.page
					.create({
						data: {
							databaseId,
							siteId,
							slug: pageSlug,
							content: contentRecord,
						},
						select: PAGE_SELECT,
					})
					.execute(),
				'Failed to create form page',
			);
			const record = toFormPageRecord(data.createPage?.page, siteId, routePrefix);
			if (!record) {
				throw new Error('Failed to create form page: empty page returned');
			}
			return record;
		},

		async publishFormPage(input) {
			if (!input.commitId) {
				throw new Error('Cannot publish form page without a saved commitId');
			}
			const data = unwrapOrmResult(
				await client.site
					.update({
						where: { id: siteId },
						data: { activeCommitId: input.commitId },
						select: { id: true, activeCommitId: true },
					})
					.execute(),
				'Failed to publish form page',
			);
			const updatedSite = data.updateSite?.site;
			if (!updatedSite?.activeCommitId) {
				throw new Error('Failed to publish form page: empty site returned');
			}
			return {
				siteId,
				activeCommitId: updatedSite.activeCommitId,
				shareUrl: siteOrigin ? buildFormShareUrl(siteOrigin, input.slug, routePrefix) : null,
			};
		},

		async getActiveCommitId() {
			const data = unwrapOrmResult(
				await client.site
					.findOne({ id: siteId, select: { id: true, activeCommitId: true } })
					.execute(),
				'Failed to read active site commit',
			);
			return data.site?.activeCommitId ?? null;
		},
	};
}
