type PolicyValues = Record<string, unknown>;

export type PolicyDataMapper = (values: PolicyValues) => PolicyValues;

export function sanitizePolicyData(data: PolicyValues): PolicyValues {
	const sanitized: PolicyValues = {};

	for (const [key, value] of Object.entries(data)) {
		if (value === undefined || value === null) {
			continue;
		}
		if (typeof value === 'string' && value.trim() === '') {
			continue;
		}
		if (Array.isArray(value) && value.length === 0) {
			continue;
		}

		sanitized[key] = value;
	}

	return sanitized;
}

const REQUIREMENT_LISTS = ['capabilities', 'levels'];

/** Like `sanitizePolicyData`, but an emptied capability or level list is kept: it clears the stored mask. */
export function sanitizeKeepingRequirementLists(values: PolicyValues): PolicyValues {
	const lists = REQUIREMENT_LISTS.filter((key) => Array.isArray(values[key]));
	return { ...sanitizePolicyData(values), ...Object.fromEntries(lists.map((key) => [key, values[key]])) };
}

export function parseStringList(text: string): string[] {
	return text
		.split(',')
		.map((item) => item.trim())
		.filter((item) => item !== '');
}

export function formatStringList(value: unknown): string {
	if (!Array.isArray(value)) return typeof value === 'string' ? value : '';
	return value.map((item) => String(item)).join(', ');
}

const asString = (value: unknown): string | undefined =>
	typeof value === 'string' && value.trim() !== '' ? value : undefined;

const asStringList = (value: unknown): string[] =>
	Array.isArray(value) ? value.map((item) => String(item)) : typeof value === 'string' ? parseStringList(value) : [];

const asRecord = (value: unknown): PolicyValues =>
	value && typeof value === 'object' && !Array.isArray(value) ? (value as PolicyValues) : {};

const omit = (source: PolicyValues, keys: string[]): PolicyValues => {
	const rest: PolicyValues = {};
	for (const [key, value] of Object.entries(source)) {
		if (!keys.includes(key)) rest[key] = value;
	}
	return rest;
};

const withRest = (form: PolicyValues, rest: PolicyValues): PolicyValues =>
	Object.keys(rest).length > 0 ? { ...form, _rest: rest } : form;

const restOf = (values: PolicyValues): PolicyValues => asRecord(values._rest);

// ---------------------------------------------------------------------------
// ValueExists / ValueMatch: flat form <-> { ref_table_id, join: [...], match? }
// ---------------------------------------------------------------------------

const REF_TABLE_KEYS = ['ref_table', 'ref_schema', 'ref_table_id'];

/** The form edits the first join clause. Any further clauses ride along unchanged in `extra_join`. */
function buildJoin(values: PolicyValues): PolicyValues[] {
	return [
		{
			local_column: values.local_column,
			operator: '=',
			ref_column: values.ref_column,
		},
		...(Array.isArray(values.extra_join) ? (values.extra_join as PolicyValues[]) : []),
	];
}

function buildRefTable(values: PolicyValues, rest: PolicyValues): PolicyValues {
	const refTableId = asString(values.ref_table_id);
	if (!refTableId) return omit(rest, ['join', 'match']);
	return { ...omit(rest, [...REF_TABLE_KEYS, 'join', 'match']), ref_table_id: refTableId };
}

export function valueExistsToPolicyData(values: PolicyValues): PolicyValues {
	return sanitizePolicyData({ ...buildRefTable(values, restOf(values)), join: buildJoin(values) });
}

export function valueExistsFromPolicyData(data: PolicyValues): PolicyValues {
	const clauses = Array.isArray(data.join) ? data.join : [];
	const join = asRecord(clauses[0]);
	const form = {
		ref_table_id: data.ref_table_id,
		local_column: join.local_column,
		ref_column: join.ref_column,
		extra_join: clauses.slice(1),
	};
	return withRest(sanitizePolicyData(form), omit(data, ['ref_table_id', 'join']));
}

export function valueMatchToPolicyData(values: PolicyValues): PolicyValues {
	return sanitizePolicyData({
		...buildRefTable(values, restOf(values)),
		join: buildJoin(values),
		match: sanitizePolicyData({
			ref_column: values.match_column,
			operator: values.match_operator,
			allowed: asStringList(values.match_allowed),
		}),
	});
}

export function valueMatchFromPolicyData(data: PolicyValues): PolicyValues {
	const match = asRecord(data.match);
	const form: PolicyValues = {
		...valueExistsFromPolicyData(data),
		match_column: match.ref_column,
		match_operator: match.operator,
		match_allowed: Array.isArray(match.allowed) ? match.allowed : undefined,
	};
	const { _rest, ...rest } = form;
	return withRest(sanitizePolicyData(rest), omit(asRecord(_rest), ['match']));
}

// ---------------------------------------------------------------------------
// ColumnSecurity: flat form <-> { columns, rule, values?, allowed?, authz? }
// ---------------------------------------------------------------------------

const WRITER_AUTHZ: Record<string, PolicyValues> = {
	app_admins: { AuthzAppMembership: { is_admin: true } },
	system: { AuthzSystemOnly: {} },
	nobody: { AuthzDenyAll: {} },
};

const VALUE_RULES = ['set_values', 'not_values'];

export function columnSecurityToPolicyData(values: PolicyValues): PolicyValues {
	const rule = asString(values.rule) ?? 'writable_when';
	const writer = asString(values.who_can_write) ?? 'app_admins';
	const rest = restOf(values);

	const data: PolicyValues = {
		...omit(rest, ['authz']),
		columns: asStringList(values.columns),
		rule,
		allow_system: values.allow_system,
	};
	if (VALUE_RULES.includes(rule)) data.values = asStringList(values.values);
	if (rule === 'transition') data.allowed = asStringList(values.allowed);
	if (rule !== 'immutable') {
		if (writer === 'custom') data.authz = rest.authz;
		else data.authz = WRITER_AUTHZ[writer];
	}
	return sanitizePolicyData(data);
}

function writerOf(authz: unknown): string {
	if (authz === undefined || authz === null) return 'app_admins';
	for (const [writer, shape] of Object.entries(WRITER_AUTHZ)) {
		if (JSON.stringify(authz) === JSON.stringify(shape)) return writer;
	}
	return 'custom';
}

export function columnSecurityFromPolicyData(data: PolicyValues): PolicyValues {
	const writer = writerOf(data.authz);
	const form = {
		columns: Array.isArray(data.columns) ? data.columns : undefined,
		rule: data.rule,
		values: data.values,
		allowed: data.allowed,
		who_can_write: writer,
		allow_system: data.allow_system,
	};
	const rest = omit(data, ['columns', 'rule', 'values', 'allowed', 'allow_system', 'authz']);
	if (writer === 'custom') rest.authz = data.authz;
	return withRest(sanitizePolicyData(form), rest);
}
