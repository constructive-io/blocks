import { describe, expect, it } from 'vitest';

import { createDocument } from '../envelope';
import type { UINode } from '../node';
import { collectVerificationGates, validateVerificationGates, type ServerVerificationGate } from '../verification';

function node(partial: Partial<UINode> & Pick<UINode, 'type' | 'key'>): UINode {
	return { props: {}, children: [], ...partial };
}

const signupForm = createDocument(
	node({
		type: 'AuthGate',
		key: 'gate',
		props: { providers: [], showPasskey: true, showPhone: true },
		children: [
			node({
				type: 'Form',
				key: 'form',
				children: [
					node({ type: 'ContactVerification', key: 'phone', props: { name: 'phone', channel: 'sms' } }),
					node({ type: 'BotChallenge', key: 'captcha', props: { name: 'captcha_token' } }),
					node({ type: 'StepUpGate', key: 'step-up', props: { methods: ['totp', 'sms'] } }),
				],
			}),
		],
	}),
	{ id: 'signup' },
);

const serverGates: ServerVerificationGate[] = [
	{ gate: 'RequireAuth', methods: ['password', 'passkey', 'sms'] },
	{ gate: 'VerifyCaptcha', field: 'captcha_token', provider: 'turnstile' },
	{ gate: 'VerifyOtp', field: 'phone', channel: 'sms' },
	{ gate: 'VerifyStepUp', methods: ['totp', 'sms'] },
];

const codes = (document: Parameters<typeof validateVerificationGates>[0], gates: ServerVerificationGate[]) =>
	validateVerificationGates(document, gates).map((issue) => `${issue.code}:${issue.nodeKey ?? issue.gate}`);

describe('verification gate contract', () => {
	it('lists the gates a document needs in server run order, whatever the node order', () => {
		expect(collectVerificationGates(signupForm)).toEqual([
			{ gate: 'RequireAuth', nodeKey: 'gate', methods: ['password', 'passkey', 'sms'] },
			{ gate: 'VerifyCaptcha', nodeKey: 'captcha', field: 'captcha_token', provider: 'turnstile' },
			{ gate: 'VerifyOtp', nodeKey: 'phone', field: 'phone', channel: 'sms' },
			{ gate: 'VerifyStepUp', nodeKey: 'step-up', methods: ['totp', 'sms'] },
		]);
	});

	it('accepts a document whose every challenge is backed by a server gate', () => {
		expect(validateVerificationGates(signupForm, serverGates)).toEqual([]);
	});

	it('rejects a challenge the server does not enforce', () => {
		expect(codes(signupForm, [])).toEqual([
			'missing-gate:gate',
			'missing-gate:captcha',
			'missing-gate:phone',
			'missing-gate:step-up',
		]);
	});

	it('does not let a gate for another field, channel or provider stand in', () => {
		expect(
			codes(signupForm, [
				serverGates[0],
				{ gate: 'VerifyCaptcha', field: 'captcha_token', provider: 'hcaptcha' },
				{ gate: 'VerifyOtp', field: 'phone', channel: 'email' },
				serverGates[3],
			]),
		).toEqual(['missing-gate:captcha', 'missing-gate:phone', 'unbacked-gate:VerifyCaptcha', 'unbacked-gate:VerifyOtp']);

		expect(
			codes(signupForm, [serverGates[0], serverGates[1], { gate: 'VerifyOtp', field: 'mobile', channel: 'sms' }, serverGates[3]]),
		).toEqual(['missing-gate:phone', 'unbacked-gate:VerifyOtp']);
	});

	it('rejects a sign-in or step-up method the server does not accept', () => {
		expect(
			codes(signupForm, [
				{ gate: 'RequireAuth', methods: ['password'] },
				serverGates[1],
				serverGates[2],
				{ gate: 'VerifyStepUp', methods: ['totp'] },
			]),
		).toEqual(['unsupported-method:gate', 'unsupported-method:step-up']);
	});

	it('rejects a proof that would never reach the server or names an option outside the contract', () => {
		const document = createDocument(
			node({
				type: 'Form',
				key: 'form',
				children: [
					node({ type: 'BotChallenge', key: 'captcha' }),
					node({ type: 'ContactVerification', key: 'contact', props: { name: 'contact', channel: 'pigeon' } }),
					node({ type: 'StepUpGate', key: 'step-up', props: { methods: ['totp', 'password'] } }),
				],
			}),
			{ id: 'broken' },
		);

		expect(codes(document, [{ gate: 'VerifyCaptcha', field: '' }, { gate: 'VerifyStepUp' }]).sort()).toEqual([
			'missing-field:captcha',
			'unbacked-gate:VerifyCaptcha',
			'unknown-option:contact',
			'unknown-option:step-up',
		]);
	});

	it('refuses a document when the server expects a proof nothing collects', () => {
		const plain = createDocument(node({ type: 'Form', key: 'form' }), { id: 'plain' });
		expect(codes(plain, [{ gate: 'VerifyCaptcha', field: 'captcha_token' }])).toEqual(['unbacked-gate:VerifyCaptcha']);
		expect(validateVerificationGates(plain, [{ gate: 'RequireAuth' }])).toEqual([]);
	});
});
