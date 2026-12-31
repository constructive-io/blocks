'use client';

import * as React from 'react';

import type { UploadItem } from '@/components/ui/storage/types';

import { normalizeFeaturePackError, type FeaturePackError } from '../shared/feature-pack-contracts';

/** Live phase of an in-flight upload while it waits for storage or transfers bytes. */
export type StorageUploadPhase = 'preparing' | 'uploading';

/** Sends one file. It reports progress in percent and stops when `signal` aborts. */
export type SendStorageFile = (
  file: File,
  options: {
    signal: AbortSignal;
    onProgress: (percent: number) => void;
    onStatus?: (status: StorageUploadPhase) => void;
  }
) => Promise<unknown>;

let nextUpload = 1;

/**
 * The uploads of one storage view, one file at a time, each with its progress
 * and its own cancel. A finished or cancelled upload leaves the list; a failed
 * one stays with its reason until it is dismissed.
 */
export function useStorageUploads(send: SendStorageFile | undefined, onError?: (error: FeaturePackError) => void) {
  const [uploads, setUploads] = React.useState<UploadItem[]>([]);
  const controllers = React.useRef(new Map<string, AbortController>());
  const queue = React.useRef(Promise.resolve());

  React.useEffect(() => {
    const active = controllers.current;
    return () => {
      for (const controller of active.values()) controller.abort();
    };
  }, []);

  const patch = React.useCallback((id: string, change: Partial<UploadItem>) => {
    setUploads((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));
  }, []);
  const remove = React.useCallback((id: string) => {
    setUploads((current) => current.filter((item) => item.id !== id));
  }, []);

  const add = React.useCallback((files: readonly File[]) => {
    if (!send) return;
    const items = files.map((file): UploadItem & { file: File } => ({
      id: `upload-${nextUpload++}`,
      filename: file.name,
      size: file.size,
      progress: 0,
      status: 'queued',
      file
    }));
    setUploads((current) => [...current, ...items.map(({ file: _file, ...item }) => item)]);
    for (const { id, file } of items) {
      const controller = new AbortController();
      controllers.current.set(id, controller);
      queue.current = queue.current.then(async () => {
        if (controller.signal.aborted) return;
        patch(id, { status: 'uploading' });
        try {
          await send(file, {
            signal: controller.signal,
            onProgress: (progress) => patch(id, { progress }),
            onStatus: (status) => patch(id, { status })
          });
          remove(id);
        } catch (error) {
          if (controller.signal.aborted) return;
          const fallback = `${file.name} could not be uploaded.`;
          // An abort the user did not ask for says only that it was aborted, which is no reason.
          const normalized = (error as { name?: unknown } | null)?.name === 'AbortError'
            ? { message: fallback }
            : normalizeFeaturePackError(error, fallback);
          patch(id, { status: 'error', error: normalized.message });
          onError?.(normalized);
        } finally {
          controllers.current.delete(id);
        }
      });
    }
  }, [onError, patch, remove, send]);

  const cancel = React.useCallback((id: string) => {
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);
    remove(id);
  }, [remove]);

  const busy = uploads.some((item) => item.status === 'queued' || item.status === 'preparing' || item.status === 'uploading');
  return { uploads, busy, add, cancel, dismiss: remove };
}
