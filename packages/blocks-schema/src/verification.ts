/**
 * The contract between challenge nodes in a document and the gates a server
 * runs before it accepts a submission.
 *
 * A challenge node only collects a proof (a captcha token, a code, a session).
 * It never authorizes anything: the host declares the gates it enforces, and a
 * document whose challenge has no matching gate must be rejected, because the
 * challenge would be decorative. Gate credentials and provider secrets stay
 * with the host and never appear in a document.
 */

import type { UIDocument } from './envelope';
import { walkNodes, type UINode } from './node';

/** Gates in the order a server runs them, cheapest and least revealing first. */
export const VERIFICATION_GATE_TYPES = ['RequireAuth', 'VerifyCaptcha', 'VerifyOtp', 'VerifyStepUp'] as const;
export type VerificationGateType = (typeof VERIFICATION_GATE_TYPES)[number];

export const CAPTCHA_PROVIDERS = ['turnstile', 'hcaptcha', 'recaptcha'] as const;
export type CaptchaProvider = (typeof CAPTCHA_PROVIDERS)[number];

export const OTP_CHANNELS = ['sms', 'email'] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

export const AUTH_METHODS = ['password', 'provider', 'passkey', 'sms'] as const;
export type AuthMethod = (typeof AUTH_METHODS)[number];

export const STEP_UP_METHODS = ['totp', 'sms', 'email', 'backup'] as const;
export type StepUpMethod = (typeof STEP_UP_METHODS)[number];

interface GateBase {
	/** Key of the challenge node that collects the proof. */
	nodeKey: string;
}

export interface RequireAuthGate extends GateBase {
	gate: 'RequireAuth';
	/** Ways the node lets a visitor sign in. */
	methods: AuthMethod[];
}

export interface VerifyCaptchaGate extends GateBase {
	gate: 'VerifyCaptcha';
	/** Submission field carrying the provider token. */
	field: string;
	provider: CaptchaProvider;
}

export interface VerifyOtpGate extends GateBase {
	gate: 'VerifyOtp';
	/**
	 * Submission field carrying the proof. A `ContactVerification` field holds
	 * `{ channel, destination, code }`; an `OtpInput` field holds the code alone.
	 */
	field: string;
	channel: OtpChannel;
}

export interface VerifyStepUpGate extends GateBase {
	gate: 'VerifyStepUp';
	/** Factors the node offers. */
	methods: StepUpMethod[];
}

export type VerificationGateRequirement = RequireAuthGate | VerifyCaptchaGate | VerifyOtpGate | VerifyStepUpGate;

/** A gate the server enforces for a document, declared by the host. */
export interface ServerVerificationGate {
	gate: VerificationGateType;
	/** For `VerifyCaptcha` and `VerifyOtp`: the submission field the gate reads. */
	field?: string;
	/** For `VerifyCaptcha`. */
	provider?: CaptchaProvider;
	/** For `VerifyOtp`. */
	channel?: OtpChannel;
	/** For `RequireAuth` and `VerifyStepUp`: the methods the server accepts. */
	methods?: readonly string[];
}

export type VerificationGateIssueCode =
	| 'missing-gate'
	| 'missing-field'
	| 'unsupported-method'
	| 'unknown-option'
	| 'unbacked-gate';

