import type { UpdateCheckResult } from '../types';
import { UPDATE_REASON_FEED_UNUSABLE } from '../update-copy';

import {
  IDLE_UPDATE_STATE,
  reduceUpdateState,
  resolveUpdateSupport,
  type UpdaterEvent,
  type UpdateState,
  type UpdateSupportInput,
} from './update-state';

export type { UpdateCheckResult };

export type UpdaterLogger = {
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
};

export type UpdateDownloadedListener = (
  event: unknown,
  releaseNotes: string,
  releaseName: string,
  releaseDate: Date,
  updateURL: string,
) => void;

export type AutoUpdaterLike = {
  setFeedURL(options: { url: string; serverType: 'json' }): void;
  checkForUpdates(): void;
  quitAndInstall(): void;
  on(event: 'checking-for-update', listener: () => void): unknown;
  on(event: 'update-available', listener: () => void): unknown;
  on(event: 'update-not-available', listener: () => void): unknown;
  on(event: 'update-downloaded', listener: UpdateDownloadedListener): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
};

export type UpdaterTimers = {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
};

export type UpdaterClock = {
  now(): number;
};

export type UpdaterTriggerSource = {
  onFocus(listener: () => void): () => void;
  onResume(listener: () => void): () => void;
};

function unrefTimer(handle: unknown): unknown {
  if (typeof handle === 'object' && handle !== null && 'unref' in handle) {
    const maybe = handle as { unref?: () => void };
    maybe.unref?.();
  }
  return handle;
}

const defaultTimers: UpdaterTimers = {
  setTimeout: (fn, ms) => unrefTimer(setTimeout(fn, ms)),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  setInterval: (fn, ms) => unrefTimer(setInterval(fn, ms)),
  clearInterval: (handle) => clearInterval(handle as ReturnType<typeof setInterval>),
};

const defaultClock: UpdaterClock = {
  now: () => Date.now(),
};

export const INITIAL_CHECK_DELAY_MS = 5_000;
export const CHECK_INTERVAL_MS = 2 * 60 * 60 * 1000;
export const MIN_AUTOMATIC_CHECK_GAP_MS = 30 * 60 * 1000;

export type UpdaterService = {
  getState(): UpdateState;
  onStateChange(listener: (state: UpdateState) => void): () => void;
  checkForUpdates(): Promise<UpdateCheckResult>;
  install(): void;
  start(): void;
  dispose(): void;
};

export type UpdaterServiceDeps = UpdateSupportInput & {
  autoUpdater: AutoUpdaterLike;
  onStateChange?: (state: UpdateState) => void;
  logger?: UpdaterLogger;
  timers?: UpdaterTimers;
  clock?: UpdaterClock;
  triggers?: UpdaterTriggerSource;
  initialCheckDelayMs?: number;
  checkIntervalMs?: number;
  minAutomaticCheckGapMs?: number;
};

function sameState(a: UpdateState, b: UpdateState): boolean {
  if (a.status !== b.status) return false;
  if (a.status === 'downloading' && b.status === 'downloading') {
    return a.quiet === b.quiet;
  }
  if (a.status === 'ready' && b.status === 'ready') {
    return a.version === b.version && a.quiet === b.quiet;
  }
  if (a.status === 'error' && b.status === 'error') return a.message === b.message;
  if (a.status === 'unsupported' && b.status === 'unsupported') return a.reason === b.reason;
  return true;
}

