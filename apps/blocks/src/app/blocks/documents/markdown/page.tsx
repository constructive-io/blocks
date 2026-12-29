import type { Metadata } from 'next';

import { MarkdownEditorShowcase } from '@/components/documents-showcase/markdown-editor-showcase';
import { withBase } from '@/lib/site';

export default function MarkdownEditorPreviewPage() {
	return (
		<main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
			<MarkdownEditorShowcase />
		</main>
	);
}

export const metadata: Metadata = {
	title: 'Markdown editors — JSON documents',
	description: 'Opt-in TipTap WYSIWYG markdown editors for schema-driven forms.',
	alternates: { canonical: withBase('/blocks/documents') },
	robots: { follow: false, index: false },
};
