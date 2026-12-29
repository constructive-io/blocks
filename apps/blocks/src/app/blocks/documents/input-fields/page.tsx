import type { Metadata } from 'next';

import { InputFieldsShowcase } from '@/components/documents-showcase/input-fields-showcase';
import { withBase } from '@/lib/site';

export const metadata: Metadata = {
	title: 'Token, swap, inline submit & input appearances',
	description:
		'Interactive showcase of TokenAmountField, SwapPairField, InlineSubmitField, SliderInputField, and input appearance variants.',
	alternates: { canonical: withBase('/blocks/documents/input-fields') },
	robots: { follow: false, index: false },
};

export default function InputFieldsShowcasePage() {
	return <InputFieldsShowcase />;
}
