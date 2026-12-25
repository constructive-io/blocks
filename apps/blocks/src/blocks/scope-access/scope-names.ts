import {
  buildPostGraphileCreate,
  buildPostGraphileDelete,
  buildPostGraphileUpdate,
  buildSelect,
  getSelections,
  type CleanTable,
  type QueryFieldSelection
} from '@constructive-io/data';
import { Kind, parse, parseType, print, visit, type SelectionNode } from 'graphql';
import {
  executeConstructiveGraphQL,
  namedTypeName,
  supportsConstructiveMutationInput,
  type ConstructiveSchemaSnapshot
} from '../console-kit/constructive/constructive-graphql';
import { scopeRows, type ScopeRuntime } from './scope-runtime';

/**
 * The names a Constructive backend gives one membership scope's API. The
 * scope `app` has `appMemberships`, `AppInvite` and `createAppOwnerGrant`; an
 * entity scope such as `data_room` has `dataRoomMemberships`,
 * `DataRoomInvite` and `createDataRoomOwnerGrant`, and its rows carry the
 * entity's id in `entityId`. One scope name in, every name out, so the same
 * code serves `app`, `org` and any entity type a blueprint adds.
 */
export type ScopeNames = Readonly<{
  /** The scope as `membershipTypes.scope` names it: `app`, `org`, `data_room`. */
  scope: string;
  /** `DataRoom`: the prefix of the scope's GraphQL type names. */
  pascal: string;
  /** `dataRoom`: the prefix of the scope's root fields and input objects. */
  camel: string;
  /** Every scope but `app` belongs to one entity, named by `entityId`. */
  entity: boolean;
  /** The scope in words, for messages: `app` and `application` for the app scope. */
  noun: Readonly<{ short: string; long: string }>;
}>;

const SCOPE_NAME = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/u;

const NOUNS: Readonly<Record<string, ScopeNames['noun']>> = {
  app: { short: 'app', long: 'application' },
  org: { short: 'organization', long: 'organization' }
};

export function scopeNames(scope: string): ScopeNames {
  if (!SCOPE_NAME.test(scope)) throw new Error(`"${scope}" is not a membership scope name.`);
  const words = scope.split('_');
  const pascal = words.map((word) => word[0]!.toUpperCase() + word.slice(1)).join('');
  const phrase = words.join(' ');
  return {
    scope,
    pascal,
    camel: pascal[0]!.toLowerCase() + pascal.slice(1),
    entity: scope !== 'app',
    noun: NOUNS[scope] ?? { short: phrase, long: phrase }
  };
}

/** `DataRoom` + `Invite` → `DataRoomInvite`. */
export const scopeType = (names: ScopeNames, suffix: string) => `${names.pascal}${suffix}`;

/** `dataRoom` + `Invites` → `dataRoomInvites`. */
export const scopeField = (names: ScopeNames, suffix: string) => `${names.camel}${suffix}`;

/** `create` + `DataRoom` + `OwnerGrant` → `createDataRoomOwnerGrant`. */
export const scopeMutation = (names: ScopeNames, verb: string, suffix: string) =>
  `${verb}${names.pascal}${suffix}`;

/**
 * The document of one scope mutation. By default it returns its row's id,
 * `createDataRoomInvite(input: $input) { dataRoomInvite { id } }`; a mutation
 * whose payload is something else names what it reads.
 */
export function scopeMutationDocument(
  names: ScopeNames,
  verb: string,
  suffix: string,
  selection: QueryFieldSelection[] = [{
    name: scopeField(names, suffix),
    isObject: true,
    isBelongTo: true,
    selection: scopeScalarFields(['id'])
  }]
): string {
  const mutation = scopeMutation(names, verb, suffix);
  const operation = mutation[0]!.toUpperCase() + mutation.slice(1);
  const table = scopeTable(mutation, scopeType(names, suffix), ['id']);
  const build = verb === 'update' ? buildPostGraphileUpdate
    : verb === 'delete' ? buildPostGraphileDelete : buildPostGraphileCreate;
  return print(visit(parse(build(table, [table]).toString()), {
    OperationDefinition(node) {
      const root = node.selectionSet.selections[0];
      if (root?.kind !== Kind.FIELD) return;
      return {
        ...node,
        name: { kind: Kind.NAME, value: `ConsoleKit${operation}` },
        variableDefinitions: node.variableDefinitions?.map((definition) => ({
          ...definition, type: parseType(`${operation}Input!`)
        })),
        selectionSet: {
          ...node.selectionSet,
          selections: [{
            ...root,
            name: { kind: Kind.NAME, value: mutation },
            selectionSet: { kind: Kind.SELECTION_SET, selections: getSelections(selection) }
          }]
        }
      };
    }
  }));
}

