import { scanPageContext } from '@constructive-io/data/page-context';
import { QueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RecentRecords, ResourceCountTile } from '../src/components/dashboard-tiles';
import {
	createMemoryJunction,
	createMemorySource,
	DataTable,
	defineResource,
	EntityFormSheet,
	RecordDetail,
	RelationPicker,
	ResourceKitProvider,
	ResourcePage,
	type ResourceRouter,
	type ResourceSource,
} from '../src/components/resource-kit';

// Flow tests render whole screens; a cold transform on a loaded machine can pass the 5s default.
vi.setConfig({ testTimeout: 30_000 });

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.PointerEvent ??= MouseEvent as unknown as typeof PointerEvent;
// Base UI's ScrollArea checks animations after opening a combobox popup.
Element.prototype.getAnimations ??= () => [];
// jsdom has no object URLs; an image upload previews the picked file through one.
URL.createObjectURL ??= () => 'blob:preview';
URL.revokeObjectURL ??= () => {};

class NoopObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}

let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
	vi.stubGlobal('ResizeObserver', NoopObserver);
	vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});

afterEach(async () => {
	await act(async () => root?.unmount());
	container?.remove();
	document.body.replaceChildren();
	root = undefined;
	vi.unstubAllGlobals();
});

/** Records every call a host's source receives, while the memory source answers them. */
function spied(source: ResourceSource): ResourceSource & { [K in keyof ResourceSource]-?: ReturnType<typeof vi.fn> } {
	return {
		list: vi.fn(source.list),
		get: vi.fn(source.get),
		create: vi.fn(source.create),
		update: vi.fn(source.update),
		remove: vi.fn(source.remove),
		link: vi.fn(source.link!),
		linked: vi.fn(source.linked!),
	} as never;
}

/** Projects with members (many-to-many) and tasks that belong to a project. */
function workspace() {
	const members = createMemoryJunction([
		['p1', 'ada'],
		['p1', 'lin'],
	]);
	let next = 0;
	const projects = spied(createMemorySource([{ id: 'p1', name: 'Launch', budget: 1200, dueOn: '2026-11-30' }], { links: { members: members.left } }));
	const people = spied(
		createMemorySource(
			[
				{ id: 'ada', name: 'Ada' },
				{ id: 'lin', name: 'Lin' },
			],
			{ links: { projects: members.right } },
		),
	);
	const tasks = spied(createMemorySource([{ id: 't1', title: 'Write the brief', projectId: 'p1', done: false, estimate: 2 }], { createId: () => `t-new-${++next}` }));
	// Only relations and no text column: the generator titles it by its first relation.
	const assignments = spied(createMemorySource([{ id: '4c1e9a20-0b7d-4a5e-9c6f-2d8e1f3a7b90', taskId: 't1', personId: 'ada' }]));
	// One relation and a short kind: the kind tells the task's notes apart.
	const notes = spied(createMemorySource([{ id: '9b2f6c1d-3e4a-4b5c-8d7e-1f2a3b4c5d6e', taskId: 't1', kind: 'blocker' }]));
	const resources = [
		defineResource({
			name: 'projects',
			label: 'Projects',
			singular: 'Project',
			primaryKey: 'id',
			titleField: 'name',
			columns: ['name', 'budget', 'dueOn'],
			formFields: ['name', 'budget', 'dueOn', 'members'],
			fields: {
				id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
				name: { name: 'name', label: 'Name', input: 'text', required: true },
				budget: { name: 'budget', label: 'Budget', input: 'currency' },
				dueOn: { name: 'dueOn', label: 'Due', input: 'date' },
				members: { name: 'members', label: 'Members', input: 'relation', relation: { resource: 'people', many: true } },
			},
			source: projects,
		}),
		defineResource({
			name: 'people',
			label: 'People',
			singular: 'Person',
			primaryKey: 'id',
			titleField: 'name',
			columns: ['name'],
			formFields: ['name', 'projects'],
			fields: {
				id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
				name: { name: 'name', label: 'Name', input: 'text', required: true },
				projects: { name: 'projects', label: 'Projects', input: 'relation', relation: { resource: 'projects', many: true } },
			},
			source: people,
		}),
		defineResource({
			name: 'tasks',
			label: 'Tasks',
			singular: 'Task',
			primaryKey: 'id',
			titleField: 'title',
			columns: ['title', 'projectId', 'done', 'estimate'],
			searchFields: ['title'],
			formFields: ['title', 'projectId', 'done', 'estimate'],
			fields: {
				id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
				title: { name: 'title', label: 'Title', input: 'text', required: true },
				projectId: { name: 'projectId', label: 'Project', input: 'relation', required: true, relation: { resource: 'projects' } },
				done: { name: 'done', label: 'Done', input: 'boolean' },
				estimate: { name: 'estimate', label: 'Estimate', input: 'integer' },
			},
			source: tasks,
		}),
		defineResource({
			name: 'assignments',
			label: 'Assignments',
			singular: 'Assignment',
			primaryKey: 'id',
			titleField: 'taskId',
			columns: ['taskId', 'personId'],
			formFields: ['taskId', 'personId'],
			fields: {
				id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
				taskId: { name: 'taskId', label: 'Task', input: 'relation', required: true, relation: { resource: 'tasks' } },
				personId: { name: 'personId', label: 'Person', input: 'relation', required: true, relation: { resource: 'people' } },
			},
			source: assignments,
		}),
		defineResource({
			name: 'notes',
			label: 'Notes',
			singular: 'Note',
			primaryKey: 'id',
			titleField: 'taskId',
			columns: ['taskId', 'kind'],
			formFields: ['taskId', 'kind'],
			fields: {
				id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
				taskId: { name: 'taskId', label: 'Task', input: 'relation', required: true, relation: { resource: 'tasks' } },
				kind: { name: 'kind', label: 'Kind', input: 'select', options: [{ value: 'blocker', label: 'Blocker', tone: 'danger' }] },
			},
			source: notes,
		}),
	];
	return { resources, projects, people, tasks, assignments };
}

