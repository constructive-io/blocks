'use client';

import { defaultBlockRegistry, UserDirectoryProvider, type UserDirectoryFetchHandler } from '@constructive-io/blocks-ui';
import { Button } from '@constructive-io/ui';
import { DocumentRenderer } from 'blocks-renderer';
import type { UIDocument } from 'blocks-schema';
import { useState } from 'react';

const AVATAR_ADA_DATA_URI =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#18181b"/><circle cx="32" cy="24" r="11" fill="#e4e4e7"/><path d="M14 56 C14 43 22 38 32 38 C42 38 50 43 50 56 Z" fill="#a1a1aa"/></svg>',
	);

const DEMO_DIRECTORY_USERS = [
	{ member_id: 'usr_ada', full_name: 'Ada Lovelace', work_email: 'ada@analytical.io', photo_key: 'ada', role: 'Lead' },
	{ member_id: 'usr_grace', full_name: 'Grace Hopper', work_email: 'grace@navy.mil', photo_key: '', role: 'Architect' },
	{ member_id: 'usr_alan', full_name: 'Alan Turing', work_email: 'alan@bletchley.uk', photo_key: '', role: 'Staff' },
	{ member_id: 'usr_katherine', full_name: 'Katherine Johnson', work_email: 'katherine@nasa.gov', photo_key: '', role: 'Principal' },
	{ member_id: 'usr_linus', full_name: 'Linus Torvalds', work_email: 'linus@kernel.org', photo_key: '', role: 'Maintainer' },
];

const demoFetchUsers: UserDirectoryFetchHandler = async ({ query, first, after }) => {
	const needle = query.trim().toLowerCase();
	const filtered = needle
		? DEMO_DIRECTORY_USERS.filter(
				(u) =>
					u.full_name.toLowerCase().includes(needle) ||
					u.work_email.toLowerCase().includes(needle),
			)
		: DEMO_DIRECTORY_USERS;
	const startIndex = after ? Number(after) : 0;
	const slice = filtered.slice(startIndex, startIndex + first);
	const nextIndex = startIndex + slice.length;
	return {
		items: slice,
		pageInfo: {
			hasNextPage: nextIndex < filtered.length,
			endCursor: nextIndex < filtered.length ? String(nextIndex) : null,
			totalCount: filtered.length,
		},
	};
};

const demoResolveUsersByIds = async (ids: readonly string[]) =>
	DEMO_DIRECTORY_USERS.filter((u) => ids.includes(u.member_id));

const demoResolveAvatarUrl = (key: string) =>
	key === 'ada' ? AVATAR_ADA_DATA_URI : key;

const COVER_THUMBNAIL_DATA_URI =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="22" cy="22" r="7" fill="#fef08a" opacity="0.9"/><path d="M6 52 L24 30 L38 44 L48 34 L58 52 Z" fill="#0f172a" opacity="0.45"/></svg>',
	);

const MEDIA_THUMB_CRM =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#18181b"/><rect x="10" y="14" width="44" height="10" rx="3" fill="#e4e4e7"/><rect x="10" y="30" width="20" height="20" rx="3" fill="#71717a"/><rect x="34" y="30" width="20" height="20" rx="3" fill="#a1a1aa"/></svg>',
	);

const MEDIA_THUMB_DATA =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#27272a"/><rect x="12" y="36" width="8" height="16" rx="2" fill="#a1a1aa"/><rect x="24" y="26" width="8" height="26" rx="2" fill="#d4d4d8"/><rect x="36" y="16" width="8" height="36" rx="2" fill="#f4f4f5"/><rect x="48" y="30" width="6" height="22" rx="2" fill="#71717a"/></svg>',
	);

