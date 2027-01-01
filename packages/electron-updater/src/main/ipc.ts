import { UPDATES_IPC_CHANNELS, type UpdateCheckResult } from '../types';
import { UPDATE_REASON_NOT_READY } from '../update-copy';

import {
  type ElectronAppLike,
  type ElectronIpcMainLike,
  loadElectronMain,
} from './electron-loader';
import type { UpdaterService } from './updater';

let activeUpdater: UpdaterService | null = null;

export function getActiveUpdater(): UpdaterService | null {
  return activeUpdater;
}

export function setActiveUpdater(updater: UpdaterService | null): void {
  activeUpdater = updater;
}

export async function runManualUpdateCheck(
  updater: UpdaterService | null = activeUpdater,
): Promise<UpdateCheckResult> {
  if (!updater) return { status: 'unsupported', reason: UPDATE_REASON_NOT_READY };
  return updater.checkForUpdates();
}

export type RegisterUpdatesIpcOptions = {
  getUpdater?: () => UpdaterService | null;
  ipcMain?: ElectronIpcMainLike;
  app?: Pick<ElectronAppLike, 'getVersion'>;
};

export function registerUpdatesIpc(options?: RegisterUpdatesIpcOptions): () => void {
  const electron = options?.ipcMain && options?.app ? null : loadElectronMain();
  const ipcMain = options?.ipcMain ?? electron!.ipcMain;
  const app = options?.app ?? electron!.app;
  const getUpdater = options?.getUpdater ?? getActiveUpdater;

  ipcMain.handle(
    UPDATES_IPC_CHANNELS.getState,
    () =>
      getUpdater()?.getState() ?? {
        status: 'unsupported' as const,
        reason: UPDATE_REASON_NOT_READY,
      },
  );
  ipcMain.handle(UPDATES_IPC_CHANNELS.install, () => {
    getUpdater()?.install();
  });
  ipcMain.handle(UPDATES_IPC_CHANNELS.check, () => runManualUpdateCheck(getUpdater()));
  ipcMain.handle(UPDATES_IPC_CHANNELS.getVersion, () => app.getVersion());

  return () => {
    ipcMain.removeHandler?.(UPDATES_IPC_CHANNELS.getState);
    ipcMain.removeHandler?.(UPDATES_IPC_CHANNELS.install);
    ipcMain.removeHandler?.(UPDATES_IPC_CHANNELS.check);
    ipcMain.removeHandler?.(UPDATES_IPC_CHANNELS.getVersion);
  };
}
