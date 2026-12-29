'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import {
	collectVerificationGates,
	createDocument,
	type UIAction,
	type UIDocument,
	type UINode,
} from 'blocks-schema';
import { useMemo, useState } from 'react';

function node(
	spec: Omit<UINode, 'props' | 'children'> & Partial<Pick<UINode, 'props' | 'children'>>,
): UINode {
	return { props: {}, children: [], ...spec };
}

const handler = (name: string): UIAction => ({ type: 'handler', handler: name });

interface DemoState {
	authenticated: boolean;
	steppedUp: boolean;
	captcha: 'idle' | 'pending' | 'verified';
}

interface ShowcaseCardSpec {
	title: string;
	build: (state: DemoState) => UIDocument;
}

const SHOWCASE_CARDS: ShowcaseCardSpec[] = [
	{
		title: 'Contact verification: phone + SMS code',
		build: () =>
			createDocument(
				node({
					type: 'Form',
					key: 'phone-form',
					children: [
						node({
							type: 'ContactVerification',
							key: 'phone',
							props: { name: 'phone', label: 'Mobile number', channel: 'sms', required: true },
							actions: { sendCode: handler('sendSmsCode') },
						}),
					],
				}),
				{ id: 'contact-sms-demo' },
			),
	},
	{
		title: 'Contact verification: email + code',
		build: () =>
			createDocument(
				node({
					type: 'Form',
					key: 'email-form',
					children: [
						node({
							type: 'ContactVerification',
							key: 'email',
							props: { name: 'email', label: 'Work email', channel: 'email', required: true },
							actions: { sendCode: handler('sendEmailCode') },
						}),
					],
				}),
				{ id: 'contact-email-demo' },
			),
	},
	{
		title: 'Auth gate: sign in, passkey, or phone sign-up',
		build: ({ authenticated }) =>
			createDocument(
				node({
					type: 'AuthGate',
					key: 'gate',
					props: {
						authenticated,
						title: 'Sign in to continue',
						description: 'This form is for signed-in members.',
						providers: [],
						showPasskey: true,
						showPhone: true,
						showLoginLink: false,
					},
					actions: {
						signIn: handler('signIn'),
						passkey: handler('passkeySignIn'),
						phoneSendCode: handler('sendSignUpCode'),
						phoneVerify: handler('phoneSignUp'),
					},
					children: [
						node({
							type: 'Markdown',
							key: 'members',
							props: { content: 'You are signed in. The gated form renders here.' },
						}),
					],
				}),
				{ id: 'auth-gate-demo' },
			),
	},
	{
		title: 'Step-up: re-verify before a sensitive action',
		build: ({ steppedUp }) =>
			createDocument(
				node({
					type: 'StepUpGate',
					key: 'step-up',
					props: {
						verified: steppedUp,
						title: 'Confirm it’s you',
						description: 'Changing payout details needs a fresh verification.',
						methods: ['totp', 'sms', 'backup'],
						destination: '+1 ••• ••• 4812',
					},
					actions: { sendCode: handler('sendStepUpCode'), verify: handler('verifyStepUp') },
					children: [
						node({
							type: 'Markdown',
							key: 'payout',
							props: { content: 'Verified. The protected fields render here.' },
						}),
					],
				}),
				{ id: 'step-up-demo' },
			),
	},
	{
		title: 'Bot challenge',
		build: ({ captcha }) =>
			createDocument(
				node({
					type: 'Form',
					key: 'captcha-form',
					children: [
						node({
							type: 'BotChallenge',
							key: 'captcha',
							props: { name: 'captcha_token', label: 'Verification', provider: 'turnstile', status: captcha },
							actions: { verify: handler('runCaptcha') },
						}),
					],
				}),
				{ id: 'bot-challenge-demo' },
			),
	},
];

function describeGate(gate: ReturnType<typeof collectVerificationGates>[number]): string {
	switch (gate.gate) {
		case 'RequireAuth':
		case 'VerifyStepUp':
			return `${gate.gate} (${gate.methods.join(', ')})`;
		case 'VerifyCaptcha':
			return `${gate.gate} (${gate.provider} → ${gate.field})`;
		case 'VerifyOtp':
			return `${gate.gate} (${gate.channel} → ${gate.field})`;
	}
}

export function AuthVerificationShowcase() {
	const [state, setState] = useState<DemoState>({ authenticated: false, steppedUp: false, captcha: 'idle' });
	const [lastAction, setLastAction] = useState<string | null>(null);
	const cards = useMemo(
		() => SHOWCASE_CARDS.map((card) => ({ title: card.title, document: card.build(state) })),
		[state],
	);

	const onAction = (action: UIAction, trigger: string) => {
		setLastAction(`${trigger}: ${action.handler ?? action.flowId ?? ''}`);
		// The demo host trusts every proof. A real host sets these from its server gates.
		if (trigger === 'signIn' || trigger === 'passkey' || trigger === 'phoneVerify') {
			setState((current) => ({ ...current, authenticated: true }));
		}
		if (action.handler === 'runCaptcha') {
			// The node reports the outcome through `status`; a real host sets it once the provider answers.
			setState((current) => ({ ...current, captcha: 'pending' }));
			window.setTimeout(() => setState((current) => ({ ...current, captcha: 'verified' })), 600);
		}
		if (action.handler === 'verifyStepUp') {
			setState((current) => ({ ...current, steppedUp: true }));
		}
	};

	return (
		<main className="min-h-screen bg-background px-6 py-8 text-foreground">
			<div className="mx-auto flex max-w-6xl flex-col gap-8">
				<header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
					<div>
						<p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
							Constructive Blocks
						</p>
						<h1 className="mt-1 text-2xl font-semibold tracking-tight">Auth &amp; verification</h1>
						<p className="mt-1 text-sm text-muted-foreground">
							Each node collects a proof; the gate listed under it is what the server must enforce.
						</p>
					</div>
					{lastAction ? (
						<span
							data-testid="last-action"
							className="rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground"
						>
							{lastAction}
						</span>
					) : null}
				</header>

				<div className="grid grid-cols-1 gap-5 md:grid-cols-2">
					{cards.map((card) => (
						<div
							key={card.title}
							className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xs"
						>
							<h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{card.title}</h2>
							<DocumentRenderer document={card.document} registry={defaultBlockRegistry} onAction={onAction} />
							<p className="mt-auto border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
								Server gate: {collectVerificationGates(card.document).map(describeGate).join(', ')}
							</p>
						</div>
					))}
				</div>
			</div>
		</main>
	);
}
