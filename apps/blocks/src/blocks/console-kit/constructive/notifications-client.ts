import type { ConsoleKitAdapterContext } from '../console-kit-contracts';
import {
  executeConstructiveGraphQL,
  fieldsForType,
  namedTypeName,
  selectExistingFields,
  type ConstructiveSchemaSnapshot,
  type ConstructiveSchemaType
} from './constructive-graphql';

type NotificationRow = Readonly<{
  id?: string | null;
  title?: string | null;
  body?: string | null;
  category?: string | null;
  kind?: string | null;
  createdAt?: string | null;
  actionUrl?: string | null;
  actions?: unknown;
}>;

export type ReadStateRow = Readonly<{
  notificationId?: string | null;
  ownerId?: string | null;
  readAt?: string | null;
  dismissedAt?: string | null;
}>;

type Connection<Row> = Readonly<{ nodes?: readonly (Row | null)[] | null }>;
type InboxResult = Readonly<{
  notifications?: Connection<NotificationRow> | null;
  notificationReadStates?: Connection<ReadStateRow> | null;
}>;

type WriteState = (notificationId: string, ownerId: string, existing: boolean) => Promise<void>;

type NotificationsClient = Readonly<{
  list(signal: AbortSignal): Promise<InboxResult>;
  markRead?: WriteState;
  dismiss?: WriteState;
}>;

type ConnectionContract = Readonly<{
  root: string;
  fields: readonly string[];
  arguments: string;
}>;

type CreateReadStateContract = Readonly<{
  root: string;
  inputType: string;
  objectField: string;
}>;

type UpdateReadStateContract = Readonly<{
  root: string;
  inputType: string;
  patchField: string;
}>;

type ReadStateContracts = Readonly<{
  create: CreateReadStateContract;
  update: UpdateReadStateContract;
}>;

function connectionContract(
  schema: ConstructiveSchemaSnapshot,
  root: string,
  desiredFields: readonly string[],
  requiredFields: readonly string[]
): ConnectionContract | null {
  const rootField = schema.queryFields[root];
  if (!rootField) return null;
  const connectionType = namedTypeName(rootField.type);
  const nodeType = connectionType
    ? namedTypeName(fieldsForType(schema, connectionType).nodes?.type)
    : null;
  if (!nodeType) return null;
  const fields = selectExistingFields(schema, nodeType, desiredFields);
  if (requiredFields.some((field) => !fields.includes(field))) return null;
  return {
    root,
    fields,
    arguments: rootField.args.some((argument) => argument.name === 'first')
      ? '(first: 500)'
      : ''
  };
}

function inputTypeForMutation(
  schema: ConstructiveSchemaSnapshot,
  mutation: string
): ConstructiveSchemaType | null {
  const field = schema.mutationFields[mutation];
  const inputArgument = field?.args.find((argument) => argument.name === 'input');
  const inputTypeName = namedTypeName(inputArgument?.type);
  return inputTypeName ? schema.types[inputTypeName] ?? null : null;
}

function nestedInputWithFields(
  schema: ConstructiveSchemaSnapshot,
  inputType: ConstructiveSchemaType,
  requiredFields: readonly string[]
): string | null {
  for (const field of inputType.inputFields) {
    const nestedName = namedTypeName(field.type);
    const nested = nestedName ? schema.types[nestedName] : undefined;
    const nestedFields = new Set(nested?.inputFields.map((candidate) => candidate.name));
    if (requiredFields.every((required) => nestedFields.has(required))) return field.name;
  }
  return null;
}

