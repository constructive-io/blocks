# @constructive-io/forms-3d

An opt-in field and file preview pack for Constructive Blocks. Core UI packages do not depend on it.

```sh
pnpm add @constructive-io/forms-3d
```

In a Tailwind CSS v4 host, add the pack's `dist` directory to your stylesheet's `@source` paths (relative to the stylesheet). The pack uses the Constructive light and dark semantic tokens from `@constructive-io/ui`.

## Scene asset field

Register the field with the document renderer and use `3d:SceneAssetField` as a node type:

```tsx
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { createThreeDFormFieldRegistry } from '@constructive-io/forms-3d';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';

const fieldRegistry = createThreeDFormFieldRegistry({ resolveUrl: resolveStorageUrl });
const registry = composeRegistry(defaultBlockRegistry, fieldRegistry.toBlockRegistry());

<DocumentRenderer document={document} fieldRegistry={fieldRegistry} registry={registry} />;
```

The field starts at `null`. It stores a Storage API file reference or JSON containing a file reference, optional camera pose, and optional bounding box. The Form Builder can show it for compatible JSON or file columns; generating a column creates a `jsonb` column with a scene asset subtype.

Use `sceneAssetFieldDefinition` with the schema registry when you only need validation and column mapping, or add `threeDFormFieldPlugin` to a React form field registry alongside other plugins.

## MIME previews

```tsx
import { MimeRenderer } from '@constructive-io/blocks-ui';
import { createThreeDMimeRegistry } from '@constructive-io/forms-3d';

const registry = createThreeDMimeRegistry();

<MimeRenderer registry={registry} slot="full" mimeType="model/obj" content={objSource} />;
<MimeRenderer registry={registry} slot="card" file={file} resolveUrl={resolveStorageUrl} />;
```

Inline content is also accepted as an `ArrayBuffer` or `Uint8Array`. For private Storage assets, pass a host `resolveUrl` returning a signed URL or a `fetchContent` callback. The renderer never requests file contents in a cell. Card and full previews load on demand and render static geometry in a Canvas 2D view with orbit, zoom, and monochrome shading. Without canvas support, they show geometry counts and bounds.

GLB, glTF 2.0, OBJ, and ASCII/binary STL are supported. glTF geometry must use uncompressed standard position/index accessors; embedded buffers and same-origin buffers relative to a supplied URL are supported. The preview does not render textures, materials, or animation. Large files are bounded and large meshes are sampled for display.
