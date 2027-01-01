import { useEffect, useState } from 'react';

import type { UpdatesBridge, UpdateState } from '../types';

type WindowWithUpdatesBridge = Window & {
  constructive?: { updates?: UpdatesBridge };
  electron?: { updates?: UpdatesBridge };
};

export function resolveDefaultUpdatesBridge(): UpdatesBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithUpdatesBridge;
  return win.constructive?.updates ?? win.electron?.updates ?? null;
}

export function installUpdate(bridge?: UpdatesBridge | null): void {
  const target = bridge === undefined ? resolveDefaultUpdatesBridge() : bridge;
  if (!target) return;
  void target.install().catch((err: unknown) => {
    console.error('[updater] failed to install the update:', err);
  });
}

export function useUpdateState(bridge?: UpdatesBridge | null): UpdateState | null {
  const resolvedBridge = bridge === undefined ? resolveDefaultUpdatesBridge() : bridge;
  const [state, setState] = useState<UpdateState | null>(null);

  useEffect(() => {
    if (!resolvedBridge) {
      setState(null);
      return;
    }
    let active = true;
    const unsubscribe = resolvedBridge.onState((next) => {
      if (active) setState(next);
    });
    void resolvedBridge
      .getState()
      .then((next) => {
        if (active) setState(next);
      })
      .catch((err) => console.error('[updater] failed to read update state:', err));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [resolvedBridge]);

  return state;
}
