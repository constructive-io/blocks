import { UPDATES_IPC_CHANNELS, type UpdateCheckResult, type UpdateState } from '../types';
import { describeUpdateCheckResult, type UpdateDialogCopy } from '../update-copy';

import {
  type ElectronAppLike,
  type ElectronBrowserWindowClassLike,
  type ElectronIpcMainLike,
  type ElectronPowerMonitorLike,
  loadElectronMain,
} from './electron-loader';
import { resolveUpdateFeed } from './feed';
import { getActiveUpdater, registerUpdatesIpc, setActiveUpdater } from './ipc';
import {
  type AutoUpdaterLike,
  createUpdaterService,
  type UpdaterClock,
  type UpdaterLogger,
  type UpdaterService,
  type UpdaterTimers,
  type UpdaterTriggerSource,
} from './updater';

export type StartUpdaterOptions = {
  /** Human-readable application name used in update dialog copy. */
  appName: string;
  /** Directory containing `update-feed.json`. Defaults to `process.resourcesPath`. */
  resourcesDir?: string;
  /** Override feed URL instead of reading `update-feed.json` from `resourcesDir`. */
  feedUrl?: string | null;
  platform?: string;
  isPackaged?: boolean;
  autoUpdater?: AutoUpdaterLike;
  app?: ElectronAppLike;
  powerMonitor?: ElectronPowerMonitorLike;
  BrowserWindow?: ElectronBrowserWindowClassLike;
  ipcMain?: ElectronIpcMainLike;
  triggers?: UpdaterTriggerSource;
  sendToAllWindows?: (channel: string, state: UpdateState) => void;
  stateChannel?: string;
  onStateChange?: (state: UpdateState) => void;
  logger?: UpdaterLogger;
  timers?: UpdaterTimers;
  clock?: UpdaterClock;
  initialCheckDelayMs?: number;
  checkIntervalMs?: number;
  minAutomaticCheckGapMs?: number;
  /** Also register the standard `updates:*` IPC handlers when true. */
  registerIpc?: boolean;
};

export type StartedUpdater = UpdaterService & {
  readonly appName: string;
  describeCheckResult(result: UpdateCheckResult, currentVersion?: string): UpdateDialogCopy;
};

function defaultSendToAllWindows(
  BrowserWindow: ElectronBrowserWindowClassLike,
): (channel: string, state: UpdateState) => void {
  return (channel, state) => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, state);
      }
    }
  };
}

function defaultTriggers(
  app: ElectronAppLike,
  powerMonitor: ElectronPowerMonitorLike,
): UpdaterTriggerSource {
  return {
    onFocus: (listener) => {
      app.on('browser-window-focus', listener);
      return () => app.off('browser-window-focus', listener);
    },
    onResume: (listener) => {
      powerMonitor.on('resume', listener);
      return () => powerMonitor.off('resume', listener);
    },
  };
}

export function startUpdater(options: StartUpdaterOptions): StartedUpdater {
  const needsElectron =
    options.isPackaged === undefined ||
    !options.autoUpdater ||
    !options.triggers ||
    !options.sendToAllWindows ||
    !options.app ||
    (options.registerIpc && !options.ipcMain);
  const electron = needsElectron ? loadElectronMain() : null;

  const app = options.app ?? electron?.app;
  const autoUpdater = options.autoUpdater ?? electron!.autoUpdater;
  const stateChannel = options.stateChannel ?? UPDATES_IPC_CHANNELS.state;
  const sendToAllWindows =
    options.sendToAllWindows ??
    defaultSendToAllWindows(options.BrowserWindow ?? electron!.BrowserWindow);
  const triggers =
    options.triggers ??
    defaultTriggers(app!, options.powerMonitor ?? electron!.powerMonitor);

  const resourcesDir =
    options.resourcesDir ??
    (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath ??
    '';
  const feedUrl =
    options.feedUrl !== undefined
      ? options.feedUrl
      : resourcesDir
        ? resolveUpdateFeed({ resourcesDir })
        : null;

  const service = createUpdaterService({
    autoUpdater,
    platform: options.platform ?? process.platform,
    isPackaged: options.isPackaged ?? app!.isPackaged,
    feedUrl,
    triggers,
    logger: options.logger,
    timers: options.timers,
    clock: options.clock,
    initialCheckDelayMs: options.initialCheckDelayMs,
    checkIntervalMs: options.checkIntervalMs,
    minAutomaticCheckGapMs: options.minAutomaticCheckGapMs,
    onStateChange: (state) => {
      sendToAllWindows(stateChannel, state);
      options.onStateChange?.(state);
    },
  });

  let unregisterIpc: (() => void) | null = null;

  const started: StartedUpdater = {
    ...service,
    appName: options.appName,
    describeCheckResult: (result, currentVersion) =>
      describeUpdateCheckResult(result, currentVersion ?? app?.getVersion() ?? '', {
        appName: options.appName,
      }),
    dispose: () => {
      service.dispose();
      unregisterIpc?.();
      unregisterIpc = null;
      if (getActiveUpdater() === started) {
        setActiveUpdater(null);
      }
    },
  };

  setActiveUpdater(started);

  if (options.registerIpc) {
    unregisterIpc = registerUpdatesIpc({
      getUpdater: () => (getActiveUpdater() === started ? started : null),
      ipcMain: options.ipcMain ?? electron!.ipcMain,
      app: app!,
    });
  }

  started.start();
  sendToAllWindows(stateChannel, started.getState());
  return started;
}
