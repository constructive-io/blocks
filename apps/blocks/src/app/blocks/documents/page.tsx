import type { Metadata } from 'next';

import { CodeBlock } from '@/components/docs/code-block';
import { DocSection } from '@/components/docs/doc-section';
import { ApplicationBlockShowcasePreview } from '@/components/application-block-showcase/application-block-showcase-preview';
import { ApplicationDocPagination } from '@/components/docs/application-doc-pagination';
import { OG_IMAGE, withBase } from '@/lib/site';

const TITLE = 'JSON documents';
const DESCRIPTION =
  'Render a declarative JSON UI document with the default widget registry: JSON Schema, database metadata, or an agent tool produces the document, and no page hand-writes the form.';

const INSTALL = `pnpm add blocks-schema blocks-renderer json-schema-to-blocks @constructive-io/blocks-ui`;

const USAGE = `'use client';

import { DocumentRenderer } from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { schemaToDocument } from 'json-schema-to-blocks';

const document = schemaToDocument({
  type: 'object',
  required: ['title'],
  properties: {
    title: { type: 'string', maxLength: 120 },
    status: { type: 'string', enum: ['draft', 'review', 'published'] },
    featured: { type: 'boolean' }
  }
});

export function PostForm() {
  return (
    <DocumentRenderer
      document={document}
      registry={defaultBlockRegistry}
      onSubmit={(values) => save(values)}
    />
  );
}`;

const OVERRIDE = `import { composeRegistry } from 'blocks-renderer';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';

// Layer over the default registry one node type at a time.
const registry = composeRegistry(defaultBlockRegistry, {
  Select: MyCombobox,
  DataTable: MyDataTable
});`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: withBase('/blocks/documents') },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: withBase('/blocks/documents'),
    images: [OG_IMAGE],
  },
};

const WHEN_TO_USE = [
  'Use JSON documents when the form comes from data rather than code: a JSON Schema, database metadata, or an agent tool call.',
  'Use them where the same form must render in more than one place, such as an admin screen, a human-in-the-loop task, and an agent-generated page.',
  'Hand-write the form instead when it is one-off, heavily custom, or needs interactions the widget registry does not cover.',
];

const COMPOSITION = [
  '`blocks-schema` defines the document: an envelope and a tree of typed nodes with props, constraints, and actions.',
  '`json-schema-to-blocks` lowers a JSON Schema to that tree; `x-ui` annotations pick widgets, labels, and options without leaving the schema.',
  '`blocks-renderer` walks the tree, owns form state and validation, and asks a registry which component renders each node type.',
  '`@constructive-io/blocks-ui` is the default registry, built on `@constructive-io/ui`. Your application owns submission, persistence, and data-bound nodes.',
];

function GuidanceList({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex max-w-3xl flex-col gap-2 text-pretty text-sm leading-7 text-muted-foreground sm:text-[15px]">
      {items.map((item) => (
        <li className="relative pl-5 before:absolute before:left-0 before:text-foreground before:content-['•']" key={item}>
          {item.split(/(`[^`]+`)/).map((part, index) =>
            part.startsWith('`') ? (
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground" key={index}>
                {part.slice(1, -1)}
              </code>
            ) : (
              part
            ),
          )}
        </li>
      ))}
    </ul>
  );
}

