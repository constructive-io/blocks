# Playwright testing protocol

Use locators that describe what the user can see or do. Read the
[repository protocol](https://github.com/constructive-io/blocks/blob/main/docs/PLAYWRIGHT_TESTING_PROTOCOL.md)
for the canonical rules.

## Choose and scope locators

1. Use `getByRole` or `getByLabel` when the accessible name is unambiguous.
2. Use `getByTestId` for a repeated control or a workspace without a unique
   accessible name. Playwright already uses `data-testid` by default.
3. Scope queries to the identified container and prefer semantic locators again
   inside it. If neither a semantic locator nor a test ID fits a sub-part,
   use only a scoped structural lookup. For repeated rows or columns, use a
   stable semantic key, such as `data-col-key` in Sheets, not a positional
   index or translated text.

Name test IDs in owner-scoped kebab case: `<feature>-<element>[-<part>]`, for
example `billing-plan-select-trigger`. Never style by test ID. `data-slot`
is a structural and styling hook, not global identity; Base UI state
attributes such as `data-open` and `data-checked`, and Sheets `data-part-id`,
are not general E2E selectors. Assert observable state with ARIA and Playwright
matchers such as `toBeVisible`, `toBeChecked`, and `toBeDisabled`.

Never use `data-page-context-*` or the `data-page-context` marker as
Playwright selectors. They belong to the independent
[Page Context Protocol](page-context-protocol.md), not to the test contract.

## Forward IDs to the right element

- For Base UI and shadcn portals (Dialog, Select, Popover), put popup props on
  the popup, not the portal or positioning wrapper. Find it from `page`, then
  scope inside it; it is not a DOM descendant of the trigger. Give the trigger
  and popup distinct IDs if both need one.
- With `asChild` or `Slot`, set the ID on either the wrapper or child, not both;
  the child wins prop conflicts. Forward input IDs to the interactive input,
  not a decorative wrapper, so `getByTestId(...).fill()` works.
- For a composite workspace, accept an optional `'data-testid'?: string`
  prop and forward it to the identifiable DOM root. Keep defaults:
  `SheetsWorkspace` uses `sheets-block` and `SheetsTablePicker` uses
  `sheets-table-picker`. Give repeated workspace instances distinct root IDs.
- Change canonical component source (`packages/ui` for shared primitives),
  not generated registry output. Keep the contract the same for registry and
  npm distributions.

## Follow the repository test patterns

```ts
const workspace = page.getByTestId('project-sheets');
await workspace.getByTestId('sheets-table-picker').click();

const popup = page.getByRole('dialog');
await popup.getByRole('option', { name: 'Projects', exact: true }).click();
```

In `apps/blocks/e2e/docs.interaction.spec.ts`, `primitiveOverview(page)`
finds the overview region by its heading. The billing helpers scope to a
named region (`billingPreview`), find the iframe by title
(`billingPreviewIframe`), and call `.contentFrame()` on that locator
(`billingPreviewFrame`). Follow the same pattern for a named embedded preview
instead of starting from a raw iframe selector. `openFromKeyboard(trigger)`
focuses a locator and presses Enter to exercise keyboard interaction.

From the Blocks repository, run `pnpm lint:e2e` and
`pnpm --filter blocks test:e2e`. The warn-by-default
`constructive-playwright/no-brittle-selectors` rule covers
`apps/blocks/e2e` and `apps/blocks/e2e-live` and flags brittle raw CSS, XPath,
and `data-slot` selectors. Prefer the locator order above when the rule warns.
Run `pnpm test:eslint-rules` if changing the selector rule itself.
