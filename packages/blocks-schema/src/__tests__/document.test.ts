import { describe, expect, it } from 'vitest';

import { createDocument, isUIDocument } from '../envelope';
import { toDocumentJsonSchema } from '../json-schema';
import {
	collectDefaultValues,
	collectFieldConstraints,
	collectFieldNames,
	isContainerNodeType,
	isKnownNodeType,
	isWidgetNodeType,
	type UINode,
} from '../node';
import { validateField } from '../validation';
import { parseDocument, parseNode, safeParseDocument } from '../zod';

function node(partial: Partial<UINode> & Pick<UINode, 'type' | 'key'>): UINode {
	return { props: {}, children: [], ...partial };
}

const page = node({
	type: 'Form',
	key: 'root',
	children: [
		node({
			type: 'Grid',
			key: 'grid',
			props: { columns: 2 },
			children: [
				node({ type: 'Input', key: 'title', props: { name: 'title', required: true, defaultValue: 'hi' } }),
				node({ type: 'NumberInput', key: 'count', props: { name: 'count', constraints: { maxValue: 10 } } }),
				node({ type: 'Button', key: 'submit', props: { text: 'Save' } }),
			],
		}),
	],
});

describe('envelope', () => {
	it('creates and recognizes a document', () => {
		const document = createDocument(page, { id: 'doc-1', meta: { title: 'Doc' } });
		expect(document).toMatchObject({ formatVersion: '1.0', type: 'UISchema', id: 'doc-1' });
		expect(isUIDocument(document)).toBe(true);
	});

	it('rejects non-documents', () => {
		expect(isUIDocument(null)).toBe(false);
		expect(isUIDocument({ type: 'UISchema', formatVersion: '1.0' })).toBe(false);
		expect(isUIDocument({ type: 'Other', formatVersion: '1.0', page })).toBe(false);
	});
});

describe('node helpers', () => {
	it('collects field names, defaults and constraints', () => {
		expect(collectFieldNames(page)).toEqual(['title', 'count']);
		expect(collectDefaultValues(page)).toEqual({ title: 'hi' });
		expect(collectFieldConstraints(page)).toEqual({
			title: { constraints: undefined, required: true },
			count: { constraints: { maxValue: 10 }, required: undefined },
		});
	});
});

