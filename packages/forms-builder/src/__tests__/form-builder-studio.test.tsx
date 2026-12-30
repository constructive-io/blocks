import { fireEvent, render, screen, within } from '@testing-library/react';
import { safeParseDocument, type UIDocument } from 'blocks-schema';
import type { MetaTable } from 'meta-to-blocks';
import { describe, expect, it, vi } from 'vitest';

import { FormBuilderStudio } from '..';

if (typeof globalThis.PointerEvent === 'undefined') {
	// jsdom lacks PointerEvent, which @base-ui/react Switch calls on click.
	(globalThis as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = MouseEvent;
}

const EXISTING_CUSTOMERS_TABLE: MetaTable = {
	name: 'customers',
	schemaName: 'app_public',
	fields: [
		{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true, hasDefault: true },
		{ name: 'company_name', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
		{ name: 'seat_count', type: { gqlType: 'Int', pgType: 'int4' } },
		{ name: 'is_active', type: { gqlType: 'Boolean', pgType: 'bool' } },
		{
			name: 'plan_tier',
			type: { gqlType: 'String', pgType: 'text' },
			enumValues: { values: ['starter', 'growth', 'enterprise'] },
		},
	],
};

describe('FormBuilderStudio', () => {
	it('starts empty, separates Table Fields from Layout & Decorative, and generates a table form-first', () => {
		const onChange = vi.fn<(doc: UIDocument) => void>();
		const onGenerateTable = vi.fn();

		render(<FormBuilderStudio onChange={onChange} onGenerateTable={onGenerateTable} schemaName="app_public" />);

		// Palette separates column-bound Table Fields from unbound Layout & Decorative, with ordinary names (no "widget").
		const palette = screen.getByLabelText('Form elements palette');
		expect(within(palette).getByRole('region', { name: 'Table Fields' })).toBeTruthy();
		expect(within(palette).getByRole('region', { name: 'Layout & Decorative' })).toBeTruthy();
		expect(document.body.textContent?.toLowerCase()).not.toContain('widget');

		// Add a text Input and an unbound Divider from the palette.
		fireEvent.click(within(palette).getByRole('button', { name: /^Input text$/i }));
		fireEvent.click(within(palette).getByRole('button', { name: /^Divider$/i }));

		// Select the newly added Input on the canvas and inspect its properties.
		const canvas = screen.getByLabelText('Form canvas');
		fireEvent.click(within(canvas).getAllByText('Input')[0]!);

		const inspector = screen.getByLabelText('Element inspector');
		// Input variant select only offers text-compatible variants (e.g. Textarea, not Switch/DatePicker).
		const variantSelect = within(inspector).getByLabelText('Input variant') as HTMLSelectElement;
		const optionValues = Array.from(variantSelect.options).map((o) => o.value);
		expect(optionValues).toContain('Input');
		expect(optionValues).toContain('Textarea');
		expect(optionValues).not.toContain('Switch');
		expect(optionValues).not.toContain('DatePicker');

		// Rename column, set named width to "full", and mark required.
		fireEvent.change(within(inspector).getByLabelText('Label'), { target: { value: 'Customer Name' } });
		fireEvent.change(within(inspector).getByLabelText('Column Name'), { target: { value: 'customer_name' } });
		fireEvent.click(within(inspector).getByRole('button', { name: 'full' }));
		fireEvent.click(within(inspector).getByLabelText('Required'));

		// The emitted document is always a valid canonical UIDocument with no raw CSS props.
		const latestDoc = onChange.mock.calls.at(-1)?.[0];
		expect(latestDoc).toBeDefined();
		expect(safeParseDocument(latestDoc).success).toBe(true);
		expect(JSON.stringify(latestDoc)).not.toContain('"style"');
		expect(JSON.stringify(latestDoc)).not.toContain('"className"');

		// Switch to Table view: only the column-bound field generates a column (Divider is excluded), with no SQL DDL shown.
		fireEvent.click(screen.getByRole('tab', { name: 'Table' }));
		expect(screen.getByText('customer_name')).toBeTruthy();
		expect(screen.getAllByText('Required').length).toBeGreaterThanOrEqual(1);
		expect(document.body.textContent).not.toContain('CREATE TABLE');
		expect(document.body.textContent).not.toContain('PostgreSQL DDL');

		fireEvent.click(screen.getByRole('button', { name: 'Create Table' }));
		expect(onGenerateTable).toHaveBeenCalledTimes(1);
		const [generatedTable, generatedColumns] = onGenerateTable.mock.calls[0]!;
		expect(generatedTable.schemaName).toBe('app_public');
		expect(generatedTable.fields?.map((f: { name?: string }) => f.name)).toEqual(['customer_name']);
		expect(generatedColumns).toHaveLength(1);
	});

	it('authors a cross-field visibleWhen rule and evaluates it in Live Preview', () => {
		render(<FormBuilderStudio />);

		const palette = screen.getByLabelText('Form elements palette');
		// Add a Switch and an Input (conditional follow-up).
		fireEvent.click(within(palette).getByRole('button', { name: /^Switch boolean$/i }));
		const inspector = screen.getByLabelText('Element inspector');
		fireEvent.change(within(inspector).getByLabelText('Label'), { target: { value: 'Needs Callback' } });
		fireEvent.change(within(inspector).getByLabelText('Column Name'), { target: { value: 'needs_callback' } });

		fireEvent.click(within(palette).getByRole('button', { name: /^Input text$/i }));
		fireEvent.change(within(inspector).getByLabelText('Label'), { target: { value: 'Callback Notes' } });
		fireEvent.change(within(inspector).getByLabelText('Column Name'), { target: { value: 'callback_notes' } });

		// Author visibleWhen: needs_callback eq true.
		fireEvent.click(within(inspector).getByRole('tab', { name: 'Rules' }));
		fireEvent.click(within(inspector).getByRole('button', { name: 'Add Visible when rule' }));
		fireEvent.change(within(inspector).getByLabelText('Visible when value 1'), { target: { value: 'true' } });

		// Switch to Live Preview: Callback Notes is hidden until Needs Callback is toggled on.
		fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
		expect(screen.queryByLabelText(/Callback Notes/i)).toBeNull();

		const toggle = screen.getByRole('switch');
		fireEvent.click(toggle);
		const notesInput = screen.getByLabelText(/Callback Notes/i);
		expect(notesInput).toBeTruthy();

		fireEvent.change(notesInput, { target: { value: 'Call after 2pm' } });
		fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

		expect(screen.getByText('Submitted Payload')).toBeTruthy();
		expect(screen.getByText(/"callback_notes": "Call after 2pm"/)).toBeTruthy();
	});

	it('imports an existing _meta table via meta-to-blocks and lists its backing Postgres types', () => {
		render(<FormBuilderStudio tables={[EXISTING_CUSTOMERS_TABLE]} />);

		fireEvent.change(screen.getByLabelText('Import table'), { target: { value: 'customers' } });

		const palette = screen.getByLabelText('Form elements palette');
		expect(within(palette).getByText('customers')).toBeTruthy();
		expect(within(palette).getByText('company_name')).toBeTruthy();
		expect(within(palette).getByText('int4')).toBeTruthy();

		const canvas = screen.getByLabelText('Form canvas');
		expect(within(canvas).getByText(/company name/i)).toBeTruthy();
		expect(within(canvas).getByText(/seat count/i)).toBeTruthy();
	});
});
