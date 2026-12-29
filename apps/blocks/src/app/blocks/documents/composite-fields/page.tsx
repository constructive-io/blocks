import type { Metadata } from 'next';

import { CompositeFieldsShowcase } from '@/components/documents-showcase/composite-fields-showcase';
import { withBase } from '@/lib/site';

export default function CompositeFieldsPreviewPage() {
	return (
		<main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
			<CompositeFieldsShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Composite fields and groups — JSON documents',
	description: 'Fields bound to several columns, Terms of Service, nested and repeating groups, and a theme picker.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
