import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MfaCodeForm, type MfaCodeFormProps, type MfaCodeMode } from '../src/components/mfa-code-form';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.PointerEvent ??= MouseEvent as unknown as typeof PointerEvent;

let container: HTMLDivElement | undefined;
let root: Root | undefined;

afterEach(() => {
	act(() => root?.unmount());
	container?.remove();
	container = undefined;
	root = undefined;
});

async function render(props: MfaCodeFormProps) {
	if (!root) {
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	}
	await act(async () => root!.render(<MfaCodeForm {...props} />));
}

function button(label: string) {
	const match = [...container!.querySelectorAll('button')].find((item) => item.textContent === label);
	if (!match) throw new Error(`Missing button: ${label}`);
	return match;
}

const input = () => container!.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!;

describe('MfaCodeForm', () => {
	it('submits a complete code only and blocks both button and native form submission while busy', async () => {
		const onSubmit = vi.fn();
		const props: MfaCodeFormProps = { mode: 'code', codeLength: 4, value: '', onChange: vi.fn(), onSubmit };
		const submitForm = () => container!.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

		await render(props);
		expect(button('Verify').disabled).toBe(true);
		await act(async () => void submitForm());
		expect(onSubmit).not.toHaveBeenCalled();

		await render({ ...props, value: '1234' });
		await act(async () => button('Verify').click());
		expect(onSubmit).toHaveBeenCalledOnce();

		await render({ ...props, value: '1234', sending: true });
		expect(button('Verify').disabled).toBe(true);
		await act(async () => void submitForm());
		await render({ ...props, value: '1234', pending: true });
		expect(button('Verifying…').disabled).toBe(true);
		await act(async () => void submitForm());
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it('hands delivery, trust and mode selection to the host, and hides delivery and trust in recovery mode', async () => {
		const onSendCode = vi.fn();
		const onTrustDeviceChange = vi.fn();
		const onResend = vi.fn();
		const onSubmit = vi.fn();
		function Challenge() {
			const [mode, setMode] = useState<MfaCodeMode>('totp');
			const [value, setValue] = useState('');
			const [trustDevice, setTrustDevice] = useState(false);
			return (
				<MfaCodeForm
					mode={mode}
					value={value}
					onChange={setValue}
					onSubmit={onSubmit}
					onModeChange={(next) => { setValue(''); setMode(next); }}
					deliveryMethods={['email', 'sms']}
					onSendCode={onSendCode}
					onResend={onResend}
					trustDevice={trustDevice}
					onTrustDeviceChange={(checked) => { setTrustDevice(checked); onTrustDeviceChange(checked); }}
				/>
			);
		}
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
		await act(async () => root!.render(<Challenge />));
		await act(async () => button('Text me a code').click());
		expect(onSendCode).toHaveBeenCalledWith('sms');
		await act(async () => button('Resend').click());
		expect(onResend).toHaveBeenCalledOnce();
		const checkbox = container.querySelector<HTMLElement>('[role="checkbox"]')!;
		await act(async () => checkbox.click());
		expect(onTrustDeviceChange).toHaveBeenCalledWith(true);
		expect(checkbox.getAttribute('aria-checked')).toBe('true');
		await act(async () => button('Use a recovery code').click());
		expect(input().labels?.[0]?.textContent).toBe('Recovery code');
		expect(container.querySelector('[role="checkbox"]')).toBeNull();
		expect(container.textContent).not.toMatch(/Text me a code|Email me a code|Resend/);

		const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
		await act(async () => {
			setValue.call(input(), 'a1b2c3d4');
			input().dispatchEvent(new Event('input', { bubbles: true }));
		});
		await act(async () => button('Verify').click());
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it('announces a host error instead of a prior delivery notice and marks the code field invalid', async () => {
		const props: MfaCodeFormProps = { mode: 'code', value: '123456', onChange: vi.fn(), onSubmit: vi.fn(), notice: 'Code emailed.' };
		await render({ ...props, notice: undefined });
		const status = container!.querySelector('[role="status"]');
		expect(status?.textContent).toBe('');
		await render({ ...props, sending: true });
		expect(container!.querySelector('[role="status"]')).toBe(status);
		expect(status?.textContent).toBe('Sending a code…');
		expect(container!.querySelector('[role="alert"]')).toBeNull();
		await render(props);
		expect(container!.querySelector('[role="status"]')?.textContent).toBe('Code emailed.');
		expect(container!.querySelector('[role="status"]')).toBe(status);
		expect(container!.textContent?.split('Code emailed.')).toHaveLength(2);
		await render({ ...props, error: 'Code expired.' });
		expect(container!.querySelector('[role="alert"]')?.textContent).toBe('Code expired.');
		expect(container!.querySelector('[role="status"]')).toBe(status);
		expect(status?.textContent).toBe('');
		expect(container!.textContent).not.toContain('Code emailed.');
		expect(input().getAttribute('aria-invalid')).toBe('true');
		const descriptions = input().getAttribute('aria-describedby')!.split(' ');
		expect(descriptions.map((id) => document.getElementById(id)?.textContent)).toContain('Code expired.');
	});
});
