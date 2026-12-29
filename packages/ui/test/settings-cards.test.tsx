import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { SettingsStack, type IntegrationProvider, type SiteMember } from '../src/components/settings-cards';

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
		expect(document.body.textContent).toContain('Developer tools');
		await click(button('My Integrations (0)'));
		expect(document.body.textContent).toContain('No connected integrations yet');
		await click(button('Add Integrations'));
		await fill('Search integrations', 'missing');
		expect(document.body.textContent).toContain('No matching integrations');
		await fill('Search integrations', 'films');
		await click(button('Add Vimeo'));
		expect(document.body.textContent).toContain('Connect Vimeo');
		await fill('Search integrations', 'developer');
		expect(document.querySelector('button[aria-label="Add Vimeo"]')).toBeNull();
		await click(button('Add GitHub'));
		const githubConfig = Array.from(document.querySelectorAll('h2'))
			.find((heading) => heading.textContent === 'Connect GitHub')?.closest('[data-slot="stack-card"]');
		expect(githubConfig).toBeTruthy();
		await click(button('Connect', githubConfig!));
		expect(githubConfig?.querySelector('[role="alert"]')?.textContent).toBe('Connection refused');
		await click(button('Connect', githubConfig!));
		expect(save).toHaveBeenLastCalledWith('github', {});
		await click(button('My Integrations (1)'));
		const myIntegrations = Array.from(document.querySelectorAll('h2')).find((heading) => heading.textContent === 'My Integrations');
		expect(myIntegrations).toBeTruthy();
		const connectedCard = myIntegrations?.closest('[data-slot="stack-card"]');
		const manage = connectedCard?.querySelector<HTMLButtonElement>('button[aria-label="Manage GitHub"]');
		expect(manage).toBeTruthy();
		await click(manage!);
		expect(document.body.textContent).toContain('Save');
		await click(button('Back to Add Integrations'));
		await click(button('My Integrations (1)'));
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