export function createUpdaterService(deps: UpdaterServiceDeps): UpdaterService {
  const logger = deps.logger ?? console;
  const timers = deps.timers ?? defaultTimers;
  const clock = deps.clock ?? defaultClock;
  const initialCheckDelayMs = deps.initialCheckDelayMs ?? INITIAL_CHECK_DELAY_MS;
  const checkIntervalMs = deps.checkIntervalMs ?? CHECK_INTERVAL_MS;
  const minAutomaticCheckGapMs = deps.minAutomaticCheckGapMs ?? MIN_AUTOMATIC_CHECK_GAP_MS;

  const listeners = new Set<(state: UpdateState) => void>();
  let state: UpdateState = IDLE_UPDATE_STATE;
  let checkInFlight = false;
  let checkWasManual = false;
  let waiters: Array<(result: UpdateCheckResult) => void> = [];
  let started = false;
  let disposed = false;
  let initialTimer: unknown = null;
  let intervalTimer: unknown = null;
  let lastCheckFinishedAt: number | null = null;
  let unsubscribeTriggers: Array<() => void> = [];

  function setState(next: UpdateState): void {
    if (sameState(state, next)) return;
    state = next;
    deps.onStateChange?.(state);
    for (const listener of listeners) listener(state);
  }

  function dispatch(event: UpdaterEvent): void {
    setState(reduceUpdateState(state, event));
  }

  function resolveWaiters(result: UpdateCheckResult): void {
    const pending = waiters;
    waiters = [];
    for (const resolve of pending) resolve(result);
  }

  function finishCheck(result: UpdateCheckResult): void {
    checkInFlight = false;
    checkWasManual = false;
    lastCheckFinishedAt = clock.now();
    resolveWaiters(result);
  }

  function onError(error: Error): void {
    const message = error instanceof Error ? error.message : String(error);
    dispatch({ type: 'error', message });
    logger.warn('[updater] update check failed:', error);
    finishCheck({ status: 'error', message });
  }

  const support = resolveUpdateSupport({
    platform: deps.platform,
    isPackaged: deps.isPackaged,
    feedUrl: deps.feedUrl,
  });

  if (support.supported === false) {
    state = { status: 'unsupported', reason: support.reason };
  } else {
    try {
      deps.autoUpdater.setFeedURL({ url: deps.feedUrl as string, serverType: 'json' });
    } catch (error) {
      logger.warn('[updater] could not set the update feed:', error);
      state = { status: 'unsupported', reason: UPDATE_REASON_FEED_UNUSABLE };
    }
  }

  if (state.status !== 'unsupported') {
    deps.autoUpdater.on('checking-for-update', () => dispatch({ type: 'checking-for-update' }));
    deps.autoUpdater.on('update-available', () => {
      const quiet = checkWasManual;
      dispatch({ type: 'update-available', quiet: quiet || undefined });
      // Answer a manual check as soon as the check has found an update, so the
      // page stops spinning while Squirrel downloads. The check stays in flight
      // until the download finishes, blocking any second check.
      if (quiet) resolveWaiters({ status: 'downloading', quiet: true });
    });
    deps.autoUpdater.on('update-not-available', () => {
      dispatch({ type: 'update-not-available' });
      finishCheck({ status: 'up-to-date' });
    });
    deps.autoUpdater.on('update-downloaded', (_event, _notes, releaseName) => {
      const version = releaseName?.trim() || undefined;
      dispatch({ type: 'update-downloaded', version, quiet: checkWasManual || undefined });
      finishCheck(version ? { status: 'ready', version } : { status: 'ready' });
    });
    deps.autoUpdater.on('error', onError);
  }

  function beginCheck(manual: boolean): Promise<UpdateCheckResult> {
    return new Promise((resolve) => {
      waiters.push(resolve);
      if (manual) checkWasManual = true;
      if (checkInFlight) return;
      checkInFlight = true;
      checkWasManual = manual;
      try {
        deps.autoUpdater.checkForUpdates();
      } catch (error) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  function backgroundCheck(): void {
    if (disposed) return;
    if (
      checkInFlight ||
      state.status === 'checking' ||
      state.status === 'downloading' ||
      state.status === 'ready' ||
      state.status === 'unsupported'
    ) {
      return;
    }
    void beginCheck(false);
  }

  function automaticEventCheck(): void {
    if (disposed || checkInFlight) return;
    const now = clock.now();
    if (lastCheckFinishedAt !== null && now - lastCheckFinishedAt < minAutomaticCheckGapMs) {
      return;
    }
    backgroundCheck();
  }

  function checkForUpdates(): Promise<UpdateCheckResult> {
    if (state.status === 'unsupported') {
      return Promise.resolve({ status: 'unsupported', reason: state.reason });
    }
    if (state.status === 'ready') {
      return Promise.resolve(
        state.version ? { status: 'ready', version: state.version } : { status: 'ready' },
      );
    }
    if (state.status === 'downloading') {
      return Promise.resolve(
        state.quiet ? { status: 'downloading', quiet: true } : { status: 'downloading' },
      );
    }
    return beginCheck(true);
  }

  function install(): void {
    if (state.status !== 'ready') return;
    deps.autoUpdater.quitAndInstall();
  }

  function start(): void {
    if (started || disposed || state.status === 'unsupported') return;
    started = true;
    lastCheckFinishedAt = clock.now();
    initialTimer = timers.setTimeout(() => {
      initialTimer = null;
      backgroundCheck();
    }, initialCheckDelayMs);
    intervalTimer = timers.setInterval(backgroundCheck, checkIntervalMs);
    const triggers = deps.triggers;
    if (triggers) {
      unsubscribeTriggers = [
        triggers.onFocus(automaticEventCheck),
        triggers.onResume(automaticEventCheck),
      ];
    }
  }

  function dispose(): void {
    disposed = true;
    if (initialTimer !== null) {
      timers.clearTimeout(initialTimer);
      initialTimer = null;
    }
    if (intervalTimer !== null) {
      timers.clearInterval(intervalTimer);
      intervalTimer = null;
    }
    for (const unsubscribe of unsubscribeTriggers) unsubscribe();
    unsubscribeTriggers = [];
  }

  return {
    getState: () => state,
    onStateChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    checkForUpdates,
    install,
    start,
    dispose,
  };
}
