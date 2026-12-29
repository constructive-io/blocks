import type { Metadata } from 'next';

import { DecorativeMediaShowcase } from '@/components/documents-showcase/decorative-media-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Decorative blocks, Matrix, Draw & Media fields',
	description:
		'Interactive showcase of decorative form blocks, MatrixField, DrawField, VideoUploadField, AudioUploadField, and external link uploads.',
	alternates: { canonical: withBase('/blocks/documents/decorative-media') },
	robots: { follow: false, index: false },
};

export default function DecorativeMediaShowcasePage() {
	return <DecorativeMediaShowcase />;
}
