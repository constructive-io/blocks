'use client';

import { defaultBlockRegistry, MimeRenderer, type MimeRenderSlot } from '@constructive-io/blocks-ui';
import {
  POSTGIS_GEOMETRY_PICKER_TYPE,
  postgisFormFieldRegistry,
  postgisMimeRendererRegistry,
} from '@constructive-io/forms-postgis';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument } from 'blocks-schema';
import { useState } from 'react';

const fieldRegistry = postgisFormFieldRegistry;
const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());
const document = createDocument({
  type: 'Page', key: 'page', props: {}, children: [{
    type: 'Form', key: 'places', props: { submitLabel: 'Show submission' }, children: [
      {
        type: POSTGIS_GEOMETRY_PICKER_TYPE, key: 'origin', children: [],
        props: {
          name: 'origin', label: 'Origin', description: 'Stored as one geography(Point,4326) column.',
          columnKind: 'geography', geometryType: 'Point', required: true,
          defaultValue: { type: 'Point', coordinates: [-122.3, 47.6] },
        },
      },
      {
        type: POSTGIS_GEOMETRY_PICKER_TYPE, key: 'destination', children: [],
        props: {
          fieldBindings: { lat: 'destination_lat', lng: 'destination_lng' },
          label: 'Destination', description: 'Stored as two double precision columns.',
          defaultValue: { lat: 45.52, lng: -122.67 },
        },
      },
    ],
  }],
}, { id: 'postgis-pack-demo' });

const content = JSON.stringify({
  type: 'FeatureCollection',
  features: [{
    type: 'Feature', properties: { name: 'Sample route' },
    geometry: { type: 'LineString', coordinates: [[-122.3, 47.6], [-122.89, 46.98], [-122.67, 45.52]] },
  }, {
    type: 'Feature', properties: { name: 'Destination' },
    geometry: { type: 'Point', coordinates: [-122.67, 45.52] },
  }],
});
const slots: MimeRenderSlot[] = ['cell', 'card', 'full'];

export function PostgisShowcase() {
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  const [slot, setSlot] = useState<MimeRenderSlot>('cell');
  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-border bg-card p-5 sm:p-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">PostGIS and GeoJSON</h1>
        <p className="text-sm text-muted-foreground">
          Edit coordinates by typing or clicking the grid, then inspect what the form submits. Switch preview slots to see how the same GeoJSON file renders.
        </p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <section aria-label="Geometry picker form" className="min-w-0 space-y-3">
          <DocumentRenderer
            document={document} fieldRegistry={fieldRegistry} registry={registry}
            onChange={() => setSubmitted(null)} onSubmit={setSubmitted}
          />
          <pre aria-label="Submission payload" className="overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs" role="status">
            {submitted ? JSON.stringify(submitted, null, 2) : 'No submission yet.'}
          </pre>
        </section>
        <section aria-label="GeoJSON file preview" className="min-w-0 space-y-3">
          <h2 className="text-sm font-semibold">GeoJSON file preview</h2>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            Preview slot
            <select
              className="rounded-md border border-input bg-background px-3 py-1.5"
              onChange={(event) => setSlot(slots[event.currentTarget.selectedIndex])}
              value={slot}
            >
              {slots.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <MimeRenderer
            registry={postgisMimeRendererRegistry}
            filename="sample-route.geojson"
            mimeType="application/geo+json"
            slot={slot}
            content={content}
          />
        </section>
      </div>
    </div>
  );
}
