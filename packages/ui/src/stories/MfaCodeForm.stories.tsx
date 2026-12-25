import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';

import { MfaCodeForm, type MfaCodeFormProps, type MfaDeliveryMethod } from '../components/mfa-code-form';

const meta: Meta<typeof MfaCodeForm> = {
	title: 'UI/MfaCodeForm',
	component: MfaCodeForm,
	parameters: { layout: 'centered' },
	tags: ['autodocs'],
	args: { mode: 'totp', value: '', onChange: () => {}, onSubmit: () => {} },
};

export default meta;
type Story = StoryObj<typeof meta>;

function Challenge(args: MfaCodeFormProps) {
	const [mode, setMode] = useState(args.mode);
	const [value, setValue] = useState(args.value);
	const [trustDevice, setTrustDevice] = useState(false);
	const [notice, setNotice] = useState<string>();

	function sendCode(method: MfaDeliveryMethod) {
		setMode('code');
		setValue('');
		setNotice(method === 'email' ? 'Code emailed.' : 'Code texted.');
	}

	return (
		<MfaCodeForm
			{...args}
			className='w-80 max-w-full'
			mode={mode}
			value={value}
			onChange={setValue}
			onModeChange={(next) => {
				setMode(next);
				setValue('');
				setNotice(undefined);
			}}
			onSubmit={() => {
				setValue('');
				setNotice('Demo code submitted.');
			}}
			notice={notice}
			trustDevice={trustDevice}
			onTrustDeviceChange={setTrustDevice}
			deliveryMethods={['email', 'sms']}
			onSendCode={sendCode}
		/>
	);
}

export const SignIn: Story = {
	args: { align: 'center' },
	render: (args) => <Challenge {...args} />,
};

export const StepUpError: Story = {
	args: {
		mode: 'code',
		value: '123456',
		error: 'This code has expired. Request a new one.',
		layout: 'stack',
		onCancel: () => {},
		onResend: () => {},
		secondaryAction: { label: 'Use password', onClick: () => {} },
	},
};
