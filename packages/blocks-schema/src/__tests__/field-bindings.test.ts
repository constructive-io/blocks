import { describe, expect, it } from 'vitest';

import {
	applyReactiveChanges,
	buildSubmissionValues,
	checkField,
	collectDefaultValues,
	collectFieldConstraints,
	collectFieldNames,
	computeInitialValues,
	parseNode,
	readFieldValue,
	writeFieldValue,
	type UINode,
} from '..';

function node(type: string, props: Record<string, unknown> = {}, children: UINode[] = []): UINode {
	return { type, key: String(props.name ?? type), props, children };
}

const rgb = { r: 'color_r', g: 'color_g', b: 'color_b' };

function errorsOf(field: UINode, values: Record<string, unknown>) {
	return Object.fromEntries(checkField(field, values).flatMap(({ key, error }) => (error ? [[key, error]] : [])));
}

describe('fieldBindings', () => {
	it('assembles one value from several columns, and splits an edit back over them', () => {
		const props = { fieldBindings: rgb };

		expect(readFieldValue(props, { color_r: 0, color_g: 128, color_b: 255, other: 'x' })).toEqual({ r: 0, g: 128, b: 255 });
		expect(readFieldValue(props, { other: 'x' })).toBeUndefined();
		expect(writeFieldValue(props, { r: 1, g: 2, b: 3 })).toEqual({ color_r: 1, color_g: 2, color_b: 3 });
		expect(writeFieldValue(props, { r: 1 })).toEqual({ color_r: 1, color_g: null, color_b: null });
		expect(writeFieldValue(props, null)).toEqual({ color_r: null, color_g: null, color_b: null });
	});

	it('reports every bound column as a field, with its default and constraints', () => {
		const page = node('Page', {}, [
			node('Input', { name: 'title' }),
			node('ColorPicker', {
				label: 'Color',
				fieldBindings: rgb,
				required: true,
				defaultValue: { r: 10, g: 20, b: 30 },
				constraints: { maxValue: 255 },
			}),
		]);

		expect(collectFieldNames(page)).toEqual(['title', 'color_r', 'color_g', 'color_b']);
		expect(collectDefaultValues(page)).toEqual({ color_r: 10, color_g: 20, color_b: 30 });
		expect(collectFieldConstraints(page).color_g).toEqual({ required: true, constraints: { maxValue: 255 } });
	});

	it('checks each bound column, except the parts marked optional', () => {
		const color = node('ColorPicker', { fieldBindings: rgb, required: true, constraints: { maxValue: 255 } });
		expect(errorsOf(color, { color_r: 1, color_b: 300 })).toEqual({
			color_g: 'This field is required',
			color_b: 'Maximum value is 255',
		});

		const name = node('FullNameField', {
			fieldBindings: { firstName: 'first_name', middleName: 'middle_name', lastName: 'last_name' },
			optionalParts: ['middleName'],
			required: true,
		});
		expect(errorsOf(name, { first_name: 'Ada' })).toEqual({ last_name: 'This field is required' });
	});

	it('rejects bindings that are empty, blank, or point two parts at one column', () => {
		const parse = (fieldBindings: unknown) => () => parseNode(node('ColorPicker', { fieldBindings }));

		expect(parse(rgb)).not.toThrow();
		expect(parse({})).toThrow();
		expect(parse({ r: '' })).toThrow();
		expect(parse({ r: 'color', g: 'color' })).toThrow();
	});
});

describe('TermsOfServiceField validation', () => {
	it('is only satisfied by an acceptance, whichever way it is stored', () => {
		const single = node('TermsOfServiceField', { name: 'tos', required: true });
		expect(Object.keys(errorsOf(single, {}))).toEqual(['tos']);
		expect(Object.keys(errorsOf(single, { tos: { accepted: false, acceptedAt: null, version: null } }))).toEqual(['tos']);
		expect(errorsOf(single, { tos: '2026-01-02T03:04:05.000Z' })).toEqual({});
		expect(errorsOf(single, { tos: { accepted: true, acceptedAt: '2026-01-02T03:04:05.000Z', version: null } })).toEqual({});

		const bound = node('TermsOfServiceField', {
			fieldBindings: { accepted: 'tos_accepted', acceptedAt: 'tos_accepted_at', version: 'tos_version' },
			required: true,
		});
		expect(Object.keys(errorsOf(bound, { tos_accepted: false }))).toEqual(['tos_accepted']);
		expect(errorsOf(bound, { tos_accepted: true, tos_accepted_at: '2026-01-02T03:04:05.000Z' })).toEqual({});
	});
});

