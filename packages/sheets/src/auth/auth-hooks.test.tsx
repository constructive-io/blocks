/* @vitest-environment jsdom */

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { SheetsProvider } from '../context/sheets-provider';
import type { SheetsConfig, SheetsFetchFn } from '../context/sheets-context';
import { useSheetsForgotPassword, useSheetsLogin, useSheetsRegister, useSheetsResetPassword } from './index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const credentials = { email: 'person@example.test', password: 'fixture-password' };

async function withAuthHooks(
	config: SheetsConfig,
	run: (hooks: {
		login: ReturnType<typeof useSheetsLogin>['mutateAsync'];
		register: ReturnType<typeof useSheetsRegister>['mutateAsync'];
		forgot: ReturnType<typeof useSheetsForgotPassword>['mutateAsync'];
		reset: ReturnType<typeof useSheetsResetPassword>['mutateAsync'];
	}) => Promise<void>,
) {
	type Hooks = Parameters<typeof run>[0];
	let hooks!: Hooks;
	function Probe() {
		hooks = {
			login: useSheetsLogin().mutateAsync,
			register: useSheetsRegister().mutateAsync,
			forgot: useSheetsForgotPassword().mutateAsync,
			reset: useSheetsResetPassword().mutateAsync,
		};
		return null;
	}

	const root = createRoot(document.createElement('div'));
	try {
		await act(async () => root.render(<SheetsProvider config={config}><Probe /></SheetsProvider>));
		await run(hooks);
	} finally {
		await act(async () => root.unmount());
	}
}

it('uses an injected auth client without fetching, and rejects unsuccessful results', async () => {
	const authClient = {
		signIn: vi.fn().mockResolvedValueOnce({
			id: 'session-1',
			userId: 'user-1',
			accessToken: 'fixture-token',
			accessTokenExpiresAt: '2099-01-01T00:00:00Z',
		}).mockResolvedValueOnce(null),
		signUp: vi.fn().mockResolvedValue(undefined),
		forgotPassword: vi.fn().mockResolvedValue(undefined),
		resetPassword: vi.fn().mockResolvedValue(false),
	};
	const fetch = vi.fn<SheetsFetchFn>();
	const resetInput = { newPassword: 'replacement', resetToken: 'fixture-reset-token', roleId: 'user-1' };
	await withAuthHooks({
		endpoint: '',
		databaseId: 'auth-hooks-test',
		auth: { mode: 'standalone' },
		authClient,
		transport: { fetch },
	}, async ({ login, register, forgot, reset }) => {
		await act(async () => {
			await expect(login(credentials)).resolves.toMatchObject({ identityKey: 'user-1' });
			await expect(login(credentials)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
			await expect(register({ ...credentials, confirmPassword: credentials.password }))
				.resolves.toEqual({ email: credentials.email });
			await expect(forgot({ email: credentials.email })).resolves.toEqual({ email: credentials.email });
			await expect(reset(resetInput)).rejects.toThrow('Failed to reset password. The link may have expired.');
		});
	});
	expect(authClient.signIn).toHaveBeenCalledWith(expect.objectContaining(credentials));
	expect(authClient.signUp).toHaveBeenCalledWith(credentials);
	expect(authClient.forgotPassword).toHaveBeenCalledWith({ email: credentials.email });
	expect(authClient.resetPassword).toHaveBeenCalledWith(resetInput);
	expect(fetch).not.toHaveBeenCalled();
});

it('sends generated auth through the host cookie transport and preserves GraphQL errors', async () => {
	const endpoint = 'https://auth.example.test/graphql';
	const origin = 'https://sheets.example.test';
	const send = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(JSON.stringify({
		errors: [{ message: 'Request rejected', extensions: { code: 'AUTH_REJECTED' } }],
	}), { status: 403 }));
	const fetch: SheetsFetchFn = (url, init) => send(url, {
		...init,
		credentials: 'include',
		headers: { ...init.headers, Origin: origin },
	});
	await withAuthHooks({
		endpoint: 'https://data.example.test/graphql',
		authEndpoint: endpoint,
		auth: { mode: 'standalone' },
		transport: { fetch },
	}, async ({ forgot }) => {
		await act(async () => {
			await expect(forgot({ email: credentials.email })).rejects.toMatchObject({
				message: 'Request rejected',
				code: 'AUTH_REJECTED',
			});
		});
	});
	expect(send).toHaveBeenCalledWith(endpoint, expect.objectContaining({
		credentials: 'include',
		headers: expect.objectContaining({ Origin: origin }),
	}));
	expect(JSON.parse(String(send.mock.calls[0]?.[1]?.body))).toMatchObject({
		query: expect.stringContaining('forgotPassword(input:'),
		variables: { input: { email: credentials.email } },
	});
});
