# Playwright testing protocol

Use locators that describe what the user can see or do. Add a test ID when a
semantic locator cannot uniquely identify the right feature or control.

## Attribute responsibilities

| Attribute | Contract |
| --- | --- |
| `data-testid` | Stable test identity. Use owner-scoped kebab case: `<feature>-<element>[-<part>]`, such as `billing-plan-select-trigger`. Never style by test ID. |
| `data-slot` | Structural and styling hook. Do not use it for global identity. Use it for scoped sub-part lookup only when there is no suitable semantic locator or test ID. |
| Base UI state attributes (`data-open`, `data-checked`, etc.) and Sheets `data-part-id` | Internal state or part hooks, not general E2E selectors. Assert observable state with ARIA or matchers such as `toBeVisible`, `toBeChecked`, and `toBeDisabled`. |
| `data-page-context-*` | Page Context Protocol metadata for agents. Keep it independent of test selectors. |

## Locator order

1. Start with `getByRole` or `getByLabel` when the accessible name is unambiguous.
2. Use `getByTestId` to identify a repeated control or a workspace that has no
   unique accessible name. Playwright already uses `data-testid` by default.
3. Scope queries to the identified container. Prefer semantic locators again
   inside it before reaching for a structural selector.

```ts
const workspace = page.getByTestId('project-sheets');
await workspace.getByTestId('sheets-table-picker').click();

const popup = page.getByRole('dialog');
await popup.getByRole('option', { name: 'Projects', exact: true }).click();
```

## Base UI and shadcn components

- **Portals:** With components such as Dialog, Select, and Popover, popup props
  belong on the popup, not the portal or positioning wrapper. Find the popup
  from `page` and scope inside it; it is not a DOM descendant of the trigger.
  Give trigger and popup distinct IDs if both need one.
- **`asChild` / `Slot`:** The child wins prop conflicts. Put the test ID on
  either the wrapper or the child, not both.
- **Wrapped inputs:** Forward `data-testid` with the input props to the
  interactive element, not a decorative wrapper, so `getByTestId(...).fill()`
  works directly.
- **Composite workspaces:** Accept an optional `'data-testid'?: string` prop
  on the public component and forward it to the identifiable DOM root. Keep
  existing defaults. Hosts rendering multiple instances should give each root
  a distinct ID and scope queries to it.
- **Repeated rows and columns:** Scope to the container test ID, then select by
  a stable semantic key, such as `data-col-key` for a Sheets column. Do not use
  positional indexes or translated text to identify an item.
- **Registry and npm parity:** Add or change attributes in the canonical
  component source (`packages/ui` for shared primitives), not generated registry
  output. Keep the test contract the same for `@constructive` registry installs
  and the corresponding `@constructive-io` npm packages.

## Selector lint

Run `pnpm lint:e2e` from the repository root. The Playwright selector rule warns
by default about brittle raw CSS, XPath, and `data-slot` selectors. Prefer
`getByRole`, `getByLabel`, or `getByTestId` when the rule flags a selector. Keep
any necessary structural lookup scoped to a known container.
