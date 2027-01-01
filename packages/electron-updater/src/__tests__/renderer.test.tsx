import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  shouldShowUpdateToast,
  UNKNOWN_UPDATE_VERSION,
  UpdateToast,
  UpdateToastHost,
  updateToastDismissKey,
  updateToastVersion,
  useUpdateState,
} from '../renderer';
import type { UpdatesBridge, UpdateState } from '../types';

function createMockBridge(initialState: UpdateState) {
  let listener: ((state: UpdateState) => void) | null = null;
  const install = vi.fn(async () => undefined);
  const bridge: UpdatesBridge = {
    getState: vi.fn(async () => initialState),
    check: vi.fn(async () => ({ status: 'up-to-date' as const })),
    getVersion: vi.fn(async () => '1.0.0'),
    install,
    onState: vi.fn((handler) => {
      listener = handler;
      return () => {
        listener = null;
      };
    }),
  };
  return {
    bridge,
    install,
    emit: (next: UpdateState) => listener?.(next),
  };
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe('update toast state helpers', () => {
  it('shows only when ready, not quiet, and not dismissed for that version', () => {
    expect(shouldShowUpdateToast(null, null)).toBe(false);
    expect(shouldShowUpdateToast({ status: 'idle' }, null)).toBe(false);
    expect(shouldShowUpdateToast({ status: 'ready', version: '1.2.0', quiet: true }, null)).toBe(
      false,
    );
    expect(shouldShowUpdateToast({ status: 'ready', version: '1.2.0' }, null)).toBe(true);
    expect(shouldShowUpdateToast({ status: 'ready', version: '1.2.0' }, '1.2.0')).toBe(false);
    expect(shouldShowUpdateToast({ status: 'ready', version: '1.3.0' }, '1.2.0')).toBe(true);
    expect(updateToastVersion({ status: 'ready' })).toBeNull();
    expect(updateToastDismissKey({ status: 'ready' })).toBe(UNKNOWN_UPDATE_VERSION);
  });
});

describe('useUpdateState and UpdateToast', () => {
  it('reads initial state and subscribes to live updates from the bridge', async () => {
    const mock = createMockBridge({ status: 'checking' });

    function Probe() {
      const state = useUpdateState(mock.bridge);
      return <div data-testid="state">{state?.status ?? 'none'}</div>;
    }

    render(<Probe />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('state').textContent).toBe('checking');

    act(() => {
      mock.emit({ status: 'ready', version: '2.0.0' });
    });
    expect(screen.getByTestId('state').textContent).toBe('ready');
  });

  it('wires Restart and Later buttons on UpdateToast', () => {
    const onDismiss = vi.fn();
    const onRestart = vi.fn();
    render(<UpdateToast version="2.0.0" onDismiss={onDismiss} onRestart={onRestart} />);
    expect(screen.getByText('Update ready')).toBeTruthy();
    expect(screen.getByText('2.0.0')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('returns null from UpdateToastHost when disabled or when no bridge is present', () => {
    const { container } = render(<UpdateToastHost bridge={null} />);
    expect(container.innerHTML).toBe('');
  });
});
