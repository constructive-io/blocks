# @constructive-io/forms-markdown

Opt-in TipTap WYSIWYG markdown editor form pack for Constructive Blocks.

## Usage

Standalone component with `compact` and `full` variants:

```tsx
import { TipTapMarkdownEditor } from '@constructive-io/forms-markdown';

<TipTapMarkdownEditor
  variant="compact"
  value={label}
  onChange={setLabel}
  placeholder="Event date"
/>

<TipTapMarkdownEditor
  variant="full"
  value={description}
  onChange={setDescription}
  placeholder="Add field instructions..."
/>
```

One-line `blocks-renderer` registry opt-in:

```tsx
import { composeRegistry, DocumentRenderer } from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { markdownFormRegistry } from '@constructive-io/forms-markdown';

const registry = composeRegistry(defaultBlockRegistry, markdownFormRegistry);

<DocumentRenderer document={doc} registry={registry} onChange={setValues} />
```