function readStateContracts(
  schema: ConstructiveSchemaSnapshot,
  timestampField: 'readAt' | 'dismissedAt'
): ReadStateContracts | null {
  const createRoot = 'createNotificationReadState';
  const createInput = inputTypeForMutation(schema, createRoot);
  const createObjectField = createInput
    ? nestedInputWithFields(schema, createInput, ['notificationId', 'ownerId', timestampField])
    : null;
  const createInputType = createInput?.name;
  if (!createInput || !createInputType || !createObjectField) return null;

  for (const updateRoot of Object.keys(schema.mutationFields)) {
    if (!updateRoot.startsWith('updateNotificationReadState')) continue;
    const updateInput = inputTypeForMutation(schema, updateRoot);
    if (!updateInput) continue;
    const topLevel = new Set(updateInput.inputFields.map((field) => field.name));
    if (!topLevel.has('notificationId') || !topLevel.has('ownerId')) continue;
    const patchField = nestedInputWithFields(schema, updateInput, [timestampField]);
    if (!patchField) continue;
    return {
      create: {
        root: createRoot,
        inputType: createInput.name,
        objectField: createObjectField
      },
      update: {
        root: updateRoot,
        inputType: updateInput.name,
        patchField
      }
    };
  }
  return null;
}

function notificationDocument(
  notifications: ConnectionContract,
  readStates: ConnectionContract | null
): string {
  return `
    query ConsoleKitNotifications {
      ${notifications.root}${notifications.arguments} {
        nodes { ${notifications.fields.join(' ')} }
      }
      ${readStates
        ? `${readStates.root}${readStates.arguments} { nodes { ${readStates.fields.join(' ')} } }`
        : ''}
    }
  `;
}

async function writeReadState(
  runtime: ConsoleKitAdapterContext,
  contract: ReadStateContracts,
  existing: boolean,
  notificationId: string,
  ownerId: string,
  timestampField: 'readAt' | 'dismissedAt'
): Promise<void> {
  const timestamp = new Date().toISOString();
  if (existing) {
    await executeConstructiveGraphQL(
      runtime,
      'notifications',
      `
        mutation ConsoleKitUpdateNotificationReadState($input: ${contract.update.inputType}!) {
          result: ${contract.update.root}(input: $input) { __typename }
        }
      `,
      {
        input: {
          notificationId,
          ownerId,
          [contract.update.patchField]: { [timestampField]: timestamp }
        }
      }
    );
    return;
  }
  await executeConstructiveGraphQL(
    runtime,
    'notifications',
    `
      mutation ConsoleKitCreateNotificationReadState($input: ${contract.create.inputType}!) {
        result: ${contract.create.root}(input: $input) { __typename }
      }
    `,
    {
      input: {
        [contract.create.objectField]: {
          notificationId,
          ownerId,
          [timestampField]: timestamp
        }
      }
    }
  );
}

export function createNotificationsClient(
  runtime: ConsoleKitAdapterContext,
  schema: ConstructiveSchemaSnapshot | undefined
): NotificationsClient {
  if (!schema) throw new Error('The notifications endpoint schema is unavailable.');
  const notifications = connectionContract(
    schema,
    'notifications',
    ['id', 'title', 'body', 'category', 'kind', 'createdAt', 'actionUrl', 'actions'],
    ['id', 'title', 'createdAt']
  );
  if (!notifications) {
    throw new Error('Query.notifications does not expose the required inbox fields.');
  }
  const readStates = connectionContract(
    schema,
    'notificationReadStates',
    ['notificationId', 'ownerId', 'readAt', 'dismissedAt'],
    ['notificationId', 'ownerId', 'readAt', 'dismissedAt']
  );
  const write = (field: 'readAt' | 'dismissedAt'): WriteState | undefined => {
    const contract = readStates && readStateContracts(schema, field);
    if (!contract) return undefined;
    return (notificationId, ownerId, existing) =>
      writeReadState(runtime, contract, existing, notificationId, ownerId, field);
  };
  const document = notificationDocument(notifications, readStates);
  return {
    list: (signal) => executeConstructiveGraphQL<InboxResult>(
      runtime, 'notifications', document, undefined, signal
    ),
    markRead: write('readAt'),
    dismiss: write('dismissedAt')
  };
}
