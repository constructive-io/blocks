import { describe, expect, it } from 'vitest';

import {
	createSitePageFormAdapter,
	type ConstructiveSitePagesClient,
} from '..';

/**
 * Mirrors the exact ORM shapes emitted by `@constructive-io/graphql-codegen`
 * (`QueryResult`, `QueryBuilder`, `ConnectionResult`, `InferSelectResult`,
 * `StrictSelect`, `PageModel`, `SiteModel`, and `createQueryOperations`).
 */
interface GeneratedGraphQLError {
	message: string;
	locations?: Array<{ line: number; column: number }>;
	path?: Array<string | number>;
	extensions?: Record<string, unknown>;
}

type GeneratedQueryResult<T> =
	| { ok: true; data: T; errors: undefined }
	| { ok: false; data: null; errors: GeneratedGraphQLError[] };

interface GeneratedQueryBuilder<TResult> {
	execute(): Promise<GeneratedQueryResult<TResult>>;
	unwrap(): Promise<TResult>;
	unwrapOr<D>(defaultValue: D): Promise<TResult | D>;
	toGraphQL(): string;
	getVariables(): Record<string, unknown> | undefined;
}

interface GeneratedConnectionResult<T> {
	nodes: T[];
	totalCount: number;
	pageInfo: {
		hasNextPage: boolean;
		hasPreviousPage: boolean;
		startCursor?: string | null;
		endCursor?: string | null;
	};
}

type GeneratedDeepExact<T, Shape> = T extends Shape
	? Exclude<keyof T, keyof Shape> extends never
		? {
				[K in keyof T]: K extends keyof Shape
					? T[K] extends { select: infer NS }
						? Extract<Shape[K], { select?: unknown }> extends { select?: infer ShapeNS }
							? Omit<T[K], 'select'> & {
									select: GeneratedDeepExact<NS, NonNullable<ShapeNS>>;
								}
							: never
						: T[K]
					: never;
			}
		: never
	: never;

type GeneratedStrictSelect<S, Shape> = S extends GeneratedDeepExact<S, Shape> ? {} : never;

type GeneratedInferSelectResult<TEntity, TSelect> = TSelect extends undefined
	? TEntity
	: {
			[K in keyof TSelect as TSelect[K] extends false | undefined ? never : K]: K extends keyof TEntity
				? TEntity[K]
				: never;
		};

interface GeneratedUUIDFilter {
	isNull?: boolean;
	equalTo?: string;
	notEqualTo?: string;
	in?: string[];
}

interface GeneratedStringFilter {
	isNull?: boolean;
	equalTo?: string;
	notEqualTo?: string;
	includesInsensitive?: string;
}

interface GeneratedPage<TContent = Record<string, unknown>> {
	id: string;
	databaseId?: string | null;
	siteId?: string | null;
	slug?: string | null;
	commitId?: string | null;
	content?: TContent | null;
	createdAt?: string | null;
	updatedAt?: string | null;
}

interface GeneratedSite {
	id: string;
	databaseId?: string | null;
	activeCommitId?: string | null;
	name?: string | null;
	title?: string | null;
}

type GeneratedSiteSelect = {
	id?: boolean;
	databaseId?: boolean;
	activeCommitId?: boolean;
	name?: boolean;
	title?: boolean;
};

type GeneratedPageSelect = {
	id?: boolean;
	databaseId?: boolean;
	siteId?: boolean;
	slug?: boolean;
	commitId?: boolean;
	content?: boolean;
	createdAt?: boolean;
	updatedAt?: boolean;
	site?: {
		select: GeneratedSiteSelect;
	};
};

interface GeneratedPageFilter {
	id?: GeneratedUUIDFilter;
	databaseId?: GeneratedUUIDFilter;
	siteId?: GeneratedUUIDFilter;
	slug?: GeneratedStringFilter;
}

type GeneratedPageOrderBy = 'PRIMARY_KEY_ASC' | 'PRIMARY_KEY_DESC' | 'UPDATED_AT_DESC';

