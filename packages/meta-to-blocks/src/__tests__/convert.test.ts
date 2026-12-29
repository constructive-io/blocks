import { describe, expect, it } from 'vitest';
import { collectFieldNames, findNodeByKey, isWidgetNode, parseDocument, walkNodes } from 'blocks-schema';
import {
	tableToDetailDocument,
	tableToFormDocument,
	tableToListDocument,
	tableToNodes,
} from '../convert';
import { tableToSchema } from '../schema';
import { titleize } from '../naming';
import type { MetaTable } from '../types';

const posts: MetaTable = {
	name: 'posts',
	schemaName: 'app_public',
	description: 'Blog posts',
	query: { all: 'allPosts', one: 'postById' },
	fields: [
		{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isNotNull: true, hasDefault: true, isPrimaryKey: true },
		{ name: 'title', type: { gqlType: 'String', pgType: 'character varying(120)' }, isNotNull: true },
		{ name: 'body', type: { gqlType: 'String', pgType: 'text' } },
		{ name: 'status', type: { gqlType: 'PostStatus', pgType: 'post_status' }, enumValues: { name: 'PostStatus', values: ['draft', 'published'] } },
		{ name: 'views', type: { gqlType: 'Int', pgType: 'int4' }, isNotNull: true, hasDefault: true },
		{ name: 'is_featured', type: { gqlType: 'Boolean', pgType: 'bool' }, isNotNull: true },
		{ name: 'published_at', type: { gqlType: 'Datetime', pgType: 'timestamptz', encoding: { kind: 'datetime' } } },
		{ name: 'metadata', type: { gqlType: 'JSON', pgType: 'jsonb' } },
		{ name: 'tags', type: { gqlType: '[String]', pgType: 'text[]', isArray: true } },
		{ name: 'author_id', type: { gqlType: 'UUID', pgType: 'uuid' }, isNotNull: true, isForeignKey: true },
		{ name: 'created_at', type: { gqlType: 'Datetime', pgType: 'timestamptz' }, isNotNull: true, hasDefault: true },
	],
	constraints: {
		primaryKey: { fields: [{ name: 'id' }] },
		foreignKey: [{ name: 'posts_author_id_fkey', fields: [{ name: 'author_id' }], referencedTable: 'users', referencedFields: ['id'] }],
	},
	relations: {
		hasMany: [{ fieldName: 'comments', isUnique: false, referencedBy: { name: 'comments' }, keys: [{ name: 'post_id' }] }],
		manyToMany: [{ fieldName: 'categories', rightTable: { name: 'categories' }, junctionTable: { name: 'post_categories' } }],
	},
};

function fieldsOf(document: ReturnType<typeof tableToFormDocument>) {
	const form = findNodeByKey(document.page, 'form');
	if (!form) return [];
	return [...walkNodes(form)].filter((node) => isWidgetNode(node));
}

