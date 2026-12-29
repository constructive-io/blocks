# UI documents: the spec and where everything lives

A **UI document** is a JSON tree of typed nodes that describes a form, an admin
screen, or a page. It is the one format Constructive uses for declarative UI.
This page is the map: what the spec is, which package owns each part, and where
the original design lives.

## The spec

The format was designed in the planning issues **"UI Schema + Flow Spec v1.0"**
(`constructive-planning#495`) and **"Consolidated plan: one JSON block renderer
over the Blocks registry"** (`constructive-planning#1822`), which builds on
"Dashboard 2.0: JSON-Rendered Agentic UI" (`constructive-planning#971`).

The normative, published definition is [`packages/blocks-schema`](../packages/blocks-schema):

```json
{
  "formatVersion": "1.0",
  "type": "UISchema",
  "id": "orders-form",
  "meta": { "title": "Orders" },
  "page": { "type": "Page", "key": "page", "props": {}, "children": [] }
}
```

Each node is `{ type, key, props, children, bindings?, actions? }`. Nodes are
pure data: no functions and no control flow. Bindings read values from data
sources, flows, and form state; actions name a flow or a handler to run on an
event such as `submit`. Logic stays in components and flows, never in the
document.

`UISchema` and `UIDocument` name the same envelope. `UISchema` is the name the
dashboard form builder stores; `UIDocument` is the name used in code.

## Packages

| Package | Role |
|---|---|
| [`json-renderer`](../packages/json-renderer) | Framework-agnostic core: envelope, node tree, validation, composition, binding resolution, and the adapter contract. No node vocabulary of its own. |
| [`blocks-schema`](../packages/blocks-schema) | The Constructive document format: node types (`Page`, `Form`, `FormWizard`, `FormStep`, `Row`, `Grid`, `GridColumn`, `Section`, `Tabs`, and the field inputs), Zod parsers, JSON Schema export, compose and override helpers. No React. |
| [`blocks-renderer`](../packages/blocks-renderer) | React adapter: walks a document, resolves each node type in a registry, handles bindings and form state, and shows a visible fallback for unknown types. |
| [`blocks-ui`](../packages/blocks-ui) | The default registry: every document node type mapped to an `@constructive-io/ui` component. |
| [`meta-to-blocks`](../packages/meta-to-blocks) | Generates form, list, and detail documents from a `_meta` table. |
| [`json-schema-to-blocks`](../packages/json-schema-to-blocks) | Generates a form document from a JSON Schema. |
| [`flow-to-blocks`](../packages/flow-to-blocks) | Evaluates a flow-based-programming graph (`@fbp/spec`) into a document. |

A document can therefore be hand-authored, generated from `_meta`, generated
from a JSON Schema, or computed by a flow. All four render through the same
renderer.

## Form field vocabulary

Every field widget in `WIDGET_NODE_TYPES` shares the unified `h-10` (`2.5rem`)
single-row control height, `rounded-lg` radius, `border-input` border,
`rem`-based spacing (`gap-3` between fields, `gap-1` between label and
control), and named layout/tone tokens (`width`, `gap`, `align`, `spacing`,
`orientation`, `tone`). Raw `style` and `className` props are rejected by
`blocks-schema`.

| Category | Widget node types |
|---|---|
| Text & contact | `Input` (`text`, `email`, `password`, `url`, `tel`, `search`), `PhoneInput`, `Textarea` |
| Numbers & dates | `NumberInput`, `QuantityInput`, `CurrencyInput`, `SliderInput`, `DatePicker`, `TimePicker`, `DateTimePicker`, `DateRangePicker` |
| Choices & relationships | `Select` (supports per-option `tone` status-dot pills), `TagInput`, `RelationPicker`, `AssigneePicker`, `TeamPicker`, `Switch`, `RadioGroup`, `Checkbox`, `CheckboxGroup`, `RatingInput`, `ColorPicker` (`variant`: `popover`, `inline`; `alpha`), `ColorTokenField` (`variant`: `tokens`, `input`, `swatches`), `SegmentedControl` |
| Content & files | `RichTextEditor`, `FileUpload`, `ImageUpload`, `JsonEditor`, `CodeEditor`, `MarkdownEditor`, `LocationInput` |
| Translations | `TranslationsField` (wraps one field node), with the form-level `FormLocaleProvider` container and `LocaleSwitcher` bar |
| Shared field states | `required`, `error`, `readOnly` (lock icon + muted surface), `disabled`, `hidden` |

