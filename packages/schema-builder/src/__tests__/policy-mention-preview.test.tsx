import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PolicyMentionPreview, usePolicyType } from '../policies';

function Preview({ diagramKey, onLearnMore }: { diagramKey?: string; onLearnMore: () => void }) {
  const { policyType } = usePolicyType('AuthzRelatedMemberList');
  if (!policyType) throw new Error('Related Member List policy not found');

  return (
    <PolicyMentionPreview
      policyType={diagramKey ? { ...policyType, diagramKey } : policyType}
      onLearnMore={onLearnMore}
    />
  );
}

afterEach(cleanup);

describe('PolicyMentionPreview', () => {
  it('renders a related-table policy without a schema builder and hands off Know More', () => {
    const onLearnMore = vi.fn();
    render(<Preview onLearnMore={onLearnMore} />);

    expect(screen.getByText('Related Member List')).toBeTruthy();
    expect(screen.getByText('members[]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Know More' }));
    expect(onLearnMore).toHaveBeenCalledOnce();
  });

  it('keeps the policy summary and action when no diagram is registered', () => {
    render(<Preview diagramKey="no-registered-diagram" onLearnMore={() => {}} />);

    expect(screen.getByText('Related Member List')).toBeTruthy();
    expect(screen.queryByText('members[]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Know More' })).toBeTruthy();
  });
});
