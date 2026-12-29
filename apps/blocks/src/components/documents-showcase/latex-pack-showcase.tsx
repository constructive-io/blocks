'use client';

import { defaultBlockRegistry, getFormBuilderPalette, MimeRenderer } from '@constructive-io/blocks-ui';
import { createLatexFormFieldRegistry, createLatexMimeRegistry } from '@constructive-forms/latex';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { createDocument } from 'blocks-schema';
import { useState } from 'react';

const SAMPLE = String.raw`\psset{dialect=latex2js}
\begin{pspicture}(0,0)(4,2)
\slider{1}{8}{n}{Frequency}{3}
\psplot[algebraic,linewidth=1.5pt]{0}{4}{cos(n*x)+1}
\end{pspicture}`;
const MIME = 'application/x-tex';
const fieldRegistry = createLatexFormFieldRegistry();
const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());
const mime = createLatexMimeRegistry();
const palette = getFormBuilderPalette(fieldRegistry).fields.filter((entry) => entry.isPlugin);
const document = createDocument({
  type: 'Page',
  key: 'page',
  props: {},
  children: [{
    type: 'Form',
    key: 'formula-form',
    props: { submitLabel: 'Validate and submit' },
    children: [{
      type: 'latex:FormulaField',
      key: 'formula',
      props: {
        name: 'formula',
        label: 'Formula source',
        description: 'Move the slider, edit the source, or clear the field and submit to see required validation.',
        required: true,
        storage: 'object',
        defaultValue: { source: SAMPLE },
      },
      children: [],
    }],
  }],
}, { id: 'latex-pack-demo' });

export function LatexPackShowcase() {
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);
  const [source, setSource] = useState(SAMPLE);

  return (
    <div className="mx-auto max-w-5xl space-y-7 rounded-2xl border border-border bg-card p-5 text-foreground sm:p-8">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">LaTeX pack</h1>
        <p className="text-sm text-muted-foreground">An opt-in form field and file viewer for LaTeX and interactive PSTricks.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="formula-field" className="min-w-0 space-y-3">
          <h2 className="font-semibold" id="formula-field">Formula field</h2>
          <DocumentRenderer
            document={document}
            fieldRegistry={fieldRegistry}
            registry={registry}
            onChange={() => setSubmitted(null)}
            onSubmit={setSubmitted}
          />
        </section>
        <aside className="min-w-0 space-y-3 rounded-lg border border-border bg-muted p-4">
          <h2 className="font-semibold">Form Builder palette</h2>
          {palette.map(({ type, label, description, icon: Icon }) => (
            <div key={type} className="flex items-start gap-2 rounded-md border border-border bg-background p-3 text-sm">
              {Icon && <Icon className="mt-0.5 size-4 shrink-0" />}
              <div>
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground">{description}</p>
              </div>
            </div>
          ))}
          <h3 className="text-sm font-medium">Submitted JSON</h3>
          <pre role="status" className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-background p-3 text-xs text-muted-foreground">
            {submitted ? JSON.stringify(submitted, null, 2) : 'No submission yet.'}
          </pre>
        </aside>
      </div>

      <section aria-labelledby="latex-files" className="space-y-4 border-t border-border pt-5">
        <h2 className="font-semibold" id="latex-files">LaTeX file previews</h2>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="min-w-0 space-y-3">
            <h3 className="text-sm font-medium">Cell</h3>
            <MimeRenderer registry={mime} slot="cell" filename="wave.tex" />
            <h3 className="text-sm font-medium">Card</h3>
            <MimeRenderer registry={mime} slot="card" mimeType={MIME} filename="wave.tex" content={source} />
          </div>
          <div className="min-w-0 space-y-3">
            <h3 className="text-sm font-medium">Full viewer and editor</h3>
            <MimeRenderer registry={mime} slot="full" mimeType={MIME} filename="wave.tex" content={source} onChange={setSource} />
          </div>
        </div>
      </section>
    </div>
  );
}
