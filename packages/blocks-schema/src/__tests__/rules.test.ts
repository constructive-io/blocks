import { describe, expect, it } from 'vitest';

import { createDocument } from '../envelope';
import { toDocumentJsonSchema } from '../json-schema';
import type { UINode } from '../node';
import {
	applyReactiveRules,
	buildSubmissionValues,
	collectVisibleFieldNames,
	computeInitialValues,
	detectRuleCycles,
	evaluateComputed,
	evaluateCondition,
	fromConditionGroup,
	isSafeRegexPattern,
	resolveDynamicOptions,
	resolveNodeRuleProps,
	validateDocumentValues,
} from '../rules';
import { parseDocument } from '../zod';

function field(name: string, props: UINode['props'] = {}, type = 'Input'): UINode {
	return { type, key: `f-${name}`, props: { name, ...props }, children: [] };
}

function page(children: UINode[]): UINode {
	return { type: 'Page', key: 'page', props: {}, children };
}

describe('rules engine: operators & combinators', () => {
	it('evaluates equality, ordering, membership, string, emptiness, and regex operators', () => {
		const values = {
			accountType: 'business',
			quantity: 5,
			min: 2,
			max: 10,
			startDate: '2026-05-01',
			endDate: '2026-05-15',
			country: 'US',
			tags: ['urgent', 'vip'],
			title: 'Launch Announcement',
			emptyStr: '',
			emptyArr: [],
			code: 'ABC-123',
		};

		expect(evaluateCondition({ field: 'accountType', operator: 'eq', value: 'business' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'accountType', operator: 'neq', value: 'personal' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'quantity', operator: 'gt', value: 3 }, values)).toBe(true);
		expect(evaluateCondition({ field: 'quantity', operator: 'gte', value: 5 }, values)).toBe(true);
		expect(evaluateCondition({ field: 'quantity', operator: 'lt', value: 5 }, values)).toBe(false);
		expect(evaluateCondition({ field: 'quantity', operator: 'lte', value: 5 }, values)).toBe(true);

		// Field-to-field comparisons (numeric + ISO date)
		expect(evaluateCondition({ field: 'max', operator: 'gte', value: { fieldRef: 'min' } }, values)).toBe(true);
		expect(evaluateCondition({ field: 'endDate', operator: 'gt', value: { fieldRef: 'startDate' } }, values)).toBe(true);
		expect(evaluateCondition({ field: 'startDate', operator: 'gt', value: { fieldRef: 'endDate' } }, values)).toBe(false);

		// Membership
		expect(evaluateCondition({ field: 'country', operator: 'in', value: ['US', 'CA'] }, values)).toBe(true);
		expect(evaluateCondition({ field: 'country', operator: 'notIn', value: ['UK', 'DE'] }, values)).toBe(true);
		expect(evaluateCondition({ field: 'tags', operator: 'in', value: ['vip', 'beta'] }, values)).toBe(true);
		expect(evaluateCondition({ field: 'tags', operator: 'contains', value: 'urgent' }, values)).toBe(true);

		// String operators
		expect(evaluateCondition({ field: 'title', operator: 'contains', value: 'Announce' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'title', operator: 'startsWith', value: 'Launch' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'title', operator: 'endsWith', value: 'ment' }, values)).toBe(true);

		// Emptiness
		expect(evaluateCondition({ field: 'emptyStr', operator: 'isEmpty' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'emptyArr', operator: 'isEmpty' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'missing', operator: 'isEmpty' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'title', operator: 'isNotEmpty' }, values)).toBe(true);

		// Safe regex
		expect(evaluateCondition({ field: 'code', operator: 'matches', value: '^[A-Z]{3}-\\d{3}$' }, values)).toBe(true);
		expect(evaluateCondition({ field: 'code', operator: 'matches', value: '^abc-123$', flags: 'i' }, values)).toBe(true);
		// ReDoS nested quantifier is rejected safely
		expect(isSafeRegexPattern('(a+)+$')).toBe(false);
		expect(evaluateCondition({ field: 'code', operator: 'matches', value: '(a+)+$' }, values)).toBe(false);
	});

	it('evaluates nested all / any / not and ConditionBuilder group shape', () => {
		const values = { accountType: 'business', seats: 12, country: 'US', verified: false };

		const nested = {
			all: [
				{ field: 'accountType', operator: 'eq' as const, value: 'business' },
				{
					any: [
						{ field: 'seats', operator: 'gte' as const, value: 10 },
						{ field: 'country', operator: 'eq' as const, value: 'CA' },
					],
				},
				{ not: { field: 'verified', operator: 'eq' as const, value: true } },
			],
		};
		expect(evaluateCondition(nested, values)).toBe(true);

		const group = {
			combinator: 'AND' as const,
			rules: [
				{ id: 'r1', field: 'accountType', operator: 'eq' as const, value: 'business' },
				{ id: 'r2', field: 'seats', operator: 'gt' as const, value: 5 },
			],
		};
		expect(evaluateCondition(group, values)).toBe(true);
		expect(fromConditionGroup(group)).toEqual({ all: group.rules });
	});

	it('blocks prototype-chain segments in field paths', () => {
		expect(evaluateCondition({ field: '__proto__.polluted', operator: 'isEmpty' }, {})).toBe(true);
		expect(evaluateCondition({ field: 'constructor.name', operator: 'isEmpty' }, {})).toBe(true);
	});
});

