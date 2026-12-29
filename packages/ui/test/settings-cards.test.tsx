import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import {
	createCustomBlockIntegrationDocument,
	DEFAULT_INTEGRATIONS,
	IntegrationConfigCard,
	SettingsStack,
	type IntegrationProvider,
	type SiteMember,
} from '../src/components/settings-cards';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const integrations: IntegrationProvider[] = [
	{ id: 'vimeo', name: 'Vimeo', description: 'Embed films', category: 'Video' },
	{ id: 'github', name: 'GitHub', description: 'Sync a repository', category: 'Developer tools' },
];

function button(name: string, scope: ParentNode = document) {
	const match = Array.from(scope.querySelectorAll('button')).find(
		(element) => (element.getAttribute('aria-label') ?? element.textContent?.trim()) === name,
	);
	if (!match) throw new Error(`Missing button: ${name}`);
	return match;
}

async function click(element: HTMLElement) {
	await act(async () => element.click());
}

async function fill(label: string, value: string) {
	const input = Array.from(document.querySelectorAll('input')).find(
		(element) => element.getAttribute('aria-label') === label ||
			Array.from(element.labels ?? []).some((labelElement) => labelElement.textContent === label),
	);
	if (!input) throw new Error(`Missing input: ${label}`);
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
}

it('keeps section navigation available and applies catalog, membership, and publish actions through the host', async () => {
	const save = vi.fn().mockRejectedValueOnce(new Error('Connection refused')).mockResolvedValueOnce(undefined);
	const invite = vi.fn().mockResolvedValue(undefined);
	const changeRole = vi.fn().mockResolvedValue(undefined);
	const publish = vi.fn();

	function Host() {
		const [connected, setConnected] = React.useState<string[]>([]);
		const [published, setPublished] = React.useState(false);
		const [members, setMembers] = React.useState<SiteMember[]>([]);
		return (
			<SettingsStack
				integrations={{
					providers: integrations,
					connectedIds: connected,
					onConnect: async (id, values) => {
						await save(id, values);
						setConnected([id]);
					},
				}}
				users={{
					members,
					onInvite: async (email) => {
						await invite(email);
						setMembers([{ id: 'ada', email, name: 'Ada', role: 'viewer' }]);
					},
					onRoleChange: async (id, role) => {
						await changeRole(id, role);
						setMembers((current) => current.map((member) => member.id === id ? { ...member, role } : member));
					},
				}}
				publish={{
					value: { published, subdomain: 'studio', customDomain: '' },
					siteUrl: 'https://studio.example.com',
					onChange: (value) => {
						publish(value);
						setPublished(value.published);
					},
				}}
			/>
		);
	}

	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);
	if (!window.PointerEvent) vi.stubGlobal('PointerEvent', MouseEvent);
	try {
		await act(async () => root.render(<Host />));
		expect(button('Integrations').getAttribute('aria-current')).toBe('true');
		expect(button('Add Vimeo')).toBeTruthy();
		expect(document.body.textContent).not.toContain('Developer tools');
		expect(document.body.textContent).not.toContain('Embed films');
		await fill('Search integrations', 'missing');
		expect(document.body.textContent).toContain('No matching integrations');
		await fill('Search integrations', 'films');
		await click(button('Add Vimeo'));
		expect(Array.from(document.querySelectorAll('h2')).some((heading) => heading.textContent === 'Vimeo')).toBe(true);
		await click(button('Cancel'));
		await fill('Search integrations', 'developer');
		expect(document.querySelector('button[aria-label="Add Vimeo"]')).toBeNull();
		await click(button('Add GitHub'));
		const githubConfig = Array.from(document.querySelectorAll('h2'))
			.find((heading) => heading.textContent === 'GitHub')?.closest('[data-slot="stack-card"]');
		expect(githubConfig).toBeTruthy();
		await click(button('Connect', githubConfig!));
		expect(githubConfig?.querySelector('[role="alert"]')?.textContent).toBe('Connection refused');
		await click(button('Connect', githubConfig!));
		expect(save).toHaveBeenLastCalledWith('github', {});
		await click(button('My integrations'));
		const mineCard = Array.from(document.querySelectorAll('h2'))
			.find((heading) => heading.textContent === 'My integrations')?.closest('[data-slot="stack-card"]');
		expect(mineCard).toBeTruthy();
		expect(mineCard?.querySelector('button[aria-label="Add Vimeo"]')).toBeNull();
		const manage = mineCard?.querySelector<HTMLButtonElement>('button[aria-label="Manage GitHub"]');
		expect(manage).toBeTruthy();
		await click(manage!);
		expect(document.body.textContent).toContain('Save');
		await click(button('Back to Options'));

		await click(button('Users'));
		await fill('Invite by email', 'ada@example.com');
		await click(button('Invite'));
		expect(invite).toHaveBeenCalledWith('ada@example.com');
		const role = document.querySelector<HTMLElement>('[role="combobox"][aria-label="Role for Ada"]')!;
		await click(role);
		const editor = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
			(option) => option.textContent === 'Editor',
		)!;
		await act(async () => {
			editor.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
			editor.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
			editor.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
			editor.click();
		});
		expect(changeRole).toHaveBeenCalledWith('ada', 'editor');

		await click(button('Publish'));
		expect(button('Publish').getAttribute('aria-current')).toBe('true');
		expect(button('View Site').disabled).toBe(true);
		await click(document.querySelector<HTMLElement>('[role="switch"][aria-label="Published"]')!);
		expect(publish).toHaveBeenLastCalledWith({ published: true, subdomain: 'studio', customDomain: '' });
		expect(document.querySelector('a[href="https://studio.example.com"]')?.textContent).toContain('View Site');
	} finally {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	}
});

