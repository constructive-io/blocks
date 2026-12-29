'use client';

import * as React from 'react';
import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UIDocument } from 'blocks-schema';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

const SAMPLE_DIAGRAM_SVG =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" fill="none">
			<rect width="640" height="360" fill="#18181b"/>
			<rect x="44" y="44" width="552" height="272" rx="16" stroke="#3f3f46" stroke-width="2"/>
			<rect x="84" y="92" width="180" height="176" rx="10" fill="#27272a" stroke="#52525b" stroke-width="1.5"/>
			<rect x="296" y="92" width="260" height="76" rx="10" fill="#27272a" stroke="#52525b" stroke-width="1.5"/>
			<rect x="296" y="192" width="260" height="76" rx="10" fill="#27272a" stroke="#52525b" stroke-width="1.5"/>
			<circle cx="174" cy="180" r="32" stroke="#a1a1aa" stroke-width="2"/>
			<path d="M264 130H296M264 230H296" stroke="#a1a1aa" stroke-width="2" stroke-dasharray="4 4"/>
		</svg>`,
	);

const SHOWCASE_DOCUMENT: UIDocument = createDocument(
	{
		type: 'Form',
		key: 'showcase-form',
		props: {},
		children: [
			{
				type: 'FormTitle',
				key: 'form-title-main',
				props: {
					title: 'Product & Workstation Feedback',
					subtitle:
						'Decorative content blocks guide respondents without emitting form state; interactive Matrix, Draw, and Media fields emit clean structured values.',
					size: 'lg',
					align: 'left',
				},
				children: [],
			},
			{
				type: 'StaticText',
				key: 'callout-info',
				props: {
					title: 'Before you start',
					content:
						'All input fields start clean and empty. Upload fields support local drag-and-drop as well as pasting an external HTTPS link.',
					tone: 'info',
				},
				children: [],
			},
			{
				type: 'Row',
				key: 'callout-row',
				props: { gap: 'normal', align: 'stretch' },
				children: [
					{
						type: 'StaticText',
						key: 'callout-neutral',
						props: {
							title: 'Neutral note',
							content: 'Explanatory copy rendered inline between sections.',
							tone: 'neutral',
						},
						children: [],
					},
					{
						type: 'StaticText',
						key: 'callout-warning',
						props: {
							title: 'Warning banner',
							content: 'Large video files should be under 100 MB.',
							tone: 'warning',
						},
						children: [],
					},
					{
						type: 'StaticText',
						key: 'callout-success',
						props: {
							title: 'Ready to submit',
							content: 'Responses are validated against the canonical schema.',
							tone: 'success',
						},
						children: [],
					},
				],
			},
			{
				type: 'FormSpacer',
				key: 'spacer-sm',
				props: { size: 'sm' },
				children: [],
			},
			{
				type: 'Row',
				key: 'decorative-media-row',
				props: { gap: 'normal', align: 'stretch' },
				children: [
					{
						type: 'StaticImage',
						key: 'static-image-framed',
						props: {
							src: SAMPLE_DIAGRAM_SVG,
							alt: 'System layout reference diagram',
							caption: 'StaticImage (16:9, framed variant)',
							aspectRatio: '16:9',
							variant: 'framed',
						},
						children: [],
					},
					{
						type: 'StaticVideo',
						key: 'static-video-placeholder',
						props: {
							title: 'Onboarding walkthrough',
							caption: 'StaticVideo (decorative player slot)',
							controls: true,
						},
						children: [],
					},
				],
			},
			{
				type: 'FormDivider',
				key: 'divider-matrix',
				props: { label: 'Matrix & choice grids' },
				children: [],
			},
			{
				type: 'MatrixField',
				key: 'matrix-single',
				props: {
					name: 'satisfaction_matrix',
					label: 'Service satisfaction (single choice per row)',
					description: 'Pick one rating per dimension.',
					mode: 'single',
					rows: [
						{ id: 'onboarding', label: 'Onboarding clarity', description: 'Docs and first-run setup' },
						{ id: 'speed', label: 'Response latency', description: 'API and UI responsiveness' },
						{ id: 'reliability', label: 'Deployment stability' },
					],
					columns: [
						{ id: 'strongly_disagree', label: 'Strongly disagree' },
						{ id: 'disagree', label: 'Disagree' },
						{ id: 'neutral', label: 'Neutral' },
						{ id: 'agree', label: 'Agree' },
						{ id: 'strongly_agree', label: 'Strongly agree' },
					],
				},
				children: [],
			},
			{
				type: 'MatrixField',
				key: 'matrix-multiple',
				props: {
					name: 'channel_preferences',
					label: 'Notification preferences (multiple choice per row)',
					description: 'Select all channels you want enabled for each event.',
					mode: 'multiple',
					rows: [
						{ id: 'deploys', label: 'Production deploys' },
						{ id: 'alerts', label: 'Incident alerts' },
					],
					columns: [
						{ id: 'email', label: 'Email' },
						{ id: 'slack', label: 'Slack' },
						{ id: 'webhook', label: 'Webhook' },
					],
				},
				children: [],
			},
			{
				type: 'FormDivider',
				key: 'divider-draw',
				props: { label: 'Freehand drawing & annotation' },
				children: [],
			},
			{
				type: 'DrawField',
				key: 'draw-sketch',
				props: {
					name: 'layout_sketch',
					label: 'Architecture sketch',
					description: 'Draw directly on the SVG canvas. Outputs structured JSONB stroke data.',
				},
				children: [],
			},
			{
				type: 'FormDivider',
				key: 'divider-uploads',
				props: { label: 'Video, audio & file uploads' },
				children: [],
			},
			{
				type: 'Row',
				key: 'media-uploads-row',
				props: { gap: 'normal', align: 'stretch' },
				children: [
					{
						type: 'VideoUploadField',
						key: 'video-upload',
						props: {
							name: 'demo_video',
							label: 'Demo video',
							description: 'Upload a local video or attach an external HTTPS video link.',
						},
						children: [],
					},
					{
						type: 'AudioUploadField',
						key: 'audio-upload',
						props: {
							name: 'voice_memo',
							label: 'Voice note',
							description: 'Upload an audio file, record in-browser, or use an external link.',
							allowRecord: true,
						},
						children: [],
					},
				],
			},
			{
				type: 'FileUpload',
				key: 'file-upload',
				props: {
					name: 'supporting_file',
					label: 'Supporting attachment',
					description: 'Supports Browse Computer and Use External Link.',
				},
				children: [],
			},
			{
				type: 'FormSpacer',
				key: 'spacer-md',
				props: { size: 'md' },
				children: [],
			},
		],
	},
	{
		id: 'decorative-media-showcase',
		meta: {
			title: 'Decorative blocks, Matrix, Draw & Media fields',
		},
	},
);

export function DecorativeMediaShowcase() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = React.useState(false);
	const [values, setValues] = React.useState<Record<string, unknown>>({});
	const [submittedCount, setSubmittedCount] = React.useState(0);

	React.useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === 'dark';

	const handleValuesChange = React.useCallback((next: Record<string, unknown>) => {
		queueMicrotask(() => setValues(next));
	}, []);

	const handleSubmit = React.useCallback((submitted: Record<string, unknown>) => {
		setValues(submitted);
		setSubmittedCount((count) => count + 1);
	}, []);

	return (
		<div className="min-h-screen bg-background text-foreground">
			<div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
				<div className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4">
					<div>
						<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
							Constructive Blocks Showcase
						</p>
						<h1 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
							Decorative Blocks, Matrix, Draw &amp; Media Uploads
						</h1>
					</div>
					<button
						type="button"
						onClick={() => setTheme(isDark ? 'light' : 'dark')}
						aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
						className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent dark:bg-card"
					>
						{isDark ? <Sun aria-hidden="true" className="size-3.5" /> : <Moon aria-hidden="true" className="size-3.5" />}
						<span>{isDark ? 'Light' : 'Dark'}</span>
					</button>
				</div>

				<div className="rounded-xl border border-border bg-card/40 p-5 sm:p-6">
					<DocumentRenderer
						document={SHOWCASE_DOCUMENT}
						registry={defaultBlockRegistry}
						onChange={handleValuesChange}
						onSubmit={handleSubmit}
					/>
				</div>

				<section aria-label="Live form values" className="mt-6 rounded-xl border border-border bg-muted/25 p-4">
					<div className="mb-2 flex items-center justify-between">
						<h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
							Live Form State (decorative nodes omitted)
						</h2>
						<span className="font-mono text-xs text-muted-foreground">
							{Object.keys(values).length} field{Object.keys(values).length === 1 ? '' : 's'}
							{submittedCount > 0 ? ` · submitted (${submittedCount})` : ''}
						</span>
					</div>
					<pre
						data-testid="live-form-values"
						className="max-h-60 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground"
					>
						{JSON.stringify(values, null, 2)}
					</pre>
				</section>
			</div>
		</div>
	);
}
