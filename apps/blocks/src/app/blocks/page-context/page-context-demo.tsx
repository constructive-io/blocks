'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';

import {
  pageContext,
  PageContextScope,
  scanPageContext,
  type PageContextSnapshot,
  type PageContextState,
} from '@constructive-io/data/page-context';
import { Button } from '@constructive-io/ui/button';
import { TableSurface, tableHeadClass, tableRowClass } from '@constructive-io/ui/workspace-kit';
import { DocumentRenderer, type BlockProps, type BlockRegistry } from 'blocks-renderer';
import { tableToListDocument } from 'meta-to-blocks';

const CONTACTS = [
  { id: 'ct-101', name: 'Maya Chen', company: 'Northstar Studio', stage: 'Qualified' },
  { id: 'ct-102', name: 'Eli Rivera', company: 'Fieldwork Labs', stage: 'New lead' },
  { id: 'ct-103', name: 'Amara Okafor', company: 'Harbor Works', stage: 'Follow-up' },
] as const;

const PROJECTS = [
  { id: 'pr-101', title: 'Launch site' },
  { id: 'pr-102', title: 'Publish handbook' },
];

const PROJECT_DOCUMENT = tableToListDocument({
  name: 'project',
  fields: [{ name: 'title', type: { gqlType: 'String' } }],
});

const ProjectSelection = createContext({ selected: undefined as string | undefined, select: (_id: string) => {} });

function ProjectTable({ children }: { children: React.ReactNode }) {
  return (
    <TableSurface minWidth="12rem">
      <thead className={tableHeadClass}><tr><th scope="col">Project</th></tr></thead>
      <tbody>{children}</tbody>
    </TableSurface>
  );
}

const PROJECT_BLOCKS: BlockRegistry = {
  Page: ({ children }: BlockProps) => <>{children}</>,
  DataTable: () => {
    const { selected, select } = useContext(ProjectSelection);
    return (
      <ProjectTable>
        {PROJECTS.map(({ id, title }) => (
          <tr key={id} {...pageContext.record({ id, label: title, state: selected === id ? ['selected'] : [] })} className={tableRowClass}>
            <td><Button variant="ghost" size="sm" aria-pressed={selected === id} onClick={() => select(id)}>{title}</Button></td>
          </tr>
        ))}
      </ProjectTable>
    );
  },
};

export function GeneratedPageContextDemo() {
  const container = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string>();
  const [snapshot, setSnapshot] = useState<PageContextSnapshot>();

  useEffect(() => {
    if (container.current) setSnapshot(scanPageContext(container.current));
  }, [selected]);

  return (
    <div className="registry-block">
      <div className="registry-block-bar">Generated documents and workspace tables</div>
      <div className="registry-block-stage registry-block-stage-col !p-3 sm:!p-4">
        <div className="grid min-w-0 gap-3 min-[680px]:grid-cols-2">
          <div ref={container} className="min-w-0 space-y-4">
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Generated project list</h3>
              <ProjectSelection.Provider value={{ selected, select: (id) => setSelected(selected === id ? undefined : id) }}>
                <DocumentRenderer document={PROJECT_DOCUMENT} registry={PROJECT_BLOCKS} />
              </ProjectSelection.Provider>
            </section>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Workspace table</h3>
              <TableSurface {...pageContext.collection({ entity: 'milestone', count: 1 })} minWidth="12rem">
                <thead className={tableHeadClass}><tr><th scope="col">Milestone</th></tr></thead>
                <tbody><tr {...pageContext.record({ id: 'ms-101' })} className={tableRowClass}><td>Release review</td></tr></tbody>
              </TableSurface>
            </section>
          </div>
          <pre aria-label="Generated snapshot JSON" tabIndex={0} className="max-h-96 overflow-auto rounded-xl border border-border bg-card px-4 py-3 text-xs leading-5">
            {snapshot ? JSON.stringify(snapshot, null, 2) : 'Waiting for the workspace…'}
          </pre>
        </div>
      </div>
    </div>
  );
}