export const scopeScalarFields = (fields: readonly string[]): QueryFieldSelection[] =>
  fields.map((name) => ({ name, isObject: false }));

function scopeTable(root: string, type: string, fields: readonly string[]): CleanTable {
  return {
    name: type,
    query: { all: root, one: null, create: `create${type}`, update: null, delete: null },
    fields: fields.map((name) => ({ name, type: { gqlType: 'String', isArray: false } })),
    relations: { belongsTo: [], hasOne: [], hasMany: [], manyToMany: [] }
  };
}

export function readScopeRows(
  runtime: ScopeRuntime,
  endpoint: 'admin' | 'auth' | 'data',
  root: string,
  type: string,
  selection: QueryFieldSelection[],
  equalTo?: Readonly<Record<string, string>>,
  signal?: AbortSignal,
  schema?: ConstructiveSchemaSnapshot
): Promise<Record<string, unknown>[]> {
  const fields = selection.filter((field) => !field.isObject).map((field) => field.name);
  const table = scopeTable(root, type, fields);
  const where = equalTo && Object.fromEntries(
    Object.entries(equalTo).map(([field, value]) => [field, { equalTo: value }])
  );
  const filterType = schema?.queryFields[root]?.args.find((arg) => arg.name === 'where')?.type;
  return scopeRows(root, ({ first, after }) => {
    const document = buildSelect(table, [table], {
      first, after, where, fieldSelection: { select: fields }, includePageInfo: true
    }).toString();
    const adapted = print(visit(parse(document), {
      OperationDefinition(node) {
        const field = node.selectionSet.selections[0];
        if (field?.kind !== Kind.FIELD || !field.selectionSet) return;
        const selections = field.selectionSet.selections.flatMap<SelectionNode>((child) => {
          if (child.kind !== Kind.FIELD) return [child];
          if (child.name.value === 'totalCount') return [];
          if (child.name.value !== 'nodes') return [child];
          return [{ ...child, selectionSet: { kind: Kind.SELECTION_SET, selections: getSelections(selection) } }];
        });
        return {
          ...node,
          selectionSet: {
            ...node.selectionSet,
            selections: [{
              ...field,
              name: { kind: Kind.NAME, value: root },
              selectionSet: { ...field.selectionSet, selections }
            }]
          }
        };
      },
      VariableDefinition(node) {
        if (node.variable.name.value === 'where' && filterType) {
          const name = namedTypeName(filterType);
          if (name) return { ...node, type: parseType(filterType.kind === 'NON_NULL' ? `${name}!` : name) };
        }
      }
    }));
    return executeConstructiveGraphQL(runtime, endpoint, adapted, { first, after, where }, signal);
  });
}

/** Whether `<verb><Scope><Suffix>` takes its row with these fields: `createDataRoomInvite` with `email`. */
export function supportsScopeObject(
  schema: ConstructiveSchemaSnapshot | undefined,
  names: ScopeNames,
  verb: string,
  suffix: string,
  fields: readonly string[]
): boolean {
  const object = scopeField(names, suffix);
  return supportsConstructiveMutationInput(
    schema,
    scopeMutation(names, verb, suffix),
    [object],
    { field: object, requiredFields: fields }
  );
}

/** Whether `update<Scope><Suffix>` takes a patch with these fields: `updateDataRoomMembership` with `isApproved`. */
export function supportsScopePatch(
  schema: ConstructiveSchemaSnapshot | undefined,
  names: ScopeNames,
  suffix: string,
  fields: readonly string[]
): boolean {
  const patch = scopeField(names, `${suffix}Patch`);
  return supportsConstructiveMutationInput(
    schema,
    scopeMutation(names, 'update', suffix),
    ['id', patch],
    { field: patch, requiredFields: fields }
  );
}