describe('tableToFormDocument', () => {
	it('produces a valid document without the columns the database fills in', () => {
		const document = tableToFormDocument(posts);

		expect(() => parseDocument(document)).not.toThrow();
		expect(document.id).toBe('posts-form');
		expect(document.page.props.title).toBe('Posts');
		expect(collectFieldNames(document.page)).not.toContain('id');
		expect(collectFieldNames(document.page)).not.toContain('created_at');
		expect(collectFieldNames(document.page)).toContain('title');
	});

	it('picks widgets from column types', () => {
		const byName = new Map(fieldsOf(tableToFormDocument(posts)).map((node) => [node.props.name, node]));

		expect(byName.get('title')?.type).toBe('Input');
		expect(byName.get('body')?.type).toBe('Textarea');
		expect(byName.get('status')?.type).toBe('RadioGroup');
		expect(byName.get('views')?.type).toBe('NumberInput');
		expect(byName.get('is_featured')?.type).toBe('Switch');
		expect(byName.get('published_at')?.type).toBe('DateTimePicker');
		expect(byName.get('metadata')?.type).toBe('JsonEditor');
	});

	it('requires NOT NULL columns without a default and marks nullable ones', () => {
		const byName = new Map(tableToNodes(posts).map((node) => [node.props.name, node]));

		expect(byName.get('title')?.props.required).toBe(true);
		expect(byName.get('views')?.props.required).toBeUndefined();
		expect(byName.get('body')?.props.nullable).toBe(true);
	});

	it('carries varchar length into constraints', () => {
		const byName = new Map(tableToNodes(posts).map((node) => [node.props.name, node]));
		expect(byName.get('title')?.props.constraints).toEqual({ maxLength: 120 });
	});

	it('turns foreign keys into a relation picker labelled without the id suffix', () => {
		const author = tableToNodes(posts).find((node) => node.props.name === 'author_id');

		expect(author?.type).toBe('RelationPicker');
		expect(author?.props.label).toBe('Author');
		expect(author?.props.targetTable).toBe('users');
		expect(author?.props.valueField).toBe('id');
		expect(author?.props.relation).toEqual({ table: 'users', field: 'id' });
	});

	it('lowers array columns to repeatable sections', () => {
		const tags = tableToNodes(posts).find((node) => node.key === 'tags');

		expect(tags?.type).toBe('Section');
		expect(tags?.props.repeatable).toBe(true);
		expect(tags?.children[0].type).toBe('Textarea');
	});

	it('shows the primary key disabled in update mode', () => {
		const nodes = tableToNodes(posts, { mode: 'update' });
		const id = nodes.find((node) => node.props.name === 'id');

		expect(id?.props.disabled).toBe(true);
	});

	it('honours per-field overrides, omissions and ordering', () => {
		const nodes = tableToNodes(posts, {
			fields: { body: { widget: 'MarkdownEditor', label: 'Content' }, metadata: { omit: true } },
			omitFields: ['tags'],
			fieldOrder: ['body'],
		});

		expect(nodes[0].props.name).toBe('body');
		expect(nodes[0].type).toBe('MarkdownEditor');
		expect(nodes[0].props.label).toBe('Content');
		expect(nodes.map((node) => node.props.name)).not.toContain('metadata');
		expect(nodes.map((node) => node.key)).not.toContain('tags');
	});

	it('accepts custom widget rules ahead of the defaults', () => {
		const nodes = tableToNodes(posts, {
			rules: [{ name: 'json-code', match: (ctx) => ctx.schema.format === 'json', node: 'CodeEditor' }],
		});

		expect(nodes.find((node) => node.props.name === 'metadata')?.type).toBe('CodeEditor');
	});

	it('can skip the form wrapper', () => {
		const document = tableToFormDocument(posts, { form: false, rootKey: 'root' });

		expect(document.page.key).toBe('root');
		expect(document.page.children[0].type).toBe('Row');
		expect(document.page.children[0].children[0].props.name).toBe('title');
	});

	it('emits Row nodes with type-based default widths and honours width overrides', () => {
		const document = tableToFormDocument(posts);
		const form = findNodeByKey(document.page, 'form')!;

		expect(form.children.map((child) => child.type)).toEqual([
			'Row',
			'Row',
			'Row',
			'Row',
			'Section',
			'Row',
		]);

		const byName = new Map(fieldsOf(document).map((node) => [node.props.name, node]));
		expect(byName.get('title')?.props.width).toBe('medium');
		expect(byName.get('body')?.props.width).toBe('full');
		expect(byName.get('status')?.props.width).toBe('medium');
		expect(byName.get('views')?.props.width).toBe('small');
		expect(byName.get('is_featured')?.props.width).toBe('small');
		expect(byName.get('published_at')?.props.width).toBe('medium');
		expect(byName.get('metadata')?.props.width).toBe('full');
		expect(byName.get('author_id')?.props.width).toBe('medium');

		// Consecutive non-full fields share one Row.
		expect(form.children[2].children.map((node) => node.props.name)).toEqual([
			'status',
			'views',
			'is_featured',
			'published_at',
		]);

		// Override width via MetaField.width or FieldOverride.width.
		const tasks: MetaTable = {
			name: 'tasks',
			fields: [
				{ name: 'status', type: { gqlType: 'String', pgType: 'text' }, enumValues: { values: ['todo', 'in_progress', 'review', 'done'] } },
				{ name: 'review_status', type: { gqlType: 'String', pgType: 'text' }, enumValues: { values: ['pending', 'approved', 'changes', 'blocked'] } },
				{ name: 'priority', type: { gqlType: 'String', pgType: 'text' }, enumValues: { values: ['low', 'medium', 'high', 'urgent'] }, width: 'small' },
				{ name: 'due_on', type: { gqlType: 'Date', pgType: 'date' } },
			],
		};

		const taskDoc = tableToFormDocument(tasks);
		expect(() => parseDocument(taskDoc)).not.toThrow();
		const taskForm = findNodeByKey(taskDoc.page, 'form')!;
		expect(taskForm.children).toHaveLength(1);
		expect(taskForm.children[0].type).toBe('Row');
		expect(taskForm.children[0].children.map((n) => [n.props.name, n.props.width])).toEqual([
			['status', 'medium'],
			['review_status', 'medium'],
			['priority', 'small'],
			['due_on', 'small'],
		]);

		const overridden = tableToNodes(tasks, { fields: { status: { width: 'full' } } });
		expect(overridden[0].props.width).toBe('full');
	});
});

