import { describe, expect, it } from 'vitest';

import type { UpdateCheckResult, UpdateState } from '../types';
import {
  describeUpdateCheckResult,
  describeUpdateState,
  UPDATE_DOWNLOADING_DETAIL,
  UPDATE_DOWNLOADING_QUIET_DETAIL,
  UPDATE_DOWNLOADING_TITLE,
  UPDATE_FAILED_TITLE,
  UPDATE_READY_TITLE,
  UPDATE_REASON_DEV_BUILD,
  UPDATE_REASON_NOT_READY,
  UPDATE_REASON_WEB_APP,
  UPDATE_UNAVAILABLE_TITLE,
  updateReadyDetail,
  updateReadOnlyVolumeDetail,
  updateUpToDateTitle,
} from '../update-copy';

describe('describeUpdateState', () => {
  it('maps every updater state to a status line and tone', () => {
    const cases: Array<[UpdateState, string, 'default' | 'error']> = [
      [{ status: 'idle' }, 'Checks for updates automatically.', 'default'],
      [{ status: 'up-to-date' }, 'App is up to date.', 'default'],
      [{ status: 'checking' }, 'Checking for updates…', 'default'],
      [{ status: 'downloading' }, 'An update is available. Downloading the update…', 'default'],
      [
        { status: 'downloading', quiet: true },
        'An update is available. Downloading the update…',
        'default',
      ],
      [
        { status: 'ready', version: '0.1.0-beta.32' },
        'Update ready: 0.1.0-beta.32. It also installs when you quit.',
        'default',
      ],
      [{ status: 'ready' }, 'Update ready. It also installs when you quit.', 'default'],
      [
        { status: 'error', message: 'offline' },
        'Could not check for updates. Try again later.',
        'error',
      ],
      [
        { status: 'unsupported', reason: UPDATE_REASON_DEV_BUILD },
        UPDATE_REASON_DEV_BUILD,
        'default',
      ],
      [{ status: 'unsupported', reason: UPDATE_REASON_WEB_APP }, UPDATE_REASON_WEB_APP, 'default'],
    ];
    for (const [state, line, tone] of cases) {
      expect(describeUpdateState(state)).toEqual({ line, tone });
    }
  });
});

describe('describeUpdateCheckResult', () => {
  it('parameterizes copy by appName without hardcoding any product name', () => {
    const appName = 'Decryption';
    const cases: Array<[UpdateCheckResult, string, string]> = [
      [
        { status: 'unsupported', reason: UPDATE_REASON_NOT_READY },
        UPDATE_UNAVAILABLE_TITLE,
        UPDATE_REASON_NOT_READY,
      ],
      [{ status: 'downloading' }, UPDATE_DOWNLOADING_TITLE, UPDATE_DOWNLOADING_DETAIL],
      [
        { status: 'downloading', quiet: true },
        UPDATE_DOWNLOADING_TITLE,
        UPDATE_DOWNLOADING_QUIET_DETAIL,
      ],
      [
        { status: 'up-to-date' },
        updateUpToDateTitle(appName),
        'Version 1.2.3 is the newest available.',
      ],
      [
        { status: 'ready', version: '1.3.0' },
        'Version 1.3.0 is ready to install',
        updateReadyDetail(appName),
      ],
      [{ status: 'ready' }, UPDATE_READY_TITLE, updateReadyDetail(appName)],
      [{ status: 'error', message: 'offline' }, UPDATE_FAILED_TITLE, 'offline'],
      [
        { status: 'error', message: 'Cannot update while running on a read-only volume' },
        UPDATE_FAILED_TITLE,
        updateReadOnlyVolumeDetail(appName),
      ],
      [
        { status: 'error', message: 'ShipIt exited with code 1 (Squirrel)' },
        UPDATE_FAILED_TITLE,
        'Could not install the update automatically. Try downloading the latest release manually.',
      ],
      [
        { status: 'error', message: 'net::ERR_NAME_NOT_RESOLVED' },
        UPDATE_FAILED_TITLE,
        'Could not reach the update server. Check your connection and try again.',
      ],
    ];

    for (const [result, message, detail] of cases) {
      expect(describeUpdateCheckResult(result, '1.2.3', { appName })).toEqual({ message, detail });
    }
    expect(updateUpToDateTitle(appName)).toBe('Decryption is up to date');
    expect(updateReadyDetail(appName)).toContain('Restart Decryption to install the update.');
    expect(updateReadOnlyVolumeDetail(appName)).toBe(
      'Move Decryption to your Applications folder to install updates.',
    );
  });

  it('uses a generic app name fallback when appName is omitted', () => {
    expect(describeUpdateCheckResult({ status: 'up-to-date' }, '1.0.0').message).toBe(
      'This app is up to date',
    );
    expect(
      describeUpdateCheckResult({ status: 'error', message: 'read-only volume' }, '1.0.0').detail,
    ).toBe('Move This app to your Applications folder to install updates.');
  });
});
