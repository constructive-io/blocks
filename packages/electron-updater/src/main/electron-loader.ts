import { createRequire } from 'node:module';

import type { AutoUpdaterLike } from './updater';

export type ElectronAppLike = {
  isPackaged: boolean;
  getVersion(): string;
  on(event: 'browser-window-focus', listener: () => void): unknown;
  off(event: 'browser-window-focus', listener: () => void): unknown;
};

export type ElectronIpcMainLike = {
  handle(channel: string, listener: (...args: unknown[]) => unknown): void;
  removeHandler?(channel: string): void;
};

export type ElectronPowerMonitorLike = {
  on(event: 'resume', listener: () => void): unknown;
  off(event: 'resume', listener: () => void): unknown;
};

export type ElectronBrowserWindowLike = {
  isDestroyed(): boolean;
  webContents: {
    send(channel: string, ...args: unknown[]): void;
  };
};

export type ElectronBrowserWindowClassLike = {
  getAllWindows(): ElectronBrowserWindowLike[];
};

export type ElectronMainModule = {
  app: ElectronAppLike;
  autoUpdater: AutoUpdaterLike;
  ipcMain: ElectronIpcMainLike;
  powerMonitor: ElectronPowerMonitorLike;
  BrowserWindow: ElectronBrowserWindowClassLike;
};

export function loadElectronMain(): ElectronMainModule {
  const req =
    typeof require === 'function' ? require : createRequire(import.meta.url);
  return req('electron') as ElectronMainModule;
}
