# @constructive-io/forms-postgis

Opt-in PostGIS form field and GeoJSON previews for Constructive Blocks.

```tsx
import { defaultBlockRegistry, defaultMimeRendererRegistry, mergeMimeRegistries, MimeRenderer } from '@constructive-io/blocks-ui';
import { postgisFormFieldRegistry, postgisMimeRendererRegistry } from '@constructive-io/forms-postgis';
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';

const registry = composeRegistry(defaultBlockRegistry, postgisFormFieldRegistry.toBlockRegistry());
const mimeRegistry = mergeMimeRegistries(defaultMimeRendererRegistry, postgisMimeRendererRegistry);

<DocumentRenderer document={document} registry={registry} fieldRegistry={postgisFormFieldRegistry} onSubmit={save} />;
<MimeRenderer registry={mimeRegistry} filename="route.geojson" content={geojsonText} slot="card" />;
```

Use `postgis:GeometryPicker` with `props.name` to edit one spatial column. Set `columnKind` to
`geometry` (the default) or `geography`, and optionally set a `geometryType` and `srid`
(defaults: `Geometry` and `4326`). The field reads geometry objects, `{ geojson, srid }` wrappers,
GeoJSON text, and WKT/EWKT. Edits write a GeoJSON geometry. The preview plots coordinates as
stored; it does not transform between coordinate reference systems.

Use `props.fieldBindings: { lat: 'latitude', lng: 'longitude' }` instead of `name`
to edit a latitude/longitude pair in two numeric columns. Pass `postgisFormFieldRegistry`
to Form Builder palette helpers to expose the field. To use the source from a
Tailwind v4 app, include the pack in Tailwind's source scan.

The MIME renderer recognizes `application/geo+json`, `application/vnd.geo+json`, and
`.geojson` files. For remote files, provide the host's `fetchContent` callback
to supply data to card and full previews. Only those two slots load the viewer.
