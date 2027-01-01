# Form pickers, avatars, autocomplete, and relational fields

Use this reference when choosing or wiring searchable autocomplete, image or
avatar pickers, avatar upload, relational form pickers, or connected `_meta`
data plumbing from `@constructive-io/ui` and `@constructive-io/blocks-ui`.

All presentational field components live in `@constructive-io/ui` (also
installable as editable source from the `@constructive` shadcn registry) and
have zero SDK or transport coupling. Connected containers, `UIDocument` block
bindings, and `_meta` / Storage API adapters live in `@constructive-io/blocks-ui`
and `@constructive-io/blocks-ui/connected`.

## When to pick each component

| Use case | React component | Package / Registry item | `UIDocument` node type |
| --- | --- | --- | --- |
| Free-text search with optional create-on-the-fly | `AutocompleteField` | `@constructive-io/ui` / `relation-pickers` | `Autocomplete` |
| Custom Base UI search-as-you-type primitive | `Autocomplete` (`AutocompleteInput`, `AutocompletePopup`, `AutocompleteItem`) | `@constructive-io/ui` / `autocomplete` | — |
| Custom Base UI single or multi-chip dropdown primitive | `Combobox` (`ComboboxTrigger`, `ComboboxContent`, `ComboboxInput`, `ComboboxList`, `ComboboxItem`) | `@constructive-io/ui` / `combobox` | — |
| Searchable picker with square media thumbnails (products, templates, assets) | `MediaOptionPickerField` | `@constructive-io/ui` / `relation-pickers` | `MediaOptionPicker` |
| Pure people/avatar picker (static options or custom `onSearch` / `onFetchPage`) | `AvatarPickerField` (alias: `PeoplePickerField`) | `@constructive-io/ui` / `relation-pickers` | `AvatarPicker` |
| Directory-connected people picker (hydrates IDs, paginates, resolves avatars) | `UserPicker` inside `UserDirectoryProvider` | `@constructive-io/blocks-ui` | `UserPicker` (and `AvatarPicker`) |
| Read-only circular avatar + name + subtitle (pure vs directory-resolved) | `UserAvatar` (pure) / `UserProfileAvatar` (connected) | `@constructive-io/ui` (`user-avatar`) / `@constructive-io/blocks-ui` | — |
| Circular avatar upload with preview, initials fallback, external URL, file picker | `AvatarUploadField` (pure) / `ConstructiveAvatarUpload` (Storage API) | `@constructive-io/ui` (`avatar-upload-field`) / `@constructive-io/blocks-ui/connected` | `AvatarUpload` |
| Standard FK (`belongsTo`) single or multi-record lookup | `RelationPickerField` | `@constructive-io/ui` / `relation-pickers` | `RelationPicker` |
| Cross-table reference (`{ table, id }`) across multiple target tables | `PolymorphicRefField` | `@constructive-io/ui` / `relation-pickers` | `PolymorphicRef` |
| 1:1 unique linked record with preview card (`RelationHasOne`) | `HasOnePickerField` | `@constructive-io/ui` / `node-relation-pickers` | `HasOnePicker` |
| 1:N child collection (`RelationHasMany`) with expandable linked rows | `HasManyPickerField` | `@constructive-io/ui` / `node-relation-pickers` | `HasManyPicker` |
| M:N junction multi-select with optional per-link metadata (`RelationManyToMany`) | `ManyToManyPickerField` | `@constructive-io/ui` / `node-relation-pickers` | `ManyToManyPicker` |
| Self-referencing tree/parent FK with cycle prevention | `HierarchyPickerField` | `@constructive-io/ui` / `node-relation-pickers` | `HierarchyPicker` |
| PostGIS spatial predicate + target geometry record (`RelationSpatial`) | `SpatialRelationPickerField` | `@constructive-io/ui` / `node-relation-pickers` | `SpatialRelationPicker` |

## Search and creatable autocomplete

