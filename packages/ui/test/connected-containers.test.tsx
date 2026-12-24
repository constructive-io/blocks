import {
	admin as adminSdk,
	storage as storageSdk,
	usage as usageSdk,
} from '@constructive-io/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	ConstructiveBillingConsole,
	ConstructiveOrgMembers,
	ConstructiveStorageBrowser,
} from '../src/connected';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.PointerEvent ??= MouseEvent as unknown as typeof PointerEvent;

class NoopObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}

let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
	if (typeof CSS === 'undefined' || typeof CSS.escape !== 'function') {
		Object.defineProperty(globalThis, 'CSS', {
			value: { escape: (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
			configurable: true,
		});
	}
	vi.stubGlobal('ResizeObserver', NoopObserver);
	vi.stubGlobal(
		'matchMedia',
		(query: string) =>
			({
				matches: false,
				media: query,
				addListener() {},
				removeListener() {},
				addEventListener() {},
				removeEventListener() {},
				dispatchEvent() {
					return false;
				},
			}) as unknown as MediaQueryList,
	);
});

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	root = undefined;
	container = undefined;
	vi.unstubAllGlobals();
});

function mountWithQuery(ui: React.ReactElement) {
	container = document.createElement('div');
	document.body.appendChild(container);
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
	});
	root = createRoot(container);
	act(() => {
		root!.render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
	});
	return container;
}

async function waitForAssertion(assertion: () => void, timeoutMs = 3000) {
	const deadline = Date.now() + timeoutMs;
	let lastError: unknown;
	while (Date.now() < deadline) {
		try {
			await act(async () => {
				await new Promise((resolve) => setTimeout(resolve, 15));
			});
			assertion();
			return;
		} catch (err) {
			lastError = err;
		}
	}
	throw lastError;
}

