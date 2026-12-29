'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { DocumentRenderer } from 'blocks-renderer';
import { collectVisibleFieldNames, createDocument, type UIDocument, type UINode } from 'blocks-schema';
import { CheckCircle2, Moon, Sun } from 'lucide-react';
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

const RULES_DEMO_DOCUMENT: UIDocument = createDocument(
	node({
		type: 'Form',
		key: 'order-form',
		props: { hideSubmit: true },
		children: [
			node({
				type: 'Section',
				key: 'account-section',
				props: { title: 'Account & billing' },
				children: [
					node({
						type: 'SegmentedControl',
						key: 'accountType',
						props: {
							name: 'accountType',
							label: 'Account type',
							description: 'Switch between Personal and Business to toggle conditional sections and required fields.',
							defaultValue: 'business',
							options: [
								{ value: 'personal', label: 'Personal' },
								{ value: 'business', label: 'Business' },
							],
						},
					}),
					node({
						type: 'Row',
						key: 'business-row',
						props: {
							gap: 'normal',
							visibleWhen: { field: 'accountType', operator: 'eq', value: 'business' },
						},
						children: [
							node({
								type: 'Input',
								key: 'companyName',
								props: {
									name: 'companyName',
									label: 'Company name',
									placeholder: 'Acme Corp',
									defaultValue: 'Constructive Labs',
									width: 'medium',
									requiredWhen: { field: 'accountType', operator: 'eq', value: 'business' },
									omitWhenHidden: true,
								},
							}),
							node({
								type: 'Input',
								key: 'taxId',
								props: {
									name: 'taxId',
									label: 'Tax / VAT ID',
									placeholder: 'US-12-3456789',
									defaultValue: 'US-94-3829104',
									width: 'medium',
									resetWhen: { field: 'accountType', operator: 'neq', value: 'business' },
									omitWhenHidden: true,
								},
							}),
						],
					}),
					node({
						type: 'Row',
						key: 'region-row',
						props: { gap: 'normal' },
						children: [
							node({
								type: 'Select',
								key: 'country',
								props: {
									name: 'country',
									label: 'Country',
									description: 'Changing Country resets State and filters its options.',
									defaultValue: 'US',
									width: 'medium',
									options: [
										{ value: 'US', label: 'United States' },
										{ value: 'CA', label: 'Canada' },
										{ value: 'UK', label: 'United Kingdom' },
									],
								},
							}),
							node({
								type: 'Select',
								key: 'state',
								props: {
									name: 'state',
									label: 'State / Region',
									placeholder: 'Select region…',
									defaultValue: 'CA',
									width: 'medium',
									dependsOn: ['country'],
									options: [
										{ value: 'CA', label: 'California' },
										{ value: 'NY', label: 'New York' },
										{ value: 'TX', label: 'Texas' },
										{ value: 'ON', label: 'Ontario' },
										{ value: 'BC', label: 'British Columbia' },
										{ value: 'QC', label: 'Quebec' },
										{ value: 'LDN', label: 'Greater London' },
										{ value: 'MAN', label: 'Manchester' },
									],
									optionsWhen: [
										{ when: { field: 'country', operator: 'eq', value: 'US' }, allowValues: ['CA', 'NY', 'TX'] },
										{ when: { field: 'country', operator: 'eq', value: 'CA' }, allowValues: ['ON', 'BC', 'QC'] },
										{ when: { field: 'country', operator: 'eq', value: 'UK' }, allowValues: ['LDN', 'MAN'] },
									],
								},
							}),
						],
					}),
				],
			}),
			node({
				type: 'Section',
				key: 'pricing-section',
				props: { title: 'Order line & computed totals' },
				children: [
					node({
						type: 'Row',
						key: 'slug-row',
						props: { gap: 'normal' },
						children: [
							node({
								type: 'Input',
								key: 'projectTitle',
								props: {
									name: 'projectTitle',
									label: 'Project title',
									defaultValue: 'Enterprise Data Workspace',
									width: 'medium',
									required: true,
								},
							}),
							node({
								type: 'Input',
								key: 'projectSlug',
								props: {
									name: 'projectSlug',
									label: 'URL slug (computed)',
									width: 'medium',
									readOnly: true,
									computed: { op: 'slugify', value: { fieldRef: 'projectTitle' } },
								},
							}),
						],
					}),
					node({
						type: 'Row',
						key: 'qty-price-row',
						props: { gap: 'normal' },
						children: [
							node({
								type: 'NumberInput',
								key: 'quantity',
								props: {
									name: 'quantity',
									label: 'Seats (quantity)',
									defaultValue: 5,
									width: 'small',
									constraints: { minValue: 0 },
								},
							}),
							node({
								type: 'NumberInput',
								key: 'unitPrice',
								props: {
									name: 'unitPrice',
									label: 'Unit price ($)',
									defaultValue: 49,
									width: 'small',
									constraints: { minValue: 0 },
								},
							}),
							node({
								type: 'NumberInput',
								key: 'total',
								props: {
									name: 'total',
									label: 'Total ($)',
									width: 'small',
									readOnly: true,
									computed: {
										op: 'round',
										decimals: 2,
										value: { op: 'mul', args: [{ fieldRef: 'quantity' }, { fieldRef: 'unitPrice' }] },
									},
								},
							}),
						],
					}),
				],
			}),
			node({
				type: 'Section',
				key: 'schedule-section',
				props: { title: 'Schedule & cross-field validation' },
				children: [
					node({
						type: 'Row',
						key: 'dates-row',
						props: { gap: 'normal' },
						children: [
							node({
								type: 'DatePicker',
								key: 'startDate',
								props: {
									name: 'startDate',
									label: 'Start date',
									defaultValue: '2026-06-01',
									width: 'medium',
									required: true,
								},
							}),
							node({
								type: 'DatePicker',
								key: 'endDate',
								props: {
									name: 'endDate',
									label: 'End date',
									defaultValue: '2026-06-30',
									width: 'medium',
									required: true,
									validateWhen: [
										{
											when: {
												any: [
													{ field: 'endDate', operator: 'isEmpty' },
													{ field: 'endDate', operator: 'gt', value: { fieldRef: 'startDate' } },
												],
											},
											message: 'End date must be after start date',
										},
									],
								},
							}),
						],
					}),
					node({
						type: 'Switch',
						key: 'agreeTerms',
						props: {
							name: 'agreeTerms',
							label: 'I confirm the order schedule and billing details',
							description: 'Submit stays disabled via disabledWhen until checked and Total > $0.',
							defaultValue: false,
						},
					}),
					node({
						type: 'ActionBar',
						key: 'actions',
						children: [
							node({
								type: 'Button',
								key: 'submit-order',
								props: {
									label: 'Submit order',
									type: 'submit',
									disabledWhen: {
										any: [
											{ field: 'agreeTerms', operator: 'neq', value: true },
											{ field: 'total', operator: 'lte', value: 0 },
										],
									},
								},
							}),
						],
					}),
				],
			}),
		],
	}),
	{ id: 'rules-dynamics-demo', meta: { title: 'Cross-field rules & reactive dynamics' } },
);

