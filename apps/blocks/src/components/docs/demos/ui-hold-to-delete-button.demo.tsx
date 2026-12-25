'use client';

import { useEffect, useState } from 'react';
import { HoldToDeleteButton } from '@constructive-io/ui/hold-to-delete-button';

import { Demo } from '@/components/docs/showcase-kit';

function useFakeDeletion() {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!deleting) return;
    const timer = window.setTimeout(() => setDeleting(false), 1500);
    return () => window.clearTimeout(timer);
  }, [deleting]);

  return { deleting, onComplete: () => setDeleting(true) };
}

export function BasicHoldToDeleteButtonDemo() {
  const deletion = useFakeDeletion();

  return (
    <Demo>
      <HoldToDeleteButton {...deletion} />
    </Demo>
  );
}

export function HoldToDeleteButtonLabelsDemo() {
  const deletion = useFakeDeletion();

  return (
    <Demo>
      <HoldToDeleteButton
        {...deletion}
        label="Hold to delete project"
        deletingLabel="Deleting project…"
        holdDuration={2500}
      />
    </Demo>
  );
}

export function DisabledHoldToDeleteButtonDemo() {
  return (
    <Demo>
      <HoldToDeleteButton disabled onComplete={() => {}} />
    </Demo>
  );
}

export function BlockDemo() {
  return <BasicHoldToDeleteButtonDemo />;
}
