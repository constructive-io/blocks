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
| [`blocks-schema`](../packages/blocks-schema) | The Constructive document format: node types (`Page`, `Form`, `FormWizard`, `FormStep`, `Row`, `Grid`, `GridColumn`, `Section`, `FieldGroup`, `CollapsibleGroup`, `RepeaterGroup`, `Tabs`, and the field inputs), Zod parsers, JSON Schema export, compose and override helpers. No React. |
| [`blocks-renderer`](../packages/blocks-renderer) | React adapter: walks a document, resolves each node type in a registry, handles bindings and form state, and shows a visible fallback for unknown types. |
| [`blocks-ui`](../packages/blocks-ui) | The default registry: every document node type mapped to an `@constructive-io/ui` component. |
| [`meta-to-blocks`](../packages/meta-to-blocks) | Generates form, list, and detail documents from a `_meta` table, and infers `_meta` tables/columns from a form document (`blocksToMetaTable`, `blocksToMetaColumns`). |
| [`@constructive-forms/builder`](../packages/forms-builder) | Form-first visual Form Builder studio (`FormBuilderStudio`) plus the Constructive SDK site-page adapter (`createSitePageFormAdapter`) for saving, publishing, and sharing forms as versioned site `pages`. |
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
| Agreements & theming | `TermsOfServiceField`, `ColorThemePickerField` |
| Repeating fields | `RepeaterGroup` (also a container) |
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
demand from `@constructive-forms/country-flags`; a host can replace or hide them with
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

## One field, several columns (`fieldBindings`)

A field normally stores its value under one form key, its `name`. A component
whose value is an object can spread it over several keys instead.
`fieldBindings` maps each part of the value to a form key:

```json
{
  "type": "ColorPicker",
  "key": "brand-color",
  "props": {
    "label": "Brand color",
    "required": true,
    "fieldBindings": { "r": "color_r", "g": "color_g", "b": "color_b" }
  },
  "children": []
}
```

The renderer assembles `{ r, g, b }` from the three keys for the component. When
the component changes, it writes every bound key back in one update, and a part
missing from the new value is written as `null`.

- `fieldBindings` replaces `name`. Set one or the other.
- `required` applies to every bound part. List parts that may stay empty in `optionalParts`.
- `constraints` apply to each bound key, and errors are stored per key. The component shows the first one.
- `defaultValue` is the whole object; it is split the same way.
- Each part needs its own key, and the parts must be ones the component reads and writes.

| Node | Parts |
|---|---|
| `ColorPicker`, `ColorTokenField` | `r`, `g`, `b` (0-255) and optional `a` (0-1), stored as numbers instead of hex. A bound `ColorTokenField` shows the `input` variant in place of `tokens`, since a token name has no channels |
| `TermsOfServiceField` | `accepted`, `acceptedAt`, `version` |
| `ColorThemePickerField` | `preset`, `mode`, `surface`, `inputStyle`, `primary`, `accent`, `neutral`, `radius`, `fontFamily`, `fontScale`, `headingWeight`, `headerLayout`, `headerCoverTone`, `headerTitle`, `headerSubtitle`, `headerLogoUrl` |
| `FullNameField` | `prefix`, `firstName`, `middleName`, `lastName` |
| `DateRangePicker` | `start`, `end` |

Other widgets whose value is an object bind the same way, by its keys.

A custom widget gets this from `useNodeField(props)`, or from
`useBlockField(name, fieldBindings)`: it reads and sets one object and does not
need to know how that object is stored.

## Terms of Service (`TermsOfServiceField`)

Shows `content` in a scrollable box with an acceptance checkbox. Checking it
records the current time; unchecking it clears the time. Props: `title`,
`description`, `content`, `checkboxLabel`, `version`, and
`requireScrollToBottom`, which locks the checkbox until the text has been read
to the end. `required` is met only by an acceptance.

| Storage | Props | Stored value |
|---|---|---|
| One `timestamptz` column | `name` | ISO timestamp, or `null` |
| One `jsonb` column | `name`, `storage: "object"` | `{ accepted, acceptedAt, version }` |
| Several columns | `fieldBindings` | One part per column |

The time comes from the browser's clock. When the acceptance has legal weight,
have the server stamp its own.

## Groups, repeaters, and dividers

