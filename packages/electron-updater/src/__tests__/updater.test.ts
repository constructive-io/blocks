import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';

import type { UpdateState } from '../main/update-state';
import {
  type AutoUpdaterLike,
  CHECK_INTERVAL_MS,
  createUpdaterService,
  INITIAL_CHECK_DELAY_MS,
  MIN_AUTOMATIC_CHECK_GAP_MS,
  type UpdaterServiceDeps,
  type UpdaterTimers,
  type UpdaterTriggerSource,
} from '../main/updater';

const FEED_URL = 'https://updates.example/desktop/latest/RELEASES.json';
const ZIP_URL = 'https://updates.example/desktop/v0.1.0-beta.30/app.zip';

function fakeUpdater() {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const calls = {
    setFeedURL: [] as Array<{ url: string; serverType: 'json' }>,
    checkForUpdates: 0,
    quitAndInstall: 0,
  };
  const autoUpdater: AutoUpdaterLike = {
    setFeedURL: (options) => {
      calls.setFeedURL.push(options);
    },
    checkForUpdates: () => {
      calls.checkForUpdates++;
    },
    quitAndInstall: () => {
      calls.quitAndInstall++;
    },
    on: ((event: string, listener: (...args: unknown[]) => void) => {
      const list = listeners.get(event) ?? [];
      list.push(listener);
      listeners.set(event, list);
      return autoUpdater;
    }) as AutoUpdaterLike['on'],
  };
  return {
    autoUpdater,
    calls,
    emit: (event: string, ...args: unknown[]) => {
      for (const listener of listeners.get(event) ?? []) listener(...args);
    },
  };
}

function fakeTimers() {
  const timeouts: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
  const intervals: Array<{ fn: () => void; ms: number; cleared: boolean }> = [];
  const timers: UpdaterTimers = {
    setTimeout: (fn, ms) => {
      const entry = { fn, ms, cleared: false };
      timeouts.push(entry);
      return entry;
    },
    clearTimeout: (handle) => {
      (handle as { cleared: boolean }).cleared = true;
    },
    setInterval: (fn, ms) => {
      const entry = { fn, ms, cleared: false };
      intervals.push(entry);
      return entry;
    },
    clearInterval: (handle) => {
      (handle as { cleared: boolean }).cleared = true;
    },
  };
  return { timers, timeouts, intervals };
}

function fakeClock(start = 0) {
  let now = start;
  return {
    clock: { now: () => now },
    advance: (ms: number) => {
      now += ms;
    },
    set: (ms: number) => {
      now = ms;
    },
    get: () => now,
  };
}

function fakeTriggers() {
  const focus = new Set<() => void>();
  const resume = new Set<() => void>();
  return {
    source: {
      onFocus: (listener: () => void) => {
        focus.add(listener);
        return () => focus.delete(listener);
      },
      onResume: (listener: () => void) => {
        resume.add(listener);
        return () => resume.delete(listener);
      },
    } satisfies UpdaterTriggerSource,
    focus: () => {
      for (const listener of [...focus]) listener();
    },
    resume: () => {
      for (const listener of [...resume]) listener();
    },
    focusListeners: () => focus.size,
    resumeListeners: () => resume.size,
  };
}

function supportedService(overrides: Partial<UpdaterServiceDeps> = {}) {
  const fake = fakeUpdater();
  const states: UpdateState[] = [];
  const warnings: unknown[][] = [];
  const service = createUpdaterService({
    autoUpdater: fake.autoUpdater,
    platform: 'darwin',
    isPackaged: true,
    feedUrl: FEED_URL,
    onStateChange: (state) => states.push(state),
    logger: {
      warn: (...args) => warnings.push(args),
      error: (...args) => warnings.push(args),
    },
    ...overrides,
  });
  return { fake, service, states, warnings };
}

