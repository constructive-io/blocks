import { describe, expect, it } from 'vitest';

import {
	applyReactiveChanges,
	BLOCK_NODE_TYPES,
	buildSubmissionValues,
	collectDefaultValues,
	collectFieldNames,
	computeInitialValues,
	createDocument,
	createFormFieldRegistry,
	defineFormField,
	isWidgetNodeType,
	mergeFormFieldRegistries,
	parseDocument,
	resolveNodeRuleProps,
	validateDocumentValues,
	walkFieldNodes,
	type UINode,
	type UINodeProps,
} from '..';

function node(type: string, key: string, props: UINodeProps = {}, children: UINode[] = []): UINode {
	return { type, key, props, children };
}

describe('form field registry', () => {
	it('composes plugins per instance, with priority and later entries breaking matching ties', () => {
		const basic = defineFormField({
			type: 'example:Point',
			supportedColumnTypes: ['geometry'],
			match: ({ pgType }) => pgType === 'geometry',
		});
		const overriding = defineFormField({
			type: basic.type,
			supportedColumnTypes: ['geometry'],
			match: ({ pgType }) => ({ matched: pgType === 'geometry', props: { label: 'Point' } }),
		});
		const preferred = defineFormField({
			type: 'example:GeoJson',
			match: ({ format }) => ({ matched: format === 'geojson', priority: 5 }),
		});
		const later = defineFormField({ type: 'example:Alternative', match: ({ pgType }) => pgType === 'geometry' });
		const base = createFormFieldRegistry([{ name: 'geo', fields: [basic, preferred] }]);
		const merged = mergeFormFieldRegistries(base, undefined, createFormFieldRegistry([later, overriding]));

		expect(base.get(basic.type)).toBe(basic);
		expect(merged.get(basic.type)).toBe(overriding);
		expect(merged.list()).toHaveLength(3);
		expect(merged.compatibleWithColumn({ udtName: 'geometry' })).toContain(overriding);
		expect(merged.matchColumn({ pgType: 'geometry' })).toEqual({ definition: overriding, props: { label: 'Point' } });
		expect(merged.matchColumn({ pgType: 'geometry', format: 'geojson' })?.definition).toBe(preferred);
		expect(merged.matchColumn({ pgType: 'text' })).toBeUndefined();
	});

	it('collects only fields and applies defaults to the columns they own', () => {
		const registry = createFormFieldRegistry([
			defineFormField({ type: 'example:Code', defaultValue: () => 'A1' }),
			defineFormField({ type: 'example:Point', defaultValue: () => ({ x: 1, y: 2 }) }),
			defineFormField({ type: 'example:Empty', defaultValue: () => undefined }),
			defineFormField({ type: 'example:Notice', category: 'decorative' }),
		]);
		const page = node('Form', 'form', {}, [
			node('Input', 'title', { name: 'title' }),
			node('example:Code', 'code', { name: 'code', defaultValue: null }),
			node('example:Point', 'point', { name: 'ignored', fieldBindings: { x: 'column_x', y: 'column_y' } }),
			node('example:Empty', 'empty', { name: 'empty' }),
			node('example:Notice', 'notice', { name: 'notice' }),
		]);

		expect(isWidgetNodeType('example:Point')).toBe(false);
		expect(isWidgetNodeType('example:Point', registry)).toBe(true);
		expect(registry.listByCategory('decorative').map(({ type }) => type)).toEqual(['example:Notice']);
		expect([...walkFieldNodes(page, registry)].map(({ key }) => key)).toEqual(['title', 'code', 'point', 'empty']);
		expect(collectFieldNames(page, registry)).toEqual(['title', 'code', 'column_x', 'column_y', 'empty']);
		expect(collectDefaultValues(page, registry)).toEqual({ code: null, column_x: 1, column_y: 2 });
	});

	it('validates the assembled plugin value under cross-field rules and filters all hidden bindings', () => {
		const fieldRegistry = createFormFieldRegistry([
			defineFormField<never, { x: number; y: number } | undefined>({
				type: 'example:Point',
				validate: (value, props, { scope, required }) => {
					if (!required || !value) return null;
					if (props.readOnly && value.y > Number(scope?.limit)) return 'Point exceeds limit';
					return null;
				},
			}),
		]);
		const point = node('example:Point', 'point', {
			fieldBindings: { x: 'column_x', y: 'column_y' },
			visibleWhen: { field: 'mode', operator: 'neq', value: 'hidden' },
			disabledWhen: { field: 'mode', operator: 'eq', value: 'locked' },
			readOnlyWhen: { field: 'mode', operator: 'eq', value: 'locked' },
			requiredWhen: { field: 'mode', operator: 'eq', value: 'locked' },
			validateWhen: [{ invalidWhen: { field: 'column_x', operator: 'eq', value: 0 }, message: 'Point needs x' }],
			omitWhenHidden: true,
		});
		const boundComputed = node('example:Point', 'copy', {
			fieldBindings: { x: 'copy_x', y: 'copy_y' },
			computed: { fieldRef: 'source' },
		});
		const page = node('Form', 'form', {}, [
			node('Input', 'mode', { name: 'mode' }),
			node('Input', 'source', { name: 'source' }),
			point,
			node('NumberInput', 'total', { name: 'total', computed: { op: 'add', args: [{ fieldRef: 'copy_x' }, { fieldRef: 'copy_y' }] } }),
			boundComputed,
		]);
		const locked = { mode: 'locked', column_x: 1, column_y: 8, source: { x: 2, y: 3 } };
		const scope = { limit: 5 };

		expect(resolveNodeRuleProps(point, locked)).toMatchObject({ disabled: true, readOnly: true });
		expect(validateDocumentValues(page, { ...locked, column_x: undefined }, scope, fieldRegistry)).toEqual({
			column_x: 'This field is required',
		});
		expect(validateDocumentValues(page, locked, scope, fieldRegistry)).toEqual({ column_x: 'Point exceeds limit' });
		expect(validateDocumentValues(page, { ...locked, column_x: 0, column_y: 4 }, scope, fieldRegistry)).toEqual({
			column_x: 'Point needs x',
		});
		expect(validateDocumentValues(page, { ...locked, column_y: 4 }, scope, fieldRegistry)).toEqual({});
		const initial = computeInitialValues(page, locked, scope, fieldRegistry);
		expect(initial).toMatchObject({ copy_x: 2, copy_y: 3, total: 5 });
		expect(applyReactiveChanges(page, initial, { source: { x: 4, y: 6 } }, { fieldRegistry })).toMatchObject({
			copy_x: 4, copy_y: 6, total: 10,
		});
		const hidden = { ...locked, mode: 'hidden' };
		expect(validateDocumentValues(page, hidden, scope, fieldRegistry)).toEqual({});
		expect(buildSubmissionValues(page, hidden, { fieldRegistry })).toEqual({ mode: 'hidden', source: locked.source });
		expect(buildSubmissionValues(page, locked, { omitWhenHidden: true, fieldRegistry })).toEqual(locked);
	});

	it('requires explicit array support from plugins for array columns', () => {
		const registry = createFormFieldRegistry([
			{ type: 'demo:Scalar', supportedColumnTypes: ['text'] },
			{ type: 'demo:AnyArray', supportedColumnTypes: ['array'] },
			{ type: 'demo:TextArray', supportedColumnTypes: ['text[]'] },
			{ type: 'demo:PostgresArray', supportedColumnTypes: ['_text'] },
			{ type: 'demo:NumericArray', supportedColumnTypes: ['numeric[]'] },
			{ type: 'demo:Predicate', match: ({ isArray }) => isArray === true },
		]);
		expect(registry.compatibleWithColumn({ pgType: 'text', isArray: true }).map(({ type }) => type))
			.toEqual(['demo:AnyArray', 'demo:TextArray', 'demo:PostgresArray', 'demo:Predicate']);
		expect(registry.compatibleWithColumn({ udtName: '_text' }).map(({ type }) => type))
			.toEqual(['demo:AnyArray', 'demo:TextArray', 'demo:PostgresArray']);
		expect(registry.compatibleWithColumn({ pgType: 'text' }).map(({ type }) => type)).toEqual(['demo:Scalar']);
	});

	it('honors hidden submission overrides for unregistered named and bound fields, including repeater items', () => {
		const form = node('Form', 'form', {}, [
			node('demo:Point', 'point', { hidden: true, fieldBindings: { lat: 'lat', lng: 'lng' }, omitWhenHidden: true }),
			node('demo:Keep', 'keep', { hidden: true, name: 'keep', omitWhenHidden: false }),
			node('demo:Visible', 'visible', { name: 'visible', omitWhenHidden: true }),
			node('RepeaterGroup', 'rows', { name: 'rows' }, [
				node('demo:Note', 'note', { hidden: true, name: 'note', omitWhenHidden: true }),
			]),
		]);
		const values = { lat: 1, lng: 2, keep: true, visible: true, rows: [{ id: 'r1', note: 'hidden' }] };
		const payload = { keep: true, visible: true, rows: [{ id: 'r1' }] };
		expect(buildSubmissionValues(form, values)).toEqual(payload);
		expect(buildSubmissionValues(form, values, { omitWhenHidden: true })).toEqual(payload);
	});

	it('rejects duplicate binding targets on an unknown field plugin', () => {
		const document = createDocument(node('demo:Point', 'point', {
			fieldBindings: { lat: 'point_lat', lng: 'point_lng' },
			precision: 3,
		}));
		expect(parseDocument(document)).toEqual(document);
		expect(() => parseDocument({
			...document,
			page: { ...document.page, props: { fieldBindings: { lat: 'location', lng: 'location' } } },
		})).toThrow('fieldBindings must bind each part to a different field');
	});

	it('round-trips unknown plugin props and recognizes FilePreview as a block', () => {
		const geometry = node('postgis:GeometryPicker', 'geometry', {
			name: 'shape',
			geometry: { srid: 4326, draw: ['Point', 'Polygon'], extent: null },
		});
		const envelope = createDocument(node('Form', 'form'), { id: 'plugin' });
		const document = {
			...envelope,
			page: { ...envelope.page, children: [{ ...geometry, props: { ...geometry.props, size: { min: 2 } } }] },
		};

		expect(parseDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
		expect(BLOCK_NODE_TYPES).toContain('FilePreview');
		expect(isWidgetNodeType('FilePreview')).toBe(false);
	});
});