const router: ResourceRouter = {
	Link: ({ href, className, children, ...props }) => (
		<a href={href} className={className} {...props}>
			{children}
		</a>
	),
	navigate: () => {},
	listHref: (resource) => `/${resource}`,
	detailHref: (resource, id) => `/${resource}/${id}`,
};

async function render(element: React.ReactElement, resources: ReturnType<typeof workspace>['resources'], retry: number | false = false) {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry } } });
	await act(async () =>
		root!.render(
			<ResourceKitProvider router={router} resources={resources} queryClient={queryClient}>
				{element}
			</ResourceKitProvider>,
		),
	);
}

const text = (element: Element | null | undefined) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Lets queued source calls and the renders they cause settle. */
async function settle() {
	for (let index = 0; index < 5; index++) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

it('exposes the selected list row, open detail, detail fields, and related rows as context', async () => {
	const { resources } = workspace();
	await render(<DataTable resource="projects" rows={[{ id: 'p1', name: 'Launch' }]} selectedId="p1" activeId="p1" />, resources);
	expect(scanPageContext(container).focus).toMatchObject([{ entity: 'projects', id: 'p1', state: ['selected', 'active'] }]);
	await act(async () => root?.unmount());
	container?.remove();

	await render(<RecordDetail resource="projects" id="p1" />, resources);
	await settle();
	expect(scanPageContext(container)).toMatchObject({
		focus: [{ entity: 'projects', id: 'p1', state: ['open'], fields: expect.arrayContaining([expect.objectContaining({ field: 'name' })]) }],
		collections: expect.arrayContaining([expect.objectContaining({ entity: 'tasks', visibleIds: ['t1'] })]),
	});
});

it('exposes the full result count and only the visible IDs on a limited related list', async () => {
	const { resources, tasks } = workspace();
	const newTask = await tasks.create({ title: 'Review the brief', projectId: 'p1' });
	await render(<RecordDetail resource="projects" id="p1" relatedLimit={1} />, resources);
	await settle();
	expect(scanPageContext(container).collections).toContainEqual(expect.objectContaining({ entity: 'tasks', count: 2, visibleIds: [newTask.id] }));
});

it('exposes the full result count and only the visible IDs on a paginated resource page', async () => {
	const { resources } = workspace();
	await render(<ResourcePage resource="people" pageSize={1} />, resources);
	await settle();
	expect(scanPageContext(container).collections).toMatchObject([{ entity: 'people', count: 2, visibleIds: ['ada'] }]);
});

it('exposes an empty collection, not an invented record, when there are no rows', async () => {
	const { resources } = workspace();
	await render(<DataTable resource="projects" rows={[]} />, resources);
	expect(scanPageContext(container)).toMatchObject({
		collections: [{ entity: 'projects', count: 0, visibleIds: [] }],
		records: [],
	});
});

it('exposes dashboard recent records and count tiles as resource collections without filter values', async () => {
	const { resources } = workspace();
	await render(
		<>
			<RecentRecords resource="tasks" />
			<ResourceCountTile resource="tasks" filters={{ title: 'secret-filter-value' }} />
		</>,
		resources,
	);
	await settle();
	const snapshot = scanPageContext(container);
	expect(snapshot.views).toContainEqual(expect.objectContaining({ view: 'dashboard/recent-tasks', label: 'Recent tasks' }));
	expect(snapshot.collections.filter((collection) => collection.entity === 'tasks')).toHaveLength(2);
	expect(snapshot.collections).toContainEqual(expect.objectContaining({ entity: 'tasks', count: 1, visibleIds: ['t1'] }));
	expect(snapshot.records).toEqual([]);
	expect(container.querySelector('li[data-page-context="record"]')?.getAttribute('data-page-context-label')).toBe('Write the brief');
	expect(JSON.stringify(snapshot)).not.toContain('secret-filter-value');
});

it('exposes zero-count dashboard collections and no records when a resource is empty', async () => {
	const { resources, tasks } = workspace();
	await tasks.remove('t1');
	await render(
		<>
			<RecentRecords resource="tasks" />
			<ResourceCountTile resource="tasks" />
		</>,
		resources,
	);
	await settle();
	const snapshot = scanPageContext(container);
	expect(snapshot.collections).toEqual([
		expect.objectContaining({ entity: 'tasks', count: 0, visibleIds: [] }),
		expect.objectContaining({ entity: 'tasks', count: 0, visibleIds: [] }),
	]);
	expect(snapshot.records).toEqual([]);
	expect(container.querySelectorAll('[data-page-context="record"]')).toHaveLength(0);
});

it('exposes an edited record’s fields and actions in the sheet without leaking input values', async () => {
	const { resources } = workspace();
	await render(
		<>
			<ResourcePage resource="tasks" />
			<EntityFormSheet
				resource="tasks"
				record={{ id: 't1', title: 'Write the brief', projectId: 'p1', done: false, estimate: 2 }}
				open
				onOpenChange={() => {}}
			/>
		</>,
		resources,
	);
	await settle();

	const snapshot = scanPageContext(document.body);
	// The open modal hides the list behind it, including its collection and view pointers.
	expect(snapshot.collections).toEqual([]);
	expect(snapshot.views).toEqual([]);
	expect(snapshot.focus).toContainEqual(expect.objectContaining({
		entity: 'tasks',
		id: 't1',
		label: 'Write the brief',
		state: ['editing', 'open'],
		fields: expect.arrayContaining([
			expect.objectContaining({ field: 'title' }),
			expect.objectContaining({ field: 'projectId' }),
			expect.objectContaining({ field: 'done' }),
			expect.objectContaining({ field: 'estimate' }),
		]),
		actions: expect.arrayContaining(['save', 'cancel']),
	}));

	await type(field('Title'), 'secret-input-value');
	expect(JSON.stringify(scanPageContext(document.body))).not.toContain('secret-input-value');
	expect(document.body.querySelector('[data-page-context="record"][data-page-context-entity="tasks"]')?.getAttribute('data-page-context-label')).toBe('Write the brief');
});

it('marks a create sheet as a create view without inventing a record or leaking draft values', async () => {
	const { resources } = workspace();
	await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, resources);
	await settle();
	await type(field('Title'), 'secret-draft-value');

	const snapshot = scanPageContext(document.body);
	expect(snapshot.views).toContainEqual(expect.objectContaining({ view: 'tasks-create', label: 'New task' }));
	expect(snapshot.records).toEqual([]);
	expect(snapshot.focus).not.toContainEqual(expect.objectContaining({ entity: 'tasks' }));
	expect(document.body.querySelectorAll('[data-page-context="record"][data-page-context-entity="tasks"]')).toHaveLength(0);
	expect(JSON.stringify(snapshot)).not.toContain('secret-draft-value');
});

