'use client';

import { Component, lazy, Suspense, useDeferredValue, useMemo, type ReactNode } from 'react';

import { latexSyntaxError } from './diagnostics';
import { formulaContent, type LatexFormulaDocument } from './value';

const LatexContent = lazy(() => import('./rendered-latex'));

class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		return this.state.failed ? <p role="alert">Could not render LaTeX.</p> : this.props.children;
	}
}

export function FormulaPreview({ formula }: { formula: LatexFormulaDocument }) {
	const content = useDeferredValue(formula.source.trim() ? formulaContent(formula) : '');
	const error = useMemo(() => content ? latexSyntaxError(content) : null, [content]);

	return (
		<div
			aria-label="LaTeX preview"
			role="region"
			className="min-w-0 overflow-auto rounded-md border border-border bg-card p-3 text-sm text-foreground [&_input[type=range]]:accent-foreground [&_.pspicture_label]:flex [&_.pspicture_label]:items-center [&_.pspicture_label]:gap-2 [&_svg_[style*='stroke:_rgb(0,_0,_0)']]:stroke-current! [&_svg_[style*='fill:_rgb(0,_0,_0)']]:fill-current!"
		>
			{!content ? <p className="text-muted-foreground">No LaTeX to preview.</p> : error ? (
				<p role="alert" className="text-muted-foreground">{error}</p>
			) : (
				<PreviewBoundary key={content}>
					<Suspense fallback={<p role="status" className="text-muted-foreground">Loading LaTeX preview…</p>}>
						<LatexContent content={content} />
					</Suspense>
				</PreviewBoundary>
			)}
		</div>
	);
}