- **`AutocompleteField`** (`@constructive-io/ui`, node `Autocomplete`): form
  field for single-value text or suggestion picking. Supports `options`
  (`PickerOption[]`), async `onSearch`, `creatable` + `createLabel` +
  `onCreateOption`, and `clearable`. Pick this when users type freely or create
  a new value that is not yet in the list (e.g. tags, categories, custom titles,
  company names).
- **`Autocomplete`** (`@constructive-io/ui`, registry `autocomplete`): Base UI
  compound primitive (`Autocomplete`, `AutocompleteInput`, `AutocompletePopup`,
  `AutocompleteItem`, `AutocompleteSeparator`, `AutocompleteEmpty`) with
  `showTrigger`, `showClear`, `startAddon`, and `size` (`'sm' | 'default' | 'lg'`).
  Pick this when building bespoke search bars or inline suggestion UIs outside
  standard form fields.
- **`Combobox`** (`@constructive-io/ui`, registry `combobox`): Base UI compound
  primitive (`Combobox`, `ComboboxTrigger`, `ComboboxContent`, `ComboboxInput`,
  `ComboboxList`, `ComboboxItem`, `ComboboxEmpty`, `ComboboxGroup`,
  `ComboboxSeparator`) supporting single and `multiple` chip modes. Pick this
  when you need full control over item layout, grouping, or custom triggers.

## Autocomplete with images

- **`MediaOptionPickerField`** (`@constructive-io/ui`, node `MediaOptionPicker`):
  searchable single or `multiple` picker that renders square thumbnails from
  `PickerOption.imageUrl` (falling back to `avatarUrl`) alongside `label`,
  `subtitle`, and `badge`. Supports static `options` and async `onSearch`.
- **Best use cases**: product/SKU selectors, document or page template pickers,
  brand/theme pickers, and media asset selectors where visual recognition
  matters more than a text-only dropdown.

## Avatars, people pickers, and avatar upload

### Pure presentation (`@constructive-io/ui`)

- **`AvatarPickerField` / `PeoplePickerField`** (`PeoplePickerField` is an
  exported alias of `AvatarPickerField`): single or `multiple` searchable picker
  rendering circular avatars with automatic initials fallback, `maxVisible` chip
  overflow (default `4`), optional `sourceBadge`, `onSearch`, and Relay cursor
  pagination via `onFetchPage` + `queryParams`.
- **`UserAvatar`** (registry `user-avatar`): read-only circular avatar with
  `name`, `subtitle`, `avatarUrl`, `initials`, `size` (`'xs' | 'sm' | 'md' | 'lg'`),
  `showName`, `showSubtitle`, and `loading`.
- **`AvatarUploadField`** (registry `avatar-upload-field`): circular photo
  uploader with `size` (`'sm' | 'md' | 'lg'`), `initials` / `fallbackName`,
  `accept` (default `'image/*'`), `maxSizeBytes`, `allowExternalUrl` (default
  `true`), injectable `onUpload`, `resolveUrl`, and `onChooseFile` (renders
  `Choose from Files`). When `onUpload` is omitted, falls back to a local
  object-URL preview so the component works standalone.

### Connected directory and Storage API (`@constructive-io/blocks-ui`)

- **`UserDirectoryProvider`** (and `useUserDirectory`): opt-in React context
  supplying default `table`, `fieldMapping` (`idField`, `nameField`,
  `subtitleField`, `avatarField`, `badgeField`, `initialsField`), `queryParams`,
  `fetchUsers`, `searchUsers`, `resolveUsersByIds`, `resolveAvatarUrl`, named
  `sources` overrides (e.g. `{ org_members: ... }`), plus `uploadAvatar`,
  `chooseAvatar`, and `resolveUploadedAvatar` for `AvatarUpload` document nodes.
- **`UserPicker`** (nodes `UserPicker` and `AvatarPicker`): wraps
  `AvatarPickerField`, reads `UserDirectoryProvider`, hydrates pre-selected IDs
  via `resolveUsersByIds`, and falls back gracefully to static `options` /
  `records` when no provider or fetcher is mounted. In `UIDocument` nodes, set
  `userSource` to target a named entry in `UserDirectoryProvider.sources`, or
  `targetTable` / `relation.table` for a table name.