describe('createUpdaterService', () => {
  it('unsupported builds never touch autoUpdater', async () => {
    const cases = [
      { platform: 'darwin', isPackaged: false, feedUrl: FEED_URL },
      { platform: 'darwin', isPackaged: true, feedUrl: null },
      { platform: 'win32', isPackaged: true, feedUrl: FEED_URL },
      { platform: 'linux', isPackaged: true, feedUrl: FEED_URL },
    ];
    for (const input of cases) {
      const { timers, timeouts } = fakeTimers();
      const triggers = fakeTriggers();
      const { fake, service } = supportedService({ ...input, timers, triggers: triggers.source });
      expect(service.getState().status).toBe('unsupported');
      service.start();
      expect(timeouts.length).toBe(0);
      expect(triggers.focusListeners()).toBe(0);
      expect(triggers.resumeListeners()).toBe(0);
      expect(fake.calls.setFeedURL.length).toBe(0);
      expect(fake.calls.checkForUpdates).toBe(0);
      const result = await service.checkForUpdates();
      expect(result.status).toBe('unsupported');
      expect(fake.calls.checkForUpdates).toBe(0);
    }
  });

  it('supported builds set the json feed and map updater events to states', () => {
    const { fake, service, states } = supportedService();
    expect(fake.calls.setFeedURL).toEqual([{ url: FEED_URL, serverType: 'json' }]);

    fake.emit('checking-for-update');
    expect(service.getState()).toEqual({ status: 'checking' });
    fake.emit('update-available');
    expect(service.getState()).toEqual({ status: 'downloading' });
    fake.emit('update-not-available');
    expect(service.getState()).toEqual({ status: 'up-to-date' });
    fake.emit('checking-for-update');
    fake.emit('update-downloaded', {}, '', '0.1.0-beta.30', new Date(), ZIP_URL);
    expect(service.getState()).toEqual({ status: 'ready', version: '0.1.0-beta.30' });
    expect(states.at(-1)).toEqual({ status: 'ready', version: '0.1.0-beta.30' });

    fake.emit('error', new Error('offline'));
    expect(service.getState()).toEqual({ status: 'ready', version: '0.1.0-beta.30' });
  });

  it('manual checks answer with up-to-date, downloading (quiet), ready, or error', async () => {
    const { fake, service } = supportedService();

    const upToDate = service.checkForUpdates();
    fake.emit('checking-for-update');
    fake.emit('update-not-available');
    expect(await upToDate).toEqual({ status: 'up-to-date' });

    const manual = service.checkForUpdates();
    fake.emit('checking-for-update');
    fake.emit('update-available');
    expect(await manual).toEqual({ status: 'downloading', quiet: true });
    expect(service.getState()).toEqual({ status: 'downloading', quiet: true });
    fake.emit('update-downloaded', {}, '', '0.1.0-beta.30', new Date(), ZIP_URL);
    expect(service.getState()).toEqual({
      status: 'ready',
      version: '0.1.0-beta.30',
      quiet: true,
    });
    expect(await service.checkForUpdates()).toEqual({
      status: 'ready',
      version: '0.1.0-beta.30',
    });

    const fresh = supportedService();
    const failed = fresh.service.checkForUpdates();
    fresh.fake.emit('error', new Error('offline'));
    expect(await failed).toEqual({ status: 'error', message: 'offline' });
    expect(fresh.warnings.length).toBe(1);
  });

  it('install calls quitAndInstall only when an update is ready', () => {
    const { fake, service } = supportedService();
    service.install();
    expect(fake.calls.quitAndInstall).toBe(0);
    fake.emit('update-downloaded', {}, '', '0.1.0-beta.30', new Date(), ZIP_URL);
    service.install();
    expect(fake.calls.quitAndInstall).toBe(1);
  });

  it('schedules initial and interval checks and respects focus/resume gap until dispose', () => {
    const clock = fakeClock(1_000_000);
    const triggers = fakeTriggers();
    const { timers, timeouts, intervals } = fakeTimers();
    const { fake, service } = supportedService({
      timers,
      clock: clock.clock,
      triggers: triggers.source,
    });
    service.start();
    expect(timeouts[0].ms).toBe(INITIAL_CHECK_DELAY_MS);
    expect(intervals[0].ms).toBe(CHECK_INTERVAL_MS);

    clock.advance(INITIAL_CHECK_DELAY_MS);
    timeouts[0].fn();
    expect(fake.calls.checkForUpdates).toBe(1);
    fake.emit('checking-for-update');
    fake.emit('update-not-available');
    const finishedAt = clock.get();

    clock.set(finishedAt + MIN_AUTOMATIC_CHECK_GAP_MS - 1);
    triggers.focus();
    triggers.resume();
    expect(fake.calls.checkForUpdates).toBe(1);

    clock.set(finishedAt + MIN_AUTOMATIC_CHECK_GAP_MS);
    triggers.focus();
    expect(fake.calls.checkForUpdates).toBe(2);

    service.dispose();
    expect(intervals[0].cleared).toBe(true);
    expect(triggers.focusListeners()).toBe(0);
    expect(triggers.resumeListeners()).toBe(0);
  });

  it('ignores autoUpdater events and stops broadcasting after dispose', () => {
    const states: UpdateState[] = [];
    const { fake, service } = supportedService({
      onStateChange: (state) => states.push(state),
    });
    const subscribed: UpdateState[] = [];
    service.onStateChange((state) => subscribed.push(state));

    fake.emit('checking-for-update');
    fake.emit('update-available');
    service.dispose();

    const countBeforeLateEvents = states.length;
    fake.emit('update-downloaded', {}, '', '0.2.0', new Date(), ZIP_URL);
    fake.emit('error', new Error('late error'));

    expect(states.length).toBe(countBeforeLateEvents);
    expect(subscribed.length).toBe(countBeforeLateEvents);
    expect(service.getState()).toEqual({ status: 'downloading' });
  });

  it('absorbs late errors from an in-flight check on an EventEmitter after dispose without throwing', () => {
    const emitter = new EventEmitter();
    const autoUpdater: AutoUpdaterLike = Object.assign(emitter, {
      setFeedURL: () => undefined,
      checkForUpdates: () => undefined,
      quitAndInstall: () => undefined,
    });
    const states: UpdateState[] = [];
    const service = createUpdaterService({
      autoUpdater,
      platform: 'darwin',
      isPackaged: true,
      feedUrl: FEED_URL,
      onStateChange: (state) => states.push(state),
      logger: { warn: () => undefined, error: () => undefined },
    });

    void service.checkForUpdates();
    service.dispose();

    expect(() => emitter.emit('error', new Error('network dropped'))).not.toThrow();
    expect(states).toEqual([]);
    expect(emitter.listenerCount('error')).toBe(0);
    expect(emitter.listenerCount('update-downloaded')).toBe(0);
  });
});
