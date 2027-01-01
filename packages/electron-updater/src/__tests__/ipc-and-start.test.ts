import { afterEach, describe, expect, it } from 'vitest';

import type { ElectronIpcMainLike } from '../main/electron-loader';
import { getActiveUpdater, registerUpdatesIpc, setActiveUpdater } from '../main/ipc';
import { startUpdater } from '../main/start';
import type { AutoUpdaterLike } from '../main/updater';
import { UPDATES_IPC_CHANNELS, type UpdateState } from '../types';
import { UPDATE_REASON_NOT_READY } from '../update-copy';

function fakeIpcMain() {
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  return {
    ipcMain: {
      handle: (channel: string, listener: (...args: unknown[]) => unknown) => {
        handlers.set(channel, listener);
      },
    },
    invoke: (channel: string, ...args: unknown[]) => handlers.get(channel)?.(...args),
  };
}

function fakeAutoUpdater(): AutoUpdaterLike & {
  emit: (event: string, ...args: unknown[]) => void;
  quitAndInstallCalls: number;
} {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const stub: AutoUpdaterLike & {
    emit: (event: string, ...args: unknown[]) => void;
    quitAndInstallCalls: number;
  } = {
    quitAndInstallCalls: 0,
    setFeedURL: () => undefined,
    checkForUpdates: () => undefined,
    quitAndInstall: () => {
      stub.quitAndInstallCalls++;
    },
    on: ((event: string, listener: (...args: unknown[]) => void) => {
      const list = listeners.get(event) ?? [];
      list.push(listener);
      listeners.set(event, list);
      return stub;
    }) as AutoUpdaterLike['on'],
    emit: (event: string, ...args: unknown[]) => {
      for (const listener of listeners.get(event) ?? []) listener(...args);
    },
  };
  return stub;
}

afterEach(() => {
  getActiveUpdater()?.dispose();
  setActiveUpdater(null);
});

describe('registerUpdatesIpc and startUpdater', () => {
  it('returns not-ready before startUpdater runs, then delegates to the started updater', async () => {
    const ipc = fakeIpcMain();
    const app = {
      isPackaged: true,
      getVersion: () => '2.4.0',
      on: () => undefined,
      off: () => undefined,
    };

    registerUpdatesIpc({ ipcMain: ipc.ipcMain, app });

    expect(ipc.invoke(UPDATES_IPC_CHANNELS.getState)).toEqual({
      status: 'unsupported',
      reason: UPDATE_REASON_NOT_READY,
    });
    expect(await ipc.invoke(UPDATES_IPC_CHANNELS.check)).toEqual({
      status: 'unsupported',
      reason: UPDATE_REASON_NOT_READY,
    });
    expect(ipc.invoke(UPDATES_IPC_CHANNELS.getVersion)).toBe('2.4.0');

    const sent: Array<{ channel: string; state: UpdateState }> = [];
    const autoUpdater = fakeAutoUpdater();
    const started = startUpdater({
      appName: 'Constructive Studio',
      app,
      autoUpdater,
      platform: 'darwin',
      isPackaged: true,
      feedUrl: 'https://updates.example/studio/RELEASES.json',
      triggers: { onFocus: () => () => undefined, onResume: () => () => undefined },
      sendToAllWindows: (channel, state) => sent.push({ channel, state }),
    });

    expect(started.appName).toBe('Constructive Studio');
    expect(started.describeCheckResult({ status: 'up-to-date' })).toEqual({
      message: 'Constructive Studio is up to date',
      detail: 'Version 2.4.0 is the newest available.',
    });
    expect(sent[0]).toEqual({ channel: UPDATES_IPC_CHANNELS.state, state: { status: 'idle' } });
    expect(ipc.invoke(UPDATES_IPC_CHANNELS.getState)).toEqual({ status: 'idle' });

    autoUpdater.emit('update-downloaded', {}, '', '2.5.0', new Date(), 'https://updates.example/app.zip');
    expect(ipc.invoke(UPDATES_IPC_CHANNELS.getState)).toEqual({
      status: 'ready',
      version: '2.5.0',
    });
    expect(sent.at(-1)).toEqual({
      channel: UPDATES_IPC_CHANNELS.state,
      state: { status: 'ready', version: '2.5.0' },
    });

    ipc.invoke(UPDATES_IPC_CHANNELS.install);
    expect(autoUpdater.quitAndInstallCalls).toBe(1);

    started.dispose();
    expect(getActiveUpdater()).toBeNull();
  });

  it('removes IPC handlers on dispose so startUpdater({ registerIpc: true }) can restart cleanly', () => {
    const handlers = new Map<string, (...args: unknown[]) => unknown>();
    const strictIpcMain: ElectronIpcMainLike = {
      handle: (channel, listener) => {
        if (handlers.has(channel)) {
          throw new Error(`Attempted to register a second handler for '${channel}'`);
        }
        handlers.set(channel, listener);
      },
      removeHandler: (channel) => {
        handlers.delete(channel);
      },
    };
    const app = {
      isPackaged: true,
      getVersion: () => '3.0.0',
      on: () => undefined,
      off: () => undefined,
    };

    const first = startUpdater({
      appName: 'Decryption',
      app,
      ipcMain: strictIpcMain,
      registerIpc: true,
      autoUpdater: fakeAutoUpdater(),
      platform: 'darwin',
      isPackaged: true,
      feedUrl: 'https://updates.example/dcrypt/RELEASES.json',
      triggers: { onFocus: () => () => undefined, onResume: () => () => undefined },
      sendToAllWindows: () => undefined,
    });
    expect(handlers.size).toBe(4);

    first.dispose();
    expect(handlers.size).toBe(0);
    expect(getActiveUpdater()).toBeNull();

    const second = startUpdater({
      appName: 'Decryption',
      app,
      ipcMain: strictIpcMain,
      registerIpc: true,
      autoUpdater: fakeAutoUpdater(),
      platform: 'darwin',
      isPackaged: true,
      feedUrl: 'https://updates.example/dcrypt/RELEASES.json',
      triggers: { onFocus: () => () => undefined, onResume: () => () => undefined },
      sendToAllWindows: () => undefined,
    });
    expect(handlers.size).toBe(4);
    expect(handlers.get(UPDATES_IPC_CHANNELS.getState)?.()).toEqual({ status: 'idle' });
    second.dispose();
  });
});
