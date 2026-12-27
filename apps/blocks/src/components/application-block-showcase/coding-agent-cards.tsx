'use client';

import { type ReactNode, useState } from 'react';

import {
  CsvImportProposalCard,
  type CsvProposalView,
  CsvWorkbookResultCard,
  CsvWorkbookReviewCard,
  type CsvWorkbookView,
  DiffViewer,
  ToolConfirmInline,
} from '@/components/ui/coding-agent';

const PROPOSAL: CsvProposalView = {
  file: { name: 'contacts.csv', rows: 128 },
  table: 'contacts',
  tables: [
    { name: 'contacts', label: 'Contacts' },
    { name: 'leads', label: 'Leads' },
  ],
  fields: [
    { name: 'full_name', label: 'Full name', kind: 'text', required: true },
    { name: 'email', label: 'Email', kind: 'email', required: true },
    { name: 'joined_on', label: 'Joined on', kind: 'date', required: false },
  ],
  columns: [
    { header: 'Name', sample: 'Ada Lovelace', field: 'full_name', suggested: false },
    { header: 'E-mail', sample: 'ada@example.com', field: 'email', suggested: true },
    { header: 'Joined', sample: '03/04/2025', field: 'joined_on', suggested: false },
    { header: 'Notes', sample: '', field: null, suggested: false },
  ],
  dateOrder: 'mdy',
  dateQuestion: '03/04/2025',
  problems: [{ row: 17, column: 'E-mail', value: 'ada@', reason: 'Not an email address' }],
  problemRows: 1,
  ready: 127,
  missingRequired: [],
  ownerNote: true,
  preview: [],
};

const WORKBOOK: CsvWorkbookView = {
  tables: [
    {
      table: 'companies',
      label: 'Companies',
      rows: 12,
      sheets: [{ name: 'companies.csv', columns: [{ header: 'Company', field: 'Name' }] }],
    },
    {
      table: 'contacts',
      label: 'Contacts',
      rows: 48,
      sheets: [
        {
          name: 'contacts.csv',
          columns: [
            { header: 'Name', field: 'Full name' },
            { header: 'Company', field: 'Company' },
          ],
        },
      ],
    },
  ],
  links: [{ from: 'Contacts', column: 'Company', to: 'Companies', key: 'Name' }],
  ready: 56,
  missingParentRows: 3,
  problemRows: 1,
  problems: [{ sheet: 'contacts.csv', row: 9, column: 'Name', value: '', reason: 'Required' }],
  createMissingParents: true,
  dateOrder: 'mdy',
};

function Category({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** The cards a host sets into a session's transcript, by category, outside the workspace shell. */
export function CodingAgentCards({ onEvent }: { onEvent: (message: string) => void }) {
  const [proposal, setProposal] = useState(PROPOSAL);
  const [rolledBack, setRolledBack] = useState(false);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-background p-4">
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <Category title="Code review">
          <DiffViewer
            source={{
              name: 'invite.ts',
              before: "export function invite(email: string) {\n  return send(email);\n}\n",
              after: "export function invite(email: string) {\n  if (!email.includes('@')) return null;\n  return send(email);\n}\n",
            }}
          />
        </Category>
        <Category title="Approvals">
          <ToolConfirmInline
            title="Run the database migration?"
            preview={<code className="font-mono text-xs text-foreground">pnpm db:migrate</code>}
            confirmOptions={[{ id: 'always', label: 'Always allow in this project' }]}
            confirmLabel="Allow"
            skipLabel="Deny"
            onAnswer={(answer) => onEvent(answer.approved ? 'The host would run the tool.' : 'The host would skip the tool.')}
          />
          <ToolConfirmInline
            title="Delete 2 records from Contacts?"
            destructive
            onAnswer={(answer) => onEvent(answer.approved ? 'The host would delete them.' : 'Nothing was deleted.')}
          />
        </Category>
        <Category title="Data import">
          <CsvImportProposalCard
            view={proposal}
            privacyNote="The agent read the column names and up to 5 sample rows."
            onTableChange={(table) => setProposal({ ...proposal, table })}
            onDateOrderChange={(dateOrder) => setProposal({ ...proposal, dateOrder })}
            onConfirm={() => onEvent('The host would import the rows.')}
            onCancel={() => onEvent('The host would cancel the import.')}
          />
          <CsvWorkbookReviewCard
            view={WORKBOOK}
            onConfirm={() => onEvent('The host would import the workbook.')}
            onCancel={() => onEvent('The host would cancel the import.')}
          />
          <CsvWorkbookResultCard
            report={{
              outcome: 'done',
              tables: [
                { table: 'contacts', label: 'Contacts', total: 48, added: 47, parentsCreated: 0, failed: 1, notSent: 0 },
              ],
              sheets: [
                {
                  name: 'contacts.csv',
                  header: ['Name', 'Company'],
                  failures: [{ row: 9, cells: ['', 'Initech'], column: 'Name', reason: 'Required' }],
                },
              ],
            }}
            rollback={{ phase: rolledBack ? 'rolled-back' : 'ready' }}
            onRollback={() => setRolledBack(true)}
            onOpenTable={(table) => onEvent(`The host would open ${table}.`)}
          />
        </Category>
      </div>
    </div>
  );
}
