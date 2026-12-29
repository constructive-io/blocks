import type { Metadata } from 'next';

import { RulesDynamicsShowcase } from '@/components/documents-showcase/rules-dynamics-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Cross-field rules & dynamics',
	description:
		'Interactive showcase of declarative visibleWhen, disabledWhen, dependsOn resets, optionsWhen filtering, computed values, and cross-field validation.',
	alternates: { canonical: withBase('/blocks/documents/rules-dynamics') },
	robots: { follow: false, index: false },
};

export default function RulesDynamicsShowcasePage() {
	return <RulesDynamicsShowcase />;
}