describe('tableToListDocument', () => {
	it('emits a DataTable with narrow columns and the row key', () => {
		const document = tableToListDocument(posts, { maxColumns: 4 });
		const table = document.page.children[0];

		expect(() => parseDocument(document)).not.toThrow();
		expect(table.type).toBe('DataTable');
		expect(table.props.table).toBe('posts');
		expect(table.props.query).toBe('allPosts');
		expect(table.props.rowKey).toEqual(['id']);
		expect((table.props.columns as { name: string }[]).map((column) => column.name)).toEqual([
			'id',
			'title',
			'body',
			'status',
		]);
	});

	it('respects an explicit column list', () => {
		const table = tableToListDocument(posts, { columns: ['title', 'views'] }).page.children[0];

		expect((table.props.columns as { name: string; label: string }[])).toEqual([
			{ name: 'title', label: 'Title', type: 'string' },
			{ name: 'views', label: 'Views', type: 'integer' },
		]);
	});
});

describe('tableToDetailDocument', () => {
	it('emits a DetailPanel plus a RelationList per child relation', () => {
		const document = tableToDetailDocument(posts);
		const [panel, comments, categories] = document.page.children;

		expect(() => parseDocument(document)).not.toThrow();
		expect(panel.type).toBe('DetailPanel');
		expect((panel.props.fields as { name: string }[]).map((field) => field.name)).toContain('id');
		expect(comments.type).toBe('RelationList');
		expect(comments.props).toMatchObject({ table: 'comments', relation: 'hasMany', foreignKey: ['post_id'] });
		expect(categories.props).toMatchObject({
			table: 'categories',
			relation: 'manyToMany',
			junctionTable: 'post_categories',
		});
	});

	it('can leave relations out', () => {
		const document = tableToDetailDocument(posts, { relations: false });
		expect(document.page.children).toHaveLength(1);
	});
});

