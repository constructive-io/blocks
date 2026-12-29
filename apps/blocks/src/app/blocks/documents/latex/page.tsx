import type { Metadata } from 'next';

import { LatexPackShowcase } from '@/components/documents-showcase/latex-pack-showcase';
import { withBase } from '@/lib/site';

export default function LatexPreviewPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <LatexPackShowcase />
    </main>
  );
}

export const metadata: Metadata = {
  title: 'LaTeX pack — JSON documents',
  description: 'Author interactive LaTeX formulas and preview .tex files in three slots.',
  alternates: { canonical: withBase('/blocks/documents') },
  robots: { follow: false, index: false },
};
