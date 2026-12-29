'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { createDocument, type UIDocument, type UINode } from 'blocks-schema';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

function node(
	spec: Omit<UINode, 'props' | 'children'> & Partial<Pick<UINode, 'props' | 'children'>>,
): UINode {
	return {
		props: {},
		children: [],
		...spec,
	};
}

interface ShowcaseCardSpec {
	title: string;
	category: 'Scheduling' | 'Logic & mapping' | 'Additional fields';
	document: UIDocument;
}

const SHOWCASE_CARDS: ShowcaseCardSpec[] = [
	{
		title: 'Weekly schedule',
		category: 'Scheduling',
		document: createDocument(
			node({
				type: 'Section',
				key: 'weekly-section',
				children: [
					node({
						type: 'WeeklySchedule',
						key: 'weekly',
						props: {
							name: 'weekly',
							label: 'Active days & hours',
							defaultValue: { days: ['mon', 'wed', 'fri'], startTime: '09:00', endTime: '17:00' },
						},
					}),
				],
			}),
			{ id: 'weekly-schedule-demo' },
		),
	},
	{
		title: 'Time-zone overlap',
		category: 'Scheduling',
		document: createDocument(
			node({
				type: 'Section',
				key: 'tz-section',
				children: [
					node({
						type: 'TimeZoneOverlap',
						key: 'zones',
						props: {
							name: 'zones',
							label: 'Team working windows',
							defaultValue: [
								{ id: 'sf', label: 'SF', abbreviation: 'PST', startHour: 9, endHour: 13 },
								{ id: 'nyc', label: 'NYC', abbreviation: 'EST', startHour: 11, endHour: 17 },
							],
						},
					}),
				],
			}),
			{ id: 'tz-overlap-demo' },
		),
	},
	{
		title: 'Availability slots',
		category: 'Scheduling',
		document: createDocument(
			node({
				type: 'Section',
				key: 'slots-section',
				children: [
					node({
						type: 'AvailabilitySlots',
						key: 'slots',
						props: {
							name: 'slots',
							label: 'Select a slot',
							slots: [
								{ id: '09:00', label: '9:00 AM', available: true },
								{ id: '10:30', label: '10:30 AM', available: true },
								{ id: '13:00', label: '1:00 PM', available: true },
								{ id: '14:30', label: '2:30 PM', available: false },
								{ id: '16:00', label: '4:00 PM', available: false },
							],
							defaultValue: ['10:30'],
						},
					}),
				],
			}),
			{ id: 'availability-slots-demo' },
		),
	},
	{
		title: 'Duration picker',
		category: 'Scheduling',
		document: createDocument(
			node({
				type: 'Section',
				key: 'duration-section',
				children: [
					node({
						type: 'DurationPicker',
						key: 'duration',
						props: {
							name: 'duration',
							label: 'Execution timeout',
							defaultValue: { hours: 1, minutes: 30, seconds: 0 },
						},
					}),
				],
			}),
			{ id: 'duration-picker-demo' },
		),
	},
	{
		title: 'Condition builder',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'condition-section',
				children: [
					node({
						type: 'ConditionBuilder',
						key: 'conditions',
						props: {
							name: 'conditions',
							label: 'Filter rules',
							fields: [
								{ value: 'status', label: 'Status', options: ['Active', 'Draft', 'Archived'] },
								{ value: 'score', label: 'Score' },
								{ value: 'plan', label: 'Plan', options: ['Free', 'Pro', 'Enterprise'] },
							],
							defaultValue: {
								combinator: 'AND',
								rules: [
									{ id: 'r1', field: 'status', operator: 'eq', value: 'Active' },
									{ id: 'r2', field: 'score', operator: 'gte', value: '80' },
								],
							},
						},
					}),
				],
			}),
			{ id: 'condition-builder-demo' },
		),
	},
	{
		title: 'Formula field',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'formula-section',
				children: [
					node({
						type: 'FormulaField',
						key: 'formula',
						props: {
							name: 'formula',
							label: 'Line total expression',
							variables: [
								{ name: 'price', label: 'Price', sampleValue: 48, tone: 'violet' },
								{ name: 'qty', label: 'Qty', sampleValue: 5, tone: 'success' },
								{ name: 'discount', label: 'Discount', sampleValue: 10, tone: 'amber' },
								{ name: 'tax', label: 'Tax', sampleValue: 0.08, tone: 'info' },
							],
							defaultValue: [
								{ id: 't1', kind: 'field', field: 'price', label: 'Price', tone: 'violet' },
								{ id: 't2', kind: 'operator', value: '*' },
								{ id: 't3', kind: 'field', field: 'qty', label: 'Qty', tone: 'success' },
							],
						},
					}),
				],
			}),
			{ id: 'formula-field-demo' },
		),
	},
	{
		title: 'Field mapping',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'mapping-section',
				children: [
					node({
						type: 'FieldMapping',
						key: 'mapping',
						props: {
							name: 'mapping',
							label: 'CSV columns to target schema',
							sources: [
								{ id: 'first_name', label: 'first_name', icon: 'database' },
								{ id: 'email', label: 'email', icon: 'database' },
							],
							targets: [
								{ id: 'name', label: 'Name', icon: 'text' },
								{ id: 'email', label: 'Email', icon: 'mail' },
							],
							defaultValue: [
								{ source: 'first_name', target: 'email' },
								{ source: 'email', target: 'name' },
							],
						},
					}),
				],
			}),
			{ id: 'field-mapping-demo' },
		),
	},
	{
		title: 'Permissions matrix',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'permissions-section',
				children: [
					node({
						type: 'PermissionsMatrix',
						key: 'permissions',
						props: {
							name: 'permissions',
							label: 'Role capabilities',
							roles: [
								{ id: 'owner', label: 'Owner', icon: 'crown' },
								{ id: 'editor', label: 'Editor', icon: 'users' },
								{ id: 'viewer', label: 'Viewer', icon: 'eye' },
							],
							defaultValue: {
								owner: { read: true, write: true, delete: true },
								editor: { read: true, write: true, delete: false },
								viewer: { read: true, write: false, delete: false },
							},
						},
					}),
				],
			}),
			{ id: 'permissions-matrix-demo' },
		),
	},
	{
		title: 'Key-value pairs',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'kv-section',
				children: [
					node({
						type: 'KeyValuePairs',
						key: 'pairs',
						props: {
							name: 'pairs',
							label: 'Environment metadata',
							defaultValue: [
								{ id: 'kv-1', key: 'region', value: 'us-west' },
								{ id: 'kv-2', key: 'env', value: 'staging' },
							],
						},
					}),
				],
			}),
			{ id: 'key-value-pairs-demo' },
		),
	},
	{
		title: 'Record tree',
		category: 'Logic & mapping',
		document: createDocument(
			node({
				type: 'Section',
				key: 'tree-section',
				children: [
					node({
						type: 'RecordTree',
						key: 'tree',
						props: {
							name: 'tree',
							label: 'Included records',
							nodes: [
								{
									id: 'workspace',
									label: 'Workspace',
									kind: 'folder',
									children: [
										{
											id: 'design',
											label: 'Design',
											kind: 'folder',
											children: [
												{
													id: 'assets',
													label: 'Assets',
													kind: 'folder',
													children: [
														{ id: 'brand-kit', label: 'brand-kit', kind: 'record' },
														{ id: 'components', label: 'components', kind: 'record' },
													],
												},
											],
										},
									],
								},
							],
							defaultValue: ['components'],
						},
					}),
				],
			}),
			{ id: 'record-tree-demo' },
		),
	},
	{
		title: 'Range slider',
		category: 'Additional fields',
		document: createDocument(
			node({
				type: 'Section',
				key: 'range-section',
				children: [
					node({
						type: 'RangeSlider',
						key: 'range',
						props: {
							name: 'range',
							label: 'Monthly budget range',
							min: 0,
							max: 1000,
							step: 25,
							prefix: '$',
							defaultValue: [250, 750],
						},
					}),
				],
			}),
			{ id: 'range-slider-demo' },
		),
	},
	{
		title: 'Signature pad',
		category: 'Additional fields',
		document: createDocument(
			node({
				type: 'Section',
				key: 'signature-section',
				children: [
					node({
						type: 'SignaturePad',
						key: 'signature',
						props: {
							name: 'signature',
							label: 'Authorized signature',
							height: 120,
							showPrintName: true,
							showSaveToggle: true,
						},
					}),
				],
			}),
			{ id: 'signature-pad-demo' },
		),
	},
	{
		title: 'Slug field',
		category: 'Additional fields',
		document: createDocument(
			node({
				type: 'Section',
				key: 'slug-section',
				children: [
					node({
						type: 'SlugField',
						key: 'slug',
						props: {
							name: 'slug',
							label: 'Public URL path',
							prefix: 'constructive.io/',
							source: 'Quarterly Planning 2026',
							defaultValue: 'quarterly-planning-2026',
						},
					}),
				],
			}),
			{ id: 'slug-field-demo' },
		),
	},
];

