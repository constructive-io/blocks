# @constructive-io/blocks-ui

<p align="center" width="100%">
  <img height="250" src="https://raw.githubusercontent.com/constructive-io/constructive/refs/heads/main/assets/outline-logo.svg" />
</p>

<p align="center" width="100%">
  <a href="https://github.com/constructive-io/blocks/actions/workflows/ci.yml">
    <img height="20" src="https://github.com/constructive-io/blocks/actions/workflows/ci.yml/badge.svg" />
  </a>
   <a href="https://github.com/constructive-io/blocks/blob/main/LICENSE"><img height="20" src="https://img.shields.io/badge/license-MIT-blue.svg"/></a>
   <a href="https://www.npmjs.com/package/@constructive-io/blocks-ui"><img height="20" src="https://img.shields.io/github/package-json/v/constructive-io/blocks?filename=packages%2Fblocks-ui%2Fpackage.json"/></a>
</p>

The default widget registry for [`blocks-renderer`](../blocks-renderer): every
Constructive document node type wired to a `@constructive-io/ui` component.

`blocks-renderer` walks a `UIDocument` and asks a registry "what renders a
`Select`?". This package answers that question so a generated document renders
without any host wiring — and, because it is a plain `type → component` map, it
doubles as the worked example for writing your own.

```bash
pnpm add @constructive-io/blocks-ui
```

```tsx
'use client';

import { DocumentRenderer } from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { schemaToDocument } from 'json-schema-to-blocks';

const document = schemaToDocument({
  type: 'object',
  required: ['title'],
  properties: {
    title: { type: 'string', maxLength: 120 },
    status: { type: 'string', enum: ['draft', 'review', 'live'] },
    featured: { type: 'boolean' }
  }
});

export function PostForm() {
  return (
    <DocumentRenderer
      document={document}
      registry={defaultBlockRegistry}
      onSubmit={(values) => console.log(values)}
    />
  );
}
```

## Replacing components

The registry is data, so layer over it instead of forking it. `composeRegistry`
applies the later registry on top, type by type:

```tsx
import { composeRegistry } from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';

const registry = composeRegistry(defaultBlockRegistry, {
  Select: MyCombobox,
  DataTable: MyDataTable
});
```

Take a subset if the page chrome is yours: `widgetRegistry` (the form
controls), `containerRegistry` (`Page`, `Form`, `Section`, `Grid`, `Tabs`), and
`blockRegistry` (`Button`, `ActionBar`, `Markdown`, `StatCard`) are exported
separately.

Writing an adapter from scratch needs nothing from this package — a registry is
`Record<string, ComponentType<BlockProps>>`. `useNodeField` and `FieldShell` are
exported for reuse, and reading them is the fastest way to see how a node's
`name`, `required`, and `constraints` become renderer form state.

## What is intentionally not registered

`DataTable`, `DetailPanel`, `RelationList`, `Chart`, and `AgentChat` need a
query runtime and a data source, so they are left out and fall back to the
renderer's visible unknown-node placeholder. Register them with your own
data-bound components (for example against `@constructive-io/data`).

`CodeEditor` renders as a monospace textarea and `MarkdownEditor` uses the
zero-dependency `@constructive-io/ui/markdown-editor` fallback (`full` and
`compact` variants). Hosts that want a full WYSIWYG TipTap markdown editor can
compose `@constructive-io/forms-markdown`'s `markdownFormRegistry` over
`defaultBlockRegistry`. `FileUpload` records the selected file name only — the
byte upload needs your storage adapter.

## Users and avatars from Constructive

`UserDirectoryProvider` and `AvatarUploadField` take any backend. The opt-in
`@constructive-io/blocks-ui/connected` entry wires them to Constructive; it
needs `@constructive-io/data`, and the storage SDK transport below needs
`@constructive-io/react`.

```tsx
import {
  ConstructiveUserDirectoryProvider,
  createConstructiveAvatarUploadAdapter,
  createConstructiveUserDirectoryAdapter
} from '@constructive-io/blocks-ui/connected';
import { createSdkStorageTransport } from '@constructive-io/ui/connected';

// `storageClient` is the generated client of the dedicated `storage` API.
const storage = createSdkStorageTransport({ client: storageClient, databaseId });

const directory = createConstructiveUserDirectoryAdapter({
  execute, // (document, variables) => Promise<data>, against the API that serves the table
  table: 'org_members',
  fieldMapping: { idField: 'member_id', nameField: 'full_name', subtitleField: 'email', avatarField: 'photo' },
  queryParams: { first: 20, orderBy: 'FULL_NAME_ASC', filter: { active: { equalTo: true } } },
  storage
});

const avatarUpload = createConstructiveAvatarUploadAdapter({ transport: storage, databaseId, bucketKey: 'avatars' });

<ConstructiveUserDirectoryProvider directory={directory} avatarUpload={avatarUpload}>
  <DocumentRenderer document={document} registry={defaultBlockRegistry} />
</ConstructiveUserDirectoryProvider>;
```

The directory reads any table `_meta` describes. Avatar columns can hold an
image or upload projection, a file id, or a URL. Search covers every name,
username, email, phone and title column the table has; `searchFields` narrows it.

Name each group of people once in `sources`, then pick from it with
`<UserPicker source="administrators" />` or `userSource: 'administrators'` on a
document node:

```tsx
const administrators = createConstructiveUserDirectoryAdapter({
  execute,
  storage,
  table: 'org_members',
  queryParams: { filter: { isAdmin: { equalTo: true } } }
});

<ConstructiveUserDirectoryProvider directory={directory} sources={{ administrators }}>
```

Outside a document, use `<ConstructiveAvatarUpload adapter={avatarUpload} />`.
By default the field's value is the **file id**: it never expires, works for
private buckets, and shows as a thumbnail wherever it is read through these
adapters. Set `valueFormat: 'url'` when other code reads the column as a link.
That needs a public bucket and waits for the server to confirm the upload. To
write an image or upload column, use the projection from `onFileChange`; with it
set, the field also waits for that confirmation, which those columns require.

`Choose from Files` opens on the page's CardStack when there is one, else in a
side sheet. Hide it with `chooseFromFiles={false}`.

## Form state

Widgets own no state. Each one reads and writes the `DocumentRenderer` context
through `useBlockField`, so validation, defaults, and submission stay with the
renderer and the document's declared constraints:

```tsx
export function MyInput({ props }: BlockProps) {
  const field = useNodeField(props);

  return (
    <FieldShell props={props} id={field.id} error={field.error}>
      <input
        id={field.id}
        value={String(field.value ?? '')}
        onChange={(event) => field.setValue(event.target.value)}
        disabled={field.disabled}
      />
    </FieldShell>
  );
}
```
