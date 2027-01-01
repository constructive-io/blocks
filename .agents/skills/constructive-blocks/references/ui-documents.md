# UI documents (JSON forms, screens, and pages)

Constructive has one declarative UI format: the **UI document**, a JSON tree of
typed nodes (`{ type, key, props, children, bindings?, actions? }`) inside a
versioned envelope (`formatVersion`, `type: "UISchema"`, `id`, `page`). Use it
for any form, record layout, generated admin screen, or stored page. Do not
invent another layout JSON.

## Where it is defined

- Spec origin: planning issues `constructive-planning#495` ("UI Schema + Flow
  Spec v1.0") and `constructive-planning#1822` ("one JSON block renderer over
  the Blocks registry").
- Published definition: `blocks-schema` (node types, Zod parsers, JSON Schema,
  compose and override helpers). Its framework-agnostic core is `json-renderer`.
- Full map of packages, storage, and status: `docs/UI_DOCUMENTS.md` in
  `constructive-io/blocks`.

## Which package to use

| Need | Package |
|---|---|
| Validate, compose, or edit a document without React | `blocks-schema` |
| Render a document in React | `blocks-renderer` with the `@constructive-io/blocks-ui` registry |
| Connected `_meta` providers, user directory, and Storage avatar upload | `@constructive-io/blocks-ui/connected` |
| Default form, list, or detail screen for a `_meta` table (and `blocksToMetaTable`) | `meta-to-blocks` |
| Visual form builder studio and SDK site-page save/publish/share adapter | `@constructive-forms/builder` |
| Form for a JSON Schema payload (function input, task input) | `json-schema-to-blocks` |
| Document computed by a flow graph | `flow-to-blocks` with `@fbp/spec` |

## Rules

- Documents are pure data. Put logic in components or flows; a node's `actions`
  name a flow or handler, and `bindings` read from data sources, flows, and
  form state.
- A node type the registry cannot resolve renders the visible unknown-block
  fallback. Add a registry entry instead of special-casing the renderer.
- Customize a generated document with an override document keyed by node `key`,
  not by forking the generator.
- Store forms as versioned site `pages` rows (`slug: "/forms/<slug>"`, `content: { kind: "block_document", title, document }` with `document.meta` carrying `{ kind: "form", table }`), publish by updating `site.activeCommitId`, and share at `<origin>/forms/<slug>`. Wire `FormBuilderStudio` via `createSitePageFormAdapter({ client: db, databaseId, siteId, siteOrigin })` using the generated Constructive SDK — never `smart_tags` or handwritten GraphQL.

## Field pickers, avatars, and relational nodes

For the full matrix of search/autocomplete (`Autocomplete`), image pickers
(`MediaOptionPicker`), avatar/people pickers (`AvatarPicker`, `UserPicker`),
avatar upload (`AvatarUpload`), cardinality/hierarchy/spatial relational pickers
(`RelationPicker`, `PolymorphicRef`, `HasOnePicker`, `HasManyPicker`,
`ManyToManyPicker`, `HierarchyPicker`, `SpatialRelationPicker`), and connected
`_meta` / Storage API adapters, read
[form pickers, avatars, and relational fields](form-pickers-and-avatars.md).
