import type { Metadata } from 'next';

import { LogicFieldsShowcase } from '@/components/documents-showcase/logic-fields-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Logic & scheduling fields',
	description: 'Interactive showcase of Constructive logic, scheduling, and structured field components.',
	alternates: { canonical: withBase('/blocks/documents/logic-fields') },
	robots: { follow: false, index: false },
};

export default function LogicFieldsShowcasePage() {
	return <LogicFieldsShowcase />;
}
