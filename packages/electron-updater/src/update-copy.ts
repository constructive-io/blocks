import type { UpdateCheckResult, UpdateState } from './types';

export const UPDATE_REASON_MACOS_ONLY = 'Updates are available on macOS only.';
export const UPDATE_REASON_DEV_BUILD = 'Development builds do not check for updates.';
export const UPDATE_REASON_NO_FEED = 'This build has no update feed.';
export const UPDATE_REASON_FEED_UNUSABLE = 'The update feed address is not usable.';
export const UPDATE_REASON_NOT_READY = 'The updater is not ready yet.';
export const UPDATE_REASON_WEB_APP = 'Updates are available in the desktop app.';

export const UPDATE_UNAVAILABLE_TITLE = 'Updates are not available in this build';
export const UPDATE_DOWNLOADING_TITLE = 'An update is downloading';
export const UPDATE_DOWNLOADING_DETAIL =
  'A notice appears at the bottom-left of the window when it is ready.';
export const UPDATE_DOWNLOADING_QUIET_DETAIL =
  'Open About in Settings to restart when it is ready.';
export const UPDATE_READY_TITLE = 'An update is ready to install';
export const UPDATE_FAILED_TITLE = 'Update check failed';

const DEFAULT_APP_NAME = 'This app';

export type UpdateCopyOptions = {
  appName?: string;
};

function resolveAppName(options?: UpdateCopyOptions | string): string {
  const raw = typeof options === 'string' ? options : options?.appName;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : DEFAULT_APP_NAME;
}

export function updateUpToDateTitle(appName?: string): string {
  return `${resolveAppName(appName)} is up to date`;
}

export function updateReadyDetail(appName?: string): string {
  return `Restart ${resolveAppName(appName)} to install the update. If you choose Later, it installs the next time you quit.`;
}

export function updateReadOnlyVolumeDetail(appName?: string): string {
  return `Move ${resolveAppName(appName)} to your Applications folder to install updates.`;
}

export type UpdateStatusTone = 'default' | 'error';

export type UpdateStatusCopy = {
  line: string;
  tone: UpdateStatusTone;
};

export function describeUpdateState(state: UpdateState): UpdateStatusCopy {
  switch (state.status) {
    case 'idle':
      return { line: 'Checks for updates automatically.', tone: 'default' };
    case 'up-to-date':
      return { line: 'App is up to date.', tone: 'default' };
    case 'checking':
      return { line: 'Checking for updates…', tone: 'default' };
    case 'downloading':
      return { line: 'An update is available. Downloading the update…', tone: 'default' };
    case 'ready':
      return {
        line: state.version
          ? `Update ready: ${state.version}. It also installs when you quit.`
          : 'Update ready. It also installs when you quit.',
        tone: 'default',
      };
    case 'error':
      return { line: 'Could not check for updates. Try again later.', tone: 'error' };
    case 'unsupported':
      return { line: state.reason, tone: 'default' };
  }
}

export type UpdateDialogCopy = {
  message: string;
  detail: string;
};

export function sanitizeUpdateErrorDetail(
  raw: string,
  options?: UpdateCopyOptions | string,
): string {
  const text = raw.trim();
  if (!text) return 'Could not check for updates. Try again later.';
  if (/net::ERR_|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed/i.test(text)) {
    return 'Could not reach the update server. Check your connection and try again.';
  }
  if (/read-only volume/i.test(text)) {
    return updateReadOnlyVolumeDetail(resolveAppName(options));
  }
  if (/code signature|ShipIt|Squirrel/i.test(text)) {
    return 'Could not install the update automatically. Try downloading the latest release manually.';
  }
  return text;
}

export function describeUpdateCheckResult(
  result: UpdateCheckResult,
  currentVersion: string,
  options?: UpdateCopyOptions | string,
): UpdateDialogCopy {
  const appName = resolveAppName(options);
  switch (result.status) {
    case 'unsupported':
      return { message: UPDATE_UNAVAILABLE_TITLE, detail: result.reason };
    case 'downloading':
      return {
        message: UPDATE_DOWNLOADING_TITLE,
        detail: result.quiet ? UPDATE_DOWNLOADING_QUIET_DETAIL : UPDATE_DOWNLOADING_DETAIL,
      };
    case 'up-to-date':
      return {
        message: updateUpToDateTitle(appName),
        detail: `Version ${currentVersion} is the newest available.`,
      };
    case 'ready':
      return {
        message: result.version
          ? `Version ${result.version} is ready to install`
          : UPDATE_READY_TITLE,
        detail: updateReadyDetail(appName),
      };
    case 'error':
      return {
        message: UPDATE_FAILED_TITLE,
        detail: sanitizeUpdateErrorDetail(result.message, appName),
      };
  }
}
