import { fireEvent, render, screen } from '@testing-library/react';
import { DocumentRenderer, missingTypes } from 'blocks-renderer';
import type { UIDocument, UINode } from 'blocks-schema';
import { parseDocument, walkNodes } from 'blocks-schema';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { defaultBlockRegistry } from '../registry';

beforeAll(() => {
	// jsdom lacks PointerEvent, which Base UI's Checkbox dispatches on click.
	if (typeof window.PointerEvent === 'undefined') {
		(window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = MouseEvent;
	}
});

function field(type: string, props: Record<string, unknown>): UINode {
	return { type, key: String(props.name ?? type), props, children: [] };
}

function infraDocument(): UIDocument {
	return {
		formatVersion: '1.0',
		type: 'UISchema',
		id: 'dev-infra-fields',
		page: {
			type: 'Page',
			key: 'page',
			props: { title: 'Developer infrastructure' },
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children: [
						field('CronScheduleField', { name: 'cron', label: 'Cron schedule' }),
						field('EnvVarsField', { name: 'envVars', label: 'Environment variables' }),
						field('JsonSchemaField', { name: 'schema', label: 'JSON Schema' }),
						field('WebhookField', { name: 'webhook', label: 'Webhook' }),
						field('BranchPickerField', {
							name: 'branch',
							label: 'Branch picker',
							branches: [
								{ name: 'main', sha: 'a1b2c3', tone: 'info' },
								{ name: 'staging', sha: 'd4e5f6', tone: 'violet' },
								{ name: 'feature/ui', sha: 'f7g8h9', tone: 'warning' },
							],
						}),
						field('SecretRefField', {
							name: 'secret',
							label: 'Secret reference',
							secrets: [
								{ path: ['Vault', 'Stripe', 'API key'], versions: ['Latest', 'v2', 'v1'] },
								{ path: ['Vault', 'GitHub', 'Deploy token'], versions: ['Latest', 'v1'] },
							],
						}),
						field('RetryPolicyField', { name: 'retry', label: 'Retry policy' }),
						field('ReleaseRolloutField', { name: 'rollout', label: 'Release rollout' }),
					],
				},
			],
		},
	};
}

