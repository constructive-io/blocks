# @constructive-forms/markdown

Opt-in WYSIWYG markdown editor form pack for Constructive Blocks.

## Usage

Standalone component with `compact` and `full` variants:

```tsx
import { MarkdownEditor } from '@constructive-forms/markdown';

<MarkdownEditor
  variant="compact"
  value={label}
  onChange={setLabel}
  placeholder="Event date"
/>

<MarkdownEditor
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
import { markdownFormRegistry } from '@constructive-forms/markdown';

const registry = composeRegistry(defaultBlockRegistry, markdownFormRegistry);

<DocumentRenderer document={doc} registry={registry} onChange={setValues} />
```