describe('@constructive-io/ui/connected containers', () => {
	it('ConstructiveStorageBrowser loads buckets and files via storage.ConstructiveClientProvider', async () => {
		const execute = vi.fn(async (document: string) => {
			if (document.includes('buckets')) {
				return {
					ok: true as const,
					data: {
						buckets: {
							nodes: [
								{
									id: 'bkt-1',
									key: 'avatars',
									type: 'public',
									isPublic: true,
									allowCustomKeys: false,
									allowedMimeTypes: ['image/png'],
									maxFileSize: '1048576',
									allowedOrigins: [],
									description: 'User avatars',
									createdAt: '2026-01-01T00:00:00Z',
									updatedAt: '2026-01-01T00:00:00Z',
								},
							],
						},
					},
				};
			}
			return {
				ok: true as const,
				data: {
					files: {
						nodes: [
							{
								id: 'file-1',
								bucketId: 'bkt-1',
								key: 'avatars/dan.png',
								filename: 'dan.png',
								mimeType: 'image/png',
								size: '2048',
								status: 'uploaded',
								isPublic: true,
								contentHash: 'abc123',
								createdAt: '2026-01-02T00:00:00Z',
								updatedAt: '2026-01-02T00:00:00Z',
							},
						],
					},
				},
			};
		});

		const storageClient = storageSdk.createClient({ adapter: { execute } });

		const el = mountWithQuery(
			<storageSdk.ConstructiveClientProvider client={storageClient}>
				<ConstructiveStorageBrowser databaseId="db-1" actorId="actor-1" />
			</storageSdk.ConstructiveClientProvider>,
		);

		await waitForAssertion(() => {
			expect(el.textContent).toContain('avatars');
			expect(el.textContent).toContain('dan.png');
		});
		expect(execute).toHaveBeenCalled();
	});

	it('ConstructiveOrgMembers renders members via admin.ConstructiveClientProvider and creates invites', async () => {
		const execute = vi.fn(async (document: string) => {
			if (document.includes('createOrgInvite')) {
				return {
					ok: true as const,
					data: {
						createOrgInvite: {
							orgInvite: { id: 'inv-2', email: 'new@example.com' },
						},
					},
				};
			}
			if (document.includes('orgMemberships')) {
				return {
					ok: true as const,
					data: {
						orgMemberships: {
							nodes: [
								{
									id: 'mem-1',
									actorId: 'usr-1',
									entityId: 'org-1',
									isActive: true,
									isAdmin: true,
									isOwner: true,
									isApproved: true,
									isBanned: false,
									isDisabled: false,
									isReadOnly: false,
									createdAt: '2026-01-01T00:00:00Z',
									orgMemberProfileByMembershipId: {
										id: 'prof-1',
										displayName: 'Alice Owner',
										email: 'alice@example.com',
										title: 'CTO',
									},
								},
							],
						},
					},
				};
			}
			if (document.includes('orgInvites')) {
				return {
					ok: true as const,
					data: {
						orgInvites: {
							nodes: [
								{
									id: 'inv-1',
									email: 'pending@example.com',
									channel: 'email',
									inviteValid: true,
									expiresAt: null,
									createdAt: '2026-01-01T00:00:00Z',
								},
							],
						},
					},
				};
			}
			return {
				ok: true as const,
				data: {
					orgChartEdges: { nodes: [] },
				},
			};
		});

		const adminClient = adminSdk.createClient({ adapter: { execute } });
		const onNotice = vi.fn();

		const el = mountWithQuery(
			<adminSdk.ConstructiveClientProvider client={adminClient}>
				<ConstructiveOrgMembers
					orgId="org-1"
					orgName="Acme"
					currentUserId="usr-1"
					onNotice={onNotice}
				/>
			</adminSdk.ConstructiveClientProvider>,
		);

		await waitForAssertion(() => {
			expect(el.textContent).toContain('Alice Owner');
			expect(el.textContent).toContain('alice@example.com');
		});

		const inviteBtn = Array.from(el.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Invite member'),
		);
		expect(inviteBtn).toBeTruthy();
		act(() => {
			inviteBtn!.click();
		});

		await waitForAssertion(() => {
			expect(document.body.querySelector('#constructive-org-invite-email')).toBeTruthy();
		});

		const emailInput = document.body.querySelector<HTMLInputElement>(
			'#constructive-org-invite-email',
		)!;
		const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
		act(() => {
			valueSetter?.call(emailInput, 'new@example.com');
			emailInput.dispatchEvent(new Event('input', { bubbles: true }));
			emailInput.dispatchEvent(new Event('change', { bubbles: true }));
		});

		const submitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
			b.textContent?.includes('Send invite'),
		);
		expect(submitBtn).toBeTruthy();
		act(() => {
			submitBtn!.click();
		});

		await waitForAssertion(() => {
			expect(onNotice).toHaveBeenCalledWith('Invited new@example.com');
		});
	});

	it('ConstructiveBillingConsole loads plans and renders via usage.ConstructiveClientProvider', async () => {
		const execute = vi.fn(async (document: string) => {
			if (document.includes('plans')) {
				return {
					ok: true as const,
					data: {
						plans: {
							nodes: [
								{
									id: 'plan-pro',
									name: 'Pro',
									description: 'Production tier',
									isActive: true,
									planPricings: {
										nodes: [
											{
												id: 'price-1',
												billingInterval: 'month',
												currency: 'usd',
												discountPercent: 0,
												isActive: true,
												price: 4900,
												usageType: 'licensed',
											},
										],
									},
									planLimits: { nodes: [] },
									planCaps: { nodes: [] },
									planMeterLimits: { nodes: [] },
								},
							],
						},
					},
				};
			}
			if (document.includes('meters')) {
				return { ok: true as const, data: { meters: { nodes: [] } } };
			}
			if (document.includes('creditPacks')) {
				return { ok: true as const, data: { creditPacks: { nodes: [] } } };
			}
			if (document.includes('appLimitCreditCodes')) {
				return { ok: true as const, data: { appLimitCreditCodes: { nodes: [] } } };
			}
			if (document.includes('billingCustomerOverview')) {
				return { ok: true as const, data: { billingCustomerOverview: { nodes: [] } } };
			}
			return { ok: true as const, data: { billingHealths: { nodes: [] } } };
		});

		const usageClient = usageSdk.createClient({ adapter: { execute } });

		const el = mountWithQuery(
			<usageSdk.ConstructiveClientProvider client={usageClient}>
				<ConstructiveBillingConsole
					scope="tenant"
					workspace={{ name: 'Acme Workspace', databaseName: 'prod' }}
					defaultView="catalog"
				/>
			</usageSdk.ConstructiveClientProvider>,
		);

		await waitForAssertion(() => {
			expect(el.textContent).toContain('Acme Workspace');
			expect(el.textContent).toContain('Pro');
		});
		expect(execute).toHaveBeenCalled();
	});
});