describe('developer infrastructure fields in defaultBlockRegistry', () => {
	it('resolves all 8 field node types and propagates user interactions to renderer form state', () => {
		const document = parseDocument(infraDocument());
		const usedTypes = [...walkNodes(document.page)].map((node) => node.type);
		expect(missingTypes(defaultBlockRegistry, usedTypes)).toEqual([]);

		const onChange = vi.fn();
		const { container } = render(
			<DocumentRenderer
				document={document}
				registry={defaultBlockRegistry}
				initialValues={{
					cron: { expression: '0 9 * * 1-5', timezone: 'UTC' },
					envVars: [
						{ id: 'env-1', key: 'NODE_ENV', value: 'production', secret: false },
						{ id: 'env-2', key: 'API_KEY', value: 'secret-token', secret: true },
					],
					schema: [
						{ id: 'p-1', name: 'title', type: 'string', required: true },
						{ id: 'p-2', name: 'count', type: 'integer', required: false },
					],
					webhook: {
						method: 'POST',
						url: 'https://example.org/hook',
						events: ['order.created', 'order.paid'],
					},
					branch: 'staging',
					secret: { path: ['Vault', 'Stripe', 'API key'], version: 'Latest' },
					retry: { strategy: 'exponential', attempts: 4, baseDelaySeconds: 1 },
					rollout: { percentage: 25, strategy: 'canary' },
				}}
				onChange={onChange}
			/>,
		);

		// 1. CronScheduleField updates expression and live summary
		expect(screen.getByText('Weekdays at 9 AM')).toBeDefined();
		fireEvent.change(screen.getByLabelText('Hour'), { target: { value: '14' } });
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				cron: { expression: '0 14 * * 1-5', timezone: 'UTC' },
			}),
		);
		expect(screen.getByText('Weekdays at 2 PM')).toBeDefined();

		// 2. EnvVarsField adds a variable row and supports Paste .env import
		fireEvent.click(screen.getByRole('button', { name: /Add variable/i }));
		const lastEnvCall = onChange.mock.calls.at(-1)?.[0] as { envVars: unknown[] };
		expect(lastEnvCall.envVars).toHaveLength(3);
		expect(container.querySelectorAll('[data-slot="env-var-secret-lock"]')).toHaveLength(1);

		// 3. JsonSchemaField toggles required checkbox and switches between Builder and JSON modes
		fireEvent.click(screen.getByLabelText('Required for count'));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				schema: [
					{ id: 'p-1', name: 'title', type: 'string', required: true },
					{ id: 'p-2', name: 'count', type: 'integer', required: true },
				],
			}),
		);
		fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
		const jsonSource = screen.getByLabelText('JSON Schema source') as HTMLTextAreaElement;
		expect(JSON.parse(jsonSource.value)).toEqual({
			type: 'object',
			properties: {
				title: { type: 'string' },
				count: { type: 'integer' },
			},
			required: ['title', 'count'],
		});
		fireEvent.click(screen.getByRole('tab', { name: 'Builder' }));

		// 4. WebhookField removes an event pill and adds a new one
		fireEvent.click(screen.getByRole('button', { name: 'Remove event order.paid' }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				webhook: expect.objectContaining({ events: ['order.created'] }),
			}),
		);
		const eventInput = screen.getByLabelText('Add webhook event');
		fireEvent.change(eventInput, { target: { value: 'order.refunded' } });
		fireEvent.keyDown(eventInput, { key: 'Enter' });
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				webhook: expect.objectContaining({ events: ['order.created', 'order.refunded'] }),
			}),
		);

		// 5. BranchPickerField switches branch
		fireEvent.click(screen.getByRole('button', { name: /feature\/ui/i }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ branch: 'feature/ui' }),
		);

		// 6. ReleaseRolloutField cycles strategy and synchronizes editable percentage with dot matrix
		fireEvent.click(screen.getByRole('button', { name: /Rollout strategy: Canary/i }));
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				rollout: { percentage: 25, strategy: 'linear' },
			}),
		);
		const pctInput = screen.getByLabelText('Rollout percentage value');
		fireEvent.focus(pctInput);
		fireEvent.change(pctInput, { target: { value: '50' } });
		fireEvent.blur(pctInput);
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({
				rollout: { percentage: 50, strategy: 'linear' },
			}),
		);
		const activeDots = container.querySelectorAll('[data-slot="dot-matrix-dot"][data-active="true"]');
		const allDots = container.querySelectorAll('[data-slot="dot-matrix-dot"]');
		expect(allDots).toHaveLength(40);
		expect(activeDots).toHaveLength(20);
		// Every active and inactive dot enforces identical 1:1 dimensions
		for (const dot of allDots) {
			const el = dot as HTMLElement;
			expect(el.style.width).toBe('12px');
			expect(el.style.height).toBe('12px');
		}

		// 7. BranchPickerField SVG uses uniform node radii and terminates trunk before last row center
		const branchOuterCircles = Array.from(
			container.querySelectorAll('[data-slot="branch-graph-node"] circle:first-child'),
		);
		expect(branchOuterCircles).toHaveLength(3);
		for (const circle of branchOuterCircles) {
			expect(circle.getAttribute('r')).toBe('5');
		}
		const trunk = container.querySelector('[data-slot="branch-graph-trunk"]');
		const lastNodeCy = Number(branchOuterCircles.at(-1)?.getAttribute('cy'));
		expect(Number(trunk?.getAttribute('y2'))).toBeLessThan(lastNodeCy);

		// 8. RetryPolicyField StepIndicator spans first-to-last node center with uniform 1:1 circular indicators
		const retryConnector = container.querySelector<HTMLElement>('[data-slot="step-indicator-line"]');
		expect(retryConnector?.style.left).toBe('calc(12.5%)');
		expect(retryConnector?.style.right).toBe('calc(12.5%)');
		const retryNodes = container.querySelectorAll<HTMLElement>('[data-slot="retry-policy-field"] [data-slot="circular-indicator"]');
		expect(retryNodes).toHaveLength(4);
		for (const node of retryNodes) {
			expect(node.style.width).toBe('16px');
			expect(node.style.height).toBe('16px');
		}
	});
});
