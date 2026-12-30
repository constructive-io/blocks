/**
 * Declarative cross-field rules engine and reactive dynamics for Constructive
 * UI documents.
 *
 * Pure, deterministic JSON AST — zero `eval`, zero runtime dependencies beyond
 * `blocks-schema`'s existing peer/core types, usable identically on client and
 * server (SSR, form validation, payload filtering, agent authoring).
 */
import { resolveNodeProps } from 'json-renderer';
import type { UIFieldOption, UINode, UINodeProps } from './node';
import { getFieldBindings, getFieldKeys, readFieldValue, writeFieldValue } from './field-bindings';
import type { FormFieldRegistry } from './field-plugins';
import { collectFieldNames, isKnownNodeType, isWidgetNode, repeaterItemRoot, walkFormNodes } from './node';
import { isTermsAccepted, readRepeaterRows, validateField } from './validation';

/** All supported leaf comparison operators. */
export const RULE_OPERATORS = [
	'eq',
	'neq',
	'gt',
	'gte',
	'lt',
	'lte',
	'in',
	'notIn',
	'contains',
	'startsWith',
	'endsWith',
	'isEmpty',
	'isNotEmpty',
	'matches',
] as const;

export type RuleOperator = (typeof RULE_OPERATORS)[number];

/** Reference to another field's current value (dotted paths supported). */
export interface FieldRef {
	fieldRef: string;
}

/** Leaf predicate comparing a field path against a literal or another field. */
export interface FieldCondition {
	/** Optional rule id (preserved from ConditionBuilder rows). */
	id?: string;
	field: string;
	operator: RuleOperator;
	value?: unknown;
	/** Optional safe regex flags for `matches` (`i`, `m`, `u`). */
	flags?: string;
}

/** Logical AND combinator. */
export interface AllCondition {
	all: RuleCondition[];
}

/** Logical OR combinator. */
export interface AnyCondition {
	any: RuleCondition[];
}

/** Logical NOT combinator. */
export interface NotCondition {
	not: RuleCondition;
}

/**
 * `ConditionBuilder`-compatible group shape (`{ combinator: 'AND' | 'OR', rules }`).
 * Accepted directly by `evaluateCondition` so UI-authored rule groups execute
 * without translation, and convertible via {@link fromConditionGroup}.
 */
export interface ConditionGroupCondition {
	combinator: 'AND' | 'OR';
	rules: RuleCondition[];
}

/** Composable condition AST. */
export type RuleCondition =
	| FieldCondition
	| AllCondition
	| AnyCondition
	| NotCondition
	| ConditionGroupCondition;

/** Safe declarative expression AST for derived/computed field values. */
export type ComputedExpression =
	| string
	| number
	| boolean
	| null
	| FieldRef
	| { op: 'add'; args: ComputedExpression[] }
	| { op: 'sub'; args: ComputedExpression[] }
	| { op: 'mul'; args: ComputedExpression[] }
	| { op: 'div'; args: ComputedExpression[] }
	| { op: 'round'; value: ComputedExpression; decimals?: number }
	| { op: 'concat'; args: ComputedExpression[]; separator?: string }
	| { op: 'slugify'; value: ComputedExpression }
	| { op: 'lower'; value: ComputedExpression }
	| { op: 'upper'; value: ComputedExpression }
	| { op: 'if'; when: RuleCondition; then: ComputedExpression; else: ComputedExpression }
	| { op: 'coalesce'; args: ComputedExpression[] };

/** Explicit reset descriptor with optional custom reset value. */
export interface ResetRule {
	when?: RuleCondition;
	value?: unknown;
}

/** Dynamic option replacement or filtering rule for choice fields. */
export interface DynamicOptionsRule {
	when: RuleCondition;
	/** Replace the field's options entirely when `when` matches. */
	options?: Array<string | number | boolean | UIFieldOption>;
	/** Keep only base options whose `value` is in `allowValues`. */
	allowValues?: Array<string | number | boolean>;
	/** Exclude base options whose `value` is in `excludeValues`. */
	excludeValues?: Array<string | number | boolean>;
}

/** Cross-field validation rule attached to a field or form node. */
export interface CrossFieldValidationRule {
	/** Invariant that must hold for the value to be valid (fails when false). */
	when?: RuleCondition;
	/** Error trigger condition (fails when true). */
	invalidWhen?: RuleCondition;
	/** Human-readable error message shown when validation fails. */
	message: string;
}

const UNSAFE_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_REGEX_FLAGS = /^[imu]*$/;
const MAX_REGEX_PATTERN_LENGTH = 256;
const MAX_REGEX_INPUT_LENGTH = 10_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** Type guard for `{ fieldRef: string }`. */
export function isFieldRef(value: unknown): value is FieldRef {
	return (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		typeof (value as FieldRef).fieldRef === 'string' &&
		Object.keys(value).length === 1
	);
}

/**
 * Normalize a `ConditionBuilder` group (`{ combinator: 'AND' | 'OR', rules }`)
 * into canonical `{ all }` / `{ any }` AST form.
 */
export function fromConditionGroup(group: ConditionGroupCondition): AllCondition | AnyCondition {
	const normalized = group.rules.map((rule) =>
		isConditionGroup(rule) ? fromConditionGroup(rule) : rule,
	);
	return group.combinator === 'OR' ? { any: normalized } : { all: normalized };
}

function isConditionGroup(condition: RuleCondition): condition is ConditionGroupCondition {
	return (
		condition !== null &&
		typeof condition === 'object' &&
		'combinator' in condition &&
		Array.isArray((condition as ConditionGroupCondition).rules)
	);
}

/**
 * Read a field path from form values (with optional fallback scope).
 * Supports both flat dotted keys (`values['address.city']`) and nested objects
 * (`values.address.city`), blocking prototype-chain segments.
 */
export function readFieldPath(
	values: Record<string, unknown>,
	path: string,
	fallbackScope?: Record<string, unknown>,
): unknown {
	if (!path) return undefined;
	const direct = readFromRecord(values, path);
	if (direct !== undefined) return direct;
	if (fallbackScope) {
		return readFromRecord(fallbackScope, path);
	}
	return undefined;
}

