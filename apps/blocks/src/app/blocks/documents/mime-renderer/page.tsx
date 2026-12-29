import type { Metadata } from 'next';

import { MimeRendererShowcase } from '@/components/documents-showcase/mime-renderer-showcase';
import { withBase } from '@/lib/site';

export default function MimeRendererPreviewPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <MimeRendererShowcase />
    </main>
  );
}

export const metadata: Metadata = {
  title: 'Dynamic MIME-type renderer — JSON documents',
  description: 'Lightweight file cells, card and full viewers, and the FilePreview node.',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