describe('tableToSchema', () => {
	it('lowers a table to a JSON Schema object usable on its own', () => {
		const schema = tableToSchema(posts);

		expect(schema.type).toBe('object');
		expect(schema.required).toEqual(['title', 'is_featured', 'author_id']);
		expect(schema.properties?.status).toMatchObject({ enum: ['draft', 'published'] });
		expect(schema.properties?.published_at).toMatchObject({ format: 'date-time' });
	});

	it('falls back to a bounded string for unknown column types', () => {
		const schema = tableToSchema({
			name: 'widgets',
			fields: [{ name: 'shape', type: { gqlType: 'Shape', pgType: 'shape' }, isNotNull: true }],
		});

		expect(schema.properties?.shape).toMatchObject({ type: 'string', maxLength: 255 });
	});

	it('lowers image, upload, attachment, and _meta file columns to FileUpload controls', () => {
		const guestPhotos: MetaTable = {
			name: 'guest_photos',
			fields: [
				{
					name: 'photo',
					type: { gqlType: 'Image', pgType: 'image' },
					isNotNull: true,
					file: { kind: 'image', isMultiple: false, filesType: 'AppFile', bucketKey: 'public', isPublic: true },
				},
				{
					name: 'gallery',
					type: { gqlType: '[Image]', pgType: 'image[]', isArray: true },
					file: { kind: 'image', isMultiple: true, filesType: 'AppFile', bucketKey: 'public', isPublic: true },
				},
				{
					name: 'document',
					type: { gqlType: 'JSON', pgType: 'jsonb' },
					file: { kind: 'upload', isMultiple: false, filesType: 'AppFile', bucketKey: 'private', isPublic: false },
				},
				{
					name: 'receipt',
					type: { gqlType: 'String', pgType: 'attachment' },
				},
				{
					name: 'meta_multi_photos',
					type: { gqlType: 'JSON', pgType: 'jsonb' },
					file: { kind: 'image', isMultiple: true, filesType: 'AppFile' },
				},
			],
		};

		const schema = tableToSchema(guestPhotos);
		expect(schema.properties?.meta_multi_photos).toMatchObject({
			type: ['array', 'null'],
			items: { type: 'string', format: 'data-url' },
		});

		const byName = new Map(tableToNodes(guestPhotos).map((node) => [node.props.name, node]));

		expect(byName.get('photo')?.type).toBe('FileUpload');
		expect(byName.get('photo')?.props.accept).toBe('image/*');
		expect(byName.get('photo')?.props.multiple).toBeUndefined();
		expect(byName.get('photo')?.props.file).toEqual({
			kind: 'image',
			isMultiple: false,
			filesType: 'AppFile',
			bucketKey: 'public',
			isPublic: true,
		});

		expect(byName.get('gallery')?.type).toBe('FileUpload');
		expect(byName.get('gallery')?.props.accept).toBe('image/*');
		expect(byName.get('gallery')?.props.multiple).toBe(true);

		expect(byName.get('document')?.type).toBe('FileUpload');
		expect(byName.get('document')?.props.accept).toBeUndefined();
		expect(byName.get('document')?.props.file).toEqual({
			kind: 'upload',
			isMultiple: false,
			filesType: 'AppFile',
			bucketKey: 'private',
			isPublic: false,
		});

		expect(byName.get('receipt')?.type).toBe('FileUpload');
		expect(byName.get('meta_multi_photos')?.type).toBe('FileUpload');
		expect(byName.get('meta_multi_photos')?.props.multiple).toBe(true);
	});

	it('skips non-editable and internal Postgres columns by default with an opt-in override', () => {
		const docs: MetaTable = {
			name: 'documents',
			fields: [
				{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true },
				{ name: 'title', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
				{ name: 'embedding', type: { gqlType: 'Vector', pgType: 'vector(1536)', encoding: { kind: 'vector' } } },
				{ name: 'embedding_half', type: { gqlType: 'Halfvec', pgType: 'halfvec(768)' } },
				{ name: 'embedding_sparse', type: { gqlType: 'Sparsevec', pgType: 'sparsevec(2048)' } },
				{ name: 'search_tsv', type: { gqlType: 'Tsvector', pgType: 'tsvector' } },
				{ name: 'search_query', type: { gqlType: 'Tsquery', pgType: 'tsquery' } },
				{ name: 'raw_bytes', type: { gqlType: 'Base64EncodedBinary', pgType: 'bytea', encoding: { kind: 'bytea' } } },
				{ name: 'wal_lsn', type: { gqlType: 'String', pgType: 'pg_lsn' } },
				{ name: 'pg_oid', type: { gqlType: 'Int', pgType: 'oid' } },
				{ name: 'tx_xid', type: { gqlType: 'String', pgType: 'xid' } },
				{ name: 'cmd_cid', type: { gqlType: 'String', pgType: 'cid' } },
				{ name: 'rel_class', type: { gqlType: 'String', pgType: 'regclass' } },
				{ name: 'rel_type', type: { gqlType: 'String', pgType: 'regtype' } },
				{ name: 'parent_id', type: { gqlType: 'UUID', pgType: 'uuid' } },
			],
		};

		const defaultNames = collectFieldNames(tableToFormDocument(docs).page);
		expect(defaultNames).toEqual(['title', 'parent_id']);

		const optedInAll = collectFieldNames(tableToFormDocument(docs, { includeNonEditableFields: true }).page);
		expect(optedInAll).toContain('embedding');
		expect(optedInAll).toContain('search_tsv');
		expect(optedInAll).toContain('raw_bytes');
		expect(optedInAll).toContain('rel_class');

		const optedInOne = tableToNodes(docs, {
			fields: {
				embedding: { omit: false },
				parent_id: { hidden: true },
			},
		});
		expect(optedInOne.map((n) => n.props.name)).toEqual(['title', 'embedding', 'parent_id']);
		expect(optedInOne.find((n) => n.props.name === 'parent_id')?.props.hidden).toBe(true);
	});
});

describe('titleize', () => {
	it('sentence cases names, preserves acronyms and drops an id suffix', () => {
		expect(titleize('first_name')).toBe('First name');
		expect(titleize('apiURL')).toBe('Api URL');
		expect(titleize('author_id')).toBe('Author');
		expect(titleize('id')).toBe('Id');
	});
});
