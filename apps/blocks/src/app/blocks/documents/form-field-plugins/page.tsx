import type { Metadata } from 'next';

import { FormFieldPluginsShowcase } from '@/components/documents-showcase/form-field-plugins-showcase';
import { withBase } from '@/lib/site';

export default function FormFieldPluginsPreviewPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <FormFieldPluginsShowcase />
    </main>
  );
}

export const metadata: Metadata = {
  title: 'Form field plugin registry — JSON documents',
  description: 'A coordinate field plugin with single and multi-column bindings, validation, and a Form Builder palette.',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