describe('rules engine: computed expressions & topological order', () => {
	it('evaluates arithmetic, rounding, string transforms, conditionals, and coalesce', () => {
		const values = { quantity: 3, unitPrice: 19.99, title: 'Hello, World! 2026', nickname: '', fullName: 'Ada' };

		expect(
			evaluateComputed(
				{ op: 'round', value: { op: 'mul', args: [{ fieldRef: 'quantity' }, { fieldRef: 'unitPrice' }] }, decimals: 2 },
				values,
			),
		).toBe(59.97);
		expect(evaluateComputed({ op: 'add', args: [{ fieldRef: 'quantity' }, 2] }, values)).toBe(5);
		expect(evaluateComputed({ op: 'sub', args: [10, { fieldRef: 'quantity' }] }, values)).toBe(7);
		expect(evaluateComputed({ op: 'div', args: [10, 0] }, values)).toBeNull();
		expect(evaluateComputed({ op: 'slugify', value: { fieldRef: 'title' } }, values)).toBe('hello-world-2026');
		expect(evaluateComputed({ op: 'lower', value: { fieldRef: 'fullName' } }, values)).toBe('ada');
		expect(evaluateComputed({ op: 'upper', value: { fieldRef: 'fullName' } }, values)).toBe('ADA');
		expect(
			evaluateComputed({ op: 'concat', args: ['SKU', { fieldRef: 'quantity' }], separator: '-' }, values),
		).toBe('SKU-3');
		expect(
			evaluateComputed({ op: 'coalesce', args: [{ fieldRef: 'nickname' }, { fieldRef: 'fullName' }, 'Guest'] }, values),
		).toBe('Ada');
		expect(
			evaluateComputed(
				{
					op: 'if',
					when: { field: 'quantity', operator: 'gte', value: 3 },
					then: 'bulk',
					else: 'standard',
				},
				values,
			),
		).toBe('bulk');
	});

	it('evaluates chained computed fields in topological order', () => {
		const root = page([
			field('quantity', { defaultValue: 4 }, 'NumberInput'),
			field('unitPrice', { defaultValue: 25 }, 'NumberInput'),
			// Declared before subtotal to verify topological ordering rather than declaration order
			field(
				'total',
				{
					computed: { op: 'round', value: { op: 'add', args: [{ fieldRef: 'subtotal' }, { fieldRef: 'tax' }] }, decimals: 2 },
				},
				'NumberInput',
			),
			field(
				'tax',
				{ computed: { op: 'round', value: { op: 'mul', args: [{ fieldRef: 'subtotal' }, 0.1] }, decimals: 2 } },
				'NumberInput',
			),
			field('subtotal', { computed: { op: 'mul', args: [{ fieldRef: 'quantity' }, { fieldRef: 'unitPrice' }] } }, 'NumberInput'),
		]);

		const initial = computeInitialValues(root, { quantity: 4, unitPrice: 25 });
		expect(initial.subtotal).toBe(100);
		expect(initial.tax).toBe(10);
		expect(initial.total).toBe(110);

		const updated = applyReactiveRules(root, initial, 'quantity', 6);
		expect(updated.subtotal).toBe(150);
		expect(updated.tax).toBe(15);
		expect(updated.total).toBe(165);
	});
});

describe('rules engine: dependent resets & cycle detection', () => {
	it('cascades dependsOn resets and resetWhen rules cleanly', () => {
		const root = page([
			field('country', {}, 'Select'),
			field('state', { dependsOn: ['country'] }, 'Select'),
			field('city', { dependsOn: ['state'] }, 'Select'),
			field('taxExemptId', { resetWhen: { field: 'accountType', operator: 'neq', value: 'business' } }),
			field('accountType', {}, 'Select'),
		]);

		const afterCountry = applyReactiveRules(
			root,
			{ country: 'US', state: 'CA', city: 'SF', accountType: 'business', taxExemptId: 'EX-99' },
			'country',
			'CA',
		);
		expect(afterCountry.country).toBe('CA');
		expect(afterCountry.state).toBeUndefined();
		expect(afterCountry.city).toBeUndefined();
		expect(afterCountry.taxExemptId).toBe('EX-99');

		const afterAccount = applyReactiveRules(root, afterCountry, 'accountType', 'personal');
		expect(afterAccount.taxExemptId).toBeUndefined();
	});

	it('detects dependency cycles and never infinite-loops during reactive updates', () => {
		const cyclicRoot = page([
			field('a', { dependsOn: ['b'], computed: { op: 'add', args: [{ fieldRef: 'b' }, 1] } }, 'NumberInput'),
			field('b', { dependsOn: ['a'], computed: { op: 'add', args: [{ fieldRef: 'a' }, 1] } }, 'NumberInput'),
		]);

		const cycles = detectRuleCycles(cyclicRoot);
		expect(cycles.length).toBeGreaterThan(0);

		// Must terminate cleanly without throwing or hanging
		const next = applyReactiveRules(cyclicRoot, { a: 1, b: 2 }, 'a', 10);
		expect(typeof next.a).toBe('number');
		expect(typeof next.b).toBe('number');

		const acyclicRoot = page([
			field('country', {}, 'Select'),
			field('state', { dependsOn: ['country'] }, 'Select'),
		]);
		expect(detectRuleCycles(acyclicRoot)).toEqual([]);
	});
});

