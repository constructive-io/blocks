import type { Metadata } from 'next';

import { ColorFieldsShowcase } from '@/components/documents-showcase/color-fields-showcase';
import { withBase } from '@/lib/site';

export default function ColorFieldsPreviewPage() {
	return (
		<main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
			<ColorFieldsShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Color fields — JSON documents',
	description: 'Color pickers, swatch inputs, and palette tokens for schema-driven forms.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
