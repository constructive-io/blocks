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
| Render a document in React | `blocks-renderer` with the `blocks-ui` registry |
| Default form, list, or detail screen for a `_meta` table | `meta-to-blocks` |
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
- Versioned storage for documents belongs in the `constructive-db` object
  store (commits, refs, published pointer), not in `smart_tags`. The dashboard
  form builder's `smart_tags.formBuilderConfig` is the legacy location.
