'use client';

import { useState } from 'react';
import { MfaCodeForm, type MfaCodeMode, type MfaDeliveryMethod } from '@constructive-io/ui/mfa-code-form';

import { Demo } from '@/components/docs/showcase-kit';

function VerificationDemo({ stepUp = false }: { stepUp?: boolean }) {
  const [mode, setMode] = useState<MfaCodeMode>(stepUp ? 'code' : 'totp');
  const [value, setValue] = useState('');
  const [trustDevice, setTrustDevice] = useState(false);
  const [delivery, setDelivery] = useState<MfaDeliveryMethod>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function reset(next: MfaCodeMode) {
    setMode(next);
    setValue('');
    setError('');
    setNotice('');
    setDelivery(undefined);
  }

  function sendCode(method: MfaDeliveryMethod) {
    reset('code');
    setDelivery(method);
    setNotice(`Demo code sent by ${method === 'email' ? 'email' : 'text message'}.`);
  }

  return (
    <Demo>
      <div className="w-full max-w-sm space-y-4">
        <p className="text-sm text-muted-foreground">
          Try <code>123456</code>{!stepUp && <> or <code>A1B2C3D4</code> as a recovery code</>}. No message is sent.
        </p>
        <MfaCodeForm
          mode={mode}
          value={value}
          onChange={(next) => {
            setValue(next);
            setError('');
            setNotice('');
          }}
          onSubmit={() => {
            const valid = mode === 'backup' ? value.trim().toUpperCase() === 'A1B2C3D4' : value === '123456';
            if (valid) {
              setValue('');
              setNotice('Code verified.');
            } else {
              setError('That code didn’t match. Try again.');
            }
          }}
          onModeChange={stepUp ? undefined : reset}
          onCancel={() => reset(stepUp ? 'code' : 'totp')}
          error={error}
          notice={notice}
          trustDevice={trustDevice}
          onTrustDeviceChange={stepUp ? undefined : setTrustDevice}
          deliveryMethods={['email', 'sms']}
          onSendCode={sendCode}
          onResend={delivery ? () => sendCode(delivery) : undefined}
          layout={stepUp ? 'stack' : 'default'}
          secondaryAction={stepUp ? {
            label: 'Use password',
            onClick: () => {
              reset('code');
              setNotice('The host would open a password prompt.');
            },
          } : undefined}
        />
      </div>
    </Demo>
  );
}

export function StepUpMfaCodeFormDemo() {
  return <VerificationDemo stepUp />;
}

export function BlockDemo() {
  return <VerificationDemo />;
}
