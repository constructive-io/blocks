'use client';

import { LaTeX } from 'latex2react';

export default function RenderedLatex({ content }: { content: string }) {
	return <LaTeX content={content} />;
}