it('exposes selected relation picker records and the selected set as page context', async () => {
	const { resources } = workspace();
	await render(
		<>
			<RelationPicker resource="projects" value="p1" onChange={() => {}} />
			<RelationPicker resource="projects" multiple value={['p1']} onChange={() => {}} />
		</>,
		resources,
	);
	await settle();
	const snapshot = scanPageContext(container);
	expect(snapshot.collections).toContainEqual(expect.objectContaining({ entity: 'projects', count: 1, visibleIds: ['p1'] }));
	expect(snapshot.focus).toContainEqual(expect.objectContaining({ entity: 'projects', id: 'p1', label: 'Launch', state: ['selected'] }));

	await click(button('Toggle options'));
	const opened = scanPageContext(document.body);
	expect(opened.collections).toContainEqual(expect.objectContaining({ entity: 'projects', count: 1 }));
	expect([...document.body.querySelectorAll('[data-page-context="record"]')].some((element) => element.getAttribute('data-page-context-label') === 'Launch' && element.getAttribute('role') === 'option')).toBe(true);
});

it.each(['empty list', 'no search matches'])('exposes zero resource results: %s', async (scenario) => {
	const { resources, tasks } = workspace();
	if (scenario === 'empty list') await tasks.remove('t1');
	await render(<ResourcePage resource="tasks" />, resources);
	await settle();

	if (scenario === 'no search matches') {
		await type(document.querySelector<HTMLInputElement>('input[type="search"]')!, 'missing');
		await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
		await settle();
	}

	expect(text(container)).toContain(scenario === 'empty list' ? 'No tasks yet' : 'No tasks match');
	expect(scanPageContext(container)).toMatchObject({
		collections: [{ entity: 'tasks', count: 0, visibleIds: [] }],
		records: [],
	});
});

