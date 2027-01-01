import { describe, expect, it } from 'vitest';

import {
  IDLE_UPDATE_STATE,
  reduceUpdateState,
  resolveUpdateSupport,
  type UpdateState,
} from '../main/update-state';
import {
  UPDATE_REASON_DEV_BUILD,
  UPDATE_REASON_MACOS_ONLY,
  UPDATE_REASON_NO_FEED,
} from '../update-copy';

describe('reduceUpdateState', () => {
  it('moves through check, download, and ready states', () => {
    const checking = reduceUpdateState(IDLE_UPDATE_STATE, { type: 'checking-for-update' });
    expect(checking).toEqual({ status: 'checking' });
    const downloading = reduceUpdateState(checking, { type: 'update-available' });
    expect(downloading).toEqual({ status: 'downloading' });
    expect(
      reduceUpdateState(downloading, { type: 'update-downloaded', version: '0.1.0-beta.30' }),
    ).toEqual({ status: 'ready', version: '0.1.0-beta.30' });
    expect(reduceUpdateState(downloading, { type: 'update-downloaded' })).toEqual({
      status: 'ready',
    });
  });

  it('marks up-to-date and records errors', () => {
    expect(reduceUpdateState({ status: 'checking' }, { type: 'update-not-available' })).toEqual({
      status: 'up-to-date',
    });
    expect(
      reduceUpdateState({ status: 'checking' }, { type: 'error', message: 'offline' }),
    ).toEqual({ status: 'error', message: 'offline' });
  });

  it('keeps ready sticky until a downloaded update replaces it, and keeps unsupported sticky', () => {
    const ready: UpdateState = { status: 'ready', version: '0.1.0-beta.30' };
    expect(reduceUpdateState(ready, { type: 'checking-for-update' })).toEqual(ready);
    expect(reduceUpdateState(ready, { type: 'update-not-available' })).toEqual(ready);
    expect(reduceUpdateState(ready, { type: 'error', message: 'offline' })).toEqual(ready);
    expect(
      reduceUpdateState(ready, { type: 'update-downloaded', version: '0.1.0-beta.31' }),
    ).toEqual({ status: 'ready', version: '0.1.0-beta.31' });

    const unsupported: UpdateState = { status: 'unsupported', reason: 'dev' };
    expect(reduceUpdateState(unsupported, { type: 'checking-for-update' })).toEqual(unsupported);
  });

  it('propagates quiet from downloading to ready', () => {
    const downloading = reduceUpdateState(
      { status: 'checking' },
      { type: 'update-available', quiet: true },
    );
    expect(downloading).toEqual({ status: 'downloading', quiet: true });
    expect(
      reduceUpdateState(downloading, { type: 'update-downloaded', version: '0.1.0-beta.30' }),
    ).toEqual({ status: 'ready', version: '0.1.0-beta.30', quiet: true });
  });
});

describe('resolveUpdateSupport', () => {
  it('allows only packaged macOS builds with a feed', () => {
    expect(
      resolveUpdateSupport({
        platform: 'darwin',
        isPackaged: true,
        feedUrl: 'https://updates.example/RELEASES.json',
      }),
    ).toEqual({ supported: true });
    expect(
      resolveUpdateSupport({
        platform: 'darwin',
        isPackaged: false,
        feedUrl: 'https://updates.example/RELEASES.json',
      }),
    ).toEqual({ supported: false, reason: UPDATE_REASON_DEV_BUILD });
    expect(
      resolveUpdateSupport({
        platform: 'darwin',
        isPackaged: true,
        feedUrl: null,
      }),
    ).toEqual({ supported: false, reason: UPDATE_REASON_NO_FEED });
    expect(
      resolveUpdateSupport({
        platform: 'win32',
        isPackaged: true,
        feedUrl: 'https://updates.example/RELEASES.json',
      }),
    ).toEqual({ supported: false, reason: UPDATE_REASON_MACOS_ONLY });
  });
});