describe('RepeaterGroup', () => {
	const items = node('RepeaterGroup', { name: 'items', minItems: 1, maxItems: 2 }, [
		node('Row', {}, [node('Input', { name: 'sku', required: true }), node('NumberInput', { name: 'qty' })]),
	]);

	it('is one array field; its children are not document-level fields', () => {
		expect(collectFieldNames(node('Page', {}, [node('FieldGroup', {}, [node('Input', { name: 'po' }), items])]))).toEqual([
			'po',
			'items',
		]);
	});

	it('checks the item count and every child of every item', () => {
		expect(Object.keys(errorsOf(items, {}))).toEqual(['items']);
		expect(errorsOf(items, { items: [{ sku: 'A' }, { qty: 2 }] })).toEqual({ 'items.1.sku': 'This field is required' });
		expect(Object.keys(errorsOf(items, { items: [{ sku: 'A' }, { sku: 'B' }, { sku: 'C' }] }))).toEqual(['items']);
	});
});

describe('Divider', () => {
	it('accepts its own spacing sizes and still rejects unknown ones', () => {
		expect(() => parseNode(node('Divider', { variant: 'dashed', label: 'Or', align: 'center', spacing: 'lg' }))).not.toThrow();
		expect(() => parseNode(node('Divider', { spacing: 'huge' }))).toThrow();
	});
});

