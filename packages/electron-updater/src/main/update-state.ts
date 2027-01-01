import type { UpdateState } from '../types';
import {
  UPDATE_REASON_DEV_BUILD,
  UPDATE_REASON_MACOS_ONLY,
  UPDATE_REASON_NO_FEED,
} from '../update-copy';

export type { UpdateState };

export type UpdaterEvent =
  | { type: 'checking-for-update' }
  | { type: 'update-available'; quiet?: true }
  | { type: 'update-not-available' }
  | { type: 'update-downloaded'; version?: string; quiet?: true }
  | { type: 'error'; message: string };

export const IDLE_UPDATE_STATE: UpdateState = { status: 'idle' };

export function reduceUpdateState(state: UpdateState, event: UpdaterEvent): UpdateState {
  if (state.status === 'unsupported') return state;
  if (event.type === 'update-downloaded') {
    const quiet =
      event.quiet === true || (state.status === 'downloading' && state.quiet === true);
    return {
      status: 'ready',
      ...(event.version ? { version: event.version } : {}),
      ...(quiet ? { quiet: true } : {}),
    };
  }
  // A downloaded update stays ready until the user restarts, even if a later
  // background check reports something else.
  if (state.status === 'ready') return state;
  switch (event.type) {
    case 'checking-for-update':
      return { status: 'checking' };
    case 'update-available':
      return {
        status: 'downloading',
        ...(event.quiet ? { quiet: true } : {}),
      };
    case 'update-not-available':
      return { status: 'up-to-date' };
    case 'error':
      return { status: 'error', message: event.message };
  }
}

export type UpdateSupportInput = {
  platform: string;
  isPackaged: boolean;
  feedUrl: string | null;
};

export type UpdateSupport = { supported: true } | { supported: false; reason: string };

export function resolveUpdateSupport(input: UpdateSupportInput): UpdateSupport {
  if (input.platform !== 'darwin') {
    return { supported: false, reason: UPDATE_REASON_MACOS_ONLY };
  }
  if (!input.isPackaged) {
    return { supported: false, reason: UPDATE_REASON_DEV_BUILD };
  }
  if (!input.feedUrl) {
    return { supported: false, reason: UPDATE_REASON_NO_FEED };
  }
  return { supported: true };
}
