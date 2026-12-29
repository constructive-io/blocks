'use client';

import { defaultBlockRegistry } from '@constructive-io/blocks-ui';
import { Button } from '@constructive-io/ui';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { useState } from 'react';

const COVER_THUMBNAIL_DATA_URI =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="22" cy="22" r="7" fill="#fef08a" opacity="0.9"/><path d="M6 52 L24 30 L38 44 L48 34 L58 52 Z" fill="#0f172a" opacity="0.45"/></svg>',
	);

export const FORM_FIELDS_INITIAL_VALUES: Record<string, unknown> = {
	full_name: 'Ada Lovelace',
	email: 'ada@analytical.io',
	password: 'analytical-engine',
	phone: '+1 (415) 555-0192',
	website: 'https://analytical.io',
	search: '',
	quantity: 24,
	budget: { amount: 12450, currency: 'USD' },
	progress: 68,
	date: '2026-04-20',
	time: '09:30',
	date_range: { start: '2026-04-12', end: '2026-04-26' },
	status: 'in_progress',
	priority: 'high',
	tags: ['frontend', 'urgent'],
	project: 'q2_launch',
	assignee: 'ada',
	team: ['ada', 'grace', 'alan', 'katherine', 'linus'],
	notifications: true,
	visibility: 'workspace',
	channels: ['email', 'slack'],
	rating: 4,
	color: '#18181b',
	view: 'list',
	rich_text: 'Write formatted notes, lists, and links...',
	attachment: null,
	image: { name: 'cover-photo.png', url: COVER_THUMBNAIL_DATA_URI },
	json_payload: '{"retries": 3, "timeout": 5000}',
	location: 'San Francisco, CA',
	required_field: 'invalid-email',
	read_only_field: 'usr_9x8k2m4p',
	disabled_field: 'Cannot edit',
};

