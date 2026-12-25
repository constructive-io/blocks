import { definePrimitiveDocs } from '@/lib/primitive-docs';

export const mfaCodeFormDocs = definePrimitiveDocs({
  name: 'mfa-code-form',
  stateModel: 'host-owned',
  whenToUse: [
    'Use MFA Code Form to ask for a second factor during sign-in or to verify identity again before a sensitive action.',
    'Use Input OTP alone when you only need the numeric input, not a verification workflow.',
  ],
  usage: {
    demo: 'BlockDemo',
    description: 'Pick a delivery channel or switch to a recovery code. Try the sample code or enter a different one to see how the form reports an error.',
  },
  state: {
    title: 'Host-owned challenge state',
    description: 'Keep verification, delivery, and device-trust policy in your application. Control mode and value, clear the code when the factor changes, and pass the result back as an error or notice.',
  },
  examples: [
    {
      title: 'Step-up verification',
      description: 'Use delivered-code mode with resend and an optional password fallback. The host decides which methods are available.',
      demo: 'StepUpMfaCodeFormDemo',
    },
  ],
  accessibility: [
    'The numeric OTP is one labeled, autofillable field that supports typing, selection, and paste.',
    'Errors are announced as alerts and associated with the input. Delivery and other notices are announced as status updates.',
  ],
  api: [
    {
      name: 'MfaCodeForm',
      description: 'A controlled form for a code challenge. It never sends a code or grants access on its own.',
      props: [
        { name: 'mode', type: "'totp' | 'backup' | 'code'", required: true, description: 'Authenticator, recovery, or delivered-code mode. Recovery codes are 8 or 32 hexadecimal characters.' },
        { name: 'value', type: 'string', required: true, description: 'Current code.' },
        { name: 'onChange', type: '(value: string) => void', required: true, description: 'Updates the controlled code.' },
        { name: 'onSubmit', type: '() => void', required: true, description: 'Starts host verification when the code has the expected format.' },
        { name: 'onModeChange', type: "(mode: 'totp' | 'backup') => void", description: 'Adds an authenticator/recovery switch. The host switches to delivered-code mode after sending.' },
        { name: 'onCancel', type: '() => void', description: 'Adds a cancel action.' },
        { name: 'pending', type: 'boolean', default: 'false', description: 'Blocks interaction while verifying.' },
        { name: 'sending', type: 'boolean', default: 'false', description: 'Blocks interaction and announces delivery in progress.' },
        { name: 'error', type: 'string | null', description: 'Verification or delivery error.' },
        { name: 'notice', type: 'string | null', description: 'Status message shown when there is no error.' },
        { name: 'label', type: 'string', description: 'Overrides the mode-specific input label.' },
        { name: 'accountLabel', type: 'string', description: 'Names the account being verified.' },
        { name: 'description', type: 'string', description: 'Overrides the mode-specific instructions.' },
        { name: 'codeLength', type: 'number', default: '6', description: 'Number of digits required outside recovery mode.' },
        { name: 'align', type: "'start' | 'center'", default: "'start'", description: 'Aligns the field and secondary actions.' },
        { name: 'layout', type: "'default' | 'stack'", default: "'default'", description: 'Stack layout places Cancel before Verify and aligns those actions to the end.' },
        { name: 'trustDevice', type: 'boolean', default: 'false', description: 'Controlled checkbox value.' },
        { name: 'onTrustDeviceChange', type: '(checked: boolean) => void', description: 'Adds a trust checkbox outside recovery mode.' },
        { name: 'trustDeviceLabel', type: 'string', default: "'Trust this device'", description: 'Trust checkbox label.' },
        { name: 'deliveryMethods', type: "readonly ('email' | 'sms')[]", description: 'Delivery channels offered outside recovery mode.' },
        { name: 'onSendCode', type: "(method: 'email' | 'sms') => void", description: 'Runs when a delivery channel is chosen.' },
        { name: 'onResend', type: '() => void', description: 'Adds a resend action outside recovery mode.' },
        { name: 'resendLabel', type: 'string', default: "'Resend'", description: 'Resend button label.' },
        { name: 'secondaryAction', type: '{ label: string; onClick: () => void }', description: 'Adds a host-provided alternative such as a password fallback.' },
        { name: 'submitLabel', type: 'string', default: "'Verify'", description: 'Submit button label.' },
        { name: 'pendingLabel', type: 'string', default: "'Verifying…'", description: 'Submit button label while verifying.' },
        { name: 'cancelLabel', type: 'string', default: "'Cancel'", description: 'Cancel button label.' },
        { name: 'className', type: 'string', description: 'Classes applied to the form.' },
      ],
    },
  ],
});