const MEDIA_THUMB_BILLING =
	'data:image/svg+xml;utf8,' +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#09090b"/><rect x="10" y="16" width="44" height="32" rx="5" fill="#27272a" stroke="#71717a" stroke-width="2"/><rect x="16" y="26" width="16" height="4" rx="2" fill="#f4f4f5"/><rect x="16" y="35" width="28" height="4" rx="2" fill="#71717a"/></svg>',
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
	related_records: [],
	billing_profile: 'bp_ent',
	project_milestones: ['ms_alpha', 'ms_beta'],
	team_memberships: [{ id: 'tm_eng', meta: { role: 'lead' } }],
	parent_org_unit: 'ou_root',
	service_zone: { targetId: 'zone_sf', operator: 'st_dwithin', distance: 25, unit: 'km' },
	linked_object: null,
	assignee: 'ada',
	team: ['ada', 'grace', 'alan', 'katherine', 'linus'],
	template_asset: null,
	autocomplete_region: '',
	notifications: true,
	visibility: 'workspace',
	channels: ['email', 'slack'],
	rating: 4,
	color: '#18181b',
	view: 'list',
	rich_text: 'Write formatted notes, lists, and links...',
	attachment: null,
	image: { name: 'cover-photo.png', url: COVER_THUMBNAIL_DATA_URI },
	directory_owner: 'usr_ada',
	directory_reviewers: ['usr_ada', 'usr_grace'],
	profile_avatar: AVATAR_ADA_DATA_URI,
	empty_profile_avatar: null,
	json_payload: '{"retries": 3, "timeout": 5000}',
	location: 'San Francisco, CA',
	complete_field: 'verified@constructive.io',
	required_field: 'invalid-email',
	read_only_field: '2000.00',
	disabled_field: 'Cannot edit',
	utm_campaign: 'spring-launch',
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
											targetTable: 'projects',
											allowCreate: true,
											width: 'medium',
											options: [
												{
													value: 'q2_launch',
													label: 'Q2 Product Launch',
													subtitle: 'projects · Active',
													badge: 'FK',
												},
												{
													value: 'design_system',
													label: 'Unified Design System',
													subtitle: 'projects · Core UI',
													badge: 'FK',
												},
												{
													value: 'data_sheets',
													label: 'Data Sheets Import',
													subtitle: 'projects · Pipeline',
													badge: 'FK',
												},
											],
										},
										children: [],
									},
									{
										type: 'AvatarPicker',
										key: 'assignee',
										props: {
											name: 'assignee',
											label: 'Avatar / person',
											placeholder: 'Select person',
											width: 'medium',
											options: [
												{ value: 'ada', label: 'Ada Lovelace', subtitle: 'ada@analytical.io', initials: 'AL' },
												{ value: 'grace', label: 'Grace Hopper', subtitle: 'grace@navy.mil', initials: 'GH' },
												{ value: 'alan', label: 'Alan Turing', subtitle: 'alan@bletchley.uk', initials: 'AT' },
												{ value: 'katherine', label: 'Katherine Johnson', subtitle: 'katherine@nasa.gov', initials: 'KJ' },
											],
										},
										children: [],
									},
									{
										type: 'AvatarPicker',
										key: 'team',
										props: {
											name: 'team',
											label: 'Team (multi-select)',
											multiple: true,
											maxVisible: 3,
											width: 'medium',
											options: [
												{ value: 'ada', label: 'Ada Lovelace', subtitle: 'Engineering Lead', initials: 'AL' },
												{ value: 'grace', label: 'Grace Hopper', subtitle: 'Systems Architect', initials: 'GH' },
												{ value: 'alan', label: 'Alan Turing', subtitle: 'Research', initials: 'AT' },
												{ value: 'katherine', label: 'Katherine Johnson', subtitle: 'Analytics', initials: 'KJ' },
												{ value: 'linus', label: 'Linus Torvalds', subtitle: 'Infrastructure', initials: 'LT' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-relations-2',
								props: { gap: 'normal' },
								children: [
									{
										type: 'RelationPicker',
										key: 'related_records',
										props: {
											name: 'related_records',
											label: 'Related records (M:N)',
											multiple: true,
											targetTable: 'accounts',
											placeholder: 'Link records',
											width: 'medium',
											options: [
												{ value: 'acc_acme', label: 'Acme Corp', subtitle: 'acme.io · Enterprise', badge: 'US' },
												{ value: 'acc_northwind', label: 'Northwind Traders', subtitle: 'northwind.co · Growth', badge: 'EU' },
												{ value: 'acc_globex', label: 'Globex Systems', subtitle: 'globex.dev · Starter', badge: 'APAC' },
											],
										},
										children: [],
									},
									{
										type: 'PolymorphicRef',
										key: 'linked_object',
										props: {
											name: 'linked_object',
											label: 'Polymorphic reference',
											placeholder: 'Link database object',
											width: 'medium',
											targets: [
												{
													table: 'orders',
													label: 'Orders',
													options: [
														{ value: 'ord_1042', label: 'Order #1042', subtitle: 'Acme Corp · $1,240.00' },
														{ value: 'ord_1043', label: 'Order #1043', subtitle: 'Northwind · $480.00' },
													],
												},
												{
													table: 'invoices',
													label: 'Invoices',
													options: [
														{ value: 'inv_2026_09', label: 'INV-2026-09', subtitle: 'Paid · Net 30' },
														{ value: 'inv_2026_10', label: 'INV-2026-10', subtitle: 'Pending · Due May 1' },
													],
												},
												{
													table: 'projects',
													label: 'Projects',
													options: [
														{ value: 'prj_apollo', label: 'Apollo Launch', subtitle: 'Q2 milestone' },
													],
												},
											],
										},
										children: [],
									},
									{
										type: 'MediaOptionPicker',
										key: 'template_asset',
										props: {
											name: 'template_asset',
											label: 'Image + text search',
											placeholder: 'Select template',
											width: 'medium',
											options: [
												{
													value: 'tpl_crm',
													label: 'CRM Workspace',
													subtitle: 'Contacts, deals & pipelines',
													badge: 'Starter',
													imageUrl: MEDIA_THUMB_CRM,
												},
												{
													value: 'tpl_analytics',
													label: 'Analytics Hub',
													subtitle: 'Metrics, cohorts & funnels',
													badge: 'SQL',
													imageUrl: MEDIA_THUMB_DATA,
												},
												{
													value: 'tpl_billing',
													label: 'Billing Console',
													subtitle: 'Plans, invoices & usage',
													badge: 'Stripe',
													imageUrl: MEDIA_THUMB_BILLING,
												},
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-autocomplete',
								props: { gap: 'normal' },
								children: [
									{
										type: 'Autocomplete',
										key: 'autocomplete_region',
										props: {
											name: 'autocomplete_region',
											label: 'Autocomplete (creatable)',
											placeholder: 'Search or create region...',
											creatable: true,
											width: 'medium',
											options: [
												{ value: 'us-west-2', label: 'San Francisco, US', subtitle: 'us-west-2 · Primary', badge: '12ms' },
												{ value: 'eu-central-1', label: 'Frankfurt, DE', subtitle: 'eu-central-1 · GDPR', badge: '28ms' },
												{ value: 'eu-east-1', label: 'Kyiv, Ukraine', subtitle: 'eu-east-1 · Edge', badge: '34ms' },
												{ value: 'ap-northeast-1', label: 'Tokyo, JP', subtitle: 'ap-northeast-1 · APAC', badge: '65ms' },
											],
										},
										children: [],
									},
									{
										type: 'HasOnePicker',
										key: 'billing_profile',
										props: {
											name: 'billing_profile',
											label: 'Has-one (1:1 profile)',
											targetTable: 'billing_profiles',
											allowCreate: true,
											width: 'medium',
											queryParams: { selectFields: ['id', 'name', 'terms'], first: 20 },
											options: [
												{ value: 'bp_ent', label: 'Enterprise USD', subtitle: 'Net 30 · Auto-pay', badge: 'Active' },
												{ value: 'bp_pro', label: 'Growth EUR', subtitle: 'SEPA · Monthly', badge: 'Active' },
											],
										},
										children: [],
									},
									{
										type: 'HierarchyPicker',
										key: 'parent_org_unit',
										props: {
											name: 'parent_org_unit',
											label: 'Hierarchy (self-ref tree)',
											targetTable: 'org_units',
											parentField: 'parent_id',
											currentRecordId: 'ou_eng',
											width: 'medium',
											options: [
												{ value: 'ou_root', label: 'Constructive Corp', subtitle: 'HQ', parentId: null },
												{ value: 'ou_eng', label: 'Engineering', subtitle: 'Current node', parentId: 'ou_root' },
												{ value: 'ou_platform', label: 'Platform Team', subtitle: 'Blocked cycle', parentId: 'ou_eng' },
												{ value: 'ou_design', label: 'Design Systems', subtitle: 'UI & Blocks', parentId: 'ou_root' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-node-relations',
								props: { gap: 'normal' },
								children: [
									{
										type: 'HasManyPicker',
										key: 'project_milestones',
										props: {
											name: 'project_milestones',
											label: 'Has-many (1:N child records)',
											targetTable: 'milestones',
											foreignKeyField: 'project_id',
											allowCreate: true,
											width: 'medium',
											queryParams: { selectFields: ['id', 'title', 'due_date'], first: 10, subselectionCount: 5 },
											options: [
												{ value: 'ms_alpha', label: 'Alpha Cut', subtitle: 'Due May 12 · 4 tasks', badge: 'On track' },
												{ value: 'ms_beta', label: 'Beta Freeze', subtitle: 'Due May 28 · 7 tasks', badge: 'Planned' },
												{ value: 'ms_ga', label: 'GA Release', subtitle: 'Due Jun 15 · 12 tasks', badge: 'Target' },
											],
										},
										children: [],
									},
									{
										type: 'ManyToManyPicker',
										key: 'team_memberships',
										props: {
											name: 'team_memberships',
											label: 'Many-to-many (M:N junction)',
											targetTable: 'teams',
											junctionTable: 'user_teams',
											width: 'medium',
											junctionFields: [
												{ name: 'role', label: 'Role', type: 'select', options: ['member', 'lead', 'admin'] },
											],
											options: [
												{ value: 'tm_eng', label: 'Core Engineering', subtitle: '14 members' },
												{ value: 'tm_data', label: 'Data Sheets', subtitle: '6 members' },
												{ value: 'tm_infra', label: 'Infrastructure', subtitle: '8 members' },
											],
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-choice-spatial-relation',
								props: { gap: 'normal' },
								children: [
									{
										type: 'SpatialRelationPicker',
										key: 'service_zone',
										props: {
											name: 'service_zone',
											label: 'Spatial relation (PostGIS)',
											targetTable: 'service_zones',
											sourceGeometryField: 'location',
											targetGeometryField: 'boundary',
											defaultOperator: 'st_dwithin',
											width: 'medium',
											options: [
												{ value: 'zone_sf', label: 'SF Bay Area', subtitle: 'POLYGON · SRID 4326', badge: 'CA' },
												{ value: 'zone_nyc', label: 'NYC Metro', subtitle: 'MULTIPOLYGON · SRID 4326', badge: 'NY' },
												{ value: 'zone_ldn', label: 'Greater London', subtitle: 'POLYGON · SRID 4326', badge: 'UK' },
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
								key: 'row-avatar-upload-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'AvatarUpload',
										key: 'profile_avatar',
										props: {
											name: 'profile_avatar',
											label: 'Profile avatar (populated)',
											avatarSize: 'md',
											fallbackName: 'Ada Lovelace',
											allowExternalUrl: true,
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'AvatarUpload',
										key: 'empty_profile_avatar',
										props: {
											name: 'empty_profile_avatar',
											label: 'Profile avatar (empty initials fallback)',
											avatarSize: 'lg',
											initials: 'GH',
											allowExternalUrl: true,
											width: 'medium',
										},
										children: [],
									},
								],
							},
							{
								type: 'Row',
								key: 'row-user-directory-1',
								props: { gap: 'normal' },
								children: [
									{
										type: 'UserPicker',
										key: 'directory_owner',
										props: {
											name: 'directory_owner',
											label: 'User directory (cursor paginated)',
											userSource: 'org_members',
											idField: 'member_id',
											nameField: 'full_name',
											subtitleField: 'work_email',
											avatarField: 'photo_key',
											showSourceBadge: true,
											queryParams: { first: 3 },
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'UserPicker',
										key: 'directory_reviewers',
										props: {
											name: 'directory_reviewers',
											label: 'Reviewers (multi-select directory)',
											multiple: true,
											userSource: 'org_members',
											idField: 'member_id',
											nameField: 'full_name',
											subtitleField: 'work_email',
											avatarField: 'photo_key',
											showSourceBadge: true,
											queryParams: { first: 3 },
											maxVisible: 3,
											width: 'medium',
										},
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
										key: 'complete_field',
										props: {
											name: 'complete_field',
											label: 'Complete',
											valid: true,
											helperText: 'Verified against workspace directory',
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'Input',
										key: 'required_field',
										props: {
											name: 'required_field',
											label: 'Error',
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
											suffix: 'EUR',
											helperText: 'Computed from invoice total',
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
											helperText: 'Managed by identity provider',
											width: 'medium',
										},
										children: [],
									},
									{
										type: 'Input',
										key: 'utm_campaign',
										props: {
											name: 'utm_campaign',
											hidden: true,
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
			<UserDirectoryProvider
				sources={{
					org_members: {
						table: 'org_members',
						fetchUsers: demoFetchUsers,
						resolveUsersByIds: demoResolveUsersByIds,
						resolveAvatarUrl: demoResolveAvatarUrl,
						fieldMapping: {
							idField: 'member_id',
							nameField: 'full_name',
							subtitleField: 'work_email',
							avatarField: 'photo_key',
						},
					},
				}}
				resolveAvatarUrl={demoResolveAvatarUrl}
			>
				<DocumentRenderer
					key={resetKey}
					document={FORM_FIELDS_DOCUMENT}
					registry={defaultBlockRegistry}
					initialValues={FORM_FIELDS_INITIAL_VALUES}
				/>
			</UserDirectoryProvider>
		</div>
	);
}