export function LogicFieldsShowcase() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const isDark = mounted && resolvedTheme === 'dark';

	useEffect(() => {
		setMounted(true);
		const params = new URLSearchParams(window.location.search);
		const requested = params.get('theme');
		if (requested === 'dark' || requested === 'light') {
			setTheme(requested);
		}
	}, [setTheme]);

	return (
		<div className="min-h-dvh bg-background text-foreground">
			<div className="mx-auto max-w-5xl px-6 py-10">
				<header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
					<div>
						<p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
							03 / Fields — Logic &amp; scheduling
						</p>
						<h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
							Logic, scheduling &amp; structured field controls
						</h1>
					</div>
					<button
						type="button"
						onClick={() => setTheme(isDark ? 'light' : 'dark')}
						className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-background px-3.5 text-sm font-medium text-foreground shadow-xs/5 transition-colors hover:bg-muted dark:bg-input/32"
					>
						{isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
						<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
					</button>
				</header>

				<div className="grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2">
					{SHOWCASE_CARDS.map((card) => (
						<section
							key={card.title}
							className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card/40 p-5 shadow-xs/5"
						>
							<div className="flex items-center justify-between gap-2">
								<h2 className="text-sm font-semibold tracking-tight text-foreground">{card.title}</h2>
								<span className="font-mono text-[11px] text-muted-foreground">{card.category}</span>
							</div>
							<DocumentRenderer document={card.document} registry={defaultBlockRegistry} />
						</section>
					))}
				</div>
			</div>
		</div>
	);
}
