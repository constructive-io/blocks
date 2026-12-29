import type { Metadata } from 'next';

import { ThreeDPackShowcase } from '@/components/documents-showcase/three-d-pack-showcase';
import { withBase } from '@/lib/site';

export default function ThreeDPackPreviewPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <ThreeDPackShowcase />
    </main>
  );
}

export const metadata: Metadata = {
  title: 'Constructive 3D pack — JSON documents',
  description: 'Store scene assets in a document form and preview GLB, glTF, OBJ, and STL files.',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
