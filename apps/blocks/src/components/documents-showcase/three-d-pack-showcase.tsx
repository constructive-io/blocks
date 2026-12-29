'use client';

import { defaultBlockRegistry, getFormBuilderPalette, MimeRenderer, type MimeFileRef, type MimeRenderSlot } from '@constructive-io/blocks-ui';
import { createThreeDFormFieldRegistry, createThreeDMimeRegistry, SCENE_ASSET_FIELD_TYPE } from '@constructive-io/forms-3d';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument } from 'blocks-schema';
import { useState } from 'react';

const pyramid = [
  'v -1 -0.65 -1', 'v 1 -0.65 -1', 'v 1 -0.65 1', 'v -1 -0.65 1', 'v 0 1.35 0',
  'f 4 3 2 1', 'f 1 2 5', 'f 2 3 5', 'f 3 4 5', 'f 4 1 5',
].join('\n');
const file = { storageUri: 'storage://demo/pyramid.obj', filename: 'pyramid.obj', mimeType: 'model/obj' };
const sampleValues = { scene: file };
const mimeRegistry = createThreeDMimeRegistry();
const fieldRegistry = createThreeDFormFieldRegistry({
  fetchContent(fileRef: MimeFileRef) {
    if (fileRef.storageUri !== file.storageUri) throw new Error('This demo only resolves the sample Storage file.');
    return pyramid;
  },
});
const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());
const paletteItem = getFormBuilderPalette(fieldRegistry).fields.find(({ type }) => type === SCENE_ASSET_FIELD_TYPE);
const document = createDocument({
  type: 'Form', key: 'scene-form', props: { submitLabel: 'Save scene' }, children: [{
    type: SCENE_ASSET_FIELD_TYPE, key: 'scene', props: { name: 'scene', label: 'Scene asset', required: true }, children: [],
  }],
}, { id: '3d-pack-demo' });

export function ThreeDPackShowcase() {
  const [slot, setSlot] = useState<MimeRenderSlot>('cell');
  const [sampleRevision, setSampleRevision] = useState(0);
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 rounded-2xl border border-border bg-card p-5 sm:p-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Constructive 3D pack</h1>
        <p className="text-sm text-muted-foreground">Store a scene asset in a form and preview 3D files wherever documents render attachments.</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 space-y-4 rounded-xl border border-border p-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">MIME preview</h2>
            <p className="text-xs text-muted-foreground">Switch slots to inspect the same inline OBJ. Cells show only file metadata.</p>
          </div>
          <fieldset className="flex flex-wrap gap-4">
            <legend className="sr-only">Preview slot</legend>
            {([['cell', 'Cell'], ['card', 'Card'], ['full', 'Full']] as const).map(([value, label]) => (
              <label className="flex items-center gap-1.5 text-sm" key={value}>
                <input checked={slot === value} className="accent-foreground" name="3d-slot" onChange={() => setSlot(value)} type="radio" />
                {label}
              </label>
            ))}
          </fieldset>
          <MimeRenderer content={pyramid} file={file} registry={mimeRegistry} slot={slot} />
        </section>
        <section className="min-w-0 space-y-4 rounded-xl border border-border p-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold">{paletteItem?.label ?? 'Scene field'}</h2>
            <p className="text-xs text-muted-foreground">Try saving an empty field, then select the sample file and add camera or bounds metadata.</p>
          </div>
          <button className="rounded-md border border-border bg-background px-2.5 py-1.5 text-sm" type="button"
            onClick={() => { setSubmitted(null); setSampleRevision((revision) => revision + 1); }}>Use sample Storage file</button>
          <DocumentRenderer key={sampleRevision} document={document} fieldRegistry={fieldRegistry} initialValues={sampleRevision ? sampleValues : undefined}
            onChange={() => setSubmitted(null)} onSubmit={setSubmitted} registry={registry} />
          <pre aria-label="Scene payload" role="status" className="overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs text-muted-foreground">
            {submitted ? JSON.stringify(submitted, null, 2) : 'No scene saved yet.'}
          </pre>
        </section>
      </div>
    </div>
  );
}