- **`UserProfileAvatar`** (and `useResolvedUser`, also exported from
  `@constructive-io/blocks-ui/connected`): given a `userId` (or pre-loaded
  `user`), resolves the profile through `UserDirectoryProvider` with automatic
  microtask batching and deduplication so tables/lists of rows issue one batched
  lookup per frame.
- **`ConstructiveAvatarUpload`** (`@constructive-io/blocks-ui/connected`): wraps
  `AvatarUploadField` over a `ConstructiveAvatarUploadAdapter` created with
  `createConstructiveAvatarUploadAdapter({ transport, databaseId, bucketKey?, isPublic?, valueFormat?, previewWidth? })`.
  - `valueFormat`: `'fileId'` (default — never expires, works with private
    buckets, resolves to thumbnails on read) or `'url'` (permanent link,
    requires a public bucket).
  - Pass `onFileChange` when writing a `StorageFileProjection` into a database
    image/upload column; the adapter waits for server confirmation before
    emitting the projection because those columns reject unconfirmed files.
  - `chooseFromFiles` (default `true`) opens the Storage file picker drawer.

## Core and cardinality relational pickers

These components cover every relational pattern from
`constructive-db/packages/node-type-registry` (`UI_RELATION_TYPES` in
`blocks-schema`):

- **`RelationPickerField`** (`RelationPicker`, `belongsTo`): default FK picker
  for single (`string`) or `multiple` (`string[]`) selection. Accepts
  `targetTable`, `scopeFields` (`RelationBelongsTo.scope_fields`),
  `PickerFieldMapping` (`valueField`, `labelField`, `subtitleField`,
  `avatarField`, `imageField`), raw `records` (normalized via
  `normalizePickerRecords`), `onOpenRecord`, `allowCreate` / `onCreateNew`,
  `onSearch`, and `onFetchPage`.
- **`PolymorphicRefField`** (`PolymorphicRef`, `polymorphic`): links one record
  across multiple target tables, storing `{ table, id }`
  (`PolymorphicRefValue`). Pass `targets: PolymorphicTarget[]` (each with
  `table`, optional `label`, mapping, `queryParams`, `onSearch`, `onFetchPage`);
  renders table filter tabs and per-target search/pagination.
- **`HasOnePickerField`** (`HasOnePicker`, `hasOne`): 1:1 unique relation with a
  rich linked-record preview card, open/replace/clear controls, and optional
  inline create. Best for profiles, primary addresses, or billing accounts.
- **`HasManyPickerField`** (`HasManyPicker`, `hasMany`): 1:N child collection
  (`string[]`) with `foreignKeyField`, expandable linked rows, unlink, and
  add/create controls. Best for order line items, sub-tasks, or child entities.
- **`ManyToManyPickerField`** (`ManyToManyPicker`, `manyToMany`): M:N junction
  picker with `junctionTable`, `sourceField`, `targetField`, accepting plain IDs
  (`string[]`) or `ManyToManyLinkItem[]` (`{ id, meta? }`). Add `junctionFields`
  (`JunctionFieldDef[]`: `text | number | select | boolean`) to edit per-link
  columns such as `role`, `sort_order`, or `weight` inline.
- **`HierarchyPickerField`** (`HierarchyPicker`, `selfReference`): parent/tree
  picker with `parentField` (default `'parent_id'`) and `HierarchyOption`
  (`parentId?: string | null`). Pass `currentRecordId` to block selecting the
  record itself or any of its descendants (`collectDescendantIds`, matching
  `CheckNotEqual` cycle prevention). Best for categories, folders, org units,
  and reporting lines.