- **`FieldGroup`**: a surface around related fields, with `title`, `description`, `icon`, and `variant` (`"bordered"` | `"subtle"` | `"card"`). `collapsible` adds a toggle and `defaultOpen` sets its first state. Children can be fields, `Row`s, or more groups. Grouping never changes field names.
- **`CollapsibleGroup`**: a `FieldGroup` that is always collapsible. A closed group opens when a field inside it has an error.
- **`RepeaterGroup`**: stores an array of objects under its `name`. Its children describe one item, so their `name`s and `fieldBindings` are keys of that item, and bindings can read `{{ item.sku }}` and `{{ index }}`. Props: `itemLabel`, `addLabel`, `emptyLabel`, `minItems`, `maxItems`, plus the group's heading and `variant` props. An item error is stored under `items.0.sku`.
- **`Divider`**: a horizontal rule with `variant` (`"solid"` | `"dashed"` | `"dotted"`), `spacing` (`"sm"` | `"md"` | `"lg"`), and an optional `label` placed by `align` (`"center"` | `"start"`).

`icon` takes a name: `building`, `calendar`, `credit-card`, `document`, `link`,
`list`, `lock`, `mail`, `map-pin`, `package`, `palette`, `phone`, `settings`,
`shield`, `truck`, `user`, or `users`.

## Themes (`ColorThemePickerField`)

Live theme picker with seven style presets (`Classic`, `Borderless`, `Muted`,
`Outline`, `Raised`, `Soft`, `Monochrome`), color/surface/input/radius controls,
Typography, Header, and an interactive live form preview. The value is a set of
canonical `blocks-schema` semantic tokens, never raw CSS:

```json
{
  "preset": "raised",
  "mode": "system",
  "surface": "elevated",
  "inputStyle": "outline",
  "primary": "#4F46E5",
  "accent": "#06B6D4",
  "neutral": "zinc",
  "radius": "lg",
  "fontFamily": "sans",
  "fontScale": "md",
  "headingWeight": "semibold",
  "headerLayout": "banner",
  "headerCoverTone": "primary"
}
```

Optional header content tokens (`headerTitle`, `headerSubtitle`, `headerLogoUrl`)
stay omitted when empty and do not clear `preset`. Changing any visual token so
it no longer matches a preset sets `preset` to `null`. Pass `presets` to offer
your own, `customizable: false` for presets only, and `showPreview: false` to
hide the live form preview pane.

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

## Storing, publishing, and sharing forms as site pages

A hosted form is a versioned site page — no separate forms table or content kind:

- **Row shape (`pages`):** `(database_id, site_id, slug, content)` where `slug` is `/forms/<slug>` and `content` is `{ kind: "block_document", title, document }`.
- **Table link:** stored inside `document.meta` as `{ kind: "form", table, schema? }` (matching `meta-to-blocks`), so the form layout and its backing table version together in the site's merkle store.
- **Publish:** writing a `pages` row creates a merkle `commitId`; publishing sets `site.activeCommitId = commitId` via the generated Constructive SDK (`db.site.update`).
- **Share URL:** `<site-origin>/forms/<slug>`.
- **SDK wiring:** `FormBuilderStudio` stays pure and host-agnostic by default. Pass `pageAdapter={createSitePageFormAdapter({ client: db, databaseId, siteId, siteOrigin })}` from `@constructive-forms/builder` to wire Save, Publish, initial load, and Copy Link directly to the generated Constructive ORM client (`db.page`, `db.site`, `db.query.pagePublished`) with no handwritten GraphQL.

## Related code outside this repository

- **Flow spec and runtime:** the `@fbp/*` packages in `constructive-io/fbp`.
  UI document actions call flows; `flow-to-blocks` uses the same evaluator.
- **Versioned storage and runtime:** `constructive-db` stores JSON trees in its
  content-addressed object store (`pgpm-modules/object-store`,
  `pgpm-modules/object-tree`; see `docs/architecture/object-store-and-transactor.md`
  and the `merkle-versioned-head` skill there). Site `pages` (`content.kind = "block_document"`)
  and Mantra (`mantra:render_page` / `mantra:form`) serve published commits pointed to by
  `site.activeCommitId`.

## Status

- Shipped: the spec and renderer packages above, the form-first Form Builder
  studio (`@constructive-forms/builder` plus `blocksToMetaTable` in
  `meta-to-blocks`), SDK-backed site-page save/publish/share wiring
  (`createSitePageFormAdapter`), and versioned page storage in `constructive-db`.

When you design anything that stores or renders a form, a record layout, or a
generated screen, start from this format instead of inventing a new one.
