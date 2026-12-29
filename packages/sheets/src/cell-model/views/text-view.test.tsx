// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { TextCellView } from './text-view';

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
	if (root) {
		const current = root;
		act(() => current.unmount());
		root = null;
	}
	container?.remove();
	container = null;
});

function renderView(props: Parameters<typeof TextCellView>[0]): HTMLElement {
	container = document.createElement('div');
	document.body.appendChild(container);
	root = createRoot(container);
	act(() => {
		root!.render(<TextCellView {...props} />);
	});
	return container.querySelector('[data-slot="text-cell"]') as HTMLElement;
}

describe('TextCellView compact UUID rendering', () => {
	const fullUuid = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

	it('renders UUID cells with compact middle-ellipsis and preserves the full UUID in title', () => {
		const el = renderView({
			cell: { kind: 'text', data: fullUuid, displayData: fullUuid, readonly: true, meta: { cellType: 'uuid' } },
			value: fullUuid,
			colKey: 'id',
			rowId: fullUuid,
			rowIndex: 0,
			column: { key: 'id', name: 'Id', cellType: 'uuid' },
			isEditing: false,
			onStartEdit: () => {},
			disabled: true,
		});

		expect(el.textContent).toBe('a0eebc99…0a11');
		expect(el.getAttribute('title')).toBe(fullUuid);
	});

	it('leaves non-UUID text values unchanged', () => {
		const el = renderView({
			cell: { kind: 'text', data: 'api.example.com', displayData: 'api.example.com', readonly: false, meta: { cellType: 'text' } },
			value: 'api.example.com',
			colKey: 'host',
			rowId: '1',
			rowIndex: 0,
			column: { key: 'host', name: 'Host', cellType: 'text' },
			isEditing: false,
			onStartEdit: () => {},
			disabled: false,
		});

		expect(el.textContent).toBe('api.example.com');
		expect(el.getAttribute('title')).toBe('api.example.com');
	});
});