function readFromRecord(record: Record<string, unknown>, path: string): unknown {
	if (Object.prototype.hasOwnProperty.call(record, path)) {
		return record[path];
	}
	let current: unknown = record;
	for (const segment of path.split('.')) {
		if (UNSAFE_SEGMENTS.has(segment)) return undefined;
		if (current === null || current === undefined || typeof current !== 'object') {
			return undefined;
		}
		if (!Object.prototype.hasOwnProperty.call(current, segment)) {
			return undefined;
		}
		current = (current as Record<string, unknown>)[segment];
	}
	return current;
}

/** Check whether a value is considered empty (`undefined`, `null`, `''`, `[]`, `{}`). */
export function isEmptyValue(value: unknown): boolean {
	if (value === undefined || value === null || value === '') return true;
	if (Array.isArray(value)) return value.length === 0;
	if (value instanceof Date) return Number.isNaN(value.getTime());
	if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length === 0;
	return false;
}

/**
 * Static safety check for user/document-supplied regex patterns to guard
 * against ReDoS without external dependencies. Rejects overly long patterns,
 * backreferences, and nested quantifiers (e.g. `(a+)+`, `(a|aa)+`, `([a-z]*)*`).
 */
export function isSafeRegexPattern(pattern: string): boolean {
	if (typeof pattern !== 'string' || pattern.length === 0 || pattern.length > MAX_REGEX_PATTERN_LENGTH) {
		return false;
	}
	// Reject backreferences (\1 .. \9) which can cause exponential backtracking.
	if (/\\[1-9]/.test(pattern)) return false;

	// Track group nesting and whether each open group contains a quantifier or alternation.
	const stack: Array<{ hasQuantifier: boolean; hasAlternation: boolean }> = [];
	let inCharClass = false;
	let escaped = false;

	for (let i = 0; i < pattern.length; i++) {
		const ch = pattern[i]!;
		if (escaped) {
			escaped = false;
			continue;
		}
		if (ch === '\\') {
			escaped = true;
			continue;
		}
		if (inCharClass) {
			if (ch === ']') inCharClass = false;
			continue;
		}
		if (ch === '[') {
			inCharClass = true;
			continue;
		}
		if (ch === '(') {
			stack.push({ hasQuantifier: false, hasAlternation: false });
			continue;
		}
		if (ch === '|') {
			const top = stack[stack.length - 1];
			if (top) top.hasAlternation = true;
			continue;
		}
		if (ch === ')') {
			const closed = stack.pop();
			const next = pattern[i + 1];
			const quantified = next === '+' || next === '*' || next === '{';
			if (closed && quantified && (closed.hasQuantifier || closed.hasAlternation)) {
				return false;
			}
			const parent = stack[stack.length - 1];
			if (parent && closed && (closed.hasQuantifier || quantified)) {
				parent.hasQuantifier = true;
			}
			continue;
		}
		if (ch === '+' || ch === '*' || ch === '{') {
			const top = stack[stack.length - 1];
			if (top) top.hasQuantifier = true;
		}
	}

	return !inCharClass && stack.length === 0;
}

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === 'number') return Number.isFinite(value) ? value : null;
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

const ISO_NAIVE_DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

function toTimestamp(value: unknown): number | null {
	if (value instanceof Date) {
		const ms = value.getTime();
		return Number.isNaN(ms) ? null : ms;
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		if (!ISO_DATE_RE.test(trimmed)) return null;
		const normalized = ISO_NAIVE_DATETIME_RE.test(trimmed)
			? `${trimmed.replace(' ', 'T')}Z`
			: trimmed;
		const ms = Date.parse(normalized);
		return Number.isNaN(ms) ? null : ms;
	}
	return null;
}

function compareOrdered(left: unknown, right: unknown): number | null {
	if (left === undefined || left === null || left === '' || right === undefined || right === null || right === '') {
		return null;
	}
	const leftNum = toFiniteNumber(left);
	const rightNum = toFiniteNumber(right);
	if (leftNum !== null && rightNum !== null) {
		return leftNum < rightNum ? -1 : leftNum > rightNum ? 1 : 0;
	}
	const leftDate = toTimestamp(left);
	const rightDate = toTimestamp(right);
	if (leftDate !== null && rightDate !== null) {
		return leftDate < rightDate ? -1 : leftDate > rightDate ? 1 : 0;
	}
	if (typeof left === 'string' && typeof right === 'string') {
		return left < right ? -1 : left > right ? 1 : 0;
	}
	return null;
}

function valuesEqual(left: unknown, right: unknown): boolean {
	if (Object.is(left, right)) return true;
	if (Array.isArray(left) && Array.isArray(right)) {
		return left.length === right.length && left.every((item, idx) => valuesEqual(item, right[idx]));
	}
	return false;
}

function evaluateLeafCondition(
	condition: FieldCondition,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
): boolean {
	const left = readFieldPath(values, condition.field, fallbackScope);
	const right = isFieldRef(condition.value)
		? readFieldPath(values, condition.value.fieldRef, fallbackScope)
		: condition.value;

	switch (condition.operator) {
		case 'eq':
			return valuesEqual(left, right);
		case 'neq':
			return !valuesEqual(left, right);
		case 'gt': {
			const cmp = compareOrdered(left, right);
			return cmp !== null && cmp > 0;
		}
		case 'gte': {
			const cmp = compareOrdered(left, right);
			return cmp !== null && cmp >= 0;
		}
		case 'lt': {
			const cmp = compareOrdered(left, right);
			return cmp !== null && cmp < 0;
		}
		case 'lte': {
			const cmp = compareOrdered(left, right);
			return cmp !== null && cmp <= 0;
		}
		case 'in': {
			if (Array.isArray(right)) {
				if (Array.isArray(left)) {
					return left.some((item) => right.some((candidate) => valuesEqual(item, candidate)));
				}
				return right.some((candidate) => valuesEqual(left, candidate));
			}
			if (typeof right === 'string' && typeof left === 'string') {
				return right.includes(left);
			}
			return false;
		}
		case 'notIn': {
			if (Array.isArray(right)) {
				if (Array.isArray(left)) {
					return !left.some((item) => right.some((candidate) => valuesEqual(item, candidate)));
				}
				return !right.some((candidate) => valuesEqual(left, candidate));
			}
			if (typeof right === 'string' && typeof left === 'string') {
				return !right.includes(left);
			}
			return true;
		}
		case 'contains': {
			if (Array.isArray(left)) {
				return left.some((item) => valuesEqual(item, right));
			}
			if (typeof left === 'string' && right !== undefined && right !== null) {
				return left.includes(String(right));
			}
			return false;
		}
		case 'startsWith':
			return typeof left === 'string' && right !== undefined && right !== null && left.startsWith(String(right));
		case 'endsWith':
			return typeof left === 'string' && right !== undefined && right !== null && left.endsWith(String(right));
		case 'isEmpty':
			return isEmptyValue(left);
		case 'isNotEmpty':
			return !isEmptyValue(left);
		case 'matches': {
			if (typeof left !== 'string' || typeof right !== 'string') return false;
			if (left.length > MAX_REGEX_INPUT_LENGTH) return false;
			if (!isSafeRegexPattern(right)) return false;
			const flags = typeof condition.flags === 'string' && SAFE_REGEX_FLAGS.test(condition.flags) ? condition.flags : '';
			try {
				return new RegExp(right, flags).test(left);
			} catch {
				return false;
			}
		}
		default:
			return false;
	}
}