/** The control a visible label names; sheets render in a portal, so this searches the whole document. */
function field(label: string) {
	const element = [...document.querySelectorAll('label')].find((candidate) => text(candidate).replace(/\s*\*$/, '') === label);
	const control = element?.htmlFor ? document.getElementById(element.htmlFor) : null;
	if (!control) throw new Error(`No control labelled ${label}`);
	return control as HTMLInputElement;
}

function button(name: string) {
	const match = [...document.querySelectorAll('button')].find((candidate) => (candidate.getAttribute('aria-label') ?? text(candidate)) === name);
	if (!match) throw new Error(`No button named ${name}`);
	return match;
}

async function type(input: HTMLInputElement, value: string) {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
}

async function click(element: HTMLElement) {
	await act(async () => {
		element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
		element.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
		element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
		element.click();
	});
	await settle();
}

async function submit() {
	const form = document.querySelector('form')!;
	await act(async () => form.requestSubmit());
	await settle();
}

describe('Resource Kit', () => {
	it('saves uploaded projections and shows the stored image and file on the record', async () => {
		const { resources, tasks } = workspace();
		const photo = { id: 'photo-id', key: 'images/portrait.png', filename: 'portrait.png', bucket_id: 'images' };
		const documentFile = { id: 'document-id', key: 'docs/invite.pdf', filename: 'invite.pdf', bucket_id: 'docs' };
		let finishPhoto!: (value: typeof photo) => void;
		const uploadPhoto = vi.fn(() => new Promise<typeof photo>((resolve) => { finishPhoto = resolve; }));
		const uploadDocument = vi.fn().mockRejectedValueOnce(new Error('Upload refused')).mockResolvedValueOnce(documentFile);
		const configured = resources.map((resource) => resource.name === 'tasks' ? {
			...resource,
			formFields: [...resource.formFields, 'photo', 'document'],
			fields: {
				...resource.fields,
				photo: { name: 'photo', label: 'Photo', input: 'image' as const, readOnlyOnEdit: true, file: { upload: uploadPhoto, resolveUrl: async () => 'https://storage.example/portrait.png' } },
				document: { name: 'document', label: 'Document', input: 'file' as const, file: { upload: uploadDocument, resolveUrl: async () => 'https://storage.example/invite.pdf' } },
			},
		} : resource);
		await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, configured);
		await settle();
		await type(field('Title'), 'Guest badge');
		const choose = async (label: string, file: File) => {
			const input = field(label);
			expect(input.type).toBe('file');
			await act(async () => {
				Object.defineProperty(input, 'files', { configurable: true, value: [file] });
				input.dispatchEvent(new Event('change', { bubbles: true }));
			});
		};
		const portrait = new File(['image'], 'portrait.png', { type: 'image/png' });
		const invite = new File(['pdf'], 'invite.pdf', { type: 'application/pdf' });
		await choose('Photo', portrait);
		expect(field('Photo').accept).toBe('image/*');
		expect(button('Create task').disabled).toBe(true);
		await submit();
		expect(tasks.create).not.toHaveBeenCalled();
		await act(async () => finishPhoto(photo));
		await choose('Document', invite);
		expect(document.body.textContent).toContain('Upload refused');
		expect(button('Create task').disabled).toBe(true);
		await choose('Document', invite);
		await submit();
		expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({ photo, document: documentFile }));

		await act(async () => root!.unmount());
		container!.remove();
		await render(<RecordDetail resource="tasks" id="t-new-1" />, configured);
		await settle();
		expect(document.querySelector('img[alt="portrait.png"]')?.getAttribute('src')).toBe('https://storage.example/portrait.png');
		expect(document.querySelector('a[href="https://storage.example/invite.pdf"]')?.textContent).toBe('invite.pdf');

		await act(async () => root!.unmount());
		container!.remove();
		await render(<EntityFormSheet resource="tasks" record={{ id: 't-new-1', photo, document: documentFile }} open onOpenChange={() => {}} />, configured);
		await settle();
		expect(field('Photo').disabled).toBe(true);
		expect(field('Document').disabled).toBe(false);
		expect(uploadPhoto).toHaveBeenCalledTimes(1);
	});

	it('loads the smallest rendered size that fills each view, and the original when none does', async () => {
		const { resources } = workspace();
		const size = (name: string, width: number, height: number) => ({ width, height, url: `https://storage.example/${name}.webp` });
		// The storage worker crops the thumbnail square and keeps the photo's shape in the rest.
		const photo = { id: 'photo-id', key: 'originals/portrait.jpg', filename: 'portrait.jpg', width: 4032, height: 3024 };
		const photoVersions = [size('thumbnail', 160, 160), size('small', 320, 240), size('medium', 640, 480), size('large', 1280, 960)];
		const resolveUrl = vi.fn(async (file: { id: string }) => `https://storage.example/original-${file.id}.jpg`);
		const replacement = { id: 'new-id', key: 'originals/new.jpg', filename: 'new.jpg' };
		const rows = [
			{ id: 't1', title: 'Rendered', photo, photoVersions },
			{ id: 't2', title: 'Too small to render', photo: { ...photo, id: 'icon-id', filename: 'icon.png', width: 100, height: 100 }, photoVersions: [] },
			// Its rendered sizes hold only the first frame.
			{ id: 't3', title: 'Animated', photo: { ...photo, id: 'gif-id', filename: 'wave.gif', mime: 'image/gif' }, photoVersions },
		];
		const configured = resources.map((resource) => resource.name === 'tasks' ? {
			...resource,
			columns: ['title', 'photo'],
			detailFields: ['title', 'photo'],
			formFields: ['title', 'photo'],
			fields: {
				...resource.fields,
				photo: { name: 'photo', label: 'Photo', input: 'image' as const, file: { versionsField: 'photoVersions', upload: async () => replacement, resolveUrl } },
			},
			source: createMemorySource(rows),
		} : resource);
		const shown = () => [...document.querySelectorAll('img')].map((image) => image.getAttribute('src'));
		const show = async (view: React.ReactElement) => {
			await act(async () => root?.unmount());
			container?.remove();
			await render(view, configured);
			await settle();
		};

		await show(<ResourcePage resource="tasks" />);
		expect(shown()).toEqual(['https://storage.example/small.webp', 'https://storage.example/original-icon-id.jpg', 'https://storage.example/original-gif-id.jpg']);
		expect(resolveUrl.mock.calls.map(([file]) => file.id)).toEqual(['icon-id', 'gif-id']);

		await show(<RecordDetail resource="tasks" id="t1" />);
		expect(shown()).toEqual(['https://storage.example/medium.webp']);
		vi.stubGlobal('devicePixelRatio', 2);
		await show(<RecordDetail resource="tasks" id="t1" />);
		expect(shown()).toEqual(['https://storage.example/large.webp']);
		await act(async () => document.querySelector('img')!.dispatchEvent(new Event('error')));
		await settle();
		expect(shown()).toEqual(['https://storage.example/original-photo-id.jpg']);

		await show(<EntityFormSheet resource="tasks" record={rows[0]!} open onOpenChange={() => {}} />);
		expect(shown()).toEqual(['https://storage.example/thumbnail.webp']);
		const input = field('Photo');
		await act(async () => {
			Object.defineProperty(input, 'files', { configurable: true, value: [new File(['image'], 'new.jpg', { type: 'image/jpeg' })] });
			input.dispatchEvent(new Event('change', { bubbles: true }));
		});
		await settle();
		expect(shown()).toEqual(['https://storage.example/original-new-id.jpg']);
	});

	it('shows an upload’s progress and cancels it, keeping the stored file', async () => {
		const { resources } = workspace();
		const stored = { id: 'old-id', key: 'docs/old.pdf', filename: 'old.pdf' };
		let context!: { signal: AbortSignal; onProgress(fraction: number): void };
		const upload = vi.fn((_file: File, received: typeof context) => {
			context = received;
			return new Promise<never>(() => {});
		});
		const configured = resources.map((resource) => resource.name === 'tasks' ? {
			...resource,
			formFields: [...resource.formFields, 'document'],
			fields: { ...resource.fields, document: { name: 'document', label: 'Document', input: 'file' as const, file: { upload, resolveUrl: async () => null } } },
		} : resource);
		await render(<EntityFormSheet resource="tasks" record={{ id: 't1', title: 'Write the brief', projectId: 'p1', document: stored }} open onOpenChange={() => {}} />, configured);
		await settle();
		const input = field('Document');
		await act(async () => {
			Object.defineProperty(input, 'files', { configurable: true, value: [new File(['pdf'], 'new.pdf', { type: 'application/pdf' })] });
			input.dispatchEvent(new Event('change', { bubbles: true }));
		});
		await act(async () => context.onProgress(0.4));
		expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40');
		expect(button('Save changes').disabled).toBe(true);

		await click(button('Cancel upload'));
		expect(context.signal.aborted).toBe(true);
		expect(document.querySelector('[role="progressbar"]')).toBeNull();
		expect(document.querySelector('[role="alert"]')).toBeNull();
		expect(text(document.body)).toContain('old.pdf');
		expect(button('Save changes').disabled).toBe(false);
	});

	it('removes a stored file from a field that has no upload', async () => {
		const { resources, tasks } = workspace();
		const configured = resources.map((resource) => resource.name === 'tasks' ? {
			...resource,
			formFields: [...resource.formFields, 'document'],
			fields: { ...resource.fields, document: { name: 'document', label: 'Document', input: 'file' as const } },
		} : resource);
		const stored = { id: 'old-id', key: 'docs/old.pdf', filename: 'old.pdf' };
		await render(<EntityFormSheet resource="tasks" record={{ id: 't1', title: 'Write the brief', projectId: 'p1', document: stored }} open onOpenChange={() => {}} />, configured);
		await settle();
		expect([...document.querySelectorAll('button')].some((candidate) => candidate.getAttribute('aria-label') === 'Replace old.pdf')).toBe(false);

		await click(button('Remove old.pdf'));
		await submit();
		expect(tasks.update).toHaveBeenCalledWith('t1', expect.objectContaining({ document: null }));
	});

	it('leads each list row with the record’s title and link when the columns leave the title out', async () => {
		const { resources } = workspace();
		const untitled = resources.map((resource) => resource.name === 'tasks' ? { ...resource, columns: ['projectId', 'estimate'] } : resource);
		await render(<ResourcePage resource="tasks" />, untitled);
		await settle();

		expect([...document.querySelectorAll('thead th')].map((header) => text(header))).toEqual(['Title', 'Project', 'Estimate', 'Actions']);
		const first = document.querySelector('tbody tr td');
		expect(text(first?.querySelector('a'))).toBe('Write the brief');
		expect(first?.querySelector('a')?.getAttribute('href')).toContain('t1');
	});

	it('shows only supported writes on lists, details, and related lists', async () => {
		const { resources } = workspace();
		const limited = resources.map((resource) => {
			if (resource.name === 'tasks') return { ...resource, operations: { create: true, update: false, delete: false } };
			if (resource.name === 'projects') return { ...resource, operations: { create: false, update: true, delete: false } };
			if (resource.name === 'notes') return { ...resource, operations: { create: false, update: false, delete: false } };
			return resource;
		});
		await render(
			<>
				<ResourcePage resource="tasks" />
				<RecordDetail resource="projects" id="p1" />
				<ResourcePage resource="notes" filters={{ taskId: 'missing' }} />
			</>,
			limited,
		);
		await settle();

		const hasButton = (name: string) => [...document.querySelectorAll('button')].some((element) => (element.getAttribute('aria-label') ?? text(element)) === name);
		expect([...document.querySelectorAll('button[aria-label="New task"]')]).toHaveLength(2);
		expect(hasButton('Edit Launch')).toBe(true);
		expect(hasButton('Delete Launch')).toBe(false);
		expect(text(document.body)).toContain('No notes yet');
		expect(hasButton('New note')).toBe(false);

		const rowActions = [...document.querySelectorAll<HTMLButtonElement>('button[aria-label="Actions for Write the brief"]')];
		expect(rowActions).toHaveLength(2);
		for (const actions of rowActions) {
			await click(actions);
			expect([...document.querySelectorAll('[role="menuitem"]')].map(text)).toEqual(['Open']);
			await act(async () => {
				document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
			});
			await settle();
		}
	});

	it('prefills local dates only when creating and preserves explicit starting values', async () => {
		const localNow = new Date(2026, 10, 6, 0, 5);
		vi.setSystemTime(localNow);
		try {
			const { resources, tasks } = workspace();
			const dated = resources.map((resource) => resource.name === 'tasks' ? {
				...resource,
				formFields: [...resource.formFields, 'happenedAt', 'dueOn', 'scheduledFor'],
				fields: {
					...resource.fields,
					happenedAt: { name: 'happenedAt', label: 'Happened at', input: 'datetime' as const, required: true, createDefault: 'now' as const },
					dueOn: { name: 'dueOn', label: 'Due', input: 'date' as const, required: true, createDefault: 'now' as const },
					scheduledFor: { name: 'scheduledFor', label: 'Scheduled for', input: 'date' as const, required: true, createDefault: 'now' as const },
				},
			} : resource);
			await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1', scheduledFor: '2026-12-01' }} />, dated);
			await settle();

			expect(field('Happened at').value).toBe('2026-11-06T00:05');
			expect(field('Due').value).toBe('2026-11-06');
			expect(field('Scheduled for').value).toBe('2026-12-01');
			await type(field('Title'), 'Kickoff');
			await submit();
			expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({
				happenedAt: localNow.toISOString(),
				dueOn: '2026-11-06',
				scheduledFor: '2026-12-01',
			}));

			await act(async () => root!.unmount());
			container!.remove();
			const existing = await tasks.get('t1');
			await render(<EntityFormSheet resource="tasks" record={existing} open onOpenChange={() => {}} />, dated);
			await settle();
			expect(field('Happened at').value).toBe('');
			expect(field('Due').value).toBe('');
		} finally {
			vi.useRealTimers();
		}
	});

	it('starts a create form on each value default, and leaves edit forms on the stored values', async () => {
		const { resources, tasks } = workspace();
		const defaulted = resources.map((resource) => resource.name === 'tasks' ? {
			...resource,
			formFields: [...resource.formFields, 'priority'],
			fields: {
				...resource.fields,
				estimate: { ...resource.fields.estimate, createDefault: { value: 3 } },
				priority: {
					name: 'priority',
					label: 'Priority',
					input: 'select' as const,
					options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }],
					createDefault: { value: 'medium' },
				},
			},
		} : resource);
		await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, defaulted);
		await settle();

		expect(field('Estimate').value).toBe('3');
		expect(text(field('Priority'))).toContain('Medium');
		await type(field('Title'), 'Kickoff');
		await submit();
		expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({ estimate: 3, priority: 'medium' }));

		await act(async () => root!.unmount());
		container!.remove();
		const existing = await tasks.get('t1');
		await render(<EntityFormSheet resource="tasks" record={existing} open onOpenChange={() => {}} />, defaulted);
		await settle();
		expect(field('Estimate').value).toBe(String(existing?.estimate ?? ''));
		expect(text(field('Priority'))).not.toContain('Medium');
	});

	it('creates a related record from a detail view with the parent filled in, mapped values, and a refreshed list', async () => {
		const { resources, tasks } = workspace();
		await render(<RecordDetail resource="projects" id="p1" />, resources);
		await settle();

		const related = () => [...document.querySelectorAll('section')].find((section) => section.querySelector('h2')?.textContent?.startsWith('Tasks'));
		expect(text(related())).toContain('Write the brief');
		expect(text(related())).not.toContain('Project'); // the parent column is left out of its own related list

		await click(button('New task'));
		await type(field('Title'), '  Book the venue  ');
		await type(field('Estimate'), '2.5');
		await submit();

		// A fraction in a whole-number field stops the save and says why.
		expect(tasks.create).not.toHaveBeenCalled();
		expect(field('Estimate').getAttribute('aria-invalid')).toBe('true');
		expect(text(document.body)).toContain('Enter a whole number.');

		await type(field('Estimate'), '1,200');
		await submit();

		expect(tasks.create).toHaveBeenCalledTimes(1);
		expect(tasks.create).toHaveBeenCalledWith({ title: 'Book the venue', projectId: 'p1', done: false, estimate: 1200 });
		// The related list refetched after the write, so the new task shows without a reload.
		expect(text(related())).toContain('Book the venue');
		expect(text(related())).toMatch(/Tasks\s*2/);
	});

	it('deletes a record from its detail view and returns to the list', async () => {
		const { resources, projects } = workspace();
		const navigate = vi.spyOn(router, 'navigate');
		await render(<RecordDetail resource="projects" id="p1" />, resources);
		await settle();

		await click(button('Delete Launch'));
		expect(text(document.querySelector('[role="alertdialog"]'))).toContain('Launch will be permanently deleted');
		await click(button('Delete project'));

		expect(projects.remove).toHaveBeenCalledWith('p1');
		expect(await projects.get('p1')).toBeNull();
		expect(navigate).toHaveBeenCalledWith('/projects');
	});

	it('requires a title before anything is written', async () => {
		const { resources, tasks } = workspace();
		await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, resources);
		await settle();

		await submit();

		expect(tasks.create).not.toHaveBeenCalled();
		expect(field('Title').getAttribute('aria-invalid')).toBe('true');
		expect(document.activeElement).toBe(field('Title'));
	});

	it('edits only the fields that changed and re-links a many-to-many set only when its members change', async () => {
		const { resources, projects } = workspace();
		const project = (await projects.get('p1')) as Record<string, unknown>;
		const onOpenChange = vi.fn();
		await render(<EntityFormSheet resource="projects" record={project} open onOpenChange={onOpenChange} />, resources);
		await settle();

		// The saved members load before the form starts.
		expect([...document.querySelectorAll('[data-slot="combobox-chip"]')].map(text)).toEqual(['Ada', 'Lin']);

		await type(field('Name'), 'Launch v2');
		await submit();

		expect(projects.update).toHaveBeenCalledWith('p1', { name: 'Launch v2' });
		expect(projects.link).not.toHaveBeenCalled();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);

		await act(async () => root!.unmount());
		const updated = (await projects.get('p1')) as Record<string, unknown>;
		root = createRoot(container!);
		await act(async () =>
			root!.render(
				<ResourceKitProvider router={router} resources={resources} queryClient={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
					<EntityFormSheet resource="projects" record={updated} open onOpenChange={() => {}} />
				</ResourceKitProvider>,
			),
		);
		await settle();
		projects.update.mockClear();

		const lin = [...document.querySelectorAll('[data-slot="combobox-chip"]')].find((chip) => text(chip) === 'Lin');
		await click(lin!.querySelector<HTMLElement>('[data-slot="combobox-chip-remove"]')!);
		await submit();

		expect(projects.update).not.toHaveBeenCalled();
		expect(projects.link).toHaveBeenCalledWith('p1', 'members', ['ada']);
		expect(await projects.linked!('p1', 'members')).toEqual(['ada']);
	});

	it('says why a list failed instead of showing an empty table', async () => {
		const { resources, tasks } = workspace();
		const list = tasks.list.getMockImplementation()!;
		tasks.list.mockImplementation((query) => (query.search ? Promise.reject(new Error('Field "nmae" is not defined by type "TaskFilter".')) : list(query)));
		// Hosts usually retry failed reads; the failure must show on the first one, not after the retries.
		await render(<ResourcePage resource="tasks" />, resources, 3);
		await settle();
		expect(text(document.querySelector('tbody'))).toContain('Write the brief');

		const search = document.querySelector<HTMLInputElement>('input[type="search"]')!;
		await type(search, 'brief');
		await act(async () => new Promise((resolve) => setTimeout(resolve, 300)));
		await settle();

		expect(text(document.body)).toContain('Couldn’t load tasks');
		expect(text(document.body)).toContain('Field "nmae" is not defined by type "TaskFilter".');
		expect(text(document.body)).not.toContain('Write the brief');
		expect(scanPageContext(container)).toMatchObject({ views: [{ view: 'tasks-list' }], collections: [], records: [] });
	});

	it('names a record titled by a relation after the related records, not its id', async () => {
		const { resources } = workspace();
		await render(<ResourcePage resource="assignments" />, resources);
		await settle();

		const link = [...document.querySelectorAll('tbody a')].find((anchor) => anchor.getAttribute('href') === '/assignments/4c1e9a20-0b7d-4a5e-9c6f-2d8e1f3a7b90');
		expect(text(link)).toBe('Write the brief · Ada');
		expect(document.querySelector('[aria-label="Actions for Write the brief · Ada"]')).not.toBeNull();
		expect(text(document.body)).not.toContain('4c1e9a20');

		// With no second relation, the next short column tells records apart.
		await act(async () => root!.unmount());
		await render(<ResourcePage resource="notes" />, resources);
		await settle();
		expect(text(document.querySelector('a[href="/notes/9b2f6c1d-3e4a-4b5c-8d7e-1f2a3b4c5d6e"]'))).toBe('Write the brief · Blocker');
	});

	it('never unlinks a many-to-many set it could not read', async () => {
		const { resources, projects } = workspace();
		projects.linked.mockImplementation(() => Promise.reject(new Error('permission denied for table project_members')));
		const project = (await projects.get('p1')) as Record<string, unknown>;
		await render(<EntityFormSheet resource="projects" record={project} open onOpenChange={() => {}} />, resources);
		await settle();

		expect(text(document.body)).toContain('Couldn’t load the linked members');
		expect(field('Members').disabled).toBe(true);

		await type(field('Name'), 'Launch v2');
		await submit();

		expect(projects.update).toHaveBeenCalledWith('p1', { name: 'Launch v2' });
		expect(projects.link).not.toHaveBeenCalled();
	});

	it('reopens a create whose links failed as an edit, so saving again never creates a second record', async () => {
		const { resources, projects } = workspace();
		projects.link.mockRejectedValueOnce(new Error('connection reset'));
		await render(<EntityFormSheet resource="projects" open onOpenChange={() => {}} defaultValues={{ members: ['ada'] }} />, resources);
		await settle();

		await type(field('Name'), 'Q4 plan');
		await submit();

		expect(projects.create).toHaveBeenCalledTimes(1);
		const created = (await projects.create.mock.results[0]!.value) as { id: string };
		expect(text(document.body)).toContain('Edit project');
		expect(text(document.body)).toContain('The project was saved, but its members were not.');

		await submit();

		expect(projects.create).toHaveBeenCalledTimes(1);
		expect(projects.update).not.toHaveBeenCalled();
		expect(projects.link).toHaveBeenLastCalledWith(created.id, 'members', ['ada']);
	});

	it('keeps a default the form does not show, such as the parent of a related list', async () => {
		const { resources, tasks } = workspace();
		const withoutParent = resources.map((resource) => (resource.name === 'tasks' ? { ...resource, formFields: ['title', 'done', 'estimate'] } : resource));
		await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, withoutParent);
		await settle();

		await type(field('Title'), 'Book the venue');
		await submit();

		expect(tasks.create).toHaveBeenCalledWith({ title: 'Book the venue', done: false, projectId: 'p1' });
	});

	it('puts a source’s field messages under their inputs and leads with a plain sentence, not server internals', async () => {
		const { resources, tasks } = workspace();
		tasks.create
			.mockRejectedValueOnce(Object.assign(new Error('duplicate key value violates unique constraint "tasks_title_key"'), { fields: { title: 'A task with this title already exists.' } }))
			.mockRejectedValueOnce(new Error('ERROR: deadlock detected (SQLSTATE 40P01)'));
		await render(<EntityFormSheet resource="tasks" open onOpenChange={() => {}} defaultValues={{ projectId: 'p1' }} />, resources);
		await settle();

		await type(field('Title'), 'Write the brief');
		await submit();

		expect(field('Title').getAttribute('aria-invalid')).toBe('true');
		expect(text(document.body)).toContain('A task with this title already exists.');
		expect(text(document.body)).toContain('Check the highlighted fields.');
		expect(text(document.body)).not.toContain('duplicate key');

		await submit();

		const alert = document.querySelector('form [role="alert"]')!;
		expect(text(alert.querySelector('span'))).toBe('The task could not be saved. Try again.');
		expect(alert.querySelector('details')?.open).toBe(false);
	});
});