### Translated fields

`TranslationsField` edits one text per language. It wraps a single field node
(`Input`, `Textarea`, `MarkdownEditor`, `SlugField`, ...; `Input` when it has no
child) and points that node at the active language. The child needs no `name`,
and text limits such as `maxLength` go on the child.

```json
{
  "type": "FormLocaleProvider",
  "key": "locales",
  "props": { "locales": ["en", "es", "fr"], "defaultLocale": "en" },
  "children": [
    { "type": "LocaleSwitcher", "key": "switcher", "props": { "variant": "tabs" }, "children": [] },
    {
      "type": "TranslationsField",
      "key": "title",
      "props": { "name": "title", "label": "Title" },
      "children": [{ "type": "Input", "key": "control", "props": {}, "children": [] }]
    }
  ]
}
```

| Node | Props |
|---|---|
| `TranslationsField` | `locales`, `defaultLocale`, `fallbackLocale` (all default to the form's), `allowAdd`, `availableLocales`, `storage`, and for table storage `translationsName`, `column`, `localeKey` |
| `FormLocaleProvider` | `locales`, `defaultLocale`, `fallbackLocale`, `fallbackChain`; these match `supported_languages`, `default_language`, and `fallback_chain` in `app_settings_i18n` |
| `LocaleSwitcher` | `variant` (`tabs`, `dropdown`, `pills`), `label`, `allowAdd`, `availableLocales` |

`storage` picks where translations live in the form values:

- `inline` (default): the field value is a locale map, `{ "en": "Hello", "es": "Hola" }`,
  for a JSONB column. `required` passes once any language has text.
- `table`: for tables using `DataI18n`. The field value stays the base column in
  the default language, and other languages are rows in a sibling value named by
  `translationsName` (default `translations`), such as
  `[{ "langCode": "es", "title": "Hola" }]`. Fields on the same table share those
  rows. `column` defaults to the field name and `localeKey` to `langCode`, the
  GraphQL name of `lang_code`. The host loads the rows into the initial values
  and saves them, upserting on the base foreign key and `lang_code` and deleting
  rows that are no longer present. Load the translation rows themselves, not
  `localeStrings`, which has already applied fallbacks.

Switching the form language switches every field; a field's own bar then changes
that field alone until the next form-level switch. Flags load on
demand from `@constructive-io/country-flags`; a host can replace or hide them with
`FlagRendererProvider`. A language with no country shows only its code.

## Cross-field rules engine & reactive dynamics

`blocks-schema` (`blocks-schema/rules`) defines a pure, deterministic JSON AST
for conditional predicates and cross-field dynamics with zero `eval` and zero
extra runtime dependencies. Every rule evaluates identically on client and
server, and `blocks-renderer` executes them reactively during rendering,
editing, validation, and submission.

### Per-node predicates

Any node — field widgets, `Row`, `Section`, `Tab`, `FormStep`, `Form`, or
`Button` — accepts declarative predicates on `props`:

- `visibleWhen`: hide the node (and its subtree, for containers) when `false`.
- `disabledWhen`: disable the control or action when `true`.
- `readOnlyWhen`: lock the field to read-only when `true`.
- `requiredWhen`: require the field (and enforce on submit) when `true`.
- `omitWhenHidden`: when `true`, omit this field from submitted payloads while
  it (or any ancestor container) is hidden.

### Condition AST

Conditions compose arbitrarily with `all` (AND), `any` (OR), `not` (NOT), and
also accept `ConditionBuilder`'s `{ combinator: 'AND' | 'OR', rules }` group
shape directly (`fromConditionGroup` normalizes it when needed).

Leaf predicates compare a dotted `field` path against either a literal `value`
or another field via `{ "fieldRef": "otherField" }`:

- Operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `in`, `notIn`, `contains`,
  `startsWith`, `endsWith`, `isEmpty`, `isNotEmpty`, `matches` (safe regex with
  ReDoS guard).
- Ordering operators (`gt`, `gte`, `lt`, `lte`) support numbers, ISO dates, and
  strings.

### Reactive dynamics

- `computed`: safe declarative expressions for derived field values —
  arithmetic (`add`, `sub`, `mul`, `div`, `round`), string transforms
  (`concat`, `slugify`, `lower`, `upper`), `if` conditionals, and `coalesce`.
  Evaluated in topological order on initial render and on every edit.
- `dependsOn` / `resetWhen`: automatically clears or resets dependent fields
  when upstream fields change (e.g. changing `country` resets `state`).
  `detectRuleCycles(root)` reports dependency cycles, and reactive propagation
  is cycle-safe so mutually dependent rules never infinite-loop.
- `optionsWhen`: swap (`options`) or filter (`allowValues`, `excludeValues`)
  choice options dynamically based on other field values.
- `validateWhen` / `rules`: cross-field validation rules with custom `message`,
  supporting both `when` (invariant that must hold) and `invalidWhen` (error
  trigger). Hidden subtrees are skipped during validation.

```json
{
  "type": "NumberInput",
  "key": "total",
  "props": {
    "name": "total",
    "label": "Total",
    "readOnly": true,
    "computed": {
      "op": "round",
      "decimals": 2,
      "value": { "op": "mul", "args": [{ "fieldRef": "quantity" }, { "fieldRef": "unitPrice" }] }
    }
  },
  "children": []
}
```

## Multi-step forms (`FormWizard` & `FormStep`)

`FormWizard` and `FormStep` are container nodes in `CONTAINER_NODE_TYPES` for
multi-step flows rendered inside the same `DocumentRenderer` form state:

- **`FormWizard` props:** `title`, `subtitle`, `progressVariant` (`"numbered"` | `"bar"` | `"dots"` | `"tabs"` | `"numbered-with-bar"`), `allowStepJump`, `submitLabel`, `continueLabel`, `backLabel`, `showReview`, `reviewTitle`, `reviewDescription`.
- **`FormStep` props:** `id`, `title`, `description`, `optional`. Its `children` accept `Row`, `Section`, and any field, auth, or challenge node.
- **Validation & payload:** advancing validates only the visible widget nodes in the current `FormStep` before moving forward. All steps write into the single `DocumentRenderer` `values` map and submit one unified payload.

```json
{
  "type": "FormWizard",
  "key": "join-team",
  "props": {
    "title": "Join Our Team",
    "subtitle": "We're excited to learn more about you",
    "progressVariant": "numbered-with-bar",
    "continueLabel": "Continue",
    "submitLabel": "Submit Application"
  },
  "children": [
    {
      "type": "FormStep",
      "key": "step-basic",
      "props": { "id": "basic", "title": "Basic Information" },
      "children": [
        {
          "type": "Row",
          "key": "name-row",
          "props": { "gap": "normal" },
          "children": [
            { "type": "Input", "key": "first_name", "props": { "name": "first_name", "label": "First Name", "required": true, "width": "medium" }, "children": [] },
            { "type": "Input", "key": "last_name", "props": { "name": "last_name", "label": "Last Name", "required": true, "width": "medium" }, "children": [] }
          ]
        }
      ]
    }
  ]
}
```

## Related code outside this repository

- **Flow spec and runtime:** the `@fbp/*` packages in `constructive-io/fbp`.
  UI document actions call flows; `flow-to-blocks` uses the same evaluator.
- **Versioned storage:** `constructive-db` stores JSON trees in its
  content-addressed object store (`pgpm-modules/object-store`,
  `pgpm-modules/object-tree`; see `docs/architecture/object-store-and-transactor.md`
  and the `merkle-versioned-head` skill there). Flow graphs and site pages are
  already stored this way, with commits and a published pointer.
- **Form builder:** the drag-and-drop form builder currently lives in
  `constructive-io/dashboard` (`apps/admin/src/components/form-builder`,
  `apps/admin/src/lib/form-builder`). It edits a `UISchema` document and saves
  it in the table's `smart_tags` under `formBuilderConfig`. `blocks-schema` was
  extracted from it.

## Status

- Shipped: the spec and renderer packages above, and versioned page storage in
  `constructive-db`.
- Not done: moving table forms from `smart_tags` into versioned documents, and
  a form builder in this repository. That half of `constructive-planning#1822`
  was closed without follow-through.

When you design anything that stores or renders a form, a record layout, or a
generated screen, start from this format instead of inventing a new one.
