import { findColumnByName } from './table-key';
import type { ColumnValueKind, DisplayFieldOverrides, DisplayFieldsModel, TableModel } from './types';

/**
 * The display rule: which fields label a record of a table, for relation
 * chips, pickers and the record title. A record's label is the first non-empty
 * value among the returned fields.
 *
 * This is presentation only, so name heuristics are allowed here and only
 * here. Order: host override, then known name fields, then the first text
 * column that is not a key, then the primary key.
 */

/** One candidate field for the display rule. */
export interface DisplayCandidate {
	name: string;
	kind: ColumnValueKind;
	isArray: boolean;
	/** True when the list document can select the field as a plain value. */
	isLeaf: boolean;
	isPrimaryKey: boolean;
	isForeignKey: boolean;
}

/** Known label fields, most specific first. Consolidates the grid's former lists. */
const NAME_FIELDS = [
	'displayName',
	'fullName',
	'name',
	'title',
	'label',
	'preferredName',
	'nickname',
	'username',
	'handle',
	'email',
	'firstName',
	'lastName',
	'givenName',
	'familyName',
	'slug',
	'code',
	'phone',
	'description',
];

const NAME_LIKE = /(name|title|label|display)/i;

/** Most label fields the rule returns. */
const MAX_DISPLAY_FIELDS = 3;

function isTextLike(candidate: DisplayCandidate): boolean {
	return candidate.isLeaf && !candidate.isArray && candidate.kind === 'text';
}

function overrideFor(
	overrides: DisplayFieldOverrides | undefined,
	table: { key: string; name: string },
): readonly string[] | null {
	if (!overrides) return null;
	return overrides[table.key] ?? overrides[table.name] ?? null;
}

/** Apply the display rule to a table's candidate fields. */
export function resolveDisplayFieldsFromCandidates(
	table: { key: string; name: string },
	candidates: readonly DisplayCandidate[],
	primaryKey: readonly string[],
	overrides?: DisplayFieldOverrides,
): DisplayFieldsModel {
	const byName = new Map(candidates.map((candidate) => [candidate.name, candidate]));

	const hostFields = (overrideFor(overrides, table) ?? []).filter((name) => byName.get(name)?.isLeaf);
	if (hostFields.length > 0) return { fields: hostFields, source: 'host' };

	const known = NAME_FIELDS.filter((name) => {
		const candidate = byName.get(name);
		return candidate ? isTextLike(candidate) : false;
	});
	const nameLike = candidates
		.filter((candidate) => isTextLike(candidate) && NAME_LIKE.test(candidate.name) && !known.includes(candidate.name))
		.map((candidate) => candidate.name)
		.sort((left, right) => left.length - right.length);
	const named = [...known, ...nameLike].slice(0, MAX_DISPLAY_FIELDS);
	if (named.length > 0) return { fields: named, source: 'name' };

	const text = candidates.find(
		(candidate) => isTextLike(candidate) && !candidate.isPrimaryKey && !candidate.isForeignKey,
	);
	if (text) return { fields: [text.name], source: 'text' };

	const key = primaryKey.filter((name) => byName.get(name)?.isLeaf);
	if (key.length > 0) return { fields: key, source: 'key' };

	return { fields: [], source: 'none' };
}

/** Apply the display rule to a built table model, for example with a different host override. */
export function resolveDisplayFields(table: TableModel, overrides?: DisplayFieldOverrides): DisplayFieldsModel {
	return resolveDisplayFieldsFromCandidates(
		table,
		table.columns.map((column) => ({
			name: column.name,
			kind: column.value.kind,
			isArray: column.value.isArray,
			isLeaf: column.readable && column.value.selection === null,
			isPrimaryKey: column.isPrimaryKey,
			isForeignKey: column.isForeignKey,
		})),
		table.primaryKey,
		overrides,
	);
}

/** Named column-role heuristics for record presentation (pickers, chips, cards). */
export type DisplayRolePreset = 'default' | 'person';

export interface DisplayRolesModel {
	/** Ordered candidate column names for the primary label. */
	readonly label: readonly string[];
	/** Ordered candidate column names for the secondary subtitle. */
	readonly subtitle: readonly string[];
	/** Ordered candidate column names for the avatar / thumbnail image. */
	readonly image: readonly string[];
}

