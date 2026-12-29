import type { Metadata } from 'next';

import { FormFieldsShowcase } from '@/components/documents-showcase/form-fields-showcase';
import { withBase } from '@/lib/site';

export default function FormFieldsPreviewPage() {
	return (
		<main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
			<FormFieldsShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Form fields — JSON documents',
	description: 'Unified controls for schema-driven forms and record editors.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