export interface VerificationGateIssue {
	code: VerificationGateIssueCode;
	gate: VerificationGateType;
	nodeKey?: string;
	message: string;
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T | null {
	if (value === undefined) return fallback;
	return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function pickList<T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] | null {
	if (value === undefined) return fallback;
	if (!Array.isArray(value) || value.length === 0) return null;
	const known = value.filter((item): item is T => (allowed as readonly unknown[]).includes(item));
	return known.length === value.length ? known : null;
}

function fieldName(node: UINode): string {
	return typeof node.props.name === 'string' ? node.props.name : '';
}

function authMethods(node: UINode): AuthMethod[] {
	const methods: AuthMethod[] = [];
	if (node.props.showEmailPassword !== false) methods.push('password');
	// The renderer shows its default providers unless the node passes an empty list.
	if (!Array.isArray(node.props.providers) || node.props.providers.length > 0) methods.push('provider');
	if (node.props.showPasskey === true) methods.push('passkey');
	if (node.props.showPhone === true) methods.push('sms');
	return methods;
}

interface Scan {
	gates: VerificationGateRequirement[];
	issues: VerificationGateIssue[];
}

function scan(root: UINode): Scan {
	const gates: VerificationGateRequirement[] = [];
	const issues: VerificationGateIssue[] = [];
	const unknown = (gate: VerificationGateType, node: UINode, prop: string) => {
		issues.push({
			code: 'unknown-option',
			gate,
			nodeKey: node.key,
			message: `${node.type} "${node.key}" has an unsupported \`${prop}\`.`,
		});
	};

	for (const node of walkNodes(root)) {
		switch (node.type) {
			case 'AuthGate':
			case 'SignInPrompt':
				gates.push({ gate: 'RequireAuth', nodeKey: node.key, methods: authMethods(node) });
				break;
			case 'TurnstileField':
			case 'BotChallenge': {
				const provider = pick(node.props.provider, CAPTCHA_PROVIDERS, 'turnstile');
				if (!provider) unknown('VerifyCaptcha', node, 'provider');
				else gates.push({ gate: 'VerifyCaptcha', nodeKey: node.key, field: fieldName(node), provider });
				break;
			}
			case 'ContactVerification': {
				const channel = pick(node.props.channel, OTP_CHANNELS, 'sms');
				if (!channel) unknown('VerifyOtp', node, 'channel');
				else gates.push({ gate: 'VerifyOtp', nodeKey: node.key, field: fieldName(node), channel });
				break;
			}
			case 'OtpInput': {
				// An authenticator code is a second factor, not proof of a contact address.
				if (node.props.channel === 'totp') {
					gates.push({ gate: 'VerifyStepUp', nodeKey: node.key, methods: ['totp'] });
					break;
				}
				const channel = pick(node.props.channel, OTP_CHANNELS, 'email');
				if (!channel) unknown('VerifyOtp', node, 'channel');
				else gates.push({ gate: 'VerifyOtp', nodeKey: node.key, field: fieldName(node), channel });
				break;
			}
			case 'StepUpGate': {
				const methods = pickList(node.props.methods, STEP_UP_METHODS, ['totp']);
				if (!methods) unknown('VerifyStepUp', node, 'methods');
				else gates.push({ gate: 'VerifyStepUp', nodeKey: node.key, methods });
				break;
			}
			default:
		}
	}

	for (const gate of gates) {
		if ((gate.gate === 'VerifyCaptcha' || gate.gate === 'VerifyOtp') && !gate.field) {
			issues.push({
				code: 'missing-field',
				gate: gate.gate,
				nodeKey: gate.nodeKey,
				message: `Challenge "${gate.nodeKey}" needs a \`name\` so its proof is submitted to the ${gate.gate} gate.`,
			});
		}
	}

	const rank = (gate: VerificationGateRequirement) => VERIFICATION_GATE_TYPES.indexOf(gate.gate);
	gates.sort((a, b) => rank(a) - rank(b));
	return { gates, issues };
}

/**
 * The gates a document's challenge nodes ask the server to enforce, in the
 * order a server should run them.
 */
export function collectVerificationGates(document: UIDocument | UINode): VerificationGateRequirement[] {
	return scan('page' in document ? document.page : document).gates;
}

function backs(server: ServerVerificationGate, required: VerificationGateRequirement): boolean {
	if (server.gate !== required.gate) return false;
	// A proof with no field name is never submitted, so nothing can back it.
	if ((required.gate === 'VerifyCaptcha' || required.gate === 'VerifyOtp') && !required.field) return false;
	switch (required.gate) {
		case 'VerifyCaptcha':
			return server.field === required.field && (server.provider ?? 'turnstile') === required.provider;
		case 'VerifyOtp':
			return server.field === required.field && server.channel === required.channel;
		default:
			return true;
	}
}

/**
 * Check a document's challenges against the gates the server enforces. Any
 * issue means the document must not be published.
 *
 * - `missing-gate`: a challenge node has no server gate reading its proof.
 * - `missing-field`: a captcha or code challenge has no `name` to submit under.
 * - `unsupported-method`: the node offers a sign-in or step-up method the server does not accept.
 * - `unknown-option`: the node names a provider, channel or method outside the contract.
 * - `unbacked-gate`: the server expects a captcha or code proof no node collects,
 *   so every submission would be refused.
 */
export function validateVerificationGates(
	document: UIDocument | UINode,
	serverGates: readonly ServerVerificationGate[],
): VerificationGateIssue[] {
	const { gates, issues } = scan('page' in document ? document.page : document);
	const found = [...issues];

	for (const required of gates) {
		if ((required.gate === 'VerifyCaptcha' || required.gate === 'VerifyOtp') && !required.field) continue;
		const server = serverGates.find((candidate) => backs(candidate, required));
		if (!server) {
			found.push({
				code: 'missing-gate',
				gate: required.gate,
				nodeKey: required.nodeKey,
				message: `Challenge "${required.nodeKey}" has no ${required.gate} gate on the server, so it would not be enforced.`,
			});
			continue;
		}
		if (required.gate === 'RequireAuth' || required.gate === 'VerifyStepUp') {
			const accepted = server.methods;
			const refused = accepted ? required.methods.filter((method) => !accepted.includes(method)) : [];
			if (refused.length > 0) {
				found.push({
					code: 'unsupported-method',
					gate: required.gate,
					nodeKey: required.nodeKey,
					message: `"${required.nodeKey}" offers ${refused.join(', ')}, which the ${required.gate} gate does not accept.`,
				});
			}
		}
	}

	for (const server of serverGates) {
		if (server.gate !== 'VerifyCaptcha' && server.gate !== 'VerifyOtp') continue;
		if (!gates.some((required) => backs(server, required))) {
			found.push({
				code: 'unbacked-gate',
				gate: server.gate,
				message: `The ${server.gate} gate reads \`${server.field ?? ''}\`, but no challenge in the document collects it.`,
			});
		}
	}

	return found;
}
