import type { Metadata } from 'next';

import { ThemePickerShowcase } from '@/components/documents-showcase/theme-picker-showcase';
import { withBase } from '@/lib/site';

export default function ThemePickerPreviewPage() {
	return (
		<main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
			<ThemePickerShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Live theme picker — JSON documents',
	description: 'Style presets, typography, header controls, and a live interactive form preview on semantic tokens.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