/**
 * Evaluate a composable {@link RuleCondition} against form `values` (with
 * optional `fallbackScope` for external scope paths such as `user.role`).
 */
export function evaluateCondition(
	condition: RuleCondition | undefined,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
): boolean {
	if (!condition || typeof condition !== 'object') return true;
	if ('all' in condition && Array.isArray(condition.all)) {
		return condition.all.every((child) => evaluateCondition(child, values, fallbackScope));
	}
	if ('any' in condition && Array.isArray(condition.any)) {
		return condition.any.some((child) => evaluateCondition(child, values, fallbackScope));
	}
	if ('not' in condition && condition.not !== undefined) {
		return !evaluateCondition(condition.not, values, fallbackScope);
	}
	if (isConditionGroup(condition)) {
		if (condition.rules.length === 0) return true;
		return condition.combinator === 'OR'
			? condition.rules.some((child) => evaluateCondition(child, values, fallbackScope))
			: condition.rules.every((child) => evaluateCondition(child, values, fallbackScope));
	}
	if ('field' in condition && 'operator' in condition) {
		return evaluateLeafCondition(condition, values, fallbackScope);
	}
	return true;
}

function slugifyString(input: string): string {
	return input
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * Evaluate a safe declarative {@link ComputedExpression} against `values`.
 */
export function evaluateComputed(
	expression: ComputedExpression,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
): unknown {
	if (
		expression === null ||
		typeof expression === 'string' ||
		typeof expression === 'number' ||
		typeof expression === 'boolean'
	) {
		return expression;
	}
	if (isFieldRef(expression)) {
		return readFieldPath(values, expression.fieldRef, fallbackScope);
	}
	if (!expression || typeof expression !== 'object' || !('op' in expression)) {
		return undefined;
	}

	switch (expression.op) {
		case 'add': {
			let sum = 0;
			for (const arg of expression.args) {
				const num = toFiniteNumber(evaluateComputed(arg, values, fallbackScope));
				if (num !== null) sum += num;
			}
			return sum;
		}
		case 'sub': {
			if (expression.args.length === 0) return 0;
			const first = toFiniteNumber(evaluateComputed(expression.args[0]!, values, fallbackScope)) ?? 0;
			let result = first;
			for (let i = 1; i < expression.args.length; i++) {
				const num = toFiniteNumber(evaluateComputed(expression.args[i]!, values, fallbackScope)) ?? 0;
				result -= num;
			}
			return result;
		}
		case 'mul': {
			if (expression.args.length === 0) return 0;
			let product = 1;
			for (const arg of expression.args) {
				const num = toFiniteNumber(evaluateComputed(arg, values, fallbackScope));
				if (num === null) return 0;
				product *= num;
			}
			return product;
		}
		case 'div': {
			if (expression.args.length < 2) return null;
			const numerator = toFiniteNumber(evaluateComputed(expression.args[0]!, values, fallbackScope));
			if (numerator === null) return null;
			let result = numerator;
			for (let i = 1; i < expression.args.length; i++) {
				const divisor = toFiniteNumber(evaluateComputed(expression.args[i]!, values, fallbackScope));
				if (divisor === null || divisor === 0) return null;
				result /= divisor;
			}
			return Number.isFinite(result) ? result : null;
		}
		case 'round': {
			const num = toFiniteNumber(evaluateComputed(expression.value, values, fallbackScope));
			if (num === null) return null;
			const decimals =
				typeof expression.decimals === 'number' && Number.isInteger(expression.decimals) && expression.decimals >= 0
					? Math.min(expression.decimals, 10)
					: 0;
			if (decimals === 0) return Math.round(num);
			const raw = String(num);
			if (!raw.includes('e') && !raw.includes('E')) {
				const scaled = Number(`${raw}e${decimals}`);
				if (Number.isFinite(scaled)) {
					return Number(`${Math.round(scaled)}e-${decimals}`);
				}
			}
			const factor = 10 ** decimals;
			return Math.round(num * factor * (1 + Number.EPSILON)) / factor;
		}
		case 'concat': {
			const sep = typeof expression.separator === 'string' ? expression.separator : '';
			return expression.args
				.map((arg) => {
					const val = evaluateComputed(arg, values, fallbackScope);
					return val === undefined || val === null ? '' : String(val);
				})
				.join(sep);
		}
		case 'slugify': {
			const val = evaluateComputed(expression.value, values, fallbackScope);
			if (val === undefined || val === null) return '';
			return slugifyString(String(val));
		}
		case 'lower': {
			const val = evaluateComputed(expression.value, values, fallbackScope);
			if (val === undefined || val === null) return '';
			return String(val).toLowerCase();
		}
		case 'upper': {
			const val = evaluateComputed(expression.value, values, fallbackScope);
			if (val === undefined || val === null) return '';
			return String(val).toUpperCase();
		}
		case 'if': {
			const branch = evaluateCondition(expression.when, values, fallbackScope) ? expression.then : expression.else;
			return evaluateComputed(branch, values, fallbackScope);
		}
		case 'coalesce': {
			for (const arg of expression.args) {
				const val = evaluateComputed(arg, values, fallbackScope);
				if (!isEmptyValue(val)) return val;
			}
			return null;
		}
		default:
			return undefined;
	}
}

/** Collect every field path referenced by a {@link RuleCondition}. */
export function collectConditionDependencies(condition: RuleCondition | undefined): string[] {
	const deps = new Set<string>();
	const visit = (node: RuleCondition | undefined) => {
		if (!node || typeof node !== 'object') return;
		if ('all' in node && Array.isArray(node.all)) {
			for (const child of node.all) visit(child);
		} else if ('any' in node && Array.isArray(node.any)) {
			for (const child of node.any) visit(child);
		} else if ('not' in node && node.not) {
			visit(node.not);
		} else if (isConditionGroup(node)) {
			for (const child of node.rules) visit(child);
		} else if ('field' in node && typeof node.field === 'string') {
			deps.add(node.field);
			if (isFieldRef(node.value)) {
				deps.add(node.value.fieldRef);
			}
		}
	};
	visit(condition);
	return [...deps];
}

/** Collect every field path referenced by a {@link ComputedExpression}. */
export function collectExpressionDependencies(expression: ComputedExpression | undefined): string[] {
	const deps = new Set<string>();
	const visit = (expr: ComputedExpression | undefined) => {
		if (
			expr === undefined ||
			expr === null ||
			typeof expr === 'string' ||
			typeof expr === 'number' ||
			typeof expr === 'boolean'
		) {
			return;
		}
		if (isFieldRef(expr)) {
			deps.add(expr.fieldRef);
			return;
		}
		if (typeof expr !== 'object' || !('op' in expr)) return;
		switch (expr.op) {
			case 'add':
			case 'sub':
			case 'mul':
			case 'div':
			case 'concat':
			case 'coalesce':
				for (const arg of expr.args) visit(arg);
				break;
			case 'round':
			case 'slugify':
			case 'lower':
			case 'upper':
				visit(expr.value);
				break;
			case 'if':
				for (const dep of collectConditionDependencies(expr.when)) deps.add(dep);
				visit(expr.then);
				visit(expr.else);
				break;
		}
	};
	visit(expression);
	return [...deps];
}

function isResetRuleObject(value: unknown): value is ResetRule {
	if (!value || typeof value !== 'object') return false;
	return !('field' in value) && !('all' in value) && !('any' in value) && !('not' in value) && !('combinator' in value);
}

function resetConditionOf(resetWhen: RuleCondition | ResetRule | undefined): RuleCondition | undefined {
	if (!resetWhen) return undefined;
	if (isResetRuleObject(resetWhen)) return resetWhen.when;
	return resetWhen;
}

function resetTargetValueOf(node: UINode): unknown {
	const resetWhen = node.props.resetWhen as RuleCondition | ResetRule | undefined;
	if (isResetRuleObject(resetWhen) && 'value' in resetWhen) {
		return resetWhen.value;
	}
	return undefined;
}

/**
 * Detect cycles across `computed`, `dependsOn`, and `resetWhen` dependencies
 * in a document tree. Returns each cycle as an array of field names ending with
 * the repeated start node (e.g. `['a', 'b', 'a']`). Empty array means acyclic.
 */
export function detectRuleCycles(root: UINode): string[][] {
	const graph = new Map<string, Set<string>>();

	for (const node of walkFormNodes(root)) {
		const keys = getFieldKeys(node.props);
		if (keys.length === 0) continue;
		const deps = new Set<string>();
		if (Array.isArray(node.props.dependsOn)) {
			for (const dep of node.props.dependsOn) {
				if (typeof dep === 'string') deps.add(dep);
			}
		}
		if (node.props.computed !== undefined) {
			for (const dep of collectExpressionDependencies(node.props.computed as ComputedExpression)) {
				deps.add(dep);
			}
		}
		const resetCond = resetConditionOf(node.props.resetWhen as RuleCondition | ResetRule | undefined);
		if (resetCond) {
			for (const dep of collectConditionDependencies(resetCond)) {
				deps.add(dep);
			}
		}
		if (deps.size > 0) {
			for (const key of keys) graph.set(key, deps);
		}
	}

	const cycles: string[][] = [];
	const seenCycleKeys = new Set<string>();
	const state = new Map<string, 'visiting' | 'visited'>();
	const path: string[] = [];

	const dfs = (nodeName: string) => {
		state.set(nodeName, 'visiting');
		path.push(nodeName);
		const neighbors = graph.get(nodeName);
		if (neighbors) {
			for (const dep of neighbors) {
				const depState = state.get(dep);
				if (depState === 'visiting') {
					const startIdx = path.indexOf(dep);
					if (startIdx >= 0) {
						const cycle = [...path.slice(startIdx), dep];
						const canonical = [...cycle.slice(0, -1)].sort().join('->');
						if (!seenCycleKeys.has(canonical)) {
							seenCycleKeys.add(canonical);
							cycles.push(cycle);
						}
					}
				} else if (!depState && graph.has(dep)) {
					dfs(dep);
				}
			}
		}
		path.pop();
		state.set(nodeName, 'visited');
	};

	for (const nodeName of graph.keys()) {
		if (!state.has(nodeName)) {
			dfs(nodeName);
		}
	}

	return cycles;
}

function optionValueOf(option: string | number | boolean | UIFieldOption): string | number | boolean {
	if (option !== null && typeof option === 'object') {
		return option.value;
	}
	return option;
}

/**
 * Resolve dynamic options for a choice field using its `optionsWhen` rules.
 * First matching rule wins; falls back to `baseOptions` when none match.
 */
export function resolveDynamicOptions(
	baseOptions: Array<string | number | boolean | UIFieldOption> | undefined,
	rules: DynamicOptionsRule[] | undefined,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
): Array<string | number | boolean | UIFieldOption> | undefined {
	if (!rules || rules.length === 0) return baseOptions;

	for (const rule of rules) {
		if (!evaluateCondition(rule.when, values, fallbackScope)) continue;
		let next = rule.options ? [...rule.options] : [...(baseOptions ?? [])];
		if (rule.allowValues && rule.allowValues.length > 0) {
			const allowed = new Set(rule.allowValues);
			next = next.filter((opt) => allowed.has(optionValueOf(opt)));
		}
		if (rule.excludeValues && rule.excludeValues.length > 0) {
			const excluded = new Set(rule.excludeValues);
			next = next.filter((opt) => !excluded.has(optionValueOf(opt)));
		}
		return next;
	}

	return baseOptions;
}

function effectiveBaseProps(
	node: UINode,
	values: Record<string, unknown>,
	baseProps?: UINodeProps,
	fallbackScope?: Record<string, unknown>,
): UINodeProps {
	if (baseProps) return baseProps;
	if (node.bindings) {
		const scope = fallbackScope
			? { ...fallbackScope, ...values, values }
			: { ...values, values };
		return resolveNodeProps<UINodeProps>(node, scope);
	}
	return node.props ?? {};
}

/**
 * Evaluate a single node's declarative predicates (`visibleWhen`, `disabledWhen`,
 * `readOnlyWhen`, `requiredWhen`, `optionsWhen`) and return the effective props.
 */
export function resolveNodeRuleProps(
	node: UINode,
	values: Record<string, unknown>,
	baseProps?: UINodeProps,
	fallbackScope?: Record<string, unknown>,
): UINodeProps {
	const source = effectiveBaseProps(node, values, baseProps, fallbackScope);
	const visibleWhen = source.visibleWhen as RuleCondition | undefined;
	const disabledWhen = source.disabledWhen as RuleCondition | undefined;
	const readOnlyWhen = source.readOnlyWhen as RuleCondition | undefined;
	const requiredWhen = source.requiredWhen as RuleCondition | undefined;
	const optionsWhen = source.optionsWhen as DynamicOptionsRule[] | undefined;

	const hasAnyRule =
		visibleWhen !== undefined ||
		disabledWhen !== undefined ||
		readOnlyWhen !== undefined ||
		requiredWhen !== undefined ||
		(Array.isArray(optionsWhen) && optionsWhen.length > 0);

	if (!hasAnyRule) return source;

	const resolved: UINodeProps = { ...source };

	if (visibleWhen !== undefined) {
		const isVisible = source.hidden !== true && evaluateCondition(visibleWhen, values, fallbackScope);
		resolved.hidden = !isVisible;
	}

	if (disabledWhen !== undefined) {
		resolved.disabled = Boolean(source.disabled) || evaluateCondition(disabledWhen, values, fallbackScope);
	}

	if (readOnlyWhen !== undefined) {
		resolved.readOnly = Boolean(source.readOnly) || evaluateCondition(readOnlyWhen, values, fallbackScope);
	}

	if (requiredWhen !== undefined) {
		resolved.required = Boolean(source.required) || evaluateCondition(requiredWhen, values, fallbackScope);
	}

	if (Array.isArray(optionsWhen) && optionsWhen.length > 0) {
		resolved.options = resolveDynamicOptions(source.options, optionsWhen, values, fallbackScope);
	}

	return resolved;
}

/** Whether a single node is visible under the current form values. */
export function isNodeVisible(
	node: UINode,
	values: Record<string, unknown>,
	baseProps?: UINodeProps,
	fallbackScope?: Record<string, unknown>,
): boolean {
	const source = effectiveBaseProps(node, values, baseProps, fallbackScope);
	if (source.hidden === true) return false;
	const visibleWhen = source.visibleWhen as RuleCondition | undefined;
	if (visibleWhen !== undefined) {
		return evaluateCondition(visibleWhen, values, fallbackScope);
	}
	return true;
}

function submissionFieldKeys(node: UINode, fieldRegistry?: FormFieldRegistry): string[] {
	if (isWidgetNode(node, fieldRegistry) || (!isKnownNodeType(node.type) && !fieldRegistry?.has(node.type))) {
		return getFieldKeys(node.props);
	}
	return [];
}

/**
 * Collect the names of all currently visible fields, respecting
 * ancestor container visibility (`Section`, `Row`, `FormStep`, `Tab`, etc.).
 */
export function collectVisibleFieldNames(
	root: UINode,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): Set<string> {
	const visible = new Set<string>();
	const visit = (node: UINode) => {
		if (!isNodeVisible(node, values, undefined, fallbackScope)) return;
		for (const key of submissionFieldKeys(node, fieldRegistry)) visible.add(key);
		if (node.type === 'RepeaterGroup') return;
		for (const child of node.children ?? []) {
			visit(child);
		}
	};
	visit(root);
	return visible;
}

/** Topologically order computed field nodes; cyclic nodes come last and are bounded. */
function orderedComputedNodes(root: UINode): UINode[] {
	const nodesByKey = new Map<string, UINode>();

	for (const node of walkFormNodes(root)) {
		if (node.props.computed === undefined) continue;
		for (const key of getFieldKeys(node.props)) nodesByKey.set(key, node);
	}

	const inDegree = new Map<UINode, number>();
	const dependents = new Map<UINode, UINode[]>();
	for (const node of new Set(nodesByKey.values())) {
		const dependencies = new Set(
			collectExpressionDependencies(node.props.computed).map((key) => nodesByKey.get(key)),
		);
		dependencies.delete(undefined);
		dependencies.delete(node);
		inDegree.set(node, dependencies.size);
		for (const dependency of dependencies) {
			if (!dependency) continue;
			const list = dependents.get(dependency) ?? [];
			list.push(node);
			dependents.set(dependency, list);
		}
	}

	const queue: UINode[] = [];
	for (const [node, degree] of inDegree) {
		if (degree === 0) queue.push(node);
	}

	const ordered: UINode[] = [];
	while (queue.length > 0) {
		const current = queue.shift()!;
		ordered.push(current);
		for (const dependent of dependents.get(current) ?? []) {
			const nextDeg = (inDegree.get(dependent) ?? 1) - 1;
			inDegree.set(dependent, nextDeg);
			if (nextDeg === 0) queue.push(dependent);
		}
	}

	// Append any cyclic computed nodes once so they still evaluate safely without looping.
	for (const [node, degree] of inDegree) {
		if (degree > 0) ordered.push(node);
	}

	return ordered;
}

function runComputedPass(
	computedNodes: UINode[],
	values: Record<string, unknown>,
	scope: () => Record<string, unknown> | undefined,
): string[] {
	const changed: string[] = [];
	for (const node of computedNodes) {
		const nextVal = evaluateComputed(node.props.computed as ComputedExpression, values, scope());
		for (const [key, value] of Object.entries(writeFieldValue(node.props, nextVal))) {
			if (valuesEqual(values[key], value)) continue;
			values[key] = value;
			changed.push(key);
		}
	}
	return changed;
}

function matchesChangedPath(dep: string, changedSet: Set<string>): boolean {
	if (changedSet.has(dep)) return true;
	for (const changed of changedSet) {
		if (dep.startsWith(`${changed}.`) || changed.startsWith(`${dep}.`)) {
			return true;
		}
	}
	return false;
}

/** Update every repeater item with `update`; returns the names of the repeaters that changed. */
function updateRepeaterItems(
	repeaters: UINode[],
	values: Record<string, unknown>,
	scope: () => Record<string, unknown> | undefined,
	update: (
		itemRoot: UINode,
		item: Record<string, unknown>,
		itemScope: FallbackScope,
		path: { name: string; index: number },
	) => Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): string[] {
	const changed: string[] = [];
	for (const node of repeaters) {
		const name = node.props.name as string;
		if (!Array.isArray(values[name])) continue;
		const itemRoot = repeaterItemRoot(node);
		let moved = false;
		const rows = readRepeaterRows(values[name]).map((row, index) => {
			const next = update(itemRoot, row, (item) => repeaterItemScope(node, values, item, index, scope(), fieldRegistry), {
				name,
				index,
			});
			const keys = new Set([...Object.keys(row), ...Object.keys(next)]);
			if ([...keys].every((key) => valuesEqual(next[key], row[key]))) return row;
			moved = true;
			return next;
		});
		if (!moved) continue;
		values[name] = rows;
		changed.push(name);
	}
	return changed;
}

function repeaterNodes(root: UINode): UINode[] {
	return [...walkFormNodes(root)].filter((node) => node.type === 'RepeaterGroup' && typeof node.props.name === 'string');
}

/** Recalculate form and item `computed` fields until both settle: items read the form and the form can read items. */
function settleComputed(
	computedNodes: UINode[],
	repeaters: UINode[],
	values: Record<string, unknown>,
	scope: () => Record<string, unknown> | undefined,
	maxPasses = MAX_PASSES,
	fieldRegistry?: FormFieldRegistry,
): void {
	for (let pass = 0; pass < maxPasses; pass++) {
		const formChanged = runComputedPass(computedNodes, values, scope);
		const itemsChanged = updateRepeaterItems(
			repeaters, values, scope,
			(itemRoot, item, itemScope) => computeInitialValues(itemRoot, item, itemScope, fieldRegistry),
			fieldRegistry,
		);
		if (formChanged.length === 0 && itemsChanged.length === 0) return;
	}
}

function isRowList(value: unknown): value is unknown[] {
	return Array.isArray(value) && value.every((row) => row == null || (typeof row === 'object' && !Array.isArray(row)));
}

/** A key that was missing and one written as `null` are both empty, so filling one in is not an edit. */
function sameEdit(before: unknown, after: unknown): boolean {
	return valuesEqual(before ?? null, after ?? null);
}

/** Where `path` differs: `items.0.total` for items at any depth in a list that kept its length, otherwise the path itself. */
function changedPaths(path: string, before: unknown, after: unknown, same = valuesEqual): string[] {
	if (same(before, after)) return [];
	if (!isRowList(before) || !isRowList(after) || before.length !== after.length) return [path];
	const previousRows = readRepeaterRows(before);
	return readRepeaterRows(after).flatMap((row, index) =>
		[...new Set([...Object.keys(previousRows[index]), ...Object.keys(row)])].flatMap((key) =>
			changedPaths(`${path}.${index}.${key}`, previousRows[index][key], row[key], same),
		),
	);
}

/**
 * Evaluate `computed` fields over initial/default form values (cycle-safe).
 */
export function computeInitialValues(
	root: UINode,
	baseValues: Record<string, unknown>,
	fallbackScope?: FallbackScope,
	fieldRegistry?: FormFieldRegistry,
): Record<string, unknown> {
	const next: Record<string, unknown> = { ...baseValues };
	const scope = () => (typeof fallbackScope === 'function' ? fallbackScope(next) : fallbackScope);
	settleComputed(orderedComputedNodes(root), repeaterNodes(root), next, scope, MAX_PASSES, fieldRegistry);
	return next;
}

/** Bounds rule propagation, so cyclic rules still end. */
const MAX_PASSES = 8;

/** What rules can read besides the form's own keys. A function gets the values as they change during one edit. */
export type FallbackScope =
	| Record<string, unknown>
	| ((values: Record<string, unknown>) => Record<string, unknown>);

export interface ApplyReactiveRulesOptions {
	fallbackScope?: FallbackScope;
	fieldRegistry?: FormFieldRegistry;
	/** Upper bound on propagation passes to guarantee termination even with cycles. */
	maxIterations?: number;
}

/**
 * Apply a single field change and propagate all declarative reactive rules:
 * 1. `dependsOn` / `resetWhen` clears or resets dependent fields (at most once
 *    per field per edit — cycle-safe).
 * 2. `computed` expressions recalculate in topological order and feed any
 *    changed computed field back into dependent resets (bounded passes —
 *    cycle-safe).
 */
export function applyReactiveRules(
	root: UINode,
	previousValues: Record<string, unknown>,
	changedField: string,
	nextValue: unknown,
	options: ApplyReactiveRulesOptions = {},
): Record<string, unknown> {
	return applyReactiveChanges(root, previousValues, { [changedField]: nextValue }, options);
}

/** {@link applyReactiveRules} for several keys written together, as a bound field does. */
export function applyReactiveChanges(
	root: UINode,
	previousValues: Record<string, unknown>,
	changes: Record<string, unknown>,
	options: ApplyReactiveRulesOptions = {},
): Record<string, unknown> {
	return propagateChanges(root, previousValues, changes, options);
}

/** `item` describes a repeater item whose `changes` were calculated: its values before that, and whether it was just added. */
function propagateChanges(
	root: UINode,
	previousValues: Record<string, unknown>,
	changes: Record<string, unknown>,
	options: ApplyReactiveRulesOptions,
	item?: { original: Record<string, unknown>; isNew: boolean },
): Record<string, unknown> {
	const { fallbackScope, fieldRegistry, maxIterations = MAX_PASSES } = options;
	const next: Record<string, unknown> = { ...previousValues, ...changes };
	const scope = () => (typeof fallbackScope === 'function' ? fallbackScope(next) : fallbackScope);

	const fieldNodes: UINode[] = [];
	for (const node of walkFormNodes(root)) {
		if (getFieldKeys(node.props).length > 0) {
			fieldNodes.push(node);
		}
	}
	const computedNodes = orderedComputedNodes(root);
	const repeaters = repeaterNodes(root);
	const repeaterNames = new Set(repeaters.map((node) => node.props.name as string));
	const edited: Record<string, unknown> = item?.original ?? { ...next };
	const derivedNames = new Set([...computedNodes.flatMap((node) => getFieldKeys(node.props)), ...repeaterNames]);

	// A bound field writes all its keys, so most of them usually hold what they did before.
	const changedSet = new Set<string>(
		Object.keys(changes).flatMap((key) =>
			changedPaths(key, previousValues[key], changes[key], sameEdit),
		),
	);
	const resetApplied = new Set<string>(Object.keys(changes));

	for (let wave = 0; wave < maxIterations; wave++) {
		// 1. Settle all chained dependsOn & resetWhen resets before recomputing derived values.
		for (let resetPass = 0; resetPass < maxIterations; resetPass++) {
			const resetChanged: string[] = [];

			for (const node of fieldNodes) {
				const keys = getFieldKeys(node.props);
				if (keys.some((key) => resetApplied.has(key))) continue;

				const dependsOn = Array.isArray(node.props.dependsOn)
					? (node.props.dependsOn.filter((d): d is string => typeof d === 'string'))
					: [];
				const resetWhen = node.props.resetWhen as RuleCondition | ResetRule | undefined;
				const resetCond = resetConditionOf(resetWhen);

				const upstreamChanged = dependsOn.some((dep) => matchesChangedPath(dep, changedSet));
				let shouldReset = false;

				if (upstreamChanged && !resetCond) {
					shouldReset = true;
				} else if (resetCond) {
					const condDeps = collectConditionDependencies(resetCond);
					const relevantChanged = upstreamChanged || condDeps.some((dep) => matchesChangedPath(dep, changedSet));
					if (relevantChanged && evaluateCondition(resetCond, next, scope())) {
						shouldReset = true;
					}
				}

				if (shouldReset) {
					const target = resetTargetValueOf(node);
					const targets = writeFieldValue(node.props, target);
					for (const key of keys) {
						resetApplied.add(key);
						const keyTarget = target === undefined ? undefined : targets[key];
						if (valuesEqual(next[key], keyTarget)) continue;
						if (keyTarget === undefined) {
							delete next[key];
						} else {
							next[key] = keyTarget;
						}
						resetChanged.push(key);
					}
				}
			}

			if (resetChanged.length === 0) break;
			for (const field of resetChanged) changedSet.add(field);
		}

		// 2. Recompute derived fields to convergence; propagate any computed field that moved to a new value differing from previousValues.
		if (derivedNames.size === 0) break;

		const beforeWave = new Map<string, unknown>(
			Array.from(derivedNames, (name) => [name, next[name]]),
		);

		settleComputed(computedNodes, repeaters, next, scope, maxIterations, fieldRegistry);

		let addedChange = false;
		for (const name of derivedNames) {
			const original = repeaterNames.has(name) ? edited[name] : previousValues[name];
			const fromOriginal = new Set(changedPaths(name, original, next[name]));
			for (const path of changedPaths(name, beforeWave.get(name), next[name])) {
				if (!fromOriginal.has(path)) continue;
				changedSet.add(path);
				addedChange = true;
			}
		}
		if (addedChange && wave + 1 < maxIterations) continue;

		// 3. The form is settled, so what differs in an item now is a real change its own resets can act on.
		const itemsReset = updateRepeaterItems(repeaters, next, scope, (itemRoot, row, itemScope, { name, index }) => {
			const before = readRepeaterRows(edited[name])[index];
			if (!before) return row;
			// The first calculation of an item that was just added is not a change.
			const isNew = item?.isNew || index >= readRepeaterRows(previousValues[name]).length;
			const changed = Object.keys(row).filter(
				(key) => (!isNew || key in before) && !valuesEqual(before[key], row[key]),
			);
			if (changed.length === 0) return row;
			return propagateChanges(
				itemRoot,
				{ ...row, ...Object.fromEntries(changed.map((key) => [key, before[key]])) },
				Object.fromEntries(changed.map((key) => [key, row[key]])),
				{ fallbackScope: itemScope, fieldRegistry, maxIterations },
				{ original: before, isNew },
			);
		}, fieldRegistry);
		if (itemsReset.length === 0) break;
		for (const name of itemsReset) {
			for (const path of changedPaths(name, edited[name], next[name])) changedSet.add(path);
		}
	}

	return next;
}

/**
 * Validate a single node's `validateWhen` / `rules` cross-field rules.
 * Returns the first failing message, or `null` when all rules pass.
 */
export function validateNodeRules(
	node: UINode,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
): string | null {
	const validateWhen = Array.isArray(node.props.validateWhen)
		? (node.props.validateWhen as CrossFieldValidationRule[])
		: [];
	const rules = Array.isArray(node.props.rules) ? (node.props.rules as CrossFieldValidationRule[]) : [];

	for (const rule of [...validateWhen, ...rules]) {
		if (!rule || typeof rule.message !== 'string') continue;
		if (rule.invalidWhen !== undefined) {
			if (evaluateCondition(rule.invalidWhen, values, fallbackScope)) {
				return rule.message;
			}
		} else if (rule.when !== undefined) {
			if (!evaluateCondition(rule.when, values, fallbackScope)) {
				return rule.message;
			}
		}
	}
	return null;
}

/** One checked form key. Keys inside a repeater are `items.0.sku`; `_form` holds container rules. */
export interface FieldCheck {
	key: string;
	value: unknown;
	error: string | null;
}

/**
 * Check one field node against its constraints, effective `required`
 * (`required || requiredWhen`), and cross-field rules. There is an entry for
 * every form key the field owns: one for a plain field, one per column for a
 * bound field, and the list plus every field of every item for a
 * `RepeaterGroup`.
 */
export function checkField(
	node: UINode,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): FieldCheck[] {
	const props = resolveNodeRuleProps(node, values, undefined, fallbackScope);
	const checks = checkFieldValue(node, props, values, fallbackScope, fieldRegistry);
	if (checks[0] && checks.every(({ error }) => !error)) {
		const error = fieldRegistry?.validate(
			props === node.props ? node : { ...node, props },
			readFieldValue(props, values),
			{ values, scope: fallbackScope, node, required: props.required === true },
		);
		checks[0].error = error ?? validateNodeRules(node, values, fallbackScope);
	}
	return checks;
}

function checkFieldValue(
	node: UINode,
	props: UINodeProps,
	values: Record<string, unknown>,
	fallbackScope: Record<string, unknown> | undefined,
	fieldRegistry: FormFieldRegistry | undefined,
): FieldCheck[] {
	const required = props.required === true;

	if (node.type === 'RepeaterGroup') return checkRepeater(node, props, values, fallbackScope, fieldRegistry);

	if (node.type === 'TermsOfServiceField') {
		const error = required && !isTermsAccepted(readFieldValue(props, values)) ? 'You must accept to continue' : null;
		return getFieldKeys(props).map((key, index) => ({ key, value: values[key], error: index === 0 ? error : null }));
	}

	const bindings = getFieldBindings(props);
	if (bindings) {
		const optional = Array.isArray(props.optionalParts) ? props.optionalParts : [];
		const implicitOptional =
			node.type === 'ColorThemePickerField' ? ['headerTitle', 'headerSubtitle', 'headerLogoUrl'] : [];
		return Object.entries(bindings).map(([part, key]) => ({
			key,
			value: values[key],
			error: validateField(
				values[key],
				props.constraints,
				required && !optional.includes(part) && !implicitOptional.includes(part),
			),
		}));
	}

	if (typeof props.name !== 'string') return [];
	const value = values[props.name];
	return [{ key: props.name, value, error: validateField(value, props.constraints, required) }];
}

function checkRepeater(
	node: UINode,
	props: UINodeProps,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): FieldCheck[] {
	if (typeof props.name !== 'string') return [];
	const { name, minItems, maxItems } = props;
	const rows = readRepeaterRows(values[name]);
	const minimum = Math.max(minItems ?? 0, props.required ? 1 : 0);

	let error: string | null = null;
	if (rows.length < minimum) error = `Add at least ${minimum} ${minimum === 1 ? 'item' : 'items'}`;
	else if (maxItems !== undefined && rows.length > maxItems) error = `Remove items until there are at most ${maxItems}`;

	const itemRoot = repeaterItemRoot(node);
	const items: FieldCheck[] = [];
	for (const [index, row] of rows.entries()) {
		const itemScope = repeaterItemScope(node, values, row, index, fallbackScope, fieldRegistry);
		for (const check of checkFields(itemRoot, row, itemScope, fieldRegistry)) {
			// A container inside an item has nowhere of its own to show an error, so the list shows it.
			if (check.key === '_form') error ??= check.error;
			else items.push({ ...check, key: `${name}.${index}.${check.key}` });
		}
	}
	return [{ key: name, value: rows.length, error }, ...items];
}

/**
 * What rules and bindings inside an item of `node` can read. The item's fields
 * hide form keys of the same name, even while they are empty.
 */
export function repeaterItemScope(
	node: UINode,
	values: Record<string, unknown>,
	item: Record<string, unknown>,
	index: number,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): Record<string, unknown> {
	const emptyFields = Object.fromEntries(collectFieldNames(repeaterItemRoot(node), fieldRegistry).map((key) => [key, undefined]));
	return { ...fallbackScope, ...values, ...emptyFields, ...item, item, index };
}

/** Check every visible field, and the rules of every visible container. Hidden subtrees are skipped. */
export function checkFields(
	root: UINode,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): FieldCheck[] {
	const checks: FieldCheck[] = [];
	const visit = (node: UINode) => {
		if (!isNodeVisible(node, values, undefined, fallbackScope)) return;

		if (isWidgetNode(node, fieldRegistry) && getFieldKeys(node.props).length > 0) {
			checks.push(...checkField(node, values, fallbackScope, fieldRegistry));
		} else {
			const error = validateNodeRules(node, values, fallbackScope);
			if (error) checks.push({ key: '_form', value: undefined, error });
		}

		if (node.type === 'RepeaterGroup') return;
		for (const child of node.children ?? []) visit(child);
	};
	visit(root);
	return checks;
}

/** The errors from {@link checkFields}, by form key. */
export function validateDocumentValues(
	root: UINode,
	values: Record<string, unknown>,
	fallbackScope?: Record<string, unknown>,
	fieldRegistry?: FormFieldRegistry,
): Record<string, string> {
	const failures: Record<string, string> = {};
	for (const { key, error } of checkFields(root, values, fallbackScope, fieldRegistry)) {
		if (error && !(key === '_form' && failures._form)) failures[key] = error;
	}
	return failures;
}

/**
 * Build the form submission payload, excluding hidden fields whose
 * `omitWhenHidden` is `true` (or when `options.omitWhenHidden` is `true` and
 * the node did not explicitly set `omitWhenHidden: false`).
 */
export function buildSubmissionValues(
	root: UINode,
	values: Record<string, unknown>,
	options: SubmissionOptions = {},
): Record<string, unknown> {
	return submissionValues(root, values, options, collectVisibleFieldNames(root, values, options.fallbackScope, options.fieldRegistry));
}

interface SubmissionOptions {
	omitWhenHidden?: boolean;
	fallbackScope?: Record<string, unknown>;
	fieldRegistry?: FormFieldRegistry;
}

function submissionValues(
	root: UINode,
	values: Record<string, unknown>,
	options: SubmissionOptions,
	visibleFields: Set<string>,
): Record<string, unknown> {
	const omitMap = new Map<string, boolean>();

	for (const node of walkFormNodes(root)) {
		if (typeof node.props.omitWhenHidden === 'boolean') {
			for (const key of submissionFieldKeys(node, options.fieldRegistry)) omitMap.set(key, node.props.omitWhenHidden);
		}
	}

	const payload: Record<string, unknown> = {};
	for (const [key, val] of Object.entries(values)) {
		if (!visibleFields.has(key)) {
			const nodeOmit = omitMap.get(key);
			const shouldOmit = nodeOmit !== undefined ? nodeOmit : Boolean(options.omitWhenHidden);
			if (shouldOmit) continue;
		}
		payload[key] = val;
	}

	for (const node of repeaterNodes(root)) {
		const { name } = node.props;
		if (typeof name !== 'string' || !Array.isArray(payload[name])) continue;
		const itemRoot = repeaterItemRoot(node);
		const itemKeys = new Set(Array.from(walkFormNodes(itemRoot)).flatMap((item) => submissionFieldKeys(item, options.fieldRegistry)));
		const visible = visibleFields.has(name);
		payload[name] = readRepeaterRows(payload[name]).map((row, index) => {
			const fallbackScope = repeaterItemScope(node, values, row, index, options.fallbackScope, options.fieldRegistry);
			return {
				// Keys no field edits, such as a row id, always go through.
				...Object.fromEntries(Object.entries(row).filter(([key]) => !itemKeys.has(key))),
				// A hidden repeater still here was kept on purpose, so only fields that opt out are left out.
				...(visible
					? buildSubmissionValues(itemRoot, row, { ...options, fallbackScope })
					: submissionValues(itemRoot, row, { fallbackScope, fieldRegistry: options.fieldRegistry }, new Set())),
			};
		});
	}
	return payload;
}