export const FORM_FIELDS_DOCUMENT: UIDocument = {
	formatVersion: '1.0',
	type: 'UISchema',
	id: 'form-fields-showcase',
	page: {
		type: 'Page',
		key: 'form-fields-page',
		props: {},
		children: [
			{
				type: 'Form',
				key: 'form-fields-form',
				props: { hideSubmit: true },
				children: [
					{
						type: 'Section',
						key: 'sec-text-contact',
						props: { title: 'Text & contact', variant: 'plain', spacing: 'normal' },
						children: [
							{
								type: 'Row',
								key: 'row-text-1',
								props: { gap: 'normal' },
								children: [
									{ type: 'Input', key: 'full_name', props: { name: 'full_name', label: 'Text', width: 'medium' }, children: [] },
									{
										type: 'Input',
										key: 'email',
										props: { name: 'email', label: 'Email', inputType: 'email', width: 'medium' },
										children: [],
									},
									{
										type: 'Input',
										key: 'password',
										props: { name: 'password', label: 'Password', inputType: 'password', width: 'medium' },
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-text-2',
								props: { gap: 'normal' },
								children: [
									{ type: 'PhoneInput', key: 'phone', props: { name: 'phone', label: 'Phone', width: 'medium' }, children: [] },
									{
										type: 'Input',
										key: 'website',
										props: { name: 'website', label: 'Website', inputType: 'url', width: 'medium' },
										children: [],
									},
									{
										type: 'Input',
										key: 'search',
										props: {
											name: 'search',
											label: 'Search',
											inputType: 'search',
											placeholder: 'Search records...',
											width: 'medium',
										},
										children: [],
									},
								],
							},
						],
					},
					{
						type: 'Section',
						key: 'sec-numbers-dates',
						props: { title: 'Numbers & dates', variant: 'plain', spacing: 'normal' },
						children: [
							{
								type: 'Row',
								key: 'row-num-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'QuantityInput',
										key: 'quantity',
										props: { name: 'quantity', label: 'Quantity', width: 'medium' },
										children: [],
									},
									{
										type: 'CurrencyInput',
										key: 'budget',
										props: { name: 'budget', label: 'Budget', currency: 'USD', width: 'medium' },
										children: [],
									},
									{
										type: 'SliderInput',
										key: 'progress',
										props: { name: 'progress', label: 'Progress', unit: '%', width: 'medium' },
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-num-2',
								props: { gap: 'normal' },
								children: [
									{ type: 'DatePicker', key: 'date', props: { name: 'date', label: 'Date', width: 'medium' }, children: [] },
									{ type: 'TimePicker', key: 'time', props: { name: 'time', label: 'Time', width: 'medium' }, children: [] },
									{
										type: 'DateRangePicker',
										key: 'date_range',
										props: { name: 'date_range', label: 'Date range', width: 'medium' },
										children: [],
									},
								],
							},
						],
					},
					{
						type: 'Section',
						key: 'sec-choices-relationships',
						props: { title: 'Choices & relationships', variant: 'plain', spacing: 'normal' },
						children: [
							{
								type: 'Row',
								key: 'row-choice-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'Select',
										key: 'status',
										props: {
											name: 'status',
											label: 'Status',
											width: 'medium',
											options: [
												{ value: 'in_progress', label: 'In progress', tone: 'info' },
												{ value: 'done', label: 'Done', tone: 'success' },
												{ value: 'blocked', label: 'Blocked', tone: 'danger' },
												{ value: 'backlog', label: 'Backlog', tone: 'neutral' },
											],
										},
										children: [],
									},
									{
										type: 'Select',
										key: 'priority',
										props: {
											name: 'priority',
											label: 'Priority',
											width: 'medium',
											options: [
												{ value: 'high', label: 'High', tone: 'amber' },
												{ value: 'urgent', label: 'Urgent', tone: 'danger' },
												{ value: 'normal', label: 'Normal', tone: 'info' },
												{ value: 'low', label: 'Low', tone: 'neutral' },
											],
										},
										children: [],
									},
									{
										type: 'TagInput',
										key: 'tags',
										props: {
											name: 'tags',
											label: 'Tags',
											width: 'medium',
											options: [
												{ value: 'frontend', label: 'Frontend', tone: 'violet' },
												{ value: 'urgent', label: 'Urgent', tone: 'danger' },
												{ value: 'backend', label: 'Backend', tone: 'info' },
												{ value: 'shipped', label: 'Shipped', tone: 'success' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-2',
								props: { gap: 'normal' },
								children: [
									{
										type: 'RelationPicker',
										key: 'project',
										props: {
											name: 'project',
											label: 'Relation',
											width: 'medium',
											options: [
												{ value: 'q2_launch', label: 'Q2 Product Launch' },
												{ value: 'design_system', label: 'Unified Design System' },
												{ value: 'data_sheets', label: 'Data Sheets Import' },
											],
										},
										children: [],
									},
									{
										type: 'AssigneePicker',
										key: 'assignee',
										props: {
											name: 'assignee',
											label: 'Assignee',
											width: 'medium',
											options: [
												{ value: 'ada', label: 'Ada Lovelace', initials: 'AL', tone: 'info' },
												{ value: 'grace', label: 'Grace Hopper', initials: 'GH', tone: 'success' },
												{ value: 'alan', label: 'Alan Turing', initials: 'AT', tone: 'amber' },
											],
										},
										children: [],
									},
									{
										type: 'TeamPicker',
										key: 'team',
										props: {
											name: 'team',
											label: 'Team',
											width: 'medium',
											maxVisible: 3,
											options: [
												{ value: 'ada', label: 'Ada Lovelace', initials: 'A', tone: 'info' },
												{ value: 'grace', label: 'Grace Hopper', initials: 'G', tone: 'success' },
												{ value: 'alan', label: 'Alan Turing', initials: 'T', tone: 'amber' },
												{ value: 'katherine', label: 'Katherine Johnson', initials: 'K', tone: 'violet' },
												{ value: 'linus', label: 'Linus Torvalds', initials: 'L', tone: 'neutral' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-3',
								props: { gap: 'normal' },
								children: [
									{
										type: 'Switch',
										key: 'notifications',
										props: { name: 'notifications', label: 'Notifications', width: 'medium' },
										children: [],
									},
									{
										type: 'RadioGroup',
										key: 'visibility',
										props: {
											name: 'visibility',
											label: 'Visibility',
											orientation: 'horizontal',
											width: 'medium',
											options: [
												{ value: 'private', label: 'Private' },
												{ value: 'workspace', label: 'Workspace' },
												{ value: 'public', label: 'Public' },
											],
										},
										children: [],
									},
									{
										type: 'CheckboxGroup',
										key: 'channels',
										props: {
											name: 'channels',
											label: 'Channels',
											orientation: 'horizontal',
											width: 'medium',
											options: [
												{ value: 'email', label: 'Email' },
												{ value: 'slack', label: 'Slack' },
												{ value: 'webhook', label: 'Webhook' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-4',
								props: { gap: 'normal' },
								children: [
									{
										type: 'RatingInput',
										key: 'rating',
										props: { name: 'rating', label: 'Rating', width: 'medium' },
										children: [],
									},
									{
										type: 'ColorPicker',
										key: 'color',
										props: { name: 'color', label: 'Color', width: 'medium' },
										children: [],
									},
									{
										type: 'SegmentedControl',
										key: 'view',
										props: {
											name: 'view',
											label: 'View',
											width: 'medium',
											options: [
												{ value: 'list', label: 'List', icon: 'list' },
												{ value: 'grid', label: 'Grid', icon: 'grid' },
												{ value: 'board', label: 'Board', icon: 'board' },
											],
										},
										children: [],
									},
								],
							},
						],
					},
					{
						type: 'Section',
						key: 'sec-content-files',
						props: { title: 'Content & files', variant: 'plain', spacing: 'normal' },
						children: [
							{
								type: 'RichTextEditor',
								key: 'rich_text',
								props: { name: 'rich_text', label: 'Rich text', width: 'full' },
								children: [],
							},
							{
								type: 'Row',
								key: 'row-content-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'FileUpload',
										key: 'attachment',
										props: { name: 'attachment', label: 'Attachment', width: 'medium' },
										children: [],
									},
									{
										type: 'ImageUpload',
										key: 'image',
										props: { name: 'image', label: 'Image', width: 'medium' },
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-content-2',
								props: { gap: 'normal' },
								children: [
									{
										type: 'JsonEditor',
										key: 'json_payload',
										props: { name: 'json_payload', label: 'JSON', width: 'medium' },
										children: [],
									},
									{
										type: 'LocationInput',
										key: 'location',
										props: { name: 'location', label: 'Location', width: 'medium' },
										children: [],
									},
								],
							},
						],
					},
					{
						type: 'Section',
						key: 'sec-field-states',
						props: { title: 'Field states', variant: 'plain', spacing: 'normal' },
						children: [
							{
								type: 'Row',
								key: 'row-states-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'Input',
										key: 'required_field',
										props: {
											name: 'required_field',
											label: 'Required field',
											required: true,
											error: 'Enter a valid email address',
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'Input',
										key: 'read_only_field',
										props: {
											name: 'read_only_field',
											label: 'Read only',
											readOnly: true,
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'Input',
										key: 'disabled_field',
										props: {
											name: 'disabled_field',
											label: 'Disabled',
											disabled: true,
											width: 'medium',
										},
										children: [],
									},
								],
							},
						],
					},
				],
			},
		],
	},
};

export function FormFieldsShowcase() {
	const [resetKey, setResetKey] = useState(0);
	const [savedAt, setSavedAt] = useState<string | null>(null);

	return (
		<div
			data-testid="form-fields-showcase"
			className="mx-auto w-full max-w-5xl rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-8"
		>
			<header className="mb-6 flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-1">
					<h1 className="text-xl font-semibold tracking-tight text-foreground">Form fields</h1>
					<p className="text-sm text-muted-foreground">
						Unified controls for schema-driven forms and record editors.
					</p>
				</div>
				<div className="flex items-center gap-2">
					{savedAt && <span className="text-xs text-muted-foreground">Saved {savedAt}</span>}
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => {
							setResetKey((k) => k + 1);
							setSavedAt(null);
						}}
					>
						Reset
					</Button>
					<Button
						type="button"
						size="sm"
						className="border-transparent bg-foreground text-background shadow-xs hover:bg-foreground/90"
						onClick={() => setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
					>
						Save
					</Button>
				</div>
			</header>
			<DocumentRenderer
				key={resetKey}
				document={FORM_FIELDS_DOCUMENT}
				registry={defaultBlockRegistry}
				initialValues={FORM_FIELDS_INITIAL_VALUES}
			/>
		</div>
	);
}
