import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useTheme } from 'next-themes';

import { PolicyMentionShowcase } from './policy-mention-showcase';

vi.mock('next-themes', () => ({ useTheme: vi.fn() }));

it('hydrates without a mismatch and switches diagrams to the resolved dark theme', async () => {
  const theme = vi.mocked(useTheme);
  theme.mockReturnValue({ themes: [], setTheme: vi.fn() });
  const container = document.createElement('div');
  container.innerHTML = renderToString(<PolicyMentionShowcase />);
  const artwork = () => Array.from(container.querySelectorAll('svg'), (svg) => svg.outerHTML);
  const serverArtwork = artwork();
  const onRecoverableError = vi.fn();
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  let root: Root | undefined;

  try {
    theme.mockReturnValue({ themes: [], setTheme: vi.fn(), resolvedTheme: 'dark' });
    await act(async () => {
      root = hydrateRoot(container, <PolicyMentionShowcase />, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(artwork()).not.toEqual(serverArtwork);
  } finally {
    await act(async () => root?.unmount());
    consoleError.mockRestore();
  }
});
