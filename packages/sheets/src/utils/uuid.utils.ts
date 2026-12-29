const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True when `value` is a canonical 36-character UUID string. */
export function isUuidString(value: string): boolean {
	return UUID_RE.test(value);
}

/** True when a cell/field represents a UUID or ID column that should render canonical UUIDs compactly. */
export function isCompactUuidField(cellType: string | undefined, fieldName?: string): boolean {
	if (cellType === 'uuid') return true;
	if (!fieldName) return false;
	const lower = fieldName.toLowerCase();
	return lower === 'id' || lower.endsWith('_id') || fieldName.endsWith('Id');
}

/**
 * Format a canonical UUID into a compact middle-ellipsis display string
 * (`00000000…00d1`: first 8 characters + `…` + last 4 characters).
 * Non-UUID strings are returned unchanged.
 */
export function formatCompactUuid(value: string): string {
	if (!UUID_RE.test(value)) return value;
	return `${value.slice(0, 8)}…${value.slice(-4)}`;
}