describe('rules engine: dynamic options, validation, visibility & omitWhenHidden', () => {
	it('swaps and filters options with optionsWhen', () => {
		const baseOptions = [
			{ value: 'CA', label: 'California' },
			{ value: 'NY', label: 'New York' },
			{ value: 'ON', label: 'Ontario' },
			{ value: 'BC', label: 'British Columbia' },
		];
		const rules = [
			{ when: { field: 'country', operator: 'eq' as const, value: 'US' }, allowValues: ['CA', 'NY'] },
			{ when: { field: 'country', operator: 'eq' as const, value: 'CA' }, allowValues: ['ON', 'BC'] },
			{
				when: { field: 'country', operator: 'eq' as const, value: 'UK' },
				options: [{ value: 'LDN', label: 'London' }],
			},
		];

		expect(resolveDynamicOptions(baseOptions, rules, { country: 'US' })).toEqual([
			{ value: 'CA', label: 'California' },
			{ value: 'NY', label: 'New York' },
		]);
		expect(resolveDynamicOptions(baseOptions, rules, { country: 'UK' })).toEqual([{ value: 'LDN', label: 'London' }]);
		expect(resolveDynamicOptions(baseOptions, rules, { country: 'JP' })).toEqual(baseOptions);
	});

	it('validates cross-field rules, requiredWhen, and skips hidden subtrees', () => {
		const root = page([
			field('accountType', { required: true }, 'Select'),
			{
				type: 'Section',
				key: 'business-section',
				props: {
					title: 'Business details',
					visibleWhen: { field: 'accountType', operator: 'eq', value: 'business' },
				},
				children: [
					field('companyName', {
						requiredWhen: { field: 'accountType', operator: 'eq', value: 'business' },
						omitWhenHidden: true,
					}),
				],
			},
			field('startDate', { required: true }, 'DatePicker'),
			field(
				'endDate',
				{
					validateWhen: [
						{
							when: {
								any: [
									{ field: 'endDate', operator: 'isEmpty' },
									{ field: 'endDate', operator: 'gt', value: { fieldRef: 'startDate' } },
								],
							},
							message: 'End date must be after start date',
						},
					],
				},
				'DatePicker',
			),
			field('password', {}, 'Input'),
			field('confirmPassword', {
				rules: [
					{
						invalidWhen: {
							all: [
								{ field: 'password', operator: 'isNotEmpty' },
								{ field: 'confirmPassword', operator: 'neq', value: { fieldRef: 'password' } },
							],
						},
						message: 'Passwords must match',
					},
				],
			}),
		]);

		// Personal account: business-section is hidden so companyName is not required and is omitted from submission
		const personalValues = {
			accountType: 'personal',
			companyName: 'Stale Corp',
			startDate: '2026-06-10',
			endDate: '2026-06-05',
			password: 'secret',
			confirmPassword: 'wrong',
		};
		expect(collectVisibleFieldNames(root, personalValues).has('companyName')).toBe(false);

		const errors = validateDocumentValues(root, personalValues);
		expect(errors.companyName).toBeUndefined();
		expect(errors.endDate).toBe('End date must be after start date');
		expect(errors.confirmPassword).toBe('Passwords must match');

		const payload = buildSubmissionValues(root, personalValues);
		expect(payload).not.toHaveProperty('companyName');
		expect(payload).toHaveProperty('accountType', 'personal');

		// Business account: companyName becomes visible and required
		const businessErrors = validateDocumentValues(root, {
			accountType: 'business',
			companyName: '',
			startDate: '2026-06-10',
			endDate: '2026-06-20',
			password: 'secret',
			confirmPassword: 'secret',
		});
		expect(businessErrors.companyName).toBeTruthy();
		expect(businessErrors.endDate).toBeUndefined();
		expect(businessErrors.confirmPassword).toBeUndefined();
	});

	it('resolves node predicates and validates rule-bearing documents with Zod + JSON Schema', () => {
		const submitBtn: UINode = {
			type: 'Button',
			key: 'submit',
			props: {
				label: 'Submit',
				disabledWhen: { field: 'agree', operator: 'neq', value: true },
				readOnlyWhen: { field: 'locked', operator: 'eq', value: true },
			},
			children: [],
		};

		const resolved = resolveNodeRuleProps(submitBtn, { agree: false, locked: true });
		expect(resolved.disabled).toBe(true);
		expect(resolved.readOnly).toBe(true);

		const doc = createDocument(page([submitBtn]), { id: 'rules-doc' });
		expect(() => parseDocument(doc)).not.toThrow();
		expect(toDocumentJsonSchema()).toHaveProperty('type', 'object');
	});
});