interface GeneratedPageModel<TContent = Record<string, unknown>> {
	findMany<S extends GeneratedPageSelect>(
		args: {
			select: S;
			where?: GeneratedPageFilter;
			orderBy?: GeneratedPageOrderBy[];
			first?: number;
			last?: number;
			after?: string;
			before?: string;
			offset?: number;
		} & GeneratedStrictSelect<S, GeneratedPageSelect>,
	): GeneratedQueryBuilder<{
		pages: GeneratedConnectionResult<GeneratedInferSelectResult<GeneratedPage<TContent>, S>>;
	}>;
	findOne<S extends GeneratedPageSelect>(
		args: {
			id: string;
			select: S;
		} & GeneratedStrictSelect<S, GeneratedPageSelect>,
	): GeneratedQueryBuilder<{
		page: GeneratedInferSelectResult<GeneratedPage<TContent>, S> | null;
	}>;
	create<S extends GeneratedPageSelect>(
		args: {
			data: {
				commitId?: string;
				content: TContent;
				databaseId: string;
				seededFrom?: Record<string, unknown>;
				siteId: string;
				slug: string;
				storeId?: string;
			};
			select: S;
		} & GeneratedStrictSelect<S, GeneratedPageSelect>,
	): GeneratedQueryBuilder<{
		createPage: {
			page: GeneratedInferSelectResult<GeneratedPage<TContent>, S>;
		};
	}>;
	update<S extends GeneratedPageSelect>(
		args: {
			where: { id: string };
			data: {
				commitId?: string | null;
				content?: TContent | null;
				databaseId?: string | null;
				seededFrom?: Record<string, unknown> | null;
				siteId?: string | null;
				slug?: string | null;
				storeId?: string | null;
			};
			select: S;
		} & GeneratedStrictSelect<S, GeneratedPageSelect>,
	): GeneratedQueryBuilder<{
		updatePage: {
			page: GeneratedInferSelectResult<GeneratedPage<TContent>, S>;
		};
	}>;
}

interface GeneratedSiteModel {
	findOne<S extends GeneratedSiteSelect>(
		args: {
			id: string;
			select: S;
		} & GeneratedStrictSelect<S, GeneratedSiteSelect>,
	): GeneratedQueryBuilder<{
		site: GeneratedInferSelectResult<GeneratedSite, S> | null;
	}>;
	update<S extends GeneratedSiteSelect>(
		args: {
			where: { id: string };
			data: {
				activeCommitId?: string | null;
				description?: string | null;
				title?: string | null;
			};
			select: S;
		} & GeneratedStrictSelect<S, GeneratedSiteSelect>,
	): GeneratedQueryBuilder<{
		updateSite: {
			site: GeneratedInferSelectResult<GeneratedSite, S>;
		};
	}>;
}

interface GeneratedSdkClient<TContent = Record<string, unknown>> {
	page: GeneratedPageModel<TContent>;
	site: GeneratedSiteModel;
	query: {
		pagePublished: (
			args: { pageSlug?: string; targetSiteId?: string },
			options?: { select?: Record<string, unknown> },
		) => GeneratedQueryBuilder<{ pagePublished: unknown | null }>;
	};
}

interface GeneratedArrowMethodSdkClient {
	page: {
		findMany: GeneratedPageModel<Record<string, unknown>>['findMany'];
		findOne: GeneratedPageModel<Record<string, unknown>>['findOne'];
		create: GeneratedPageModel<Record<string, unknown>>['create'];
		update: GeneratedPageModel<Record<string, unknown>>['update'];
	};
	site: {
		findOne: GeneratedSiteModel['findOne'];
		update: GeneratedSiteModel['update'];
	};
	query: GeneratedSdkClient['query'];
}

describe('createSitePageFormAdapter strict SDK client types', () => {
	it('accepts generated Constructive SDK clients without type casts', () => {
		// Default @constructive-io/graphql-codegen output: content is Record<string, unknown>
		const acceptRecordContentClient = (db: GeneratedSdkClient<Record<string, unknown>>) =>
			createSitePageFormAdapter({
				client: db,
				databaseId: 'db-1',
				siteId: 'site-1',
				siteOrigin: 'https://acme.example.com',
			});

		// Looser JSON scalar output: content is unknown
		const acceptUnknownContentClient = (db: GeneratedSdkClient<unknown>) =>
			createSitePageFormAdapter({
				client: db,
				databaseId: 'db-1',
				siteId: 'site-1',
			});

		// Nullable content input variant: content is Record<string, unknown> | null
		const acceptNullableContentClient = (
			db: GeneratedSdkClient<Record<string, unknown> | null>,
		) =>
			createSitePageFormAdapter({
				client: db,
				databaseId: 'db-1',
				siteId: 'site-1',
			});

		// Property-function style client under strictFunctionTypes
		const acceptArrowMethodClient = (db: GeneratedArrowMethodSdkClient) =>
			createSitePageFormAdapter({
				client: db,
				databaseId: 'db-1',
				siteId: 'site-1',
			});

		// Direct assignability to exported ConstructiveSitePagesClient
		const acceptClientAssignability = (
			db: GeneratedSdkClient<Record<string, unknown>>,
		): ConstructiveSitePagesClient => db;

		// Malformed clients are still rejected under strict mode
		const rejectInvalidClient = (bad: { page: {}; site: {} }) =>
			createSitePageFormAdapter({
				// @ts-expect-error Missing required page/site ORM methods must be rejected
				client: bad,
				databaseId: 'db-1',
				siteId: 'site-1',
			});

		expect(typeof acceptRecordContentClient).toBe('function');
		expect(typeof acceptUnknownContentClient).toBe('function');
		expect(typeof acceptNullableContentClient).toBe('function');
		expect(typeof acceptArrowMethodClient).toBe('function');
		expect(typeof acceptClientAssignability).toBe('function');
		expect(typeof rejectInvalidClient).toBe('function');
	});
});