export function PageContextDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const detailId = useId();
  const [selectedId, setSelectedId] = useState<string>();
  const [openId, setOpenId] = useState<string>();
  const [editing, setEditing] = useState(false);
  const [snapshot, setSnapshot] = useState<PageContextSnapshot>();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scan = () => setSnapshot(scanPageContext(container));
    let frame = 0;
    const scheduleScan = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    };

    scan();
    container.addEventListener('focusin', scheduleScan);
    container.addEventListener('focusout', scheduleScan);
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('focusin', scheduleScan);
      container.removeEventListener('focusout', scheduleScan);
    };
  }, [selectedId, openId, editing]);

  const bytes = snapshot && new TextEncoder().encode(JSON.stringify(snapshot)).length;

  return (
    <div className="registry-block">
      <div className="registry-block-bar">
        <span>Contact workspace</span>
        <span className="ml-auto text-xs font-normal text-muted-foreground">Live demo</span>
      </div>
      <div className="registry-block-stage registry-block-stage-col !p-3 sm:!p-4">
        <div className="grid min-w-0 gap-3 min-[680px]:grid-cols-2">
          <div ref={containerRef} className="min-w-0 rounded-xl border border-border bg-card">
            <PageContextScope api="app" databaseId="demo-crm" orgId="demo-studio">
              <div {...pageContext.view({ view: 'contacts', label: 'Contacts' })}>
                <header className="border-b border-border px-4 py-3">
                  <h2 className="text-sm font-semibold">Contacts</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Select a contact, open its details, or edit its stage.
                  </p>
                </header>
                <ul {...pageContext.collection({ entity: 'contact', count: CONTACTS.length })} className="divide-y divide-border">
                  {CONTACTS.map((contact) => {
                    const selected = selectedId === contact.id;
                    const open = openId === contact.id;
                    const editingHere = open && editing;
                    const state: PageContextState[] = [];
                    if (selected) state.push('selected');
                    if (editingHere) state.push('editing');
                    if (open) state.push('open');

                    return (
                      <li
                        key={contact.id}
                        {...pageContext.record({ id: contact.id, label: contact.name, state })}
                        className="px-4 py-3 data-[page-context-state~=selected]:bg-accent/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{contact.name}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{contact.company}</p>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant={selected ? 'secondary' : 'outline'}
                              aria-label={`Select ${contact.name}`}
                              aria-pressed={selected}
                              onClick={() => setSelectedId(selected ? undefined : contact.id)}
                            >
                              {selected ? 'Selected' : 'Select'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              aria-label={`${open ? 'Close' : 'Open'} ${contact.name}`}
                              aria-expanded={open}
                              aria-controls={open ? detailId : undefined}
                              onClick={() => {
                                setOpenId(open ? undefined : contact.id);
                                setEditing(false);
                              }}
                              {...pageContext.action({ action: open ? 'close-details' : 'open-details' })}
                            >
                              {open ? 'Close' : 'Open'}
                            </Button>
                          </div>
                        </div>
                        {open ? (
                          <section id={detailId} aria-label={`${contact.name} details`} className="mt-3 rounded-lg border border-border bg-background p-3">
                            <h3 className="text-xs font-semibold">Contact details</h3>
                            <div {...pageContext.field({ field: 'stage' })} className="mt-2 flex flex-col gap-1 text-xs">
                              <label htmlFor={editingHere ? `${detailId}-stage` : undefined} className="text-muted-foreground">Stage</label>
                              {editingHere ? (
                                <input id={`${detailId}-stage`} defaultValue={contact.stage} className="min-w-0 rounded-md border border-input bg-background px-2 py-1.5" />
                              ) : (
                                <span>{contact.stage}</span>
                              )}
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              <Button size="sm" variant="outline" onClick={() => setEditing(!editingHere)}>
                                {editingHere ? 'Stop editing' : 'Edit stage'}
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => {
                                setOpenId(undefined);
                                setEditing(false);
                              }}>
                                Close details
                              </Button>
                            </div>
                          </section>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </PageContextScope>
          </div>
          <section aria-label="Live snapshot" className="min-w-0 rounded-xl border border-border bg-card">
            <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Live snapshot</h2>
              <span className="font-mono text-xs text-muted-foreground">{bytes === undefined ? '—' : `${bytes} bytes`}</span>
            </header>
            <pre aria-label="Live snapshot JSON" tabIndex={0} className="max-h-96 overflow-auto px-4 py-3 text-xs leading-5">
              {snapshot ? JSON.stringify(snapshot, null, 2) : 'Waiting for the workspace…'}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
