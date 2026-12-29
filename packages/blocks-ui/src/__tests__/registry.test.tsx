import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { composeRegistry, DocumentRenderer, missingTypes } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { WIDGET_NODE_TYPES, walkNodes } from 'blocks-schema';
import { schemaToDocument } from 'json-schema-to-blocks';
import { describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

function doc(page: UINode): UIDocument {
	return { formatVersion: '1.0', type: 'UISchema', id: 'doc-1', page };
}

function form(...children: UINode[]): UIDocument {
	return doc({
		type: 'Page',
		key: 'page',
		props: { title: 'New post' },
		children: [{ type: 'Form', key: 'form', props: {}, children }],
	});
}

function field(type: string, props: Record<string, unknown>): UINode {
	return { type, key: String(props.name ?? 'field'), props, children: [] };
}

describe('defaultBlockRegistry', () => {
	it('covers every widget and container type a generated document can use', () => {
		const document = schemaToDocument({
			$id: 'post',
			type: 'object',
			required: ['title'],
			properties: {
				title: { type: 'string', maxLength: 120 },
				body: { type: 'string' },
				status: { type: 'string', enum: ['draft', 'review', 'live', 'archived'] },
				visibility: { type: 'string', enum: ['public', 'private'] },
				published_at: { type: 'string', format: 'date-time' },
				reading_time: { type: 'integer' },
				featured: { type: 'boolean' },
				attachment: { type: 'string', format: 'data-url' },
				metadata: { type: 'object' },
			},
		});

		const used = [...walkNodes(document.page)].map((node) => node.type);
		expect(missingTypes(defaultBlockRegistry, used)).toEqual([]);
	});

	it('reads and writes the renderer form state rather than owning it', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={form(field('Input', { name: 'title', label: 'Title' }))}
				registry={defaultBlockRegistry}
				initialValues={{ title: 'Draft' }}
				onChange={onChange}
			/>,
		);

		const input = screen.getByLabelText(/Title/) as HTMLInputElement;
		expect(input.value).toBe('Draft');

		fireEvent.change(input, { target: { value: 'Published' } });

		expect(onChange).toHaveBeenCalledWith({ title: 'Published' });
	});

	it('submits through the renderer, which validates the document constraints first', () => {
		const onSubmit = vi.fn();
		render(
			<DocumentRenderer
				document={form(field('Input', { name: 'title', label: 'Title', required: true }))}
				registry={defaultBlockRegistry}
				onSubmit={onSubmit}
			/>,
		);

		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
		expect(onSubmit).not.toHaveBeenCalled();
		expect(screen.getByText(/required/i)).toBeDefined();
	});

	it('renders a hidden field as nothing while keeping it in the document', () => {
		render(
			<DocumentRenderer
				document={form(field('Input', { name: 'tenant', label: 'Tenant', hidden: true }))}
				registry={defaultBlockRegistry}
			/>,
		);

		expect(screen.queryByLabelText(/Tenant/)).toBeNull();
	});

	it('marks every widget disabled in edit mode, where the document is the subject', () => {
		render(
			<DocumentRenderer
				document={form(field('Input', { name: 'title', label: 'Title' }))}
				registry={defaultBlockRegistry}
				mode="edit"
			/>,
		);

		expect((screen.getByLabelText(/Title/) as HTMLInputElement).disabled).toBe(true);
	});

	it('lets a host override one type without forking the set', () => {
		const registry = composeRegistry(defaultBlockRegistry, {
			Input: ({ props }) => <input data-custom="yes" name={String(props.name)} />,
		});

		render(<DocumentRenderer document={form(field('Input', { name: 'title' }))} registry={registry} />);

		expect(document.querySelector('[data-custom="yes"]')).not.toBeNull();
	});

	it('keeps the stored zone when a minute-precision datetime edit is written back', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={form(field('DateTimePicker', { name: 'published_at', label: 'Published at' }))}
				registry={defaultBlockRegistry}
				initialValues={{ published_at: '2026-08-22T10:30:00+02:00' }}
				onChange={onChange}
			/>,
		);

		const input = screen.getByLabelText(/Published at/) as HTMLInputElement;
		expect(input.value).toBe('2026-08-22T10:30');

		fireEvent.change(input, { target: { value: '2026-08-22T11:45' } });
		expect(onChange).toHaveBeenCalledWith({ published_at: '2026-08-22T11:45:00+02:00' });
	});

	it('stores an absent number as null rather than NaN', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={form(field('NumberInput', { name: 'reading_time', label: 'Reading time' }))}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		const input = screen.getByLabelText(/Reading time/) as HTMLInputElement;

		fireEvent.change(input, { target: { value: '12' } });
		expect(onChange).toHaveBeenLastCalledWith({ reading_time: 12 });

		// A browser reports an unparseable number as an empty value.
		fireEvent.change(input, { target: { value: '1e' } });
		expect(onChange).toHaveBeenLastCalledWith({ reading_time: null });
	});

	it('renders a file input with accept/multiple for FileUpload blocks', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={form(
					field('FileUpload', { name: 'photo', label: 'Photo', accept: 'image/*' }),
					field('FileUpload', { name: 'gallery', label: 'Gallery', accept: 'image/*', multiple: true }),
				)}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		const photo = screen.getByLabelText(/Photo/) as HTMLInputElement;
		expect(photo.type).toBe('file');
		expect(photo.accept).toBe('image/*');
		expect(photo.multiple).toBe(false);

		const singleFile = new File(['abc'], 'guest.jpg', { type: 'image/jpeg' });
		fireEvent.change(photo, { target: { files: [singleFile] } });
		expect(onChange).toHaveBeenLastCalledWith({ photo: 'guest.jpg' });

		const gallery = screen.getByLabelText(/Gallery/) as HTMLInputElement;
		expect(gallery.type).toBe('file');
		expect(gallery.multiple).toBe(true);

		const secondFile = new File(['def'], 'party.png', { type: 'image/png' });
		fireEvent.change(gallery, { target: { files: [singleFile, secondFile] } });
		expect(onChange).toHaveBeenLastCalledWith({ photo: 'guest.jpg', gallery: ['guest.jpg', 'party.png'] });
	});

	it('renders a Row as flex-wrap with rem-token field widths and skips hidden children', () => {
		const onChange = vi.fn();
		const { container } = render(
			<DocumentRenderer
				document={form({
					type: 'Row',
					key: 'row-0',
					props: { gap: 'tight', align: 'center' },
					children: [
						field('Input', { name: 'status', label: 'Status', width: 'medium' }),
						field('Input', { name: 'review_status', label: 'Review status', width: 'medium' }),
						field('Input', { name: 'priority', label: 'Priority', width: 'small' }),
						field('DatePicker', { name: 'due_on', label: 'Due on', width: 'small' }),
						field('Textarea', { name: 'notes', label: 'Notes', width: 'full' }),
						field('Input', { name: 'secret', label: 'Secret', width: 'small', hidden: true }),
					],
				})}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		const row = container.querySelector('[data-slot="block-row"]') as HTMLElement;
		expect(row).not.toBeNull();
		expect(row.style.display).toBe('flex');
		expect(row.style.flexWrap).toBe('wrap');
		expect(row.style.gap).toBe('0.5rem');
		expect(row.style.alignItems).toBe('center');

		const items = Array.from(row.querySelectorAll<HTMLElement>('[data-slot="block-row-item"]'));
		expect(items).toHaveLength(5);
		expect(items.map((item) => item.style.flex)).toEqual([
			'1 1 15rem',
			'1 1 15rem',
			'1 1 10rem',
			'1 1 10rem',
			'1 1 100%',
		]);
		expect(screen.queryByLabelText(/Secret/)).toBeNull();

		fireEvent.change(screen.getByLabelText(/Priority/), { target: { value: 'High' } });
		expect(onChange).toHaveBeenCalledWith({ priority: 'High' });
	});

	it('renders all 8 spatial widget node types and writes structured values to form state', () => {
		const onChange = vi.fn();
		const spatialDoc = form(
			field('FloorPlanField', { name: 'floor_plan', label: 'Floor plan' }),
			field('RouteField', { name: 'route', label: 'Route' }),
			field('Rotation3DField', { name: 'rotation', label: '3D rotation' }),
			field('LightDirectionField', { name: 'light', label: 'Light direction' }),
			field('AnchorPointField', { name: 'anchor', label: 'Anchor point' }),
			field('Dimensions3DField', { name: 'dimensions', label: 'Dimensions' }),
			field('CameraAngleField', { name: 'camera', label: 'Camera angle' }),
			field('ElevationProfileField', { name: 'elevation', label: 'Elevation' }),
		);

		const used = [...walkNodes(spatialDoc.page)].map((node) => node.type);
		expect(missingTypes(defaultBlockRegistry, used)).toEqual([]);

		render(
			<DocumentRenderer
				document={spatialDoc}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		fireEvent.click(screen.getByRole('radio', { name: 'Center' }));
		expect(onChange).toHaveBeenLastCalledWith({ anchor: 'center' });

		fireEvent.click(screen.getByRole('button', { name: /Kitchen/i }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				anchor: 'center',
				floor_plan: expect.objectContaining({ zoneId: 'kitchen' }),
			}),
		);
	});

	it('renders composable auth and security widgets and blocks through DocumentRenderer', async () => {
		const onChange = vi.fn();
		const onAction = vi.fn();
		const authDoc = doc({
			type: 'Page',
			key: 'security-page',
			props: { title: 'Security' },
			children: [
				{
					type: 'Form',
					key: 'security-form',
					props: {},
					children: [
						field('AccessControlField', { name: 'access', label: 'Form access' }),
						field('TurnstileField', { name: 'captcha', label: 'Human verification', siteKey: '0x4AAAAAA' }),
						field('OtpInput', { name: 'otp', label: 'Email code', channel: 'email', destination: 'dan@constructive.io' }),
						field('ApiKeyField', { name: 'apiKey', label: 'API key', scopes: ['read:records', 'write:records'] }),
					],
				},
				{
					type: 'MagicLinkCard',
					key: 'magic',
					props: { title: 'Magic link sign-in', defaultEmail: 'dan@constructive.io' },
					actions: { send: { type: 'handler', handler: 'sendMagicLink' } },
					children: [],
				},
				{
					type: 'AuthGate',
					key: 'gate',
					props: { authenticated: false, loginPath: '/login', nextPath: '/forms/intake' },
					children: [{ type: 'Markdown', key: 'secret', props: { content: 'Hidden content' }, children: [] }],
				},
				{
					type: 'TotpSetupCard',
					key: 'totp',
					props: { issuer: 'Constructive', accountName: 'dan@constructive.io', secret: 'JBSWY3DPEHPK3PXP' },
					children: [],
				},
			],
		});

		render(
			<DocumentRenderer
				document={authDoc}
				registry={defaultBlockRegistry}
				initialValues={{ apiKey: 'sk_live_1234567890abcdef9999' }}
				onChange={onChange}
				onAction={onAction}
			/>,
		);

		// AuthGate hides children and links to /login?next=%2Fforms%2Fintake
		expect(screen.queryByText('Hidden content')).toBeNull();
		const loginLink = screen.getByRole('link', { name: /Open full sign-in page/i }) as HTMLAnchorElement;
		expect(loginLink.getAttribute('href')).toBe('/login?next=%2Fforms%2Fintake');

		// AccessControlField seeds its default into form state and updates when toggled
		await waitFor(() => {
			expect(onChange).toHaveBeenCalledWith(
				expect.objectContaining({
					access: expect.objectContaining({ audience: 'authenticated' }),
				}),
			);
		});
		fireEvent.click(screen.getByRole('radio', { name: /Anyone \(anonymous\)/i }));
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({
				access: expect.objectContaining({ audience: 'anonymous' }),
			}),
		);

		// ApiKeyField masks by default and reveals on toggle
		const keyInput = screen.getByLabelText(/^API key$/i) as HTMLInputElement;
		expect(keyInput.value).toContain('••••••••••••');
		fireEvent.click(screen.getByRole('button', { name: /Reveal API key/i }));
		expect(keyInput.value).toBe('sk_live_1234567890abcdef9999');

		// MagicLinkCard forwards entered email in action params without faking sent state before host confirms
		fireEvent.click(screen.getByRole('button', { name: /Send magic link/i }));
		expect(onAction).toHaveBeenCalledWith(
			{ type: 'handler', handler: 'sendMagicLink', params: { email: 'dan@constructive.io' } },
			'send',
		);
		expect(screen.queryByText(/Check your inbox/i)).toBeNull();
	});

	it('registers a default renderer for every widget node type in blocks-schema', () => {
		expect(missingTypes(defaultBlockRegistry, [...WIDGET_NODE_TYPES])).toEqual([]);
	});

	it('handles unified form field controls and field states through the renderer', () => {
		const onChange = vi.fn();
		render(
			<DocumentRenderer
				document={form(
					field('Input', { name: 'password', label: 'Password', inputType: 'password' }),
					field('QuantityInput', { name: 'quantity', label: 'Quantity' }),
					field('RatingInput', { name: 'rating', label: 'Rating' }),
					field('SegmentedControl', {
						name: 'view',
						label: 'View',
						options: [
							{ value: 'list', label: 'List', icon: 'list' },
							{ value: 'grid', label: 'Grid', icon: 'grid' },
							{ value: 'board', label: 'Board', icon: 'board' },
						],
					}),
					field('CheckboxGroup', {
						name: 'channels',
						label: 'Channels',
						options: ['Email', 'Slack', 'Webhook'],
					}),
					field('TagInput', {
						name: 'tags',
						label: 'Tags',
						options: [
							{ value: 'Frontend', label: 'Frontend', tone: 'violet' },
							{ value: 'Urgent', label: 'Urgent', tone: 'danger' },
						],
					}),
					field('Input', {
						name: 'required_email',
						label: 'Required field',
						required: true,
						error: 'Enter a valid email address',
					}),
					field('Input', {
						name: 'record_id',
						label: 'Read only',
						readOnly: true,
					}),
				)}
				registry={defaultBlockRegistry}
				initialValues={{
					password: 'secret',
					quantity: 24,
					rating: 3,
					view: 'list',
					channels: ['Email'],
					tags: ['Frontend', 'Urgent'],
					required_email: 'invalid-email',
					record_id: 'usr_9x8k2m4p',
				}}
				onChange={onChange}
			/>,
		);

		// Password show/hide toggle
		const pwd = screen.getByLabelText(/Password/) as HTMLInputElement;
		expect(pwd.type).toBe('password');
		fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
		expect(pwd.type).toBe('text');

		// Quantity stepper
		fireEvent.click(screen.getByRole('button', { name: 'Increase quantity' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ quantity: 25 }));

		// Star rating
		fireEvent.click(screen.getByRole('radio', { name: '5 of 5 stars' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ rating: 5 }));

		// Segmented control
		fireEvent.click(screen.getByRole('radio', { name: 'Board' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'board' }));

		// Tag removal
		fireEvent.click(screen.getByRole('button', { name: 'Remove Urgent' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tags: ['Frontend'] }));

		// Explicit error and readOnly states
		expect(screen.getByText('Enter a valid email address')).toBeDefined();
		expect((screen.getByLabelText(/Read only/) as HTMLInputElement).readOnly).toBe(true);
	});

	it('renders all logic and scheduling widget types and writes updates to renderer form state', () => {
		const onChange = vi.fn();
		const document = form(
			field('WeeklySchedule', { name: 'schedule', label: 'Weekly schedule' }),
			field('TimeZoneOverlap', { name: 'zones', label: 'Time zones' }),
			field('AvailabilitySlots', { name: 'slots', label: 'Availability' }),
			field('DurationPicker', { name: 'duration', label: 'Duration' }),
			field('ConditionBuilder', { name: 'conditions', label: 'Condition builder' }),
			field('FormulaField', { name: 'formula', label: 'Formula' }),
			field('FieldMapping', { name: 'mapping', label: 'Field mapping' }),
			field('PermissionsMatrix', { name: 'permissions', label: 'Permissions' }),
			field('KeyValuePairs', { name: 'pairs', label: 'Key-value pairs' }),
			field('RecordTree', { name: 'tree', label: 'Record tree' }),
			field('RangeSlider', { name: 'range', label: 'Range slider' }),
			field('SignaturePad', { name: 'signature', label: 'Signature' }),
			field('SlugField', { name: 'slug', label: 'Slug' }),
		);

		const used = [...walkNodes(document.page)].map((n) => n.type);
		expect(missingTypes(defaultBlockRegistry, used)).toEqual([]);

		render(<DocumentRenderer document={document} registry={defaultBlockRegistry} onChange={onChange} />);

		// Toggle Tuesday in WeeklySchedule (starts empty when no defaultValue is set)
		fireEvent.click(screen.getByRole('button', { name: 'Tuesday' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				schedule: expect.objectContaining({ days: ['tue'] }),
			}),
		);

		// Add two rules in ConditionBuilder, then toggle combinator AND -> OR
		fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
		fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
		fireEvent.click(screen.getByRole('button', { name: /Combinator AND/i }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				conditions: expect.objectContaining({ combinator: 'OR' }),
			}),
		);

		// Edit slug and verify word separators are preserved while typing and trimmed on blur
		const slugInput = screen.getByLabelText('URL slug');
		fireEvent.change(slugInput, { target: { value: 'hello-' } });
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ slug: 'hello-' }));
		fireEvent.change(slugInput, { target: { value: 'Q1/Q2 Budget!' } });
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ slug: 'q1-q2-budget-' }));
		fireEvent.blur(slugInput);
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ slug: 'q1-q2-budget' }));

		// Switch SignaturePad to Type mode and verify structured JSONB output
		fireEvent.click(screen.getByRole('tab', { name: 'Type' }));
		fireEvent.change(screen.getByLabelText('Typed signature'), { target: { value: 'Jane Doe' } });
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				signature: expect.objectContaining({
					mode: 'type',
					text: 'Jane Doe',
					fontStyle: 'classic',
				}),
			}),
		);
	});

	it('renders MarkdownEditor with full and compact zero-dep presets and formats Markdown blocks', () => {
		const onChange = vi.fn();
		const mdDoc = doc({
			type: 'Page',
			key: 'md-page',
			props: { title: 'Docs' },
			children: [
				{
					type: 'Markdown',
					key: 'intro',
					props: { content: '## Overview\n\nUse **bold** and `code`.' },
					children: [],
				},
				{
					type: 'Form',
					key: 'md-form',
					props: {},
					children: [
						field('MarkdownEditor', { name: 'label_md', label: 'Inline label', variant: 'compact' }),
						field('MarkdownEditor', { name: 'body_md', label: 'Body markdown' }),
					],
				},
			],
		});

		const { container } = render(
			<DocumentRenderer
				document={mdDoc}
				registry={defaultBlockRegistry}
				initialValues={{ label_md: 'Event date', body_md: 'Initial body' }}
				onChange={onChange}
			/>,
		);

		// Markdown display block renders formatted HTML rather than raw markdown tokens
		expect(container.querySelector('[data-slot="markdown"] h2')?.textContent).toBe('Overview');
		expect(container.querySelector('[data-slot="markdown"] strong')?.textContent).toBe('bold');
		expect(container.querySelector('[data-slot="markdown"] code')?.textContent).toBe('code');

		// Both compact and full MarkdownEditor variants render with the zero-dep editor
		const editors = container.querySelectorAll('[data-slot="markdown-editor"]');
		expect(editors).toHaveLength(2);
		expect(editors[0]?.getAttribute('data-variant')).toBe('compact');
		expect(editors[1]?.getAttribute('data-variant')).toBe('full');

		const compactInput = screen.getByLabelText(/Inline label/) as HTMLTextAreaElement;
		fireEvent.change(compactInput, { target: { value: '**Event date**' } });
		expect(onChange).toHaveBeenLastCalledWith({ label_md: '**Event date**', body_md: 'Initial body' });
	});

	it('supports searching, selecting, and creating across relational, polymorphic, avatar, media-option, and autocomplete pickers', () => {
		const onChange = vi.fn();
		const onAction = vi.fn();
		render(
			<DocumentRenderer
				document={form(
					{
						type: 'RelationPicker',
						key: 'project_id',
						props: {
							name: 'project_id',
							label: 'Project',
							targetTable: 'projects',
							allowCreate: true,
							options: [
								{ value: 'prj_1', label: 'Apollo Launch', subtitle: 'Q2 release' },
								{ value: 'prj_2', label: 'Mercury API', subtitle: 'Core platform' },
							],
						},
						actions: {
							create: { type: 'handler', handler: 'createProject' },
						},
						children: [],
					},
					field('PolymorphicRef', {
						name: 'target_ref',
						label: 'Linked object',
						targets: [
							{
								table: 'orders',
								label: 'Orders',
								options: [{ value: 'ord_101', label: 'Order #101', subtitle: 'Acme Corp' }],
							},
							{
								table: 'tickets',
								label: 'Tickets',
								options: [{ value: 'tkt_42', label: 'Login timeout', subtitle: 'High priority' }],
							},
						],
					}),
					field('AvatarPicker', {
						name: 'members',
						label: 'Members',
						multiple: true,
						options: [
							{ value: 'ada', label: 'Ada Lovelace', subtitle: 'ada@analytical.io' },
							{ value: 'grace', label: 'Grace Hopper', subtitle: 'grace@navy.mil' },
						],
					}),
					field('MediaOptionPicker', {
						name: 'template',
						label: 'Template',
						options: [
							{ value: 'tpl_crm', label: 'CRM Workspace', subtitle: 'Contacts & deals', badge: 'Starter' },
							{ value: 'tpl_inv', label: 'Inventory Hub', subtitle: 'Warehouses & SKUs' },
						],
					}),
					field('Autocomplete', {
						name: 'tag_name',
						label: 'Tag',
						creatable: true,
						options: [{ value: 'billing', label: 'Billing' }],
					}),
				)}
				registry={defaultBlockRegistry}
				onChange={onChange}
				onAction={onAction}
			/>,
		);

		// RelationPicker: open, search, and select
		fireEvent.click(screen.getByLabelText(/Project/));
		fireEvent.change(screen.getByPlaceholderText('Search projects…'), { target: { value: 'Mercury' } });
		fireEvent.click(screen.getByRole('option', { name: /Mercury API/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ project_id: 'prj_2' }));

		// PolymorphicRef: open, filter table, select { table, id }
		fireEvent.click(screen.getByLabelText(/Linked object/));
		fireEvent.click(screen.getByRole('button', { name: 'Tickets' }));
		fireEvent.click(screen.getByRole('option', { name: /Login timeout/ }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ target_ref: { table: 'tickets', id: 'tkt_42' } }),
		);

		// AvatarPicker (multi): open, search by email, toggle member
		fireEvent.click(screen.getByLabelText(/Members/));
		fireEvent.change(screen.getByPlaceholderText('Search people…'), { target: { value: 'grace@navy' } });
		fireEvent.click(screen.getByRole('option', { name: /Grace Hopper/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ members: ['grace'] }));

		// MediaOptionPicker: open and select
		fireEvent.click(screen.getByLabelText(/Template/));
		fireEvent.click(screen.getByRole('option', { name: /CRM Workspace/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template: 'tpl_crm' }));

		// Autocomplete: type a new value and create it
		const autoInput = screen.getByLabelText(/Tag/) as HTMLInputElement;
		fireEvent.focus(autoInput);
		fireEvent.change(autoInput, { target: { value: 'enterprise-sso' } });
		fireEvent.click(screen.getByRole('option', { name: /Create "enterprise-sso"/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tag_name: 'enterprise-sso' }));
	});

	it('renders all node-type-registry relationals with cycle prevention, junction metadata, spatial operators, and automatic cursor pagination', async () => {
		const onChange = vi.fn();
		const onFetchPage = vi.fn(({ after }: { after?: string | null }) =>
			!after
				? {
						items: [{ value: 'org_1', label: 'Acme HQ', subtitle: 'San Francisco' }],
						pageInfo: { hasNextPage: true, endCursor: 'cursor_p1', totalCount: 2 },
					}
				: {
						items: [{ value: 'org_2', label: 'Beacon Labs', subtitle: 'New York' }],
						pageInfo: { hasNextPage: false, endCursor: 'cursor_p2', totalCount: 2 },
					},
		);

		render(
			<DocumentRenderer
				document={form(
					field('RelationPicker', {
						name: 'org_id',
						label: 'Organization',
						targetTable: 'organizations',
						queryParams: { selectFields: ['id', 'name', 'city'], first: 1, subselectionCount: 3 },
						onFetchPage,
					}),
					field('HasOnePicker', {
						name: 'profile_id',
						label: 'Billing profile',
						targetTable: 'billing_profiles',
						options: [{ value: 'bp_1', label: 'Enterprise USD', subtitle: 'Net 30' }],
					}),
					field('HasManyPicker', {
						name: 'milestone_ids',
						label: 'Milestones',
						targetTable: 'milestones',
						foreignKeyField: 'project_id',
						options: [
							{ value: 'ms_1', label: 'Alpha Cut', subtitle: 'Week 2' },
							{ value: 'ms_2', label: 'GA Launch', subtitle: 'Week 6' },
						],
					}),
					field('ManyToManyPicker', {
						name: 'memberships',
						label: 'Team memberships',
						targetTable: 'teams',
						junctionTable: 'user_teams',
						junctionFields: [{ name: 'role', label: 'Role', type: 'select', options: ['member', 'admin'] }],
						options: [{ value: 'tm_eng', label: 'Engineering', subtitle: 'Core' }],
					}),
					field('HierarchyPicker', {
						name: 'parent_id',
						label: 'Parent node',
						targetTable: 'org_units',
						currentRecordId: 'node_b',
						options: [
							{ value: 'node_a', label: 'Root', parentId: null },
							{ value: 'node_b', label: 'Engineering', parentId: 'node_a' },
							{ value: 'node_c', label: 'Platform', parentId: 'node_b' },
						],
					}),
					field('SpatialRelationPicker', {
						name: 'nearby_zone',
						label: 'Spatial zone',
						targetTable: 'service_zones',
						defaultOperator: 'st_dwithin',
						options: [{ value: 'zone_sf', label: 'SF Bay Area', subtitle: 'POLYGON' }],
					}),
				)}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		// Automatic cursor pagination forwards selectFields, first, subselectionCount, and endCursor
		fireEvent.click(screen.getByLabelText(/Organization/));
		await waitFor(() => {
			expect(onFetchPage).toHaveBeenCalledWith(
				expect.objectContaining({
					query: '',
					first: 1,
					after: null,
					selectFields: ['id', 'name', 'city'],
					subselectionCount: 3,
				}),
			);
		});
		const loadMoreBtn = await screen.findByRole('button', { name: /Load more/i });
		fireEvent.click(loadMoreBtn);
		await waitFor(() => {
			expect(onFetchPage).toHaveBeenCalledWith(expect.objectContaining({ after: 'cursor_p1', first: 1 }));
		});
		fireEvent.click(await screen.findByRole('option', { name: /Beacon Labs/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ org_id: 'org_2' }));

		// HasOnePicker (1:1)
		fireEvent.click(screen.getByLabelText(/Billing profile/));
		fireEvent.click(screen.getByRole('option', { name: /Enterprise USD/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ profile_id: 'bp_1' }));

		// HasManyPicker (1:N)
		fireEvent.click(screen.getByLabelText(/Milestones/));
		fireEvent.click(screen.getByRole('option', { name: /Alpha Cut/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ milestone_ids: ['ms_1'] }));

		// ManyToManyPicker (M:N with junction metadata)
		fireEvent.click(screen.getByLabelText(/Team memberships/));
		fireEvent.click(screen.getByRole('option', { name: /Engineering/ }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ memberships: [{ id: 'tm_eng', meta: {} }] }),
		);

		// HierarchyPicker prevents selecting self (node_b) or descendant (node_c)
		fireEvent.click(screen.getByLabelText(/Parent node/));
		expect(screen.getByRole('option', { name: /Engineering/ }).getAttribute('aria-disabled')).toBe('true');
		expect(screen.getByRole('option', { name: /Platform/ }).getAttribute('aria-disabled')).toBe('true');
		fireEvent.click(screen.getByRole('option', { name: /Root/ }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ parent_id: 'node_a' }));

		// SpatialRelationPicker selects target + operator + distance
		fireEvent.click(screen.getByLabelText(/Spatial zone/));
		fireEvent.click(screen.getByRole('option', { name: /SF Bay Area/ }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				nearby_zone: expect.objectContaining({ targetId: 'zone_sf', operator: 'st_dwithin' }),
			}),
		);
	});

	it('renders decorative blocks without emitting form values and supports Matrix, Draw, Video, and Audio fields including external links', async () => {
		const onChange = vi.fn();
		const onVideoUpload = vi.fn(async (file: File) => `https://storage.example.com/videos/${file.name}`);
		const onAudioUpload = vi.fn(async (file: File) => `https://storage.example.com/audio/${file.name}`);

		render(
			<DocumentRenderer
				document={form(
					{
						type: 'FormTitle',
						key: 'heading',
						props: { title: 'Ergonomic Check', subtitle: 'Workstation setup', size: 'lg', align: 'left' },
						children: [],
					},
					{
						type: 'StaticText',
						key: 'callout',
						props: { title: 'Before you begin', content: 'Measure chair and desk height.', tone: 'info' },
						children: [],
					},
					{
						type: 'StaticImage',
						key: 'guide-img',
						props: { alt: 'Posture diagram', caption: 'Keep wrists neutral', aspectRatio: '16:9', variant: 'framed' },
						children: [],
					},
					{
						type: 'StaticVideo',
						key: 'guide-video',
						props: { title: 'Adjustment guide', caption: '2 minute overview' },
						children: [],
					},
					{ type: 'FormDivider', key: 'div', props: { label: 'Questions' }, children: [] },
					{ type: 'FormSpacer', key: 'sp', props: { size: 'md' }, children: [] },
					field('MatrixField', {
						name: 'comfort',
						label: 'Workstation comfort',
						mode: 'single',
						rows: [{ id: 'chair', label: 'Chair height' }],
						columns: [
							{ id: 'agree', label: 'Agree' },
							{ id: 'disagree', label: 'Disagree' },
						],
					}),
					field('MatrixField', {
						name: 'features',
						label: 'Available adjustments',
						mode: 'multiple',
						rows: [{ id: 'desk', label: 'Desk' }],
						columns: [
							{ id: 'height', label: 'Height' },
							{ id: 'tilt', label: 'Tilt' },
						],
					}),
					field('DrawField', {
						name: 'sketch',
						label: 'Desk layout',
					}),
					field('VideoUploadField', {
						name: 'walkthrough',
						label: 'Walkthrough video',
						onUpload: onVideoUpload,
					}),
					field('AudioUploadField', {
						name: 'voice_note',
						label: 'Voice note',
						onUpload: onAudioUpload,
					}),
				)}
				registry={defaultBlockRegistry}
				onChange={onChange}
			/>,
		);

		expect(screen.getByRole('heading', { name: 'Ergonomic Check' })).toBeDefined();
		expect(screen.getByText('Before you begin')).toBeDefined();
		expect(screen.getByText('Keep wrists neutral')).toBeDefined();
		expect(screen.getByText('2 minute overview')).toBeDefined();
		expect(screen.getByRole('separator', { name: 'Questions' })).toBeDefined();

		// MatrixField single-choice
		fireEvent.click(screen.getByRole('radio', { name: 'Chair height: Agree' }));
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ comfort: { chair: 'agree' } }));

		// MatrixField multi-choice
		fireEvent.click(screen.getByRole('checkbox', { name: 'Desk: Height' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Desk: Tilt' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ features: { desk: ['height', 'tilt'] } }),
		);

		// VideoUploadField via onUpload hook
		const videoFile = new File(['video-bytes'], 'setup.mp4', { type: 'video/mp4' });
		const videoInput = screen.getByLabelText(/Walkthrough video/) as HTMLInputElement;
		fireEvent.change(videoInput, { target: { files: [videoFile] } });
		await waitFor(() => {
			expect(onVideoUpload).toHaveBeenCalledWith(videoFile);
			expect(onChange).toHaveBeenLastCalledWith(
				expect.objectContaining({
					walkthrough: expect.objectContaining({
						name: 'setup.mp4',
						url: 'https://storage.example.com/videos/setup.mp4',
					}),
				}),
			);
		});

		// AudioUploadField via external link option
		const externalButtons = screen.getAllByRole('button', { name: /Use External Link/i });
		fireEvent.click(externalButtons[externalButtons.length - 1]);
		fireEvent.change(screen.getByLabelText('External audio URL'), {
			target: { value: 'https://cdn.example.com/clips/note.mp3' },
		});
		fireEvent.click(screen.getByRole('button', { name: 'Add Link' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				voice_note: {
					name: 'note.mp3',
					url: 'https://cdn.example.com/clips/note.mp3',
					source: 'external',
				},
			}),
		);
	});

	it('renders TokenAmountField, SwapPairField, InlineSubmitField, SliderInputField, and input appearances', () => {
		const onChange = vi.fn();
		const onAction = vi.fn();
		const document = form(
			field('TokenAmountField', {
				name: 'deposit',
				label: 'Deposit',
				showSlippage: true,
			}),
			field('SwapPairField', {
				name: 'swap',
				label: 'Swap',
			}),
			{
				type: 'InlineSubmitField',
				key: 'comment',
				props: { name: 'comment', label: 'Comment below', maxLength: 50 },
				actions: { submit: { type: 'handler', handler: 'sendComment' } },
				children: [],
			},
			field('SliderInputField', {
				name: 'budget',
				label: 'Budget',
				min: 0,
				max: 1000,
				step: 50,
				prefix: '$',
			}),
			field('Input', {
				name: 'filledField',
				label: 'Filled',
				appearance: 'filled',
				clearable: true,
			}),
			field('Input', {
				name: 'floatingField',
				label: 'Floating',
				appearance: 'floating-label',
			}),
		);

		const used = [...walkNodes(document.page)].map((n) => n.type);
		expect(missingTypes(defaultBlockRegistry, used)).toEqual([]);

		render(
			<DocumentRenderer
				document={document}
				registry={defaultBlockRegistry}
				onChange={onChange}
				onAction={onAction}
			/>,
		);

		// TokenAmountField: click Max button & select 1% slippage
		const maxButtons = screen.getAllByRole('button', { name: 'Max' });
		fireEvent.click(maxButtons[0]!);
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				deposit: expect.objectContaining({ amount: '4.25', symbol: 'ETH' }),
			}),
		);
		fireEvent.click(screen.getByRole('button', { name: '1%' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				deposit: expect.objectContaining({ slippage: 1 }),
			}),
		);

		// SwapPairField: enter FROM amount and flip
		const fromInput = screen.getByLabelText('FROM amount');
		fireEvent.change(fromInput, { target: { value: '1' } });
		fireEvent.click(screen.getByRole('button', { name: 'Swap assets' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				swap: expect.objectContaining({ fromSymbol: 'LINK', toSymbol: 'ETH' }),
			}),
		);

		// InlineSubmitField: type comment and submit via Enter
		const commentInput = screen.getByLabelText('Comment below');
		fireEvent.change(commentInput, { target: { value: 'Looks great' } });
		fireEvent.keyDown(commentInput, { key: 'Enter' });
		expect(onAction).toHaveBeenCalledWith({ type: 'handler', handler: 'sendComment' }, 'submit');
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ comment: 'Looks great' }));

		// SliderInputField: adjust range slider
		const slider = screen.getByLabelText('Slider value');
		fireEvent.change(slider, { target: { value: '500' } });
		expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ budget: 500 }));
	});

	it('collects contact, sign-in and step-up proofs and hands each to the host', async () => {
		const onAction = vi.fn();
		const onChange = vi.fn();
		const build = (state: { authenticated: boolean; verified: boolean }) =>
			doc({
				type: 'AuthGate',
				key: 'gate',
				props: { authenticated: state.authenticated, showEmailPassword: false, showPasskey: true, showLoginLink: false },
				actions: { passkey: { type: 'handler', handler: 'passkeySignIn' } },
				children: [
					{
						type: 'Form',
						key: 'form',
						props: {},
						children: [
							{
								type: 'ContactVerification',
								key: 'email',
								props: { name: 'email', label: 'Work email', channel: 'email' },
								actions: { sendCode: { type: 'handler', handler: 'sendEmailCode' } },
								children: [],
							},
							{
								type: 'BotChallenge',
								key: 'captcha',
								props: { name: 'captcha_token', label: 'Verification', provider: 'hcaptcha' },
								children: [],
							},
							{
								type: 'StepUpGate',
								key: 'step-up',
								props: { verified: state.verified, methods: ['backup'] },
								actions: { verify: { type: 'handler', handler: 'verifyStepUp' } },
								children: [{ type: 'Markdown', key: 'secret', props: { content: 'Payout details' }, children: [] }],
							},
						],
					},
				],
			});
		const view = (state: { authenticated: boolean; verified: boolean }) => (
			<DocumentRenderer
				document={build(state)}
				registry={defaultBlockRegistry}
				onAction={onAction}
				onChange={onChange}
			/>
		);

		const { rerender } = render(view({ authenticated: false, verified: false }));

		// Nothing behind the auth gate renders until the host says the visitor is signed in.
		expect(screen.queryByLabelText('Work email')).toBeNull();
		fireEvent.click(screen.getByRole('button', { name: /Continue with a passkey/i }));
		await waitFor(() =>
			expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ handler: 'passkeySignIn' }), 'passkey'),
		);

		rerender(view({ authenticated: true, verified: false }));
		expect(screen.getByText('hCaptcha')).toBeDefined();
		expect(screen.queryByText('Payout details')).toBeNull();

		// A malformed address never reaches the host.
		const email = screen.getByLabelText('Work email');
		fireEvent.change(email, { target: { value: 'not-an-email' } });
		fireEvent.click(screen.getByRole('button', { name: /Email me a code/i }));
		expect(await screen.findByText('Enter a valid email address.')).toBeDefined();
		expect(onAction).not.toHaveBeenCalledWith(expect.objectContaining({ handler: 'sendEmailCode' }), 'sendCode');

		fireEvent.change(email, { target: { value: 'dan@constructive.io' } });
		fireEvent.click(screen.getByRole('button', { name: /Email me a code/i }));
		await waitFor(() =>
			expect(onAction).toHaveBeenCalledWith(
				expect.objectContaining({
					handler: 'sendEmailCode',
					params: { channel: 'email', destination: 'dan@constructive.io', field: 'email' },
				}),
				'sendCode',
			),
		);

		// The entered code joins the destination in the field value the server gate reads.
		const code = await screen.findByLabelText(/Email verification code/i);
		fireEvent.change(code, { target: { value: '424242' } });
		await waitFor(() =>
			expect(onChange).toHaveBeenCalledWith(
				expect.objectContaining({ email: { channel: 'email', destination: 'dan@constructive.io', code: '424242' } }),
			),
		);

		// Step-up content stays hidden until the host confirms the proof.
		fireEvent.change(screen.getByLabelText('Recovery code'), { target: { value: 'abcd-1234' } });
		fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
		await waitFor(() =>
			expect(onAction).toHaveBeenCalledWith(
				expect.objectContaining({ handler: 'verifyStepUp', params: { method: 'backup', code: 'abcd-1234' } }),
				'verify',
			),
		);
		expect(screen.queryByText('Payout details')).toBeNull();

		rerender(view({ authenticated: true, verified: true }));
		expect(screen.getByText('Payout details')).toBeDefined();
	});
});