export interface ResolveDisplayRolesOptions {
	preset?: DisplayRolePreset;
	/** Explicit host overrides per role (GraphQL field name or SQL column name). */
	overrides?: {
		label?: string | readonly string[];
		subtitle?: string | readonly string[];
		image?: string | readonly string[];
	};
}

const PERSON_LABEL_FIELDS = ['displayName', 'fullName', 'name', 'nickname', 'username'] as const;
const PERSON_SUBTITLE_FIELDS = ['email', 'workEmail', 'handle', 'username', 'title', 'jobTitle'] as const;
const PERSON_IMAGE_FIELDS = ['avatarUrl', 'avatar', 'profilePicture', 'photo', 'imageUrl'] as const;

const DEFAULT_SUBTITLE_FIELDS = [
	'subtitle',
	'email',
	'workEmail',
	'handle',
	'username',
	'slug',
	'code',
	'description',
	'summary',
	'status',
] as const;

const DEFAULT_IMAGE_FIELDS = [
	'avatarUrl',
	'avatar',
	'profilePicture',
	'photo',
	'imageUrl',
	'thumbnailUrl',
	'image',
	'logoUrl',
	'coverUrl',
] as const;

function dedupeStrings(values: readonly string[]): string[] {
	return [...new Set(values)];
}

function resolveOverrideNames(
	table: TableModel,
	override: string | readonly string[] | undefined,
): string[] | null {
	if (override === undefined) return null;
	const names = typeof override === 'string' ? [override] : override;
	return dedupeStrings(
		names.flatMap((name) => {
			const column = findColumnByName(table, name);
			return column ? [column.name] : [];
		}),
	);
}

/**
 * Resolve presentation roles (`label`, `subtitle`, `image`) for a `TableModel`.
 *
 * Extends `resolveDisplayFields` with subtitle and image detection (including
 * columns whose `_meta` file kind is `'image'`), plus a `'person'` preset
 * matching user/profile directory conventions.
 */
export function resolveDisplayRoles(
	table: TableModel,
	options: ResolveDisplayRolesOptions = {},
): DisplayRolesModel {
	const preset = options.preset ?? 'default';

	const labelOverride = resolveOverrideNames(table, options.overrides?.label);
	let label: string[];
	if (labelOverride) {
		label = labelOverride;
	} else if (preset === 'person') {
		const detected: string[] = [];
		for (const name of PERSON_LABEL_FIELDS) {
			const column = findColumnByName(table, name);
			if (column) detected.push(column.name);
		}
		const displayField = table.display.fields[0];
		if (displayField) {
			const column = findColumnByName(table, displayField);
			if (column && !column.isPrimaryKey && !column.isForeignKey) detected.push(column.name);
		}
		label = dedupeStrings(detected);
	} else {
		label = [...table.display.fields];
	}

	const subtitleOverride = resolveOverrideNames(table, options.overrides?.subtitle);
	let subtitle: string[];
	if (subtitleOverride) {
		subtitle = subtitleOverride;
	} else {
		const candidates = preset === 'person' ? PERSON_SUBTITLE_FIELDS : DEFAULT_SUBTITLE_FIELDS;
		const primaryLabel = label[0];
		subtitle = dedupeStrings(
			candidates.flatMap((name) => {
				const column = findColumnByName(table, name);
				if (!column) return [];
				if (preset === 'default' && column.name === primaryLabel) return [];
				return [column.name];
			}),
		);
	}

	const imageOverride = resolveOverrideNames(table, options.overrides?.image);
	let image: string[];
	if (imageOverride) {
		image = imageOverride;
	} else {
		const candidates = preset === 'person' ? PERSON_IMAGE_FIELDS : DEFAULT_IMAGE_FIELDS;
		const detected: string[] = [];
		for (const name of candidates) {
			const column = findColumnByName(table, name);
			if (column) detected.push(column.name);
		}
		for (const column of table.columns) {
			if (column.readable && column.value.file?.kind === 'image') detected.push(column.name);
		}
		image = dedupeStrings(detected);
	}

	return { label, subtitle, image };
}