it('renders schema-backed integration card shapes, JSON Schema providers, OAuth, webhooks, and custom blocks', async () => {
	const onConnect = vi.fn().mockResolvedValue(undefined);
	const onOAuthConnect = vi.fn().mockResolvedValue(undefined);
	const onDisconnect = vi.fn().mockResolvedValue(undefined);

	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);
	if (!window.PointerEvent) vi.stubGlobal('PointerEvent', MouseEvent);

	try {
		// 1. Default catalog keeps all 464 providers (463 icons + google-fonts)
		expect(DEFAULT_INTEGRATIONS.length).toBeGreaterThanOrEqual(464);

		// 2. API key card (OpenAI) submits secret + optional base URL
		const openai = DEFAULT_INTEGRATIONS.find((p) => p.id === 'openai')!;
		expect(openai.uiDocument?.meta?.icon).toBe('openai');
		await act(async () =>
			root.render(<IntegrationConfigCard provider={openai} onConnect={onConnect} />),
		);
		await fill('API key', 'sk-test-123');
		await fill('Base URL', 'https://api.example.com/v1');
		await click(button('Connect'));
		expect(onConnect).toHaveBeenLastCalledWith('openai', {
			apiKey: 'sk-test-123',
			baseUrl: 'https://api.example.com/v1',
		});

		// 3. OAuth card (GitHub) shows scopes, triggers onOAuthConnect, and renders connected account + Disconnect
		const github = DEFAULT_INTEGRATIONS.find((p) => p.id === 'github')!;
		await act(async () =>
			root.render(
				<IntegrationConfigCard
					provider={github}
					onOAuthConnect={onOAuthConnect}
					onDisconnect={onDisconnect}
				/>,
			),
		);
		expect(container.textContent).toContain('repo');
		await click(button('Connect with GitHub'));
		expect(onOAuthConnect).toHaveBeenCalledWith('github', { scopes: ['read:user', 'user:email', 'repo'] });

		await act(async () =>
			root.render(
				<IntegrationConfigCard
					provider={github}
					connected
					connectedAccount="@pyramation"
					onOAuthConnect={onOAuthConnect}
					onDisconnect={onDisconnect}
				/>,
			),
		);
		expect(container.textContent).toContain('@pyramation');
		await click(button('Disconnect'));
		expect(onDisconnect).toHaveBeenCalledWith('github');

		// 4. Cloud key pair card (Amazon S3)
		const s3 = DEFAULT_INTEGRATIONS.find((p) => p.id === 'amazon-s3')!;
		expect(s3.uiDocument?.meta?.icon).toBe('amazon-s3');
		await act(async () =>
			root.render(<IntegrationConfigCard provider={s3} onConnect={onConnect} />),
		);
		await fill('Access key ID', 'AKIAIOSFODNN7EXAMPLE');
		await fill('Secret access key', 'wJalrXUtnFEMI/K7MDENG');
		await fill('Region', 'us-west-2');
		await fill('Bucket name', 'my-bucket');
		await click(button('Connect'));
		expect(onConnect).toHaveBeenLastCalledWith('amazon-s3', {
			accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
			secretAccessKey: 'wJalrXUtnFEMI/K7MDENG',
			region: 'us-west-2',
			bucket: 'my-bucket',
		});

		// 5. Host & credentials card (PostgreSQL) with TLS switch
		const pg = DEFAULT_INTEGRATIONS.find((p) => p.id === 'postgresql')!;
		await act(async () =>
			root.render(<IntegrationConfigCard provider={pg} onConnect={onConnect} />),
		);
		await fill('Host', 'db.internal');
		await fill('Port', '5432');
		await fill('Database', 'app_production');
		await fill('Username', 'postgres');
		await fill('Password', 's3cr3t');
		await click(button('Connect'));
		expect(onConnect).toHaveBeenLastCalledWith('postgresql', {
			host: 'db.internal',
			port: 5432,
			database: 'app_production',
			username: 'postgres',
			password: 's3cr3t',
			tls: true,
		});

		// 6. Webhook card (Slack) renders read-only callback URL and event toggles
		const slack = DEFAULT_INTEGRATIONS.find((p) => p.id === 'slack')!;
		await act(async () =>
			root.render(
				<IntegrationConfigCard
					provider={slack}
					initialValues={{ callbackUrl: 'https://hooks.example.com/slack' }}
					onConnect={onConnect}
				/>,
			),
		);
		const callbackInput = container.querySelector<HTMLInputElement>('input[readonly]');
		expect(callbackInput?.value).toBe('https://hooks.example.com/slack');
		await fill('Signing secret', 'whsec_test');
		await click(button('Connect'));
		expect(onConnect).toHaveBeenLastCalledWith(
			'slack',
			expect.objectContaining({
				callbackUrl: 'https://hooks.example.com/slack',
				signingSecret: 'whsec_test',
			}),
		);

		// 6b. Connected webhook without hydrated events does not overwrite subscriptions with defaults
		onConnect.mockClear();
		await act(async () =>
			root.render(
				<IntegrationConfigCard
					provider={slack}
					connected
					initialValues={{ callbackUrl: 'https://hooks.example.com/slack' }}
					onConnect={onConnect}
				/>,
			),
		);
		await fill('Signing secret', 'whsec_rotated');
		await click(button('Save'));
		expect(onConnect).toHaveBeenLastCalledWith('slack', {
			callbackUrl: 'https://hooks.example.com/slack',
			signingSecret: 'whsec_rotated',
		});

		// 6c. Apple APNs .p8 signing key renders as multiline textarea preserving PEM newlines
		const apns = DEFAULT_INTEGRATIONS.find((p) => p.id === 'apple-apns')!;
		await act(async () =>
			root.render(<IntegrationConfigCard provider={apns} onConnect={onConnect} />),
		);
		const pemTextarea = container.querySelector<HTMLTextAreaElement>('textarea[name="signingKey"]');
		expect(pemTextarea).not.toBeNull();

		// 6d. Credential form with only onOAuthConnect disables Connect
		await act(async () =>
			root.render(<IntegrationConfigCard provider={openai} onOAuthConnect={onOAuthConnect} />),
		);
		expect(button('Connect').disabled).toBe(true);

		// 7. JSON Schema provider converted via json-schema-to-blocks (including RadioGroup enum + URL/step validation)
		onConnect.mockClear();
		const jsonSchemaProvider: IntegrationProvider = {
			id: 'custom-json-schema',
			name: 'Custom Schema',
			description: 'Generated from JSON Schema',
			icon: 'webhook',
			jsonSchema: {
				type: 'object',
				required: ['endpoint', 'mode'],
				properties: {
					endpoint: { type: 'string', title: 'Endpoint URL', format: 'uri' },
					mode: { type: 'string', title: 'Delivery mode', enum: ['sync', 'async'] },
					retries: { type: 'integer', title: 'Max Retries', default: 3 },
				},
			},
		};
		await act(async () =>
			root.render(<IntegrationConfigCard provider={jsonSchemaProvider} onConnect={onConnect} />),
		);
		const syncRadio = container.querySelector<HTMLInputElement>('input[type="radio"][value="sync"]')!;
		expect(syncRadio).not.toBeNull();
		await click(syncRadio);
		await fill('Endpoint URL', 'not-a-url');
		await click(button('Connect'));
		expect(onConnect).not.toHaveBeenCalled();
		await fill('Endpoint URL', 'https://api.custom.dev');
		await click(button('Connect'));
		expect(onConnect).toHaveBeenLastCalledWith('custom-json-schema', {
			endpoint: 'https://api.custom.dev',
			mode: 'sync',
			retries: 3,
		});

		// 8. Custom block provider via customBlocks registry
		const customProvider: IntegrationProvider = {
			id: 'custom-widget',
			name: 'Custom Widget',
			description: 'Interactive block',
			cardShape: 'custom',
			uiDocument: createCustomBlockIntegrationDocument({
				id: 'custom-widget',
				title: 'Custom Widget',
				icon: 'custom-widget',
				block: 'my-widget',
			}),
		};
		await act(async () =>
			root.render(
				<IntegrationConfigCard
					provider={customProvider}
					customBlocks={{
						'my-widget': ({ provider }) => <div data-testid="custom-block">{provider.name} ready</div>,
					}}
				/>,
			),
		);
		expect(container.querySelector('[data-testid="custom-block"]')?.textContent).toBe('Custom Widget ready');
	} finally {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	}
});
