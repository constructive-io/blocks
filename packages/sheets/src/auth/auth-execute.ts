import type { QueryResult } from '@constructive-io/sdk/auth/index.js';

import type { SheetsConfig } from '../context/sheets-context';
import { pageFetch } from '../context/sheets-execute';
import type { AuthResultRecord, SheetsAuthClient } from './auth-types';

export async function getSheetsAuthClient(config: SheetsConfig): Promise<SheetsAuthClient> {
	if (config.authClient) return config.authClient;

	const { createClient } = await import('@constructive-io/sdk/auth/index.js');
	const { mutation } = createClient({
		adapter: {
			async execute<T>(document: string, variables?: Record<string, unknown>): Promise<QueryResult<T>> {
				const data = await executeAuthMutation<T>(config, document, variables);
				return { ok: true, data, errors: undefined };
			},
		},
	});
	return {
		async signIn(input) {
			const { signIn } = await mutation.signIn({ input }, {
				select: {
					result: {
						select: {
							id: true,
							userId: true,
							accessToken: true,
							accessTokenExpiresAt: true,
							isVerified: true,
							totpEnabled: true,
						},
					},
					clientMutationId: true,
				},
			}).unwrap();
			return signIn?.result as AuthResultRecord | null | undefined;
		},
		async signUp(input) {
			await mutation.signUp({ input }, { select: { clientMutationId: true } }).unwrap();
		},
		async forgotPassword(input) {
			await mutation.forgotPassword({ input }, { select: { clientMutationId: true } }).unwrap();
		},
		async resetPassword(input) {
			const { resetPassword } = await mutation.resetPassword({ input }, {
				select: { result: true, clientMutationId: true },
			}).unwrap();
			return resetPassword?.result;
		},
	};
}

/**
 * Execute a GraphQL mutation against the auth endpoint.
 * Falls back to the data endpoint if authEndpoint is not configured.
 */
async function executeAuthMutation<TResult>(
	config: SheetsConfig,
	query: string,
	variables?: Record<string, unknown>,
): Promise<TResult> {
	const url = config.authEndpoint || config.endpoint;
	if (!url) {
		throw new Error('No auth endpoint configured.');
	}

	const headers: Record<string, string> = {
		'Content-Type': 'application/json',
		Accept: 'application/graphql-response+json',
	};

	const send = config.transport?.fetch ?? pageFetch;
	let response: Response;
	try {
		response = await send(url, {
			method: 'POST',
			headers,
			body: JSON.stringify({
				query,
				...(variables !== undefined && { variables }),
			}),
		});
	} catch (error) {
		throw new Error(
			`Network error: ${error instanceof Error ? error.message : 'Failed to connect to auth endpoint'}`,
		);
	}

	if (!response.ok) {
		const { status, statusText } = response;
		try {
			const body = await response.json();
			if (body.errors?.length) {
				const firstError = body.errors[0];
				const err = new Error(firstError.message || `Auth request failed: ${status}`);
				(err as any).code = firstError.extensions?.code;
				(err as any).errors = body.errors;
				throw err;
			}
		} catch (e) {
			if (e instanceof Error && (e as any).errors) throw e;
		}
		throw new Error(`Auth request failed: ${status} ${statusText}`);
	}

	const result = await response.json();

	if (result.errors?.length) {
		const firstError = result.errors[0];
		const err = new Error(firstError.message || 'Auth mutation failed');
		(err as any).code = firstError.extensions?.code;
		(err as any).errors = result.errors;
		throw err;
	}

	return result.data as TResult;
}
