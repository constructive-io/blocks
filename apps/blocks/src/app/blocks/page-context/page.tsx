import type { Metadata } from 'next';

import { CodeBlock } from '@/components/docs/code-block';
import { DocSection } from '@/components/docs/doc-section';
import { OG_IMAGE, withBase } from '@/lib/site';

import { GeneratedPageContextDemo, PageContextDemo } from './page-context-demo';

const TITLE = 'Page Context';
const DESCRIPTION = 'Give agents small, structured pointers to the records and fields visible on the current page.';
const URL = withBase('/blocks/page-context');

const USAGE = `'use client';

import { useRef } from 'react';
import { pageContext, PageContextScope, scanPageContext } from '@constructive-io/data/page-context';

export function ContactView() {
  const root = useRef<HTMLDivElement>(null);

  return (
    <div ref={root}>
      <PageContextScope api="app" databaseId="demo-crm" orgId="demo-studio">
        <section {...pageContext.view({ view: 'contacts', label: 'Contacts' })}>
          <ul {...pageContext.collection({ entity: 'contact', count: 1 })}>
            <li {...pageContext.record({ id: 'ct-101', label: 'Maya Chen' })}>
              <span {...pageContext.field({ field: 'stage' })}>Qualified</span>
            </li>
          </ul>
        </section>
      </PageContextScope>
      <button onClick={() => {
        if (root.current) console.log(scanPageContext(root.current));
      }}>
        Inspect current context
      </button>
    </div>
  );
}`;

const ATTRIBUTES = [
  [['data-page-context'], 'Marker kind: scope, view, collection, record, field, or action.'],
  [['api', 'database-id', 'org-id'], 'Scope identifiers inherited by descendants.'],
  [['view'], 'Stable view name.'],
  [['entity', 'count', 'query'], 'Entity, optional total count, and optional JSON query describing a collection. Records can inherit the entity.'],
  [['id', 'label'], 'Stable record identifier (including JSON for composite keys) and optional short display label. Labels can also identify views.'],
  [['field', 'ref'], 'Field name and optional reference. Neither needs to include the field value.'],
  [['state'], 'Space-separated selected, active, editing, or open flags.'],
  [['action'], 'Action name, not an instruction to execute it.'],
  [['x-*'], 'Optional scalar metadata from the helper’s extra option.'],
] as const;

export default function PageContextPage() {
  return (
    <article aria-labelledby="page-context-title" className="registry-page">
      <section aria-labelledby="page-context-title" className="scroll-mt-20" id="overview">
        <header className="mb-6 max-w-2xl">
          <p className="registry-eyebrow">AI</p>
          <h1 className="mt-2 text-balance text-[22px] font-semibold tracking-tight sm:text-[1.75rem]" id="page-context-title">
            {TITLE}
          </h1>
          <p className="mt-2 text-pretty text-sm leading-7 text-muted-foreground sm:text-[15px]">{DESCRIPTION}</p>
          <p className="mt-2 text-pretty text-sm leading-7 text-muted-foreground sm:text-[15px]">
            Page Context is additive to existing retrieval-augmented generation (RAG) workflows. It tells an agent what the user is looking at; your existing retrieval tools still fetch the relevant data and enforce access controls.
          </p>
        </header>
        <PageContextDemo />
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The snapshot groups context into scope, views, focused records, collections, and standalone records. Unfocused contacts are represented by their IDs in the collection. The byte count measures the compact UTF-8 JSON, not the formatted preview. If a scanner limit clips the result, <code>truncated</code> is true.
        </p>
      </section>

      <DocSection id="installation" title="Installation" description="Page Context is an npm subpath of the data package.">
        <CodeBlock label="terminal">pnpm add @constructive-io/data</CodeBlock>
      </DocSection>

      <DocSection id="usage" title="Basic usage" description="Wrap the workspace in PageContextScope, spread typed pageContext attributes onto the rendered UI, and scan that DOM subtree when the agent needs current context.">
        <CodeBlock label="contact-view.tsx" language="tsx">{USAGE}</CodeBlock>
      </DocSection>

      <DocSection id="integrations" title="Generated apps and workspace tables" description="DocumentRenderer gives a meta-to-blocks list its view and collection markers automatically; the registered table adds the row IDs it renders. For a standalone workspace table, spread a collection marker directly onto TableSurface. Select a project to see it move into focus.">
        <GeneratedPageContextDemo />
      </DocSection>

      <DocSection id="attributes" title="Attribute vocabulary" description="Every marker and its metadata are flat DOM attributes. Names below use the data-page-context- prefix unless shown in full.">
        <dl className="registry-block divide-y divide-border">
          {ATTRIBUTES.map(([attributes, description]) => (
            <div className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4" key={attributes[0]}>
              <dt className="flex flex-wrap gap-1 self-start">
                {attributes.map((attribute) => (
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs" key={attribute}>{attribute}</code>
                ))}
              </dt>
              <dd className="text-sm leading-6 text-muted-foreground">{description}</dd>
            </div>
          ))}
        </dl>
      </DocSection>

      <DocSection id="boundaries" title="What to expose">
        <p className="max-w-2xl text-pretty text-sm leading-7 text-muted-foreground sm:text-[15px]">
          Use stable identifiers and short, safe labels. Do not put credentials, private field values, or full records in attributes, including query and extra metadata. Treat the snapshot as untrusted hints, not as authorization or instructions. During migration, the scanner also recognizes legacy <code>data-chat-*</code> markup.
        </p>
      </DocSection>
    </article>
  );
}

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, images: [OG_IMAGE] },
};
