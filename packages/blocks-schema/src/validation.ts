import { validateValue } from 'json-renderer';

import type { UINodeConstraints } from './node';

/** A plain record with nothing filled in, such as a locale map holding only spaces. */
function isBlankRecord(value: unknown): boolean {
	if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
	return Object.values(value).every((entry) => entry == null || (typeof entry === 'string' && entry.trim() === ''));
}

/**
 * Validate a single field value against the constraints declared on its node.
 * Returns a human-readable message, or `null` when the value is acceptable.
 *
 * The check itself is `json-renderer`'s `validateValue`, which reads any object as
 * filled in, so records with only blank entries are passed to it as empty.
 */
export function validateField(value: unknown, constraints?: UINodeConstraints, required?: boolean): string | null {
	return validateValue(isBlankRecord(value) ? null : value, constraints, required);
}

/** Whether a Terms of Service value, in any of its stored shapes, records an acceptance. */
export function isTermsAccepted(value: unknown): boolean {
	if (typeof value === 'string') return value.length > 0;
	if (value === null || typeof value !== 'object') return false;
	const { accepted, acceptedAt } = value as { accepted?: unknown; acceptedAt?: unknown };
	return typeof accepted === 'boolean' ? accepted : Boolean(acceptedAt);
}

/** A repeater's stored items. Anything that is not an object reads as an empty item. */
export function readRepeaterRows(value: unknown): Record<string, unknown>[] {
	if (!Array.isArray(value)) return [];
	return value.map((row) => (row !== null && typeof row === 'object' && !Array.isArray(row) ? row : {}));
}