export function RulesDynamicsShowcase() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const [liveValues, setLiveValues] = useState<Record<string, unknown>>({
		accountType: 'business',
		companyName: 'Constructive Labs',
		taxId: 'US-94-3829104',
		country: 'US',
		state: 'CA',
		projectTitle: 'Enterprise Data Workspace',
		projectSlug: 'enterprise-data-workspace',
		quantity: 5,
		unitPrice: 49,
		total: 245,
		startDate: '2026-06-01',
		endDate: '2026-06-30',
		agreeTerms: false,
	});
	const [submittedPayload, setSubmittedPayload] = useState<Record<string, unknown> | null>(null);

	useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === 'dark';
	const visibleFields = [...collectVisibleFieldNames(RULES_DEMO_DOCUMENT.page, liveValues)];

	return (
		<div className="min-h-screen bg-background text-foreground">
			<div className="mx-auto max-w-6xl px-6 py-8">
				<header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
					<div>
						<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
							blocks-schema · blocks-renderer
						</p>
						<h1 className="mt-1 text-2xl font-semibold tracking-tight">
							Declarative cross-field rules &amp; dynamics
						</h1>
						<p className="mt-1 max-w-2xl text-sm text-muted-foreground">
							Pure JSON AST rules driving conditional visibility, dependent resets, dynamic option filtering,
							live computed fields, cross-field validation, and disabled-when actions.
						</p>
					</div>
					<button
						type="button"
						onClick={() => setTheme(isDark ? 'light' : 'dark')}
						aria-label="Toggle color theme"
						className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
					>
						{isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
						<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
					</button>
				</header>

				<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
					<div>
						<DocumentRenderer
							document={RULES_DEMO_DOCUMENT}
							registry={defaultBlockRegistry}
							onChange={(next) => {
								setLiveValues(next);
								setSubmittedPayload(null);
							}}
							onSubmit={(payload) => setSubmittedPayload(payload)}
						/>
					</div>

					<aside className="flex flex-col gap-4">
						<div className="rounded-xl border border-border bg-card p-4 shadow-xs">
							<h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
								Live reactive state
							</h2>
							<p className="mt-1 text-xs text-muted-foreground">
								Visible fields: <span className="font-mono text-foreground">{visibleFields.length}</span>
							</p>
							<pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-muted/60 p-3 font-mono text-[11px] leading-relaxed text-foreground">
								{JSON.stringify(liveValues, null, 2)}
							</pre>
						</div>

						{submittedPayload && (
							<div
								data-testid="submitted-payload"
								className="rounded-xl border border-border bg-card p-4 shadow-xs"
							>
								<div className="flex items-center gap-2 text-xs font-semibold text-foreground">
									<CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
									<span>Submitted payload (omitWhenHidden applied)</span>
								</div>
								<pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-muted/60 p-3 font-mono text-[11px] leading-relaxed text-foreground">
									{JSON.stringify(submittedPayload, null, 2)}
								</pre>
							</div>
						)}
					</aside>
				</div>
			</div>
		</div>
	);
}
