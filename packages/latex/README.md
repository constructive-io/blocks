# @constructive-forms/latex

An opt-in LaTeX form field and MIME renderer for Constructive Blocks. The core UI
packages do not load any LaTeX dependencies. This pack requires React 19, which
is used by its upstream renderer.

```sh
pnpm add @constructive-forms/latex
```

## Form field

Create a registry with `createLatexFormFieldRegistry()` or register
`latexFormFieldPlugin` alongside your other field plugins. Pass the field
registry to `DocumentRenderer` for defaults and validation, and compose its
blocks with your host registry:

```tsx
const fieldRegistry = createLatexFormFieldRegistry();
const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());

<DocumentRenderer document={document} registry={registry} fieldRegistry={fieldRegistry} />
```

Use a node of type `latex:FormulaField`. The value defaults to an empty string.
Edits store source text by default or `{ source, displayMode?, macros? }` if
`props.storage` is `'object'` or the value is already structured. With
`displayMode` set, pass a math expression without delimiters; otherwise pass
raw LaTeX. Use `getFormBuilderPalette(fieldRegistry)` to include the field in
the Form Builder's palette.

## Files

```tsx
import { MimeRenderer } from '@constructive-io/blocks-ui';
import { createLatexMimeRegistry } from '@constructive-forms/latex/mime';

const registry = createLatexMimeRegistry();

<MimeRenderer registry={registry} filename="formula.tex" content="$x^2$" slot="card" />
```

Use `mergeMimeRegistries(defaultMimeRendererRegistry, registry)` to keep the
built-in file viewers. For Storage API files, supply `resolveUrl` to return a
readable URL or `fetchContent` to load file data in the host. The `cell` slot
does not fetch; the `card` and `full` viewers load on demand. The full viewer
allows editing when `onChange` is provided and `readOnly` is not set.

Tailwind hosts should add `@source` for the package's `dist` directory to
generate the pack's utility styles. The upstream renderer uses MathJax in the
browser and may load it from a CDN if the host has not already loaded it.