describe('zod schemas', () => {
	it('parses a valid document and fills node defaults', () => {
		const parsed = parseDocument(createDocument(page, { id: 'doc-1' }));
		expect(parsed.page.children).toHaveLength(1);

		const bare = parseNode({ type: 'Input', key: 'solo' });
		expect(bare).toEqual({ type: 'Input', key: 'solo', props: {}, children: [] });
	});

	it('keeps unknown node types and extra props', () => {
		const parsed = parseNode({ type: 'MyBespokeBlock', key: 'x', props: { anything: 1 } });
		expect(parsed.type).toBe('MyBespokeBlock');
		expect(parsed.props.anything).toBe(1);
	});

	it('reports invalid documents instead of throwing', () => {
		const result = safeParseDocument({ formatVersion: '2.0', type: 'UISchema', id: 'x', page });
		expect(result.success).toBe(false);
	});

	it('rejects a node without a key', () => {
		expect(() => parseNode({ type: 'Input', key: '' })).toThrow();
	});

	it('recognizes Row as a container and validates named layout and tone props', () => {
		expect(isContainerNodeType('Row')).toBe(true);
		expect(isKnownNodeType('Row')).toBe(true);

		const rowDoc = createDocument(
			node({
				type: 'Form',
				key: 'form',
				children: [
					node({
						type: 'Section',
						key: 'details',
						props: { spacing: 'normal' },
						children: [
							node({
								type: 'Row',
								key: 'row-0',
								props: { gap: 'normal', align: 'start' },
								children: [
									node({ type: 'Select', key: 'status', props: { name: 'status', width: 'medium', tone: 'info' } }),
									node({ type: 'Select', key: 'review_status', props: { name: 'review_status', width: 'medium' } }),
									node({ type: 'Select', key: 'priority', props: { name: 'priority', width: 'small' } }),
									node({ type: 'DatePicker', key: 'due_on', props: { name: 'due_on', width: 'small' } }),
								],
							}),
						],
					}),
				],
			}),
			{ id: 'row-doc' },
		);

		const parsed = parseDocument(rowDoc);
		expect(collectFieldNames(parsed.page)).toEqual(['status', 'review_status', 'priority', 'due_on']);
		expect(toDocumentJsonSchema()).toBeDefined();
	});

	it('recognizes composable auth and security widget and block nodes', () => {
		for (const widgetType of ['TurnstileField', 'OtpInput', 'AccessControlField', 'ApiKeyField']) {
			expect(isWidgetNodeType(widgetType)).toBe(true);
			expect(isKnownNodeType(widgetType)).toBe(true);
		}
		for (const containerType of ['AuthGate', 'SignInPrompt']) {
			expect(isContainerNodeType(containerType)).toBe(true);
			expect(isWidgetNodeType(containerType)).toBe(false);
			expect(isKnownNodeType(containerType)).toBe(true);
		}
		for (const blockType of ['MagicLinkCard', 'TotpSetupCard']) {
			expect(isWidgetNodeType(blockType)).toBe(false);
			expect(isKnownNodeType(blockType)).toBe(true);
		}

		const authDoc = createDocument(
			node({
				type: 'Form',
				key: 'security-form',
				children: [
					node({ type: 'AccessControlField', key: 'access', props: { name: 'access', label: 'Access' } }),
					node({ type: 'TurnstileField', key: 'turnstile', props: { name: 'turnstile_token', label: 'Verification' } }),
					node({ type: 'OtpInput', key: 'otp', props: { name: 'otp_code', channel: 'email' } }),
					node({ type: 'ApiKeyField', key: 'api-key', props: { name: 'api_key', scopes: ['read:records'] } }),
					node({ type: 'MagicLinkCard', key: 'magic', props: { title: 'Magic link' } }),
					node({ type: 'AuthGate', key: 'gate', props: { loginPath: '/login', nextPath: '/forms/intake' } }),
					node({ type: 'TotpSetupCard', key: 'totp', props: { secret: 'JBSWY3DPEHPK3PXP' } }),
				],
			}),
			{ id: 'auth-doc' },
		);

		const parsed = parseDocument(authDoc);
		expect(collectFieldNames(parsed.page)).toEqual(['access', 'turnstile_token', 'otp_code', 'api_key']);
		expect(() => parseNode({ type: 'TurnstileField', key: 'bad', props: { className: 'p-4' } })).toThrow();
	});

	it('recognizes all 8 developer infrastructure fields and structured defaults', () => {
		const devFields = [
			'CronScheduleField',
			'EnvVarsField',
			'JsonSchemaField',
			'WebhookField',
			'BranchPickerField',
			'SecretRefField',
			'RetryPolicyField',
			'ReleaseRolloutField',
		] as const;

		for (const fieldType of devFields) {
			expect(isKnownNodeType(fieldType)).toBe(true);
		}

		const devDoc = createDocument(
			node({
				type: 'Form',
				key: 'infra-form',
				children: [
					node({
						type: 'CronScheduleField',
						key: 'schedule',
						props: { name: 'schedule', defaultValue: { expression: '0 9 * * 1-5', timezone: 'UTC' } },
					}),
					node({
						type: 'EnvVarsField',
						key: 'env',
						props: { name: 'env', defaultValue: [{ id: '1', key: 'NODE_ENV', value: 'production' }] },
					}),
					node({ type: 'JsonSchemaField', key: 'payload_schema', props: { name: 'payload_schema' } }),
					node({ type: 'WebhookField', key: 'webhook', props: { name: 'webhook' } }),
					node({ type: 'BranchPickerField', key: 'branch', props: { name: 'branch', defaultValue: 'staging' } }),
					node({ type: 'SecretRefField', key: 'secret', props: { name: 'secret' } }),
					node({ type: 'RetryPolicyField', key: 'retry', props: { name: 'retry' } }),
					node({ type: 'ReleaseRolloutField', key: 'rollout', props: { name: 'rollout' } }),
				],
			}),
			{ id: 'infra-doc' },
		);

		const parsed = parseDocument(devDoc);
		expect(collectFieldNames(parsed.page)).toEqual([
			'schedule',
			'env',
			'payload_schema',
			'webhook',
			'branch',
			'secret',
			'retry',
			'rollout',
		]);
		expect(collectDefaultValues(parsed.page)).toEqual({
			schedule: { expression: '0 9 * * 1-5', timezone: 'UTC' },
			env: [{ id: '1', key: 'NODE_ENV', value: 'production' }],
			branch: 'staging',
		});
	});

	it('rejects raw CSS values, style objects, and className strings', () => {
		expect(() => parseNode({ type: 'Input', key: 'a', props: { width: '240px' } })).toThrow();
		expect(() => parseNode({ type: 'Row', key: 'r', props: { gap: '16px' } })).toThrow();
		expect(() => parseNode({ type: 'Row', key: 'r', props: { align: 'flex-start' } })).toThrow();
		expect(() => parseNode({ type: 'Section', key: 's', props: { spacing: '20px' } })).toThrow();
		expect(() => parseNode({ type: 'Select', key: 't', props: { tone: '#ff0000' } })).toThrow();
		expect(() => parseNode({ type: 'Input', key: 's', props: { style: { width: '160px' } } })).toThrow();
		expect(() => parseNode({ type: 'Input', key: 'c', props: { className: 'w-40' } })).toThrow();
	});

	it('recognizes all 8 spatial widget node types with structured defaultValue', () => {
		const spatialDoc = createDocument(
			node({
				type: 'Form',
				key: 'spatial-form',
				children: [
					node({ type: 'FloorPlanField', key: 'fp', props: { name: 'floor_plan', defaultValue: { zoneId: 'office' } } }),
					node({ type: 'RouteField', key: 'rt', props: { name: 'route', defaultValue: { type: 'LineString', coordinates: [[0, 0], [10, 10]] } } }),
					node({ type: 'Rotation3DField', key: 'rot', props: { name: 'rotation', defaultValue: { x: 25, y: -30, z: 45 } } }),
					node({ type: 'LightDirectionField', key: 'ld', props: { name: 'light', defaultValue: { angle: 132, elevation: 66 } } }),
					node({ type: 'AnchorPointField', key: 'ap', props: { name: 'anchor', defaultValue: 'top-right' } }),
					node({ type: 'Dimensions3DField', key: 'dim', props: { name: 'dimensions', defaultValue: { length: 40, width: 30, height: 20, unit: 'cm' } } }),
					node({ type: 'CameraAngleField', key: 'cam', props: { name: 'camera', defaultValue: { fov: 65, heading: 0 } } }),
					node({ type: 'ElevationProfileField', key: 'el', props: { name: 'elevation', defaultValue: { distance: 6.2, elevation: 840 } } }),
				],
			}),
			{ id: 'spatial-doc' },
		);

		const parsed = parseDocument(spatialDoc);
		expect(collectFieldNames(parsed.page)).toEqual([
			'floor_plan',
			'route',
			'rotation',
			'light',
			'anchor',
			'dimensions',
			'camera',
			'elevation',
		]);
		expect(collectDefaultValues(parsed.page)).toMatchObject({
			anchor: 'top-right',
			rotation: { x: 25, y: -30, z: 45 },
		});
		expect(isKnownNodeType('FloorPlanField')).toBe(true);
		expect(isKnownNodeType('ElevationProfileField')).toBe(true);
	});

	it('recognizes all unified form field widget types and validates typed options and states', () => {
		const unifiedDoc = createDocument(
			node({
				type: 'Form',
				key: 'unified',
				children: [
					node({ type: 'QuantityInput', key: 'qty', props: { name: 'qty', defaultValue: 12, width: 'small' } }),
					node({
						type: 'CurrencyInput',
						key: 'budget',
						props: { name: 'budget', defaultValue: { amount: 2500, currency: 'USD' } },
					}),
					node({ type: 'SliderInput', key: 'progress', props: { name: 'progress', defaultValue: 65 } }),
					node({
						type: 'DateRangePicker',
						key: 'dates',
						props: { name: 'dates', defaultValue: { start: '2027-05-12', end: '2027-05-16' } },
					}),
					node({
						type: 'TagInput',
						key: 'tags',
						props: {
							name: 'tags',
							defaultValue: ['design', 'ui'],
							options: [
								{ value: 'design', label: 'Design', tone: 'violet' },
								{ value: 'ui', label: 'UI', tone: 'success' },
							],
						},
					}),
					node({ type: 'RelationPicker', key: 'project', props: { name: 'project', defaultValue: 'ae' } }),
					node({ type: 'AssigneePicker', key: 'assignee', props: { name: 'assignee', defaultValue: 'ada' } }),
					node({ type: 'TeamPicker', key: 'team', props: { name: 'team', defaultValue: ['a', 'b', 'c'] } }),
					node({
						type: 'CheckboxGroup',
						key: 'options',
						props: { name: 'options', orientation: 'horizontal', defaultValue: ['pin'], options: ['pin', 'archive'] },
					}),
					node({ type: 'RatingInput', key: 'rating', props: { name: 'rating', defaultValue: 4 } }),
					node({ type: 'ColorPicker', key: 'color', props: { name: 'color', defaultValue: '#01A1FF' } }),
					node({ type: 'ColorTokenField', key: 'tone', props: { name: 'tone', variant: 'tokens', defaultValue: 'blue' } }),
					node({ type: 'SegmentedControl', key: 'view', props: { name: 'view', defaultValue: 'list' } }),
					node({ type: 'RichTextEditor', key: 'rich', props: { name: 'rich', defaultValue: 'Review' } }),
					node({ type: 'ImageUpload', key: 'image', props: { name: 'image', defaultValue: { name: 'coast.jpg', url: '' } } }),
					node({ type: 'LocationInput', key: 'location', props: { name: 'location', defaultValue: 'San Francisco, CA' } }),
					node({ type: 'Input', key: 'ro', props: { name: 'ro', readOnly: true, defaultValue: 'REC-1042' } }),
					node({ type: 'Input', key: 'err', props: { name: 'err', required: true, error: 'Enter a value' } }),
				],
			}),
			{ id: 'unified-form-fields' },
		);

		const parsed = parseDocument(unifiedDoc);
		expect(collectFieldNames(parsed.page)).toHaveLength(18);
		expect(() =>
			parseNode({
				type: 'Select',
				key: 'bad-opt',
				props: { options: [{ value: 'a', tone: 'not-a-tone' }] },
			}),
		).toThrow();
		expect(() =>
			parseNode({
				type: 'CheckboxGroup',
				key: 'bad-orient',
				props: { orientation: 'diagonal' },
			}),
		).toThrow();
	});
	it('recognizes logic and scheduling widget node types with structured default values', () => {
		const logicTypes = [
			'WeeklySchedule',
			'TimeZoneOverlap',
			'AvailabilitySlots',
			'DurationPicker',
			'ConditionBuilder',
			'FormulaField',
			'FieldMapping',
			'PermissionsMatrix',
			'KeyValuePairs',
			'RecordTree',
			'RangeSlider',
			'SignaturePad',
			'SlugField',
		] as const;

		for (const type of logicTypes) {
			expect(isKnownNodeType(type)).toBe(true);
		}

		const doc = createDocument(
			node({
				type: 'Form',
				key: 'logic-form',
				children: [
					node({
						type: 'WeeklySchedule',
						key: 'schedule',
						props: { name: 'schedule', defaultValue: { days: ['mon', 'wed', 'fri'], startTime: '09:00', endTime: '17:00' } },
					}),
					node({
						type: 'RangeSlider',
						key: 'budget',
						props: { name: 'budget', defaultValue: [20, 80] },
					}),
					node({
						type: 'SlugField',
						key: 'slug',
						props: { name: 'slug', defaultValue: 'launch-plan' },
					}),
				],
			}),
			{ id: 'logic-doc' },
		);

		const parsed = parseDocument(doc);
		expect(collectFieldNames(parsed.page)).toEqual(['schedule', 'budget', 'slug']);
		expect(collectDefaultValues(parsed.page)).toEqual({
			schedule: { days: ['mon', 'wed', 'fri'], startTime: '09:00', endTime: '17:00' },
			budget: [20, 80],
			slug: 'launch-plan',
		});
	});

	it('validates relational, polymorphic, avatar, media-option, autocomplete, and hidden field props', () => {
		const pickerDoc = createDocument(
			node({
				type: 'Form',
				key: 'form',
				children: [
					node({
						type: 'RelationPicker',
						key: 'account_id',
						props: {
							name: 'account_id',
							label: 'Account',
							targetTable: 'accounts',
							valueField: 'id',
							labelField: 'name',
							subtitleField: 'domain',
							allowCreate: true,
							relation: { table: 'accounts', field: 'id' },
							options: [{ value: 'acc_1', label: 'Acme Corp', subtitle: 'acme.io', badge: 'Enterprise' }],
						},
					}),
					node({
						type: 'PolymorphicRef',
						key: 'linked_object',
						props: {
							name: 'linked_object',
							label: 'Linked object',
							targets: [
								{
									table: 'orders',
									label: 'Orders',
									options: [{ value: 'ord_1', label: 'Order #1042', subtitle: '$1,240.00' }],
								},
								{
									table: 'invoices',
									label: 'Invoices',
									options: [{ value: 'inv_1', label: 'INV-2026-09' }],
								},
							],
						},
					}),
					node({
						type: 'AvatarPicker',
						key: 'reviewers',
						props: {
							name: 'reviewers',
							label: 'Reviewers',
							multiple: true,
							options: [{ value: 'usr_1', label: 'Ada Lovelace', subtitle: 'ada@analytical.io', initials: 'AL' }],
						},
					}),
					node({
						type: 'MediaOptionPicker',
						key: 'template_id',
						props: {
							name: 'template_id',
							label: 'Template',
							options: [
								{
									value: 'tpl_1',
									label: 'SaaS Starter',
									subtitle: 'Next.js + Postgres',
									badge: 'Popular',
									imageUrl: 'https://example.com/tpl.png',
								},
							],
						},
					}),
					node({
						type: 'Autocomplete',
						key: 'category',
						props: {
							name: 'category',
							label: 'Category',
							creatable: true,
							options: [{ value: 'analytics', label: 'Analytics' }],
						},
					}),
					node({
						type: 'Input',
						key: 'utm_source',
						props: { name: 'utm_source', hidden: true, defaultValue: 'partner' },
					}),
				],
			}),
			{ id: 'relational-pickers' },
		);

		const parsed = parseDocument(pickerDoc);
		expect(collectFieldNames(parsed.page)).toEqual([
			'account_id',
			'linked_object',
			'reviewers',
			'template_id',
			'category',
			'utm_source',
		]);
		expect(isKnownNodeType('PolymorphicRef')).toBe(true);
		expect(isKnownNodeType('AvatarPicker')).toBe(true);
		expect(isKnownNodeType('MediaOptionPicker')).toBe(true);
		expect(isKnownNodeType('Autocomplete')).toBe(true);
	});

	it('recognizes FormWizard and FormStep as containers and validates wizard props', () => {
		expect(isContainerNodeType('FormWizard')).toBe(true);
		expect(isContainerNodeType('FormStep')).toBe(true);
		expect(isKnownNodeType('FormWizard')).toBe(true);
		expect(isKnownNodeType('FormStep')).toBe(true);

		const wizardDoc = createDocument(
			node({
				type: 'FormWizard',
				key: 'wizard',
				props: {
					title: 'Join Our Team',
					subtitle: "We're excited to learn more about you",
					progressVariant: 'numbered-with-bar',
					allowStepJump: true,
					continueLabel: 'Continue',
					backLabel: 'Back',
					submitLabel: 'Submit',
					showReview: true,
				},
				children: [
					node({
						type: 'FormStep',
						key: 'step-1',
						props: { id: 'basic', title: 'Basic Information' },
						children: [
							node({
								type: 'Row',
								key: 'row-1',
								props: { gap: 'normal' },
								children: [
									node({ type: 'Input', key: 'first_name', props: { name: 'first_name', required: true, width: 'medium' } }),
									node({ type: 'Input', key: 'last_name', props: { name: 'last_name', required: true, width: 'medium' } }),
								],
							}),
						],
					}),
					node({
						type: 'FormStep',
						key: 'step-2',
						props: { id: 'extras', title: 'Extras', description: 'Optional notes', optional: true },
						children: [
							node({ type: 'Textarea', key: 'notes', props: { name: 'notes' } }),
						],
					}),
				],
			}),
			{ id: 'wizard-doc' },
		);

		const parsed = parseDocument(wizardDoc);
		expect(collectFieldNames(parsed.page)).toEqual(['first_name', 'last_name', 'notes']);
		expect(collectFieldConstraints(parsed.page).first_name?.required).toBe(true);

		expect(() =>
			parseNode({
				type: 'FormWizard',
				key: 'bad-wizard',
				props: { progressVariant: 'invalid-variant' },
			}),
		).toThrow();
		expect(() =>
			parseNode({
				type: 'FormWizard',
				key: 'styled-wizard',
				props: { className: 'p-4' },
			}),
		).toThrow();
	});

	it('accepts essential form field variant widgets and rich option metadata', () => {
		const doc = createDocument(
			node({
				type: 'Form',
				key: 'variants-form',
				children: [
					node({
						type: 'MaskedInput',
						key: 'license',
						props: { name: 'license', preset: 'license-key' },
					}),
					node({
						type: 'CreditCardInput',
						key: 'card',
						props: { name: 'card', showAcceptedBrands: true },
					}),
					node({
						type: 'PasswordStrengthInput',
						key: 'secret',
						props: { name: 'secret', showRequirements: true },
					}),
					node({
						type: 'NumberRangeInput',
						key: 'budget',
						props: { name: 'budget', min: 0, max: 500, unit: 'USD' },
					}),
					node({
						type: 'MultiSelect',
						key: 'regions',
						props: {
							name: 'regions',
							maxSelected: 3,
							options: [
								{ value: 'us-east', label: 'US East', group: 'Americas', badge: 'Primary' },
								{ value: 'eu-west', label: 'EU West', group: 'Europe', description: 'Dublin' },
							],
						},
					}),
					node({
						type: 'RadioGroup',
						key: 'plan',
						props: {
							name: 'plan',
							variant: 'card',
							options: [
								{ value: 'pro', label: 'Pro', description: 'Unlimited projects', badge: 'Popular' },
							],
						},
					}),
					node({
						type: 'DeliveryMethod',
						key: 'shipping',
						props: {
							name: 'shipping',
							options: [
								{ value: 'dhl', label: 'DHL Standard', carrier: 'dhl', eta: '2-5 working days', price: '4.95 USD' },
							],
						},
					}),
					node({
						type: 'ConsentCheckbox',
						key: 'terms',
						props: {
							name: 'terms',
							label: 'I agree to the',
							links: [{ label: 'terms and conditions', href: 'https://example.com/terms' }],
							required: true,
						},
					}),
				],
			}),
			{ id: 'essential-form-variants' },
		);

		const parsed = parseDocument(doc);
		expect(collectFieldNames(parsed.page)).toEqual([
			'license',
			'card',
			'secret',
			'budget',
			'regions',
			'plan',
			'shipping',
			'terms',
		]);
	});

	it('recognizes decorative form blocks as non-input blocks and Matrix/Draw/Video/Audio as widgets', () => {
		const decorativeTypes = ['FormTitle', 'StaticText', 'StaticImage', 'StaticVideo', 'FormDivider', 'FormSpacer'];
		for (const type of decorativeTypes) {
			expect(isKnownNodeType(type)).toBe(true);
			expect(isWidgetNodeType(type)).toBe(false);
		}

		const widgetTypes = ['MatrixField', 'DrawField', 'VideoUploadField', 'AudioUploadField'];
		for (const type of widgetTypes) {
			expect(isKnownNodeType(type)).toBe(true);
			expect(isWidgetNodeType(type)).toBe(true);
		}

		const surveyDoc = createDocument(
			node({
				type: 'Form',
				key: 'ergonomic-form',
				children: [
					node({
						type: 'FormTitle',
						key: 'heading',
						props: { title: 'Ergonomic Check', subtitle: 'Workstation assessment', size: 'lg', align: 'left' },
					}),
					node({
						type: 'StaticText',
						key: 'notice',
						props: { content: 'Answer every section accurately.', tone: 'info' },
					}),
					node({
						type: 'StaticImage',
						key: 'diagram',
						props: { src: 'https://example.com/posture.png', alt: 'Posture guide', aspectRatio: '16:9', variant: 'framed' },
					}),
					node({
						type: 'StaticVideo',
						key: 'walkthrough',
						props: { src: 'https://example.com/walkthrough.mp4', caption: 'Setup walkthrough', controls: true },
					}),
					node({ type: 'FormDivider', key: 'sep', props: { label: 'Assessment' } }),
					node({ type: 'FormSpacer', key: 'sp', props: { size: 'md' } }),
					node({
						type: 'MatrixField',
						key: 'ergonomics',
						props: {
							name: 'ergonomics',
							label: 'Workstation comfort',
							mode: 'single',
							rows: [{ id: 'chair', label: 'Chair height' }],
							columns: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }],
						},
					}),
					node({ type: 'DrawField', key: 'sketch', props: { name: 'sketch', label: 'Desk layout' } }),
					node({ type: 'VideoUploadField', key: 'clip', props: { name: 'clip', label: 'Walkaround clip' } }),
					node({ type: 'AudioUploadField', key: 'voice', props: { name: 'voice', label: 'Voice note' } }),
				],
			}),
			{ id: 'ergonomic-check' },
		);

		const parsed = parseDocument(surveyDoc);
		expect(collectFieldNames(parsed.page)).toEqual(['ergonomics', 'sketch', 'clip', 'voice']);
		expect(() => parseNode({ type: 'FormTitle', key: 'bad', props: { title: 'Hi', className: 'text-red-500' } })).toThrow();
		expect(() => parseNode({ type: 'FormSpacer', key: 'bad-size', props: { size: 'xl' } })).toThrow();
	});

	it('recognizes token, swap, inline submit, slider input widgets and validates appearance prop', () => {
		for (const type of ['TokenAmountField', 'SwapPairField', 'InlineSubmitField', 'SliderInputField']) {
			expect(isWidgetNodeType(type)).toBe(true);
			expect(isKnownNodeType(type)).toBe(true);
		}

		const doc = createDocument(
			node({
				type: 'Form',
				key: 'input-variants-form',
				children: [
					node({ type: 'Input', key: 'filled', props: { name: 'filled', appearance: 'filled' } }),
					node({ type: 'Input', key: 'underline', props: { name: 'underline', appearance: 'underline' } }),
					node({ type: 'Input', key: 'floating', props: { name: 'floating', appearance: 'floating-label' } }),
					node({ type: 'Input', key: 'inline', props: { name: 'inline', appearance: 'inline-label' } }),
					node({ type: 'TokenAmountField', key: 'deposit', props: { name: 'deposit' } }),
					node({ type: 'SwapPairField', key: 'swap', props: { name: 'swap' } }),
					node({ type: 'InlineSubmitField', key: 'comment', props: { name: 'comment' } }),
					node({ type: 'SliderInputField', key: 'limit', props: { name: 'limit' } }),
				],
			}),
			{ id: 'input-variants-doc' },
		);

		const parsed = parseDocument(doc);
		expect(collectFieldNames(parsed.page)).toEqual([
			'filled',
			'underline',
			'floating',
			'inline',
			'deposit',
			'swap',
			'comment',
			'limit',
		]);

		const badAppearance = safeParseDocument(
			createDocument(
				node({
					type: 'Input',
					key: 'bad',
					props: { name: 'bad', appearance: 'glassmorphic' as never },
				}),
				{ id: 'bad-appearance' },
			),
		);
		expect(badAppearance.success).toBe(false);
	});
});

describe('validateField', () => {
	it('enforces required, length, range and pattern', () => {
		expect(validateField('', undefined, true)).toBe('This field is required');
		expect(validateField('', undefined, false)).toBeNull();
		expect(validateField('ab', { minLength: 3 })).toBe('Minimum 3 characters required');
		expect(validateField('abcd', { maxLength: 3 })).toBe('Maximum 3 characters allowed');
		expect(validateField(1, { minValue: 2 })).toBe('Minimum value is 2');
		expect(validateField(5, { maxValue: 4 })).toBe('Maximum value is 4');
		expect(validateField('abc', { pattern: '^[0-9]+$' })).toBe('Invalid format');
		expect(validateField('123', { pattern: '^[0-9]+$' })).toBeNull();
	});

	it('treats an uncompilable pattern as unconstrained', () => {
		expect(validateField('abc', { pattern: '([' })).toBeNull();
	});
});
