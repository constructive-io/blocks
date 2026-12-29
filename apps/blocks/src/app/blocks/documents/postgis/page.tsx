import type { Metadata } from 'next';

import { PostgisShowcase } from '@/components/documents-showcase/postgis-showcase';
import { withBase } from '@/lib/site';

export default function PostgisPreviewPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <PostgisShowcase />
    </main>
  );
}

export const metadata: Metadata = {
  title: 'PostGIS and GeoJSON — JSON documents',
  description: 'Edit spatial columns with the opt-in PostGIS form field and preview GeoJSON files.',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