- **`SpatialRelationPickerField`** (`SpatialRelationPicker`, `spatial`): PostGIS
  spatial predicate picker storing `SpatialRelationValue`
  (`{ targetId, operator, distance?, unit?: 'm' | 'km' | 'mi' }`). Supports
  `sourceGeometryField`, `targetGeometryField`, `defaultOperator`, and
  `allowedOperators` drawn from the 8 whitelisted `SPATIAL_OPERATORS`:
  `st_contains`, `st_within`, `st_intersects`, `st_covers`, `st_coveredby`,
  `st_overlaps`, `st_touches`, `st_dwithin` (shows distance + unit inputs for
  `st_dwithin`).

## Connected `_meta` plumbing (`@constructive-io/blocks-ui/connected`)

Use `@constructive-io/blocks-ui/connected` with `@constructive-io/data` so
pickers query tenant tables strictly through `_meta` (never handwritten GraphQL
strings or ad-hoc introspection) and resolve files through the dedicated Storage
API:

- **`MetaProvider`**: wraps a subtree with one shared `MetaSession` (from
  `session` or `execute` + optional `resolver`), optional `storage`
  (`StorageTransport`), `scopeKey` (e.g. tenant/database ID to isolate React
  Query cache), `queryClient`, and `onError`. Companion hooks: `useMetaModel`,
  `useMetaList`, `useMetaRecord`, `useMetaOptions`, `useMetaContext`,
  `useMetaSession`, `metaQueryKeys`.
- **`MetaOptionsAdapter`** (`createMetaOptionsAdapter`): builds Relay
  cursor-paginated `fetchPage(params)` and `resolveByIds(ids, context)` over any
  `_meta` table. Supports dotted to-one relation paths in `fieldMapping` (e.g.
  `profile.displayName`), `preset` (`'default' | 'person'`), `searchFields`,
  `queryParams`, `scopeEntityId`, `storage`, and `avatarWidth` (default `96`).
- **`ConstructiveUserDirectoryProvider`** and
  **`createConstructiveUserDirectoryAdapter`**: mounts `UserDirectoryProvider`
  over Constructive's `_meta` and Storage APIs. Inside `<MetaProvider>`, it
  auto-creates the directory adapter from the shared `MetaSession` and
  `StorageTransport`, auto-detecting `user` and `profile` to-one relations from
  `_meta` (disable with `userRelation={false}` / `profileRelation={false}`).
  Pass `avatarUpload` (`ConstructiveAvatarUploadAdapter`) to also wire every
  `AvatarUpload` node underneath.
- **Relay cursor pagination (`node-type-registry` contract)**: every relational
  and avatar picker uses `useCursorPaginatedPicker` with `RelationQueryParams`
  (`selectFields`, `first`, `subselectionCount`, `orderBy`, `filter`).
  `onFetchPage` receives `{ query, first, after, selectFields, subselectionCount, orderBy, filter }`
  and returns `{ items, pageInfo: { hasNextPage, endCursor, totalCount } }`;
  when `hasNextPage` is true, the popover renders a `Load more` footer that
  advances `after` with `endCursor`.
- **`selectFields` and `displayRoles`**: pass `queryParams.selectFields` to
  project only the columns a picker needs. When `fieldMapping` omits a role,
  `resolveDisplayRoles(model, { preset })` in `@constructive-io/data` infers
  `label`, `subtitle`, and `image` columns (including columns whose `_meta` file
  kind is `'image'`) using `'default'` or `'person'` presets.
- **Storage API avatar resolution**: always pass a `StorageTransport` for the
  dedicated `storage` API (keep `constructive_storage_public` off the main `api`
  endpoint). `readAvatarRef` reads `StorageFileProjection` objects
  (`{ id, key, ... }`, raw or JSON string), file UUIDs, or direct URLs, and
  `resolveImageUrls` batches thumbnail lookups via `transport.getImageUrls(ids, { width })`
  (falling back to `transport.getDownloadUrl(id)`).

## Examples

### `UIDocument` with avatar upload, user picker, and relational fields

