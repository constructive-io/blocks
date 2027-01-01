# Form packs, plugins, icons, and live theming

Heavy or domain-specific form editors ship as standalone opt-in
`@constructive-forms/*` packages rather than bloating `@constructive-io/blocks-ui`.
Compose them into `blocks-renderer` via the typed plugin registry.

## Standalone `@constructive-forms/*` packs

| Package | Purpose | Key exports |
| --- | --- | --- |
| `@constructive-forms/builder` | Form-first visual Form Builder studio (`blocks-to-meta` + `meta-to-blocks`), SDK site-page save/publish/share | `FormBuilderStudio`, `createSitePageFormAdapter`, `getStudioCatalog`, `TABLE_FIELD_ITEMS`, `LAYOUT_ITEMS`, `DECORATIVE_ITEMS`, `createEmptyFormDocument`, `validateBuilderDocument` |
| `@constructive-forms/markdown` | WYSIWYG Markdown editor & Storage-backed adaptive image rendering | `MarkdownEditor`, `StorageMarkdownRenderer`, `AdaptiveMarkdownImage`, `MarkdownEditorBlock`, `StorageMarkdownBlock`, `createMarkdownFormRegistry`, `markdownFormRegistry`, `StorageImageContext`, `StorageImageExtension` |
| `@constructive-forms/postgis` | PostGIS geometry picker field and GeoJSON MIME renderer | `POSTGIS_GEOMETRY_PICKER_TYPE`, `postgisGeometryPickerField`, `GeometryPickerBlock`, `postgisFormFieldPlugin`, `createPostgisFormFieldRegistry`, `postgisFormFieldRegistry`, `geoJsonMimeRenderer`, `postgisMimeRendererRegistry` |
| `@constructive-forms/3d` | 3D scene asset form field (`gltf`, `glb`, `obj`, `stl`) and MIME preview | `SCENE_ASSET_FIELD_TYPE`, `sceneAssetField`, `threeDFormFieldPlugin`, `createThreeDFormFieldRegistry`, `threeDMimeRenderer`, `createThreeDMimeRegistry`, `THREE_D_MIME_TYPES` |
| `@constructive-forms/latex` | LaTeX formula field and MIME renderer (`latex2js`) | `LatexFormulaField`, `latexFormulaField`, `latexFormFieldPlugin`, `createLatexFormFieldRegistry`, `latexMimeRenderer`, `createLatexMimeRegistry` |
| `@constructive-forms/country-flags` | ISO 3166-1 alpha-2 3:2 SVG flags, country metadata, E.164 dial codes, subdivisions | Root (`getCountry`, `readFlagSvg`, `resolveFlagPath`) + subpaths `./catalog`, `./browser`, `./subdivisions`, `./flags/*` |

## Registering form field plugins

Define custom or pack fields with `defineReactFormField` and compose them with
`defaultBlockRegistry` via `blocks-renderer`:

```tsx
import {
  DocumentRenderer,
  composeRegistry,
  createReactFormFieldRegistry,
} from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { createMarkdownFormRegistry } from '@constructive-forms/markdown';
import { postgisFormFieldPlugin } from '@constructive-forms/postgis';
import { threeDFormFieldPlugin } from '@constructive-forms/3d';
import { latexFormFieldPlugin } from '@constructive-forms/latex';

const pluginRegistry = createReactFormFieldRegistry([
  postgisFormFieldPlugin,
  threeDFormFieldPlugin,
  latexFormFieldPlugin,
]);

const registry = composeRegistry(
  defaultBlockRegistry,
  createMarkdownFormRegistry(),
  pluginRegistry.toBlockRegistry(),
);

export function CustomForm({ doc }: { doc: UIDocument }) {
  return <DocumentRenderer document={doc} registry={registry} />;
}
```

Use `mergeReactFormFieldRegistries(...registries)` to combine multiple
`ReactFormFieldRegistry` instances before calling `.toBlockRegistry()`.

## Brand & integration icons (`@constructive-io/integration-icons`)

Provides typed color and mono SVGs for third-party integrations:

- Root (`@constructive-io/integration-icons`): `getIcon`, `readIconSvg`,
  `resolveIconPath`, `getIconsRoot`, plus catalog helpers.
- Subpaths: `./catalog` (metadata only), `./browser` (browser-safe loaders),
  `./icons/*` (static SVG assets).

## Live form theming (`ColorThemePickerField`)

`ColorThemePickerField` (subpath `@constructive-io/ui/color-theme-picker`,
`UIDocument` node `ColorThemePickerField` / `ColorThemePickerFieldBlock` in
`@constructive-io/blocks-ui`) edits a semantic `FormTheme` object without raw
CSS injection:

- Semantic tokens: `preset`, `mode` (`FORM_THEME_MODES`), `surface`
  (`FORM_THEME_SURFACES`), `inputStyle` (`FORM_THEME_INPUT_STYLES`), `primary`,
  `accent`, `neutral` (`FORM_THEME_NEUTRALS`), `radius` (`FORM_THEME_RADII`),
  `fontFamily` (`FORM_THEME_FONT_FAMILIES`), `fontScale`
  (`FORM_THEME_FONT_SCALES`), `headingWeight` (`FORM_THEME_HEADING_WEIGHTS`),
  `headerLayout` (`FORM_THEME_HEADER_LAYOUTS`), `headerCoverTone`
  (`FORM_THEME_HEADER_COVER_TONES`), plus optional `headerTitle`,
  `headerSubtitle`, and `headerLogoUrl`.
- Ships with `DEFAULT_FORM_THEME_PRESETS` and filters unknown/raw CSS keys at
  the widget boundary.
