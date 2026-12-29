import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	AccessControlField,
	ApiKeyField,
	AuthGate,
	MagicLinkCard,
	OtpInput,
	TotpSetupCard,
	TurnstileField,
	maskApiKey,
} from '../src/components/auth-security';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

async function mount(node: React.ReactNode) {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	await act(async () => {
		root!.render(node);
	});
	return container;
}

afterEach(async () => {
	if (root) {
		await act(async () => {
			root!.unmount();
		});
		root = null;
	}
	if (container) {
		container.remove();
		container = null;
	}
});

function buttonMatching(pattern: RegExp, scope: ParentNode = document): HTMLButtonElement {
	const match = Array.from(scope.querySelectorAll('button')).find((el) => {
		const text = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
		return pattern.test(text);
	});
	if (!match) throw new Error(`Missing button matching ${pattern}`);
	return match;
}

async function click(element: HTMLElement) {
	await act(async () => {
		element.click();
	});
}

async function setInputValue(input: HTMLInputElement, value: string) {
	await act(async () => {
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(new Event('change', { bubbles: true }));
	});
}

describe('auth-security components', () => {
	it('TurnstileField verifies via onVerify, emits token, and retries after error', async () => {
		const onChange = vi.fn();
		const onVerify = vi
			.fn<() => Promise<string>>()
			.mockRejectedValueOnce(new Error('Challenge timed out'))
			.mockResolvedValueOnce('0.ts_live_verified_token');

		const host = await mount(<TurnstileField onVerify={onVerify} onChange={onChange} />);

		await click(buttonMatching(/Verify you are human/i, host));
		expect(host.textContent).toContain('Challenge timed out');

		await click(buttonMatching(/Retry challenge/i, host));
		expect(onChange).toHaveBeenCalledWith('0.ts_live_verified_token');
		expect(host.textContent).toContain('Success!');
	});

	it('OtpInput accepts pasted 6-digit code, triggers onComplete, and runs resend cooldown', async () => {
		const onComplete = vi.fn();
		const onResend = vi.fn();
		const host = await mount(
			<OtpInput
				channel="email"
				destination="alex@studio.example"
				onComplete={onComplete}
				onResend={onResend}
				resendCooldownSeconds={30}
			/>,
		);

		const input = host.querySelector('input[aria-label="Email verification code"]') as HTMLInputElement;
		await setInputValue(input, '482910');
		expect(onComplete).toHaveBeenCalledWith('482910');

		await click(buttonMatching(/Resend code/i, host));
		expect(onResend).toHaveBeenCalledTimes(1);
		expect(host.textContent).toContain('Resend in 30s');
	});

	it('MagicLinkCard validates email, sends link, shows inbox state, and resets', async () => {
		const onSend = vi.fn();
		const host = await mount(<MagicLinkCard onSend={onSend} />);

		const emailInput = host.querySelector('input[type="email"]') as HTMLInputElement;
		await setInputValue(emailInput, 'not-an-email');
		await click(buttonMatching(/Send magic link/i, host));
		expect(host.textContent).toContain('Enter a valid email address.');
		expect(onSend).not.toHaveBeenCalled();

		await setInputValue(emailInput, 'dan@constructive.io');
		await click(buttonMatching(/Send magic link/i, host));
		expect(onSend).toHaveBeenCalledWith('dan@constructive.io');
		expect(host.textContent).toContain('Check your inbox');

		await click(buttonMatching(/Use another email/i, host));
		expect(buttonMatching(/Send magic link/i, host)).toBeDefined();
	});

	it('AuthGate gates content with /login?next= link, OAuth click, and renders children when authenticated', async () => {
		const onProviderClick = vi.fn();
		const host = await mount(
			<AuthGate
				authenticated={false}
				loginPath="/login"
				nextPath="/workspace/forms?tab=security"
				onProviderClick={onProviderClick}
			>
				<div>Protected form body</div>
			</AuthGate>,
		);

		expect(host.textContent).not.toContain('Protected form body');
		const link = host.querySelector('a') as HTMLAnchorElement;
		expect(link.getAttribute('href')).toBe('/login?next=%2Fworkspace%2Fforms%3Ftab%3Dsecurity');

		await click(buttonMatching(/Continue with Google/i, host));
		expect(onProviderClick).toHaveBeenCalledWith('google');

		await act(async () => {
			root!.render(
				<AuthGate authenticated={true}>
					<div>Protected form body</div>
				</AuthGate>,
			);
		});
		expect(host.textContent).toContain('Protected form body');
	});

	it('AccessControlField toggles audience and individual verification gates', async () => {
		const onChange = vi.fn();
		const host = await mount(<AccessControlField onChange={onChange} />);

		await click(buttonMatching(/Anyone \(anonymous\)/i, host));
		expect(onChange).toHaveBeenLastCalledWith({
			audience: 'anonymous',
			gates: { turnstile: false, emailOtp: false, smsOtp: false, magicLink: false, totp: false },
		});

		const turnstileSwitch = Array.from(host.querySelectorAll('label')).find((l) =>
			l.textContent?.includes('Cloudflare Turnstile'),
		)!;
		await click(turnstileSwitch);
		expect(onChange).toHaveBeenLastCalledWith({
			audience: 'anonymous',
			gates: { turnstile: true, emailOtp: false, smsOtp: false, magicLink: false, totp: false },
		});
	});

	it('TotpSetupCard verifies 6-digit code and reveals recovery codes', async () => {
		const onVerify = vi.fn();
		const host = await mount(
			<TotpSetupCard
				issuer="Constructive"
				accountName="dan@constructive.io"
				secret="JBSWY3DPEHPK3PXP"
				recoveryCodes={['A4F9-2K8M', 'C7P2-9X4L']}
				onVerify={onVerify}
			/>,
		);

		expect(host.textContent).not.toContain('A4F9-2K8M');
		const otp = host.querySelector('input[aria-label="Authenticator verification code"]') as HTMLInputElement;
		await setInputValue(otp, '123456');
		await click(buttonMatching(/Verify & enable/i, host));

		expect(onVerify).toHaveBeenCalledWith('123456');
		expect(host.textContent).toContain('A4F9-2K8M');
		expect(host.textContent).toContain('Enabled');
	});

	it('ApiKeyField masks secret, reveals/hides, rotates, and toggles permission scopes', async () => {
		const onChange = vi.fn();
		const onScopesChange = vi.fn();
		const onRotate = vi.fn().mockResolvedValue('sk_live_rotated_new_secret_9876');

		const host = await mount(
			<ApiKeyField
				defaultValue="sk_live_abcdef1234567890z9x8"
				onChange={onChange}
				onRotate={onRotate}
				scopes={['read:records', 'write:records']}
				defaultSelectedScopes={['read:records']}
				onScopesChange={onScopesChange}
			/>,
		);

		expect(maskApiKey('sk_live_abcdef1234567890z9x8')).toBe('sk_live_••••••••••••z9x8');
		const input = host.querySelector('input[type="text"]') as HTMLInputElement;
		expect(input.value).toBe('sk_live_••••••••••••z9x8');

		await click(buttonMatching(/Reveal API key/i, host));
		expect(input.value).toBe('sk_live_abcdef1234567890z9x8');

		await click(buttonMatching(/^Rotate$/i, host));
		expect(onRotate).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith('sk_live_rotated_new_secret_9876');

		await click(buttonMatching(/^write:records$/i, host));
		expect(onScopesChange).toHaveBeenCalledWith(['read:records', 'write:records']);
	});
});
