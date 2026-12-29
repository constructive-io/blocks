import type { Metadata } from 'next';

import { FormWizardShowcase } from '@/components/documents-showcase/form-wizard-showcase';
import { withBase } from '@/lib/site';

export default function FormWizardPreviewPage() {
	return (
		<main>
			<FormWizardShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Form wizard — JSON documents',
	description: 'Multi-step wizard forms rendered from blocks-schema FormWizard and FormStep nodes.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
