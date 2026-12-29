import type { Metadata } from 'next';

import { TranslationFieldsShowcase } from '@/components/documents-showcase/translation-fields-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Translation fields',
	description: 'Interactive showcase of multi-language form fields and the form-level language switcher.',
	alternates: { canonical: withBase('/blocks/documents/translation-fields') },
	robots: { follow: false, index: false },
};

export default function TranslationFieldsShowcasePage() {
	return <TranslationFieldsShowcase />;
}
