'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  getPolicyKnowMoreContent,
  PolicyMentionPreview,
  usePolicyTypes,
  type MergedPolicyType,
} from '@constructive-io/schema-builder/policies';

const EXAMPLE_POLICY_NAMES = ['AuthzDirectOwner', 'AuthzRelatedMemberList'];

export function PolicyMentionShowcase() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { policyTypes } = usePolicyTypes();
  const [selectedPolicy, setSelectedPolicy] = useState<MergedPolicyType>();
  const details = selectedPolicy && getPolicyKnowMoreContent(selectedPolicy.name);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section aria-labelledby="policy-mention-showcase-title" className="py-4">
      <p className="text-xs font-medium text-muted-foreground">Policies</p>
      <h2 id="policy-mention-showcase-title" className="text-base font-semibold">
        Policy mention previews
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Use a compact preview in chat to explain who can access a row.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {policyTypes.filter((policy) => EXAMPLE_POLICY_NAMES.includes(policy.name)).map((policy) => (
          <div key={policy.name} className="min-w-0 max-w-full rounded-xl border bg-card p-3">
            <PolicyMentionPreview
              colorMode={mounted && resolvedTheme === 'dark' ? 'dark' : 'light'}
              onLearnMore={() => setSelectedPolicy(policy)}
              policyType={policy}
            />
          </div>
        ))}
      </div>
      <div aria-live="polite">
        {selectedPolicy && details && (
          <div className="mt-3 max-w-2xl rounded-xl border bg-card p-3">
            <h3 className="text-sm font-semibold">{selectedPolicy.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{details.vibeCheck}</p>
          </div>
        )}
      </div>
    </section>
  );
}
