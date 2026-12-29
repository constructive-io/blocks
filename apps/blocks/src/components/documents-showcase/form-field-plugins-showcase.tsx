'use client';

import { defaultBlockRegistry, getCompatibleFieldVariants, getFormBuilderPalette } from '@constructive-io/blocks-ui';
import { composeRegistry, createReactFormFieldRegistry, DocumentRenderer, useBlockField, type BlockProps } from 'blocks-renderer';
import { createDocument } from 'blocks-schema';
import { useId, useMemo, useState } from 'react';

const COORDINATE_TYPE = 'demo:CoordinatePicker';
const AXES = [
  { key: 'lat', label: 'latitude', limit: 90 },
  { key: 'lng', label: 'longitude', limit: 180 },
] as const;

function CoordinatePicker({ props }: BlockProps) {
  const { value, error, setValue } = useBlockField(props.name, props.fieldBindings);
  const point = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const errorId = useId();
  const label = props.label ?? 'Coordinates';

  return (
    <fieldset className="space-y-2" disabled={props.disabled}>
      <legend className="text-sm font-medium">{label}</legend>
      <p className="text-xs text-muted-foreground">{props.description}</p>
      <div className="grid grid-cols-2 gap-3">
        {AXES.map(({ key, label: axis }) => {
          const current = point[key];
          return (
            <label className="grid gap-1 text-xs text-muted-foreground" key={key}>
              {axis === 'latitude' ? 'Latitude' : 'Longitude'}
              <input
                aria-label={`${label} ${axis}`}
                aria-describedby={error ? errorId : undefined}
                aria-invalid={Boolean(error)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                onChange={(event) => {
                  const next = event.currentTarget.valueAsNumber;
                  setValue({ lat: point.lat ?? null, lng: point.lng ?? null, [key]: Number.isFinite(next) ? next : null });
                }}
                step="any"
                type="number"
                value={typeof current === 'number' ? current : ''}
              />
            </label>
          );
        })}
      </div>
      {error && <p className="text-xs text-destructive" id={errorId} role="alert">{error}</p>}
    </fieldset>
  );
}

const fieldRegistry = createReactFormFieldRegistry([{
  type: COORDINATE_TYPE,
  component: CoordinatePicker,
  supportedColumnTypes: ['jsonb'],
  palette: { label: 'Coordinate picker', description: 'Edit latitude and longitude together.', keywords: ['location'] },
  validate(value) {
    const point = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
    for (const { key, limit } of AXES) {
      const coordinate = point[key];
      if (typeof coordinate !== 'number' || !Number.isFinite(coordinate) || Math.abs(coordinate) > limit) {
        return key === 'lat' ? 'Enter a latitude between −90 and 90.' : 'Enter a longitude between −180 and 180.';
      }
    }
    return null;
  },
}]);

const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());

function coordinatesForm(originType: string) {
  return createDocument({
    type: 'Page',
    key: 'page',
    props: {},
    children: [{
      type: 'Form',
      key: 'coordinates',
      props: { submitLabel: 'Submit coordinates' },
      children: [
        {
          type: originType,
          key: 'origin',
          props: {
            name: 'origin',
            label: 'Origin',
            description: 'One JSON column: origin.',
            required: true,
            defaultValue: { lat: 100, lng: -122.33 },
          },
          children: [],
        },
        {
          type: COORDINATE_TYPE,
          key: 'target',
          props: {
            fieldBindings: { lat: 'target_lat', lng: 'target_lng' },
            label: 'Target',
            description: 'Two numeric columns: target_lat and target_lng.',
            required: true,
            defaultValue: { lat: 37.77, lng: -122.42 },
          },
          children: [],
        },
      ],
    }],
  }, { id: 'coordinate-plugin-demo' });
}

export function FormFieldPluginsShowcase() {
  const [installed, setInstalled] = useState(true);
  const [originType, setOriginType] = useState(COORDINATE_TYPE);
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  const palette = useMemo(() => getFormBuilderPalette(installed ? fieldRegistry : undefined), [installed]);
  const variants = useMemo(() => getCompatibleFieldVariants({ pgType: 'jsonb' }, fieldRegistry), []);
  const document = useMemo(() => coordinatesForm(originType), [originType]);

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-border bg-card p-5 sm:p-8">
      <header className="mb-6 space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Form field plugin registry</h1>
        <p className="text-sm text-muted-foreground">
          Submit once to see the plugin reject latitude 100, then correct it. Uninstall the plugin to see why an unresolved field blocks submission.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              checked={installed}
              className="size-4 accent-foreground"
              onChange={(event) => {
                setInstalled(event.currentTarget.checked);
                setSubmitted(null);
              }}
              type="checkbox"
            />
            Install coordinate plugin
          </label>
          <DocumentRenderer
            document={document}
            fieldRegistry={installed ? fieldRegistry : undefined}
            key={`${installed}:${originType}`}
            onChange={() => setSubmitted(null)}
            onSubmit={setSubmitted}
            registry={installed ? registry : defaultBlockRegistry}
          />
        </div>
        <aside className="min-w-0 space-y-4 rounded-xl border border-border bg-muted/40 p-4">
          <h2 className="text-sm font-semibold">Form Builder</h2>
          <label className="grid gap-1.5 text-sm">
            Origin field variant
            <select
              className="h-10 rounded-md border border-input bg-background px-2.5"
              disabled={!installed}
              onChange={(event) => {
                setOriginType(event.currentTarget.value);
                setSubmitted(null);
              }}
              value={originType}
            >
              {variants.map(({ type, label }) => <option key={type} value={type}>{label}</option>)}
            </select>
          </label>
          <p className="text-xs text-muted-foreground">Only widgets compatible with the origin’s <code>jsonb</code> column appear here.</p>
          <div aria-label="Block palette" className="space-y-2">
            {([
              { label: 'Fields', items: palette.fields },
              { label: 'Layout', items: palette.layout },
              { label: 'Decorative', items: palette.decorative },
            ]).map(({ label, items }) => (
              <details className="rounded-md border border-border bg-background p-2 text-sm" key={label}>
                <summary className="cursor-pointer">{label} <span className="text-muted-foreground">({items.length})</span></summary>
                <ul className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-auto">
                  {[...items].sort((a, b) => Number(Boolean(b.isPlugin)) - Number(Boolean(a.isPlugin))).map((item) => (
                    <li className="rounded bg-muted px-2 py-1 text-xs" key={item.type} title={item.description}>
                      {item.label}{item.isPlugin ? ' · Plugin' : ''}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-medium">Submission payload</h3>
            <pre aria-label="Submission payload" className="overflow-auto whitespace-pre-wrap rounded-md border border-border bg-background p-3 text-xs text-muted-foreground" role="status">
              {submitted ? JSON.stringify(submitted, null, 2) : 'No submission yet.'}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
}
