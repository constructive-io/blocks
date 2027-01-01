# Sheets (`@constructive-io/sheets`)

`@constructive-io/sheets` is a portable, metadata-driven CRUD grid for
PostGraphile `_meta` (or custom) backends. It can be consumed as an npm package
or installed as editable source via `@constructive/sheets`.

## Package subpaths

| Entrypoint | Use for |
| --- | --- |
| `@constructive-io/sheets` | Standard integration: `SheetsProvider`, `Sheets`, `SheetsWorkspace`, hooks, view state, import/export, `SheetsBackendAdapter`, `defineCellType`, CardStack record drawers |
| `@constructive-io/sheets/styles.css` | Required stylesheet when consuming the npm package |
| `@constructive-io/sheets/containers` | Container-only surface (`SheetsProvider`, `Sheets`, `SheetsWorkspace`, `RecordPanel`, `CardStackRecordDrawer`, `ImportRecordsControl`, `ExportViewControl`, `createPostGraphileAdapter`) |
| `@constructive-io/sheets/presentational` | Pure presentational pieces (`GridViewport`, `HeaderCell`, `SheetsControls`, `SheetsStatusBar`, `SheetsPagination`, `FilterBuilder`, `SortControl`, `SearchBox`, `ViewSwitcher`, `SheetsTablePicker`, `StatusPill`) |
| `@constructive-io/sheets/advanced` | Power-user editor & cell primitives (`DOM_EDITOR_REGISTRY`, `resolveNativeEditor`, `wrapNativeEditor`, `OVERLAY_*`, `EditorFocusTrap`, `OverlayViewportGuard`, `createSheetsCell`) |
| `@constructive-io/sheets/auth` | Auth client types and helpers (`SheetsAuthClient`) |
| `@constructive-io/sheets/testing` | Test harnesses and fixtures |

## Core components and provider

- **`SheetsProvider`** (and `useSheetsContext`): configures the endpoint/transport,
  auth (`SheetsAuthEmbedded` or `SheetsAuthStandalone`), `scopeKey`, optional
  `adapter` (`SheetsBackendAdapter`), saved-view storage (`createKeyValueViewStorage`,
  `createMemoryViewStorage`), upload/storage transport (`createSheetsStorageTransport`),
  and custom cell-type `plugins`.
- **`Sheets`** (plus headless `useSheets` and `SheetsReadOnlyProvider`): renders
  a single table grid with inline cell editing, draft rows, keyboard commands
  (`commands`, `keymap`, `interceptors`, `onCommand`, `kbd`), selection/fill
  (`RangeSet`, `fillDownWrites`, `fillRightWrites`), filtering, sorting, search,
  and serializable saved view state (`validateSheetsViewState`,
  `createSheetsViewState`, `buildViewQuery`).
- **`SheetsWorkspace`**: full multi-table workspace shell combining table
  switching (`SheetsTableSelector` / `SheetsTablePicker`, `visibleTables`,
  `pickDefaultTable`), `Sheets`, toolbar controls, and safe CSV export
  (`SAFE_SHEETS_CSV_EXPORT`).

## CardStack drawers and record panels

Sheets integrates with `CardStack` for drill-down editing without leaving the grid:

- **`RecordPanel`** (`useGridRecordPanel`, `useRecordPanelState`,
  `RecordDisplayOptionsProvider`): full record create/edit panel with relation
  sections (`RelationSection`, `SheetsOpenRecordContext`, `SheetsOpenTableContext`).
- **`CardStackRecordDrawer`** / `renderCardStackRecordDrawer`: mounts
  `RecordPanel` inside a `CardStack` drawer card.
- **Specialized stack cards**:
  - `SheetsFilePickerStackCard` (`openFilePickerCard`, `useOpenFilePickerCard`,
    `openExternalLinkCard`, `useOpenExternalLinkCard`) for Storage file picking
    and external links (`CONSTRUCTIVE_STORAGE_OBJECT_MIME`).
  - `SheetsMapStackCard` (`openGeometryMapCard`) for PostGIS geometry editing.

## Import and export

- **`ImportRecordsControl`**: toolbar control for importing CSV/TSV rows as new
  records with column mapping, validated preview, progress, cancel, and error
  reporting (supports `DuplicateMode` / `MatchKeySpec` via `SheetsBackendAdapter`
  bulk create / bulk upsert).
- **`ExportViewControl`**: exports all rows of the active filtered/sorted view
  as CSV.

## Backend adapter (`SheetsBackendAdapter`)

Sheets talks to any backend through one injectable seam (`SheetsConfig.adapter`):

- Built-in PostGraphile `_meta` adapter: `createPostGraphileAdapter` (reads
  `TableModel` from `@constructive-io/data` and builds list, cursor/infinite,
  create, update, delete, bulk create, and bulk upsert operations).
- Custom backend: implement `SheetsBackendAdapter` (using `AdapterTableContext`,
  `AdapterListQuery`, `AdapterListResult`, `AdapterBulkCreateOptions`,
  `AdapterBulkUpsertOptions`) and pass it to `<SheetsProvider config={{ adapter }}>`.

## Custom cell types (`defineCellType`)

Extend or override any built-in cell type per grid instance via
`<SheetsProvider config={{ plugins }}>` or `<Sheets cellTypes>`:

```tsx
import { defineCellType } from '@constructive-io/sheets';

export const currencyCodeCell = defineCellType<string>({
  typeKey: 'currency_code',
  defaultWidth: 110,
  supportsInlineEdit: true,
  match: ({ fieldName, gqlType }) => gqlType === 'String' && fieldName === 'currency_code',
  format: (value) => (value ? value.toUpperCase() : ''),
});
```

- A definition whose `typeKey` matches a built-in (e.g. `'relation'`) overrides
  that built-in; omitting `toSheetsCell`, `cell`, or `editorComponent` keeps the
  built-in fallback for that concern.
- `match` receives schema-only metadata (`CellTypeMatchInput`: `gqlType`,
  `isArray`, `pgType`, `subtype`, `fieldName`, `kind`, `semantic`, `column`) —
  never runtime values.
