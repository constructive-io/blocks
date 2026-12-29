'use client';

import {
  createMimeRendererRegistry,
  defaultBlockRegistry,
  defaultMimeRendererRegistry,
  mergeMimeRegistries,
  MimeRenderer,
  type MimeFileRef,
  type MimeRenderSlot,
} from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { createDocument } from 'blocks-schema';
import { lazy, useId, useState } from 'react';

import { withBase } from '@/lib/site';

const ElevationViewer = lazy(() => import('./elevation-viewer'));
const registry = mergeMimeRegistries(defaultMimeRendererRegistry, createMimeRendererRegistry([{
  id: 'elevation-profile',
  mimeTypes: ['application/x-elevation-profile'],
  extensions: ['plot'],
  capabilities: { view: true },
  viewer: ElevationViewer,
}]));

const NOTES = 'North ridge survey\n\nCollect elevation samples at each waypoint.\nCompare the trace against the terrain map.';
const DISPATCH = 'DISPATCH 014\nStatus: archived\nRoute: north ridge\n';

const SAMPLES: { id: string; kind: string; file: MimeFileRef; content?: string }[] = [
  { id: 'notes', kind: 'Editable text', file: { filename: 'notes.txt', mimeType: 'text/plain' } },
  {
    id: 'manifest', kind: 'Formatted JSON', file: { filename: 'manifest.json', mimeType: 'application/json' },
    content: '{"route":"north ridge","samples":[210,240,287],"unit":"m"}',
  },
  {
    id: 'terrain', kind: 'Responsive image', file: {
      filename: 'terrain.svg',
      mimeType: 'image/svg+xml',
      url: withBase('/mime-terrain-960.svg'),
      variants: [
        { url: withBase('/mime-terrain-320.svg'), width: 320, height: 180 },
        { url: withBase('/mime-terrain-960.svg'), width: 960, height: 540 },
      ],
    },
  },
  {
    id: 'elevation', kind: 'Lazy custom viewer', file: { filename: 'profile.plot', mimeType: 'application/x-elevation-profile' },
    content: '210 235 224 268 287 273 292 278',
  },
  {
    id: 'dispatch', kind: 'Raw / download fallback', file: {
      filename: 'report.dispatch',
      mimeType: 'application/x-dispatch',
      url: withBase('/mime-dispatch.txt'),
      size: DISPATCH.length,
    },
    content: DISPATCH,
  },
];

const DOCUMENT = createDocument({
  type: 'FilePreview',
  key: 'verification',
  props: {
    mimeType: 'application/json',
    filename: 'verification.json',
    slot: 'card',
    content: '{"route":"north ridge","verified":true}',
  },
  children: [],
}, { id: 'mime-file-preview-demo' });

const VIEWER_SLOTS = [{ id: 'card', label: 'Card' }, { id: 'full', label: 'Full' }] as const;

export function MimeRendererShowcase() {
  const [selected, setSelected] = useState('manifest');
  const [slot, setSlot] = useState<Exclude<MimeRenderSlot, 'cell'>>('card');
  const [notes, setNotes] = useState(NOTES);
  const slotName = useId();
  const sample = SAMPLES.find(({ id }) => id === selected) ?? SAMPLES[0];
  const editable = sample.id === 'notes';

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Dynamic MIME-type renderer</h1>
        <p className="text-sm text-muted-foreground">
          The file list always uses lightweight cell previews. Select a file to open its card or full viewer.
        </p>
      </header>
      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Cell previews" className="min-w-0 space-y-2">
          <h2 className="text-sm font-semibold">Cell · file list</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
            {SAMPLES.map(({ id, file, kind, content }) => (
              <li key={id}>
                <button
                  aria-label={file.filename}
                  aria-pressed={selected === id}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-muted aria-pressed:bg-muted"
                  onClick={() => setSelected(id)}
                  type="button"
                >
                  <MimeRenderer content={id === 'notes' ? notes : content} file={file} registry={registry} slot="cell" />
                  <span className="text-xs text-muted-foreground">{kind}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Selected file preview" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{sample.file.filename}</h2>
            <fieldset aria-label="Viewer slot" className="flex rounded-md border border-border bg-muted p-0.5">
              {VIEWER_SLOTS.map(({ id, label }) => (
                <label className="cursor-pointer" key={id}>
                  <input
                    checked={slot === id}
                    className="peer sr-only"
                    name={slotName}
                    onChange={() => setSlot(id)}
                    type="radio"
                  />
                  <span className="block rounded px-3 py-1 text-xs peer-checked:bg-background peer-checked:text-foreground peer-focus-visible:outline">
                    {label}
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
          <MimeRenderer
            content={editable ? notes : sample.content}
            file={sample.file}
            onChange={editable ? setNotes : undefined}
            registry={registry}
            slot={slot}
          />
        </section>
      </div>
      <section className="space-y-2 border-t border-border pt-4">
        <h2 className="text-sm font-semibold"><code>FilePreview</code> node</h2>
        <p className="text-xs text-muted-foreground">This card is rendered by DocumentRenderer from a JSON document.</p>
        <DocumentRenderer document={DOCUMENT} registry={defaultBlockRegistry} />
      </section>
    </div>
  );
}
