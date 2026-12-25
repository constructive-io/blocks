import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { GeneratedPageContextDemo, PageContextDemo } from './page-context-demo';

it('updates the snapshot as a contact is selected, opened, edited, and closed', () => {
  render(<PageContextDemo />);
  const json = () => screen.getByLabelText('Live snapshot JSON').textContent!;
  const snapshot = () => JSON.parse(json());

  expect(snapshot()).toMatchObject({
    scope: { api: 'app', databaseId: 'demo-crm', orgId: 'demo-studio' },
    views: [{ view: 'contacts' }],
    focus: [],
    collections: [{ entity: 'contact', count: 3, visibleIds: ['ct-101', 'ct-102', 'ct-103'] }],
    records: [],
    truncated: false,
  });

  fireEvent.click(screen.getByRole('button', { name: 'Select Maya Chen' }));
  expect(snapshot().focus).toMatchObject([{ id: 'ct-101', state: ['selected'] }]);

  fireEvent.click(screen.getByRole('button', { name: 'Open Maya Chen' }));
  expect(snapshot().focus).toMatchObject([{ id: 'ct-101', state: ['selected', 'open'], fields: [{ field: 'stage' }] }]);

  fireEvent.click(screen.getByRole('button', { name: 'Edit stage' }));
  const input = screen.getByRole('textbox', { name: 'Stage' });
  fireEvent.change(input, { target: { value: 'Private draft value' } });
  expect(snapshot().focus).toMatchObject([{ id: 'ct-101', state: ['selected', 'editing', 'open'], fields: [{ field: 'stage' }] }]);
  expect(json()).not.toContain('Private draft value');
  expect(screen.getByText(`${new TextEncoder().encode(JSON.stringify(snapshot())).length} bytes`)).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
  fireEvent.click(screen.getByRole('button', { name: 'Select Maya Chen' }));
  expect(snapshot().focus).toEqual([]);
});

it('scans the generated document and updates the workspace table selection', () => {
  render(<GeneratedPageContextDemo />);
  const snapshot = () => JSON.parse(screen.getByLabelText('Generated snapshot JSON').textContent!);

  expect(snapshot()).toMatchObject({
    views: [{ view: 'project-list' }],
    collections: [
      { entity: 'project', visibleIds: ['pr-101', 'pr-102'] },
      { entity: 'milestone', count: 1, visibleIds: ['ms-101'] },
    ],
    focus: [],
  });

  fireEvent.click(screen.getByRole('button', { name: 'Launch site' }));
  expect(snapshot().focus).toMatchObject([{ entity: 'project', id: 'pr-101', state: ['selected'] }]);
});