export default function DocumentsPage() {
  return (
    <article aria-labelledby="documents-title" className="registry-page">
      <section aria-labelledby="documents-title" className="scroll-mt-20" id="overview">
        <header className="mb-6 max-w-2xl">
          <p className="registry-eyebrow">Application blocks</p>
          <h1 className="mt-2 text-balance text-[22px] font-semibold tracking-tight sm:text-[1.75rem]" id="documents-title">
            {TITLE}
          </h1>
          <p className="mt-2 text-pretty text-sm leading-7 text-muted-foreground sm:text-[15px]">{DESCRIPTION}</p>
        </header>

        <ApplicationBlockShowcasePreview
          block={{
            title: TITLE,
            previewHeight: 820,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/preview/')}
        />
      </section>

      <DocSection
        description="Build forms first and generate backing Postgres tables via blocks-to-meta, or import an existing _meta table via meta-to-blocks. Column-bound Table Fields stay separate from unbound Layout & Decorative blocks, with compatible input variant switching, live preview, and cross-field rules."
        id="form-builder"
        title="Form Builder studio"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Form Builder studio',
            previewHeight: 780,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/form-builder/')}
        />
      </DocSection>

      <DocSection
        description="Unified h-10 controls across text, numbers, dates, choices, relationships, content, and field states rendered from a single JSON document."
        id="form-fields"
        title="Form fields"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Form fields',
            previewHeight: 960,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/form-fields/')}
        />
      </DocSection>

      <DocSection
        description="Multi-step wizard forms built from FormWizard and FormStep container nodes with per-step validation, horizontal Row snapping, and switchable progress indicators."
        id="form-wizard"
        title="Form wizard"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Form wizard',
            previewHeight: 720,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/form-wizard/')}
        />
      </DocSection>

      <DocSection
        description="ContactVerification (phone or email plus a code), AuthGate (password, passkey, or phone sign-up), StepUpGate (authenticator, text, or recovery code), and BotChallenge. Each node only collects a proof: validateVerificationGates from blocks-schema rejects a document whose challenge has no matching gate on the server."
        id="auth-verification"
        title="Auth & verification"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Auth & verification',
            previewHeight: 980,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/auth-verification/')}
        />
      </DocSection>

      <DocSection
        description="An interactive picker, a compact swatch input, a swatch row, and a palette token select that stays readable in light and dark themes."
        id="color-fields"
        title="Color fields"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Color fields',
            previewHeight: 1180,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/color-fields/')}
        />
      </DocSection>

      <DocSection
        description="Declarative JSON AST rules for visibleWhen, disabledWhen, readOnlyWhen, requiredWhen, dependsOn resets, dynamic option filtering, live computed totals, and cross-field validation."
        id="rules-dynamics"
        title="Cross-field rules & dynamics"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Cross-field rules & dynamics',
            previewHeight: 980,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/rules-dynamics/')}
        />
      </DocSection>

      <DocSection
        description="One component bound to several columns, Terms of Service acceptance, nested and repeating groups, dividers, and a theme picker."
        id="composite-fields"
        title="Composite fields and groups"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Composite fields and groups',
            previewHeight: 1400,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/composite-fields/')}
        />
      </DocSection>

      <DocSection
        description="Style presets (Classic, Borderless, Muted, Outline, Raised, Soft, Monochrome), colors, surfaces, typography, header controls, and a live form preview on canonical blocks-schema semantic tokens."
        id="theme-picker"
        title="Live theme picker"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Live theme picker',
            previewHeight: 920,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/theme-picker/')}
        />
      </DocSection>

      <DocSection
        description="Register a namespaced coordinate picker, switch compatible widgets in the Form Builder, and see why a missing plugin blocks submission."
        id="form-field-plugins"
        title="Form field plugin registry"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Form field plugin registry',
            previewHeight: 880,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/form-field-plugins/')}
        />
      </DocSection>

      <DocSection
        description="Preview text, JSON, responsive images, and custom MIME types in cell, card, and full slots. Unknown types keep a raw preview and download link."
        id="mime-renderer"
        title="Dynamic MIME-type renderer"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Dynamic MIME-type renderer',
            previewHeight: 860,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/mime-renderer/')}
        />
      </DocSection>

      <DocSection
        description="Edit and validate interactive LaTeX in a form, then preview a .tex file in cell, card, and full slots."
        id="latex"
        title="LaTeX pack"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'LaTeX pack',
            previewHeight: 1050,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/latex/')}
        />
      </DocSection>

      <DocSection
        description="Edit PostGIS geometry and geography columns or bound coordinates, and preview GeoJSON files in cell, card, and full slots."
        id="postgis"
        title="PostGIS and GeoJSON"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'PostGIS and GeoJSON',
            previewHeight: 960,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/postgis/')}
        />
      </DocSection>

      <DocSection
        description="An opt-in form field for Storage scene assets and a lightweight-to-interactive 3D preview for GLB, glTF, OBJ, and STL files."
        id="3d-pack"
        title="Constructive 3D pack"
      >
        <ApplicationBlockShowcasePreview
          block={{
            title: 'Constructive 3D pack',
            previewHeight: 900,
            previewDescription: '',
          }}
          previewPath={withBase('/blocks/documents/3d-pack/')}
        />
      </DocSection>

      <DocSection
        description="Four packages, each replaceable: the document format, a JSON Schema converter, the renderer, and the default widget registry."
        id="installation"
        title="Installation"
      >
        <CodeBlock label="terminal">{INSTALL}</CodeBlock>
      </DocSection>

      <DocSection id="when-to-use" title="When to use">
        <GuidanceList items={WHEN_TO_USE} />
      </DocSection>

      <DocSection
        description="A document is data: an envelope plus a node tree. Convert a schema once, then render it with the default registry and handle submission in the host."
        id="usage"
        title="Basic usage"
      >
        <CodeBlock label="post-form.tsx" language="tsx">
          {USAGE}
        </CodeBlock>
      </DocSection>

      <DocSection
        description="Each layer is a separate package with one job, so any of them can be swapped without touching the others."
        id="composition"
        title="Composition and ownership"
      >
        <GuidanceList items={COMPOSITION} />
      </DocSection>

      <DocSection
        description="The registry is a plain map from node type to component, so replace any subset without forking it. Data-bound nodes such as DataTable and AgentChat are deliberately unregistered: they need a query runtime, so the host supplies them."
        id="replacing-components"
        title="Replacing components"
      >
        <CodeBlock label="registry.ts" language="tsx">
          {OVERRIDE}
        </CodeBlock>
      </DocSection>

      <ApplicationDocPagination current="documents" />
    </article>
  );
}
