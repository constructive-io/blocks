'use client';

import * as React from 'react';
import { DownloadIcon, Loader2Icon, Trash2Icon } from 'lucide-react';

import { Badge } from '@constructive-io/ui/badge';
import { Button } from '@constructive-io/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@constructive-io/ui/sheet';
import { FileGlyph } from '@/components/ui/storage/file-type-icon';
import { formatDateTime } from '@/components/ui/storage/utils';

import type { StorageObject } from './storage-feature-pack';

/** One version of a file, newest first. */
export type StorageObjectVersion = Readonly<{
  id: string;
  name: string;
  sizeLabel?: string;
  createdAt?: string;
  /** The version the file list shows. */
  current: boolean;
}>;

/** One entry of a file's history, newest first. */
export type StorageObjectEvent = Readonly<{
  id: string;
  /** What happened, in words: "Uploaded", "New version". */
  action: string;
  at?: string;
  /** Who did it, when the host can name them. */
  actor?: string;
}>;

/** What a host knows about one file beyond the list. Each part is left out when the backend has none. */
export type StorageObjectDetails = Readonly<{
  versions?: readonly StorageObjectVersion[];
  events?: readonly StorageObjectEvent[];
}>;

type DetailsState =
  | Readonly<{ status: 'loading' }>
  | Readonly<{ status: 'ready'; details: StorageObjectDetails }>
  | Readonly<{ status: 'error'; message: string }>;

function DetailSection({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className='flex flex-col gap-2 px-4'>
      <h3 className='text-muted-foreground text-xs font-medium' id={id}>{title}</h3>
      {children}
    </section>
  );
}

function VersionList({
  versions,
  onDownload
}: Readonly<{ versions: readonly StorageObjectVersion[]; onDownload?: (version: StorageObjectVersion) => void }>) {
  return (
    <ul className='flex flex-col gap-1'>
      {versions.map((version) => (
        <li className='flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-muted/50' key={version.id}>
          <span className='min-w-0 flex-1 truncate tabular-nums' suppressHydrationWarning>
            {formatDateTime(version.createdAt)}
            {version.sizeLabel ? <span className='text-muted-foreground'> · {version.sizeLabel}</span> : null}
          </span>
          {version.current ? <Badge variant='secondary'>Current</Badge> : null}
          {!version.current && onDownload ? (
            <Button
              aria-label={`Download the version of ${formatDateTime(version.createdAt)}`}
              onClick={() => onDownload(version)}
              size='icon-sm'
              variant='ghost'
            >
              <DownloadIcon aria-hidden='true' />
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function EventList({ events }: Readonly<{ events: readonly StorageObjectEvent[] }>) {
  return (
    <ol className='flex flex-col gap-1'>
      {events.map((event) => (
        <li className='flex items-baseline gap-2 px-2 py-1 text-[13px]' key={event.id}>
          <span className='min-w-0 flex-1'>
            <span>{event.action}</span>
            {event.actor ? <span className='text-muted-foreground'> · {event.actor}</span> : null}
          </span>
          <span className='text-muted-foreground shrink-0 text-xs tabular-nums' suppressHydrationWarning>
            {formatDateTime(event.at)}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * One file's details beside the list: what it is, Download and Delete, and,
 * when the host reads them, its versions and its history.
 */
export function StorageObjectDetailsSheet({
  object,
  onClose,
  load,
  onDownload,
  onDelete
}: Readonly<{
  object: StorageObject | null;
  onClose: () => void;
  load?: (object: StorageObject, signal: AbortSignal) => Promise<StorageObjectDetails>;
  /** `versionId` names an earlier version. */
  onDownload?: (object: StorageObject, versionId?: string) => void;
  onDelete?: (object: StorageObject) => void;
}>) {
  const [state, setState] = React.useState<DetailsState>({ status: 'loading' });
  // Keep the file on screen while the sheet animates closed.
  const [shown, setShown] = React.useState(object);
  if (object && object !== shown) setShown(object);
  const target = object ?? shown;

  React.useEffect(() => {
    if (!object || !load) return;
    const controller = new AbortController();
    setState({ status: 'loading' });
    load(object, controller.signal).then(
      (details) => {
        if (!controller.signal.aborted) setState({ status: 'ready', details });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', message: error instanceof Error && error.message ? error.message : 'The file details could not be loaded.' });
      }
    );
    return () => controller.abort();
  }, [load, object]);

  const details = state.status === 'ready' ? state.details : undefined;
  const meta = [target?.contentType, target?.sizeLabel].filter(Boolean).join(' · ');

  return (
    <Sheet onOpenChange={(open) => (open ? undefined : onClose())} open={Boolean(object)}>
      <SheetContent className='w-full gap-0 p-0 sm:max-w-md' side='right'>
        {target ? (
          <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pb-6'>
            <header className='flex items-start gap-3 p-4 pe-12'>
              <FileGlyph className='mt-0.5' mimeType={target.contentType ?? ''} />
              <div className='min-w-0 flex-1'>
                <SheetTitle className='truncate text-sm font-medium'>{target.name}</SheetTitle>
                <SheetDescription className='text-xs'>{meta || 'File'}</SheetDescription>
              </div>
            </header>

            {onDownload || onDelete ? (
              <div className='flex items-center gap-2 px-4'>
                {onDownload ? (
                  <Button onClick={() => onDownload(target)} size='sm'>
                    <DownloadIcon aria-hidden='true' data-icon='inline-start' />
                    Download
                  </Button>
                ) : null}
                <span className='flex-1' />
                {onDelete ? (
                  <Button aria-label={`Delete ${target.name}`} onClick={() => onDelete(target)} size='icon-sm' variant='ghost'>
                    <Trash2Icon aria-hidden='true' className='text-destructive' />
                  </Button>
                ) : null}
              </div>
            ) : null}

            {load && state.status === 'loading' ? (
              <p className='text-muted-foreground flex items-center gap-2 px-4 text-xs' role='status'>
                <Loader2Icon aria-hidden='true' className='size-3.5 motion-safe:animate-spin' />
                Loading versions and history…
              </p>
            ) : null}
            {state.status === 'error' ? (
              <p className='text-destructive px-4 text-xs' role='alert'>{state.message}</p>
            ) : null}
            {details?.versions?.length ? (
              <DetailSection title='Versions'>
                <VersionList
                  onDownload={onDownload ? (version) => onDownload(target, version.id) : undefined}
                  versions={details.versions}
                />
              </DetailSection>
            ) : null}
            {details?.events?.length ? (
              <DetailSection title='History'>
                <EventList events={details.events} />
              </DetailSection>
            ) : null}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