describe('rules on bound and repeated fields', () => {
	it('resets every bound column together', () => {
		const page = node('Page', {}, [
			node('Input', { name: 'kind' }),
			node('ColorPicker', { fieldBindings: rgb, dependsOn: ['kind'] }),
		]);
		expect(applyReactiveChanges(page, { kind: 'a', color_r: 1, color_g: 2, color_b: 3 }, { kind: 'b' })).toEqual({ kind: 'b' });
	});

	it('leaves out a hidden field of an item but keeps keys no field edits', () => {
		const page = node('Page', {}, [
			node('RepeaterGroup', { name: 'items' }, [
				node('Input', { name: 'kind' }),
				node('Input', { name: 'note', visibleWhen: { field: 'kind', operator: 'eq', value: 'other' }, required: true }),
			]),
		]);
		const items = [{ id: 1, kind: 'a', note: 'x' }, { id: 2, kind: 'other', note: 'y' }];
		expect(buildSubmissionValues(page, { items }, { omitWhenHidden: true })).toEqual({
			items: [{ id: 1, kind: 'a' }, { id: 2, kind: 'other', note: 'y' }],
		});
	});

	it('resets only what depends on the column that changed', () => {
		const page = node('Page', {}, [
			node('FullNameField', { fieldBindings: { firstName: 'first', lastName: 'last' } }),
			node('Input', { name: 'initials', dependsOn: ['last'] }),
		]);
		const before = { first: 'Ada', last: 'Lovelace', initials: 'L' };
		expect(applyReactiveChanges(page, before, { first: 'Eve', last: 'Lovelace' })).toEqual({ ...before, first: 'Eve' });
		expect(applyReactiveChanges(page, before, { first: 'Ada', last: 'Byron' })).toEqual({ first: 'Ada', last: 'Byron' });
	});

	it('treats every field in a hidden repeater as hidden', () => {
		const page = node('Page', {}, [
			node('RepeaterGroup', { name: 'items', hidden: true, omitWhenHidden: false }, [
				node('Input', { name: 'sku' }),
				node('Input', { name: 'secret', omitWhenHidden: true }),
			]),
		]);
		const items = [{ id: 1, sku: 'A', secret: 'x' }];
		expect(buildSubmissionValues(page, { items }, { omitWhenHidden: true })).toEqual({ items: [{ id: 1, sku: 'A' }] });
	});

	it('settles form totals and item resets together when a form field changes item totals', () => {
		const page = node('Page', {}, [
			node('NumberInput', { name: 'rate' }),
			node('NumberInput', { name: 'due', computed: { op: 'add', args: [{ fieldRef: 'items.0.total' }, 1] } }),
			node('RepeaterGroup', { name: 'items' }, [
				node('NumberInput', { name: 'qty' }),
				node('NumberInput', { name: 'total', computed: { op: 'mul', args: [{ fieldRef: 'qty' }, { fieldRef: 'rate' }] } }),
				node('Input', { name: 'approval', dependsOn: ['total'] }),
			]),
		]);
		const loaded = computeInitialValues(page, { rate: 2, items: [{ qty: 3, approval: 'ok' }] });
		expect(loaded).toEqual({ rate: 2, due: 7, items: [{ qty: 3, total: 6, approval: 'ok' }] });
		expect(applyReactiveChanges(page, loaded, { rate: 5 })).toEqual({ rate: 5, due: 16, items: [{ qty: 3, total: 15 }] });
	});

	it('keeps what depends on item values that end up where they started', () => {
		const total = node('NumberInput', { name: 'total', computed: { op: 'add', args: [{ fieldRef: 'a' }, { fieldRef: 'b' }] } });
		const page = node('Page', {}, [
			node('NumberInput', { name: 'a' }),
			// Follows `a` through the first item, so it is one step behind while values settle.
			node('NumberInput', { name: 'b', computed: { op: 'sub', args: [10, { fieldRef: 'items.0.copy' }] } }),
			node('Input', { name: 'note', dependsOn: ['items.0.qty'] }),
			node('RepeaterGroup', { name: 'items' }, [
				node('NumberInput', { name: 'qty' }),
				node('NumberInput', { name: 'copy', computed: { fieldRef: 'a' } }),
				total,
				node('Input', { name: 'approval', dependsOn: ['total'] }),
			]),
		]);
		const loaded = computeInitialValues(page, { a: 2, note: 'keep', items: [{ qty: 1, approval: 'ok' }] });
		expect(loaded).toMatchObject({ b: 8, items: [{ copy: 2, total: 10 }] });
		expect(applyReactiveChanges(page, loaded, { a: 5 })).toEqual({
			a: 5,
			b: 5,
			note: 'keep',
			items: [{ qty: 1, copy: 5, total: 10, approval: 'ok' }],
		});
	});

	describe('an approval that depends on an item total', () => {
		const lineFields = [
			node('NumberInput', { name: 'qty' }),
			node('NumberInput', { name: 'total', computed: { op: 'mul', args: [{ fieldRef: 'qty' }, { fieldRef: 'rate' }] } }),
			node('Input', { name: 'approval', dependsOn: ['total'] }),
		];
		const rate = node('NumberInput', { name: 'rate' });

		it('is cleared inside nested repeaters', () => {
			const page = node('Page', {}, [
				rate,
				node('RepeaterGroup', { name: 'orders' }, [node('RepeaterGroup', { name: 'lines' }, lineFields)]),
			]);
			const before = { rate: 2, orders: [{ lines: [{ qty: 3, total: 6, approval: 'ok' }] }] };
			expect(applyReactiveChanges(page, before, { rate: 5 })).toEqual({
				rate: 5,
				orders: [{ lines: [{ qty: 3, total: 15 }] }],
			});
		});

		it('is kept on the nested items of an item just added', () => {
			const page = node('Page', {}, [
				rate,
				node('RepeaterGroup', { name: 'orders' }, [node('RepeaterGroup', { name: 'lines' }, lineFields)]),
			]);
			const orders = [{ lines: [{ qty: 3, approval: 'ok' }] }];
			expect(applyReactiveChanges(page, { rate: 5, orders: [] }, { orders })).toEqual({
				rate: 5,
				orders: [{ lines: [{ qty: 3, total: 15, approval: 'ok' }] }],
			});
		});

		it('leaves alone what depends on another value of the same nested item', () => {
			const page = node('Page', {}, [
				rate,
				node('Input', { name: 'formNote', dependsOn: ['orders.0.lines.0.qty'] }),
				node('RepeaterGroup', { name: 'orders' }, [
					node('Input', { name: 'note', dependsOn: ['lines.0.qty'] }),
					node('RepeaterGroup', { name: 'lines' }, lineFields),
				]),
			]);
			const before = { rate: 2, formNote: 'a', orders: [{ note: 'b', lines: [{ qty: 3, total: 6, approval: 'ok' }] }] };
			expect(applyReactiveChanges(page, before, { rate: 5 })).toEqual({
				rate: 5,
				formNote: 'a',
				orders: [{ note: 'b', lines: [{ qty: 3, total: 15 }] }],
			});
		});

		it('is cleared by the first total of an existing item, and kept on an item just added', () => {
			const page = node('Page', {}, [rate, node('RepeaterGroup', { name: 'items' }, lineFields)]);
			const item = { qty: 3, approval: 'ok' };
			expect(applyReactiveChanges(page, { items: [item] }, { rate: 5 })).toEqual({
				rate: 5,
				items: [{ qty: 3, total: 15 }],
			});
			expect(applyReactiveChanges(page, { rate: 5, items: [] }, { items: [item] })).toEqual({
				rate: 5,
				items: [{ qty: 3, total: 15, approval: 'ok' }],
			});
		});
	});

	it('leaves alone what depends on an untouched item when the list holds an empty row', () => {
		const page = node('Page', {}, [
			node('Input', { name: 'note', dependsOn: ['items.1.sku'] }),
			node('RepeaterGroup', { name: 'items' }, [node('Input', { name: 'sku' }), node('NumberInput', { name: 'qty' })]),
		]);
		const before = { note: 'keep', items: [null, { sku: 'A', qty: 1 }] };
		const items = [{}, { sku: 'A', qty: 2 }];
		expect(applyReactiveChanges(page, before, { items })).toEqual({ note: 'keep', items });
	});

	it('resets on a value that is calculated as null', () => {
		const calculated = { computed: { fieldRef: 'source' } };
		const page = node('Page', {}, [
			node('Input', { name: 'source' }),
			node('Input', { name: 'copy', ...calculated }),
			node('Input', { name: 'a', resetWhen: { field: 'copy', op: 'eq', value: null } }),
			node('Input', { name: 'b', resetWhen: { field: 'items.0.copy', op: 'eq', value: null } }),
			node('RepeaterGroup', { name: 'items' }, [node('Input', { name: 'copy', ...calculated })]),
		]);
		const result = applyReactiveChanges(page, { a: 'x', b: 'x', items: [{}] }, { source: null });
		expect(result).toEqual({ source: null, copy: null, items: [{ copy: null }] });
	});
});
