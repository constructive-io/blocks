import { Toaster } from '@constructive-io/ui/sonner';
import { type CSSProperties, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';

import type { UpdatesBridge } from '../types';

import { UpdateToast } from './update-toast';
import {
  shouldShowUpdateToast,
  UPDATE_TOAST_BOTTOM_OFFSET,
  UPDATE_TOAST_DISMISSED_KEY,
  UPDATE_TOAST_ID,
  UPDATE_TOAST_TOASTER_ID,
  updateToastDismissKey,
  updateToastVersion,
} from './update-toast-state';
import { installUpdate, resolveDefaultUpdatesBridge, useUpdateState } from './use-update-state';

export type UpdateToastHostProps = {
  theme?: 'light' | 'dark' | 'system';
  bridge?: UpdatesBridge | null;
  enabled?: boolean;
  bottomOffset?: number;
  leftOffset?: number;
  toasterId?: string;
  toastId?: string;
  dismissedStorageKey?: string;
};

function readDismissedVersion(storageKey: string): string | null {
  try {
    return window.sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function writeDismissedVersion(storageKey: string, version: string): void {
  try {
    window.sessionStorage.setItem(storageKey, version);
  } catch {
    // ignore disabled storage
  }
}

export function UpdateToastHost({
  theme,
  bridge,
  enabled = true,
  bottomOffset = UPDATE_TOAST_BOTTOM_OFFSET,
  leftOffset = 16,
  toasterId = UPDATE_TOAST_TOASTER_ID,
  toastId = UPDATE_TOAST_ID,
  dismissedStorageKey = UPDATE_TOAST_DISMISSED_KEY,
}: UpdateToastHostProps = {}) {
  const resolvedBridge = bridge === undefined ? resolveDefaultUpdatesBridge() : bridge;
  const state = useUpdateState(enabled ? resolvedBridge : null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const dismissedRef = useRef<string | null>(readDismissedVersion(dismissedStorageKey));
  const shownRef = useRef(false);

  const rememberDismissal = useCallback(() => {
    const key = updateToastDismissKey(stateRef.current);
    if (key === null) return;
    dismissedRef.current = key;
    writeDismissedVersion(dismissedStorageKey, key);
  }, [dismissedStorageKey]);

  const dismiss = useCallback(() => {
    rememberDismissal();
    shownRef.current = false;
    toast.dismiss(toastId);
  }, [rememberDismissal, toastId]);

  const restart = useCallback(() => {
    installUpdate(resolvedBridge);
  }, [resolvedBridge]);

  useEffect(() => {
    if (enabled && shouldShowUpdateToast(state, dismissedRef.current)) {
      const version = updateToastVersion(state);
      shownRef.current = true;
      toast.custom(
        () => <UpdateToast version={version} onDismiss={dismiss} onRestart={restart} />,
        {
          id: toastId,
          toasterId,
          duration: Infinity,
          onDismiss: () => {
            if (stateRef.current?.status === 'ready') rememberDismissal();
            shownRef.current = false;
          },
        },
      );
      return;
    }
    if (shownRef.current) {
      shownRef.current = false;
      toast.dismiss(toastId);
    }
  }, [enabled, state, dismiss, rememberDismissal, restart, toastId, toasterId]);

  if (!enabled || !resolvedBridge || typeof document === 'undefined' || !document.body) {
    return null;
  }

  return createPortal(
    <Toaster
      id={toasterId}
      theme={theme}
      containerAriaLabel="Update notifications"
      position="bottom-left"
      offset={{ left: leftOffset, bottom: bottomOffset }}
      mobileOffset={{ left: leftOffset, bottom: bottomOffset }}
      className="toaster group update-toaster"
      style={
        {
          '--width': '248px',
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
        } as CSSProperties
      }
    />,
    document.body,
  );
}
