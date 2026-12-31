'use client';

import { FormBuilderStudio, type FormBuilderPublishMeta } from '@constructive-forms/builder';
import { createDocument, type FormFieldColumnSpec, type UIDocument } from 'blocks-schema';
import type { MetaTable } from 'meta-to-blocks';
import { useState } from 'react';

const SHOWCASE_DOCUMENT: UIDocument = createDocument(
	{
		type: 'Page',
		key: 'page',
		props: { title: 'Customer Support Intake' },
		children: [
			{
				type: 'Form',
				key: 'form',
				props: { name: 'support_requests', submitLabel: 'Create Request' },
				children: [
					{
						type: 'FormTitle',
						key: 'intro-title',
						props: {
							title: 'Submit a support request',
							subtitle: 'Every Table Field below generates a backing Postgres column automatically.',
							size: 'md',
							align: 'left',
						},
						children: [],
					},
					{
						type: 'Row',
						key: 'row-contact',
						props: { gap: 'normal', align: 'start' },
						children: [
							{
								type: 'Input',
								key: 'subject',
								props: {
									name: 'subject',
									label: 'Subject',
									placeholder: 'Brief summary of the issue',
									required: true,
									width: 'medium',
								},
								children: [],
							},
							{
								type: 'Select',
								key: 'priority',
								props: {
									name: 'priority',
									label: 'Priority',
									width: 'small',
									required: true,
									options: [
										{ value: 'low', label: 'Low', tone: 'neutral' },
										{ value: 'normal', label: 'Normal', tone: 'info' },
										{ value: 'urgent', label: 'Urgent', tone: 'danger' },
									],
								},
								children: [],
							},
						],
					},
					{
						type: 'DateRangePicker',
						key: 'maintenance-window',
						props: {
							fieldBindings: { start: 'window_start', end: 'window_end' },
							label: 'Preferred Follow-up Window',
							description: 'Splits across two date columns in Postgres.',
							width: 'full',
						},
						children: [],
					},
					{
						type: 'FormDivider',
						key: 'divider-escalation',
						props: { label: 'Escalation' },
						children: [],
					},
					{
						type: 'Switch',
						key: 'needs-callback',
						props: {
							name: 'needs_callback',
							label: 'Request urgent callback',
							description: 'Shows callback instructions when enabled.',
							width: 'full',
						},
						children: [],
					},
					{
						type: 'Textarea',
						key: 'callback-notes',
						props: {
							name: 'callback_notes',
							label: 'Callback Instructions',
							placeholder: 'Best phone number and timezone',
							width: 'full',
							visibleWhen: { field: 'needs_callback', operator: 'eq', value: true },
							requiredWhen: { field: 'needs_callback', operator: 'eq', value: true },
						},
						children: [],
					},
				],
			},
		],
	},
	{
		id: 'support-requests-form',
		meta: { title: 'Customer Support Intake', source: 'showcase' },
	},
);

const SHOWCASE_TABLES: readonly MetaTable[] = [
	{
		name: 'customers',
		schemaName: 'app_public',
		fields: [
			{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true, hasDefault: true },
			{ name: 'company_name', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
			{ name: 'billing_email', type: { gqlType: 'String', pgType: 'citext' }, isNotNull: true },
			{ name: 'seat_count', type: { gqlType: 'Int', pgType: 'int4' } },
			{
				name: 'plan_tier',
				type: { gqlType: 'String', pgType: 'text' },
				enumValues: { values: ['starter', 'growth', 'enterprise'] },
			},
			{ name: 'is_active', type: { gqlType: 'Boolean', pgType: 'bool' } },
		],
	},
	{
		name: 'incidents',
		schemaName: 'app_public',
		fields: [
			{ name: 'id', type: { gqlType: 'UUID', pgType: 'uuid' }, isPrimaryKey: true, hasDefault: true },
			{ name: 'title', type: { gqlType: 'String', pgType: 'text' }, isNotNull: true },
			{
				name: 'severity',
				type: { gqlType: 'String', pgType: 'text' },
				enumValues: { values: ['sev1', 'sev2', 'sev3'] },
				isNotNull: true,
			},
			{ name: 'detected_at', type: { gqlType: 'Datetime', pgType: 'timestamptz' } },
			{ name: 'affected_services', type: { gqlType: 'String', pgType: 'text', isArray: true } },
			{ name: 'postmortem_notes', type: { gqlType: 'String', pgType: 'text' } },
		],
	},
];

export function FormBuilderDemo() {
	const [notice, setNotice] = useState<string | null>(null);

	function handleGenerateTable(table: MetaTable, columns: FormFieldColumnSpec[]) {
		setNotice(`Generated ${table.schemaName ? `${table.schemaName}.` : ''}${table.name} (${columns.length} columns)`);
	}

	function handleSave(doc: UIDocument, table: MetaTable) {
		setNotice(`Saved "${doc.page.props.title ?? doc.id}" for table ${table.name}`);
	}

	function handlePublish(doc: UIDocument, table: MetaTable, meta: FormBuilderPublishMeta) {
		setNotice(
			`Published "${doc.page.props.title ?? doc.id}" (${table.name}) at ${meta.shareUrl ?? meta.pageSlug}`,
		);
	}

	return (
		<div className="flex h-[calc(100dvh-1.5rem)] min-h-[700px] flex-col gap-2.5 sm:h-[calc(100dvh-2.5rem)]">
			{notice && (
				<div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground shadow-xs">
					<span>{notice}</span>
					<button
						className="text-muted-foreground hover:text-foreground"
						onClick={() => setNotice(null)}
						type="button"
					>
						Dismiss
					</button>
				</div>
			)}
			<FormBuilderStudio
				className="min-h-0 flex-1"
				defaultValue={SHOWCASE_DOCUMENT}
				onGenerateTable={handleGenerateTable}
				onPublish={handlePublish}
				onSave={handleSave}
				schemaName="app_public"
				siteOrigin="https://example.com"
				tables={SHOWCASE_TABLES}
			/>
		</div>
	);
}