```json
{
  "formatVersion": "1.0",
  "type": "UISchema",
  "id": "project-form",
  "page": {
    "type": "Form",
    "key": "project",
    "props": { "title": "Project" },
    "children": [
      {
        "type": "AvatarUpload",
        "key": "cover_avatar",
        "props": {
          "name": "avatar_id",
          "label": "Project avatar",
          "avatarSize": "lg",
          "fallbackName": "Project"
        }
      },
      {
        "type": "UserPicker",
        "key": "owner",
        "props": {
          "name": "owner_id",
          "label": "Owner",
          "userSource": "org_members",
          "showSourceBadge": true,
          "queryParams": { "first": 20, "selectFields": ["id", "email", "profile.displayName", "profile.avatar"] }
        }
      },
      {
        "type": "ManyToManyPicker",
        "key": "collaborators",
        "props": {
          "name": "collaborators",
          "label": "Collaborators",
          "relation": {
            "type": "manyToMany",
            "table": "users",
            "junctionTable": "project_members",
            "valueField": "id",
            "labelField": "display_name"
          },
          "junctionFields": [
            { "name": "role", "label": "Role", "type": "select", "options": ["editor", "viewer"] }
          ]
        }
      },
      {
        "type": "HierarchyPicker",
        "key": "parent_project",
        "props": {
          "name": "parent_id",
          "label": "Parent project",
          "targetTable": "projects",
          "parentField": "parent_id"
        }
      },
      {
        "type": "SpatialRelationPicker",
        "key": "service_zone",
        "props": {
          "name": "zone_relation",
          "label": "Service zone",
          "targetTable": "zones",
          "sourceGeometryField": "location",
          "targetGeometryField": "boundary",
          "defaultOperator": "st_within"
        }
      },
      {
        "type": "Autocomplete",
        "key": "category",
        "props": {
          "name": "category",
          "label": "Category",
          "creatable": true,
          "createLabel": "Create category"
        }
      }
    ]
  }
}
```

### Connected React setup (`MetaProvider` + directory + Storage avatar upload)

```tsx
import { DocumentRenderer } from 'blocks-renderer';
import { defaultBlockRegistry, UserPicker, UserProfileAvatar } from '@constructive-io/blocks-ui';
import {
  ConstructiveAvatarUpload,
  ConstructiveUserDirectoryProvider,
  MetaProvider,
  createConstructiveAvatarUploadAdapter,
  createMetaOptionsAdapter,
} from '@constructive-io/blocks-ui/connected';
import { RelationPickerField } from '@constructive-io/ui';

// Create adapters once (outside render or in useMemo).
const avatarUpload = createConstructiveAvatarUploadAdapter({
  transport: storageTransport,
  databaseId,
  valueFormat: 'fileId',
});

const projectsAdapter = createMetaOptionsAdapter({
  execute,
  table: 'projects',
  storage: storageTransport,
  queryParams: { first: 25, selectFields: ['id', 'name', 'slug'] },
});

export function ProjectWorkspace({ doc, ownerId }: { doc: UIDocument; ownerId: string }) {
  return (
    <MetaProvider execute={execute} storage={storageTransport} scopeKey={databaseId}>
      <ConstructiveUserDirectoryProvider table="org_members" avatarUpload={avatarUpload}>
        {/* Batched read-only profile avatar */}
        <UserProfileAvatar userId={ownerId} showSubtitle />

        {/* Direct connected user picker */}
        <UserPicker multiple showSourceBadge />

        {/* Direct Storage-backed avatar uploader */}
        <ConstructiveAvatarUpload adapter={avatarUpload} fallbackName="Project" />

        {/* Relay cursor-paginated FK picker over _meta */}
        <RelationPickerField
          targetTable="projects"
          onFetchPage={(params) => projectsAdapter.fetchPage(params)}
        />

        {/* UIDocument form automatically inherits directory + avatar upload handlers */}
        <DocumentRenderer document={doc} registry={defaultBlockRegistry} />
      </ConstructiveUserDirectoryProvider>
    </MetaProvider>
  );
}
```
