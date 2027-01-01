import type { UpdateState } from '../types';

export const UPDATE_TOAST_ID = 'update-ready';
export const UPDATE_TOAST_TOASTER_ID = 'update';
export const UPDATE_TOAST_DISMISSED_KEY = 'update-toast-dismissed';
export const UNKNOWN_UPDATE_VERSION = 'unknown';
// Bottom offset for the update toast: the sidebar footer height plus an 8 px gap.
export const UPDATE_TOAST_BOTTOM_OFFSET = 57;

export function updateToastVersion(state: UpdateState | null): string | null {
  if (!state || state.status !== 'ready') return null;
  return state.version ?? null;
}

export function updateToastDismissKey(state: UpdateState | null): string | null {
  if (!state || state.status !== 'ready') return null;
  return state.version ?? UNKNOWN_UPDATE_VERSION;
}

export function shouldShowUpdateToast(
  state: UpdateState | null,
  dismissedVersion: string | null,
): boolean {
  if (state?.status === 'ready' && state.quiet) return false;
  const key = updateToastDismissKey(state);
  return key !== null && dismissedVersion !== key;
}
