import type { Metadata } from 'next';

import { FormBuilderDemo } from '@/components/documents-showcase/form-builder-demo';
import { withBase } from '@/lib/site';

export default function DocumentsFormBuilderPage() {
  return (
    <div className="min-h-dvh bg-background p-3 sm:p-5">
      <h1 className="sr-only">Form Builder studio preview</h1>
      <FormBuilderDemo />
    </div>
  );
}

export const metadata: Metadata = {
  title: 'Form Builder studio',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
