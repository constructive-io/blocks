import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import {
	ConstructiveIntegrationConfig,
	ConstructiveIntegrationsCatalog,
	type IntegrationContainerAdapter,
	type IntegrationConnectionsResult,
} from '../src/connected/constructive-integrations';
import { DEFAULT_INTEGRATIONS, type IntegrationProvider } from '../src/components/settings-cards';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it('loads host connections and routes save, OAuth, and disconnect through one adapter', async () => {
	const github = DEFAULT_INTEGRATIONS.find(({ id }) => id === 'github')!;
	const openai = DEFAULT_INTEGRATIONS.find(({ id }) => id === 'openai')!;
	const providers = [github, openai];
	const onError = vi.fn();
	const onNotice = vi.fn();
	const oauthConnect = vi.fn();
	const disconnect = vi.fn();
	const connect = vi.fn()
		.mockRejectedValueOnce(new Error('Connection refused'))
		.mockResolvedValueOnce(undefined);
	let connections: IntegrationConnectionsResult = { status: 'loading' };
	const adapter: IntegrationContainerAdapter = {
		useConnections: () => connections,
		connect,
		oauthConnect,
		disconnect,
		onError,
		onNotice,
	};

	const container = document.body.appendChild(document.createElement('div'));
	const root = createRoot(container);

	function Host() {
		const [selected, setSelected] = useState<IntegrationProvider>();
		return (
			<>
				<ConstructiveIntegrationsCatalog adapter={adapter} providers={providers} onConfigure={setSelected} />
				{selected && (
					<ConstructiveIntegrationConfig
						key={selected.id}
						adapter={adapter}
						provider={selected}
						onComplete={() => setSelected(undefined)}
					/>
				)}
			</>
		);
	}

	const render = () => act(async () => root.render(<Host />));
	async function click(name: string) {
		const button = [...container.querySelectorAll('button')].find(
			(element) => (element.getAttribute('aria-label') ?? element.textContent?.trim()) === name,
		);
		if (!button) throw new Error(`Missing button: ${name}`);
		await act(async () => button.click());
	}

	try {
		await render();
		expect(container.querySelector('[role="status"]')?.textContent).toBe('Loading integrations…');
		expect(container.querySelector('button[aria-label="Add GitHub"]')).toBeNull();

		connections = { status: 'error', error: new Error('Could not read connections') };
		await render();
		expect(container.querySelector('[role="alert"]')?.textContent).toBe('Could not read connections');

		connections = { status: 'ready', connectedIds: [] };
		await render();
		await click('My integrations');
		expect(container.textContent).toContain('No connected integrations yet');
		await click('Back to all integrations');
		await click('Add GitHub');
		await click('Connect with GitHub');
		expect(oauthConnect).toHaveBeenCalledWith('github', { scopes: ['read:user', 'user:email', 'repo'] });
		expect(onNotice).toHaveBeenCalledOnce();

		connections = {
			status: 'ready',
			connectedIds: ['github'],
			connectedAccounts: { github: 'ada@example.com' },
			initialValuesByProvider: { openai: { apiKey: 'test-key', baseUrl: 'https://example.com/v1' } },
		};
		await render();
		await click('Manage GitHub');
		expect(container.textContent).toContain('ada@example.com');
		await click('Disconnect');
		expect(disconnect).toHaveBeenCalledWith('github');
		expect(onNotice).toHaveBeenCalledTimes(2);

		await click('Add OpenAI');
		await click('Connect');
		expect(connect).toHaveBeenLastCalledWith('openai', { apiKey: 'test-key', baseUrl: 'https://example.com/v1' });
		expect(onError).toHaveBeenCalledWith(new Error('Connection refused'));
		expect(container.querySelector('[role="alert"]')?.textContent).toBe('Connection refused');
		expect(onNotice).toHaveBeenCalledTimes(2);
		await click('Connect');
		expect(connect).toHaveBeenCalledTimes(2);
		expect(onNotice).toHaveBeenCalledTimes(3);
		expect(container.querySelector('[role="alert"]')).toBeNull();
	} finally {
		await act(async () => root.unmount());
		container.remove();
	}
});
