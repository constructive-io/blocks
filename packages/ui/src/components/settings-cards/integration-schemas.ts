import { createDocument, walkNodes, type UIDocument, type UINode } from 'blocks-schema';
import { schemaToDocument, type JSONSchema, type WidgetRule } from 'json-schema-to-blocks';

import type {
	IntegrationCardShape,
	IntegrationConfigField,
	IntegrationOAuthScope,
	IntegrationProvider,
	IntegrationWebhookEvent,
} from './types';

export interface IntegrationDocumentBaseOptions {
	id: string;
	title?: string;
	description?: string;
	/** Semantic icon slug resolved by `@constructive-io/integration-icons`. */
	icon?: string;
}

export interface IntegrationInputFieldOptions {
	name?: string;
	label?: string;
	placeholder?: string;
	description?: string;
	required?: boolean;
	defaultValue?: string;
	/** Render as a multiline `Textarea` (e.g. PEM `.p8` signing keys). */
	multiline?: boolean;
}

export interface ApiKeyIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	secretField?: IntegrationInputFieldOptions;
	baseUrlField?: boolean | IntegrationInputFieldOptions;
	orgIdField?: boolean | IntegrationInputFieldOptions;
	extraFields?: readonly UINode[];
}

export interface OAuthIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	providerName: string;
	scopes?: readonly (string | IntegrationOAuthScope)[];
	connectLabel?: string;
	reconnectLabel?: string;
	accountHint?: string;
}

export interface CloudKeyPairIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	accessKey?: IntegrationInputFieldOptions;
	secretKey?: IntegrationInputFieldOptions;
	region?: IntegrationInputFieldOptions;
	bucket?: boolean | IntegrationInputFieldOptions;
	endpoint?: boolean | IntegrationInputFieldOptions;
}

export interface HostCredentialsIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	host?: IntegrationInputFieldOptions;
	port?: {
		name?: string;
		label?: string;
		placeholder?: string;
		defaultValue?: number;
		required?: boolean;
	};
	database?: boolean | IntegrationInputFieldOptions;
	username?: IntegrationInputFieldOptions;
	password?: IntegrationInputFieldOptions;
	tls?: {
		name?: string;
		label?: string;
		description?: string;
		defaultValue?: boolean;
	};
}

export interface WebhookIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	/** Host-supplied callback URL, or `false` to omit the callback URL field. */
	callbackUrl?: string | false;
	callbackUrlLabel?: string;
	callbackUrlDescription?: string;
	webhookUrlField?: boolean | IntegrationInputFieldOptions;
	signingSecret?: boolean | IntegrationInputFieldOptions;
	events?: readonly IntegrationWebhookEvent[];
	eventsLabel?: string;
}

export interface CustomBlockIntegrationDocumentOptions extends IntegrationDocumentBaseOptions {
	/** Named interactive component key resolved via the card's `customBlocks` registry. */
	block: string;
	blockProps?: Record<string, unknown>;
}

function buildMeta(
	options: IntegrationDocumentBaseOptions,
	integrationShape: IntegrationCardShape,
): Record<string, unknown> {
	return {
		...(options.title ? { title: options.title } : {}),
		...(options.description ? { description: options.description } : {}),
		...(options.icon ? { icon: options.icon } : {}),
		integrationShape,
	};
}

function inputNode(
	key: string,
	name: string,
	label: string,
	extra: Record<string, unknown> = {},
): UINode {
	return {
		type: 'Input',
		key,
		props: {
			name,
			label,
			...extra,
		},
		children: [],
	};
}

/** Shape 1: API key / token (secret input + optional base URL / org ID). */
export function createApiKeyIntegrationDocument(options: ApiKeyIntegrationDocumentOptions): UIDocument {
	const secret = options.secretField ?? {};
	const secretName = secret.name ?? 'apiKey';
	const children: UINode[] = [
		secret.multiline
			? {
					type: 'Textarea',
					key: secretName,
					props: {
						name: secretName,
						label: secret.label ?? 'API key',
						required: secret.required ?? true,
						secret: true,
						rows: 4,
						...(secret.placeholder ? { placeholder: secret.placeholder } : {}),
						...(secret.description ? { description: secret.description } : {}),
					},
					children: [],
				}
			: inputNode(secretName, secretName, secret.label ?? 'API key', {
					inputType: 'password',
					required: secret.required ?? true,
					...(secret.placeholder ? { placeholder: secret.placeholder } : {}),
					...(secret.description ? { description: secret.description } : {}),
				}),
	];

	if (options.orgIdField) {
		const org = options.orgIdField === true ? {} : options.orgIdField;
		const orgName = org.name ?? 'orgId';
		children.push(
			inputNode(orgName, orgName, org.label ?? 'Organization ID', {
				inputType: 'text',
				required: org.required ?? false,
				...(org.placeholder ? { placeholder: org.placeholder } : {}),
				...(org.description ? { description: org.description } : {}),
			}),
		);
	}

	if (options.baseUrlField) {
		const base = options.baseUrlField === true ? {} : options.baseUrlField;
		const baseName = base.name ?? 'baseUrl';
		children.push(
			inputNode(baseName, baseName, base.label ?? 'Base URL', {
				inputType: 'url',
				required: base.required ?? false,
				...(base.placeholder ? { placeholder: base.placeholder } : {}),
				...(base.description ? { description: base.description } : {}),
				...(base.defaultValue ? { defaultValue: base.defaultValue } : {}),
			}),
		);
	}

	if (options.extraFields?.length) {
		children.push(...options.extraFields);
	}

	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children,
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'api-key'),
		},
	);
}

/** Shape 2: OAuth sign-in (Connect button, requested scopes, connected account badge, Disconnect). */
export function createOAuthIntegrationDocument(options: OAuthIntegrationDocumentOptions): UIDocument {
	const scopes: IntegrationOAuthScope[] = (options.scopes ?? []).map((entry) =>
		typeof entry === 'string' ? { id: entry, label: entry } : entry,
	);

	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'OAuthConnect',
					key: 'oauth',
					props: {
						providerName: options.providerName,
						scopes,
						connectLabel: options.connectLabel ?? `Connect with ${options.providerName}`,
						reconnectLabel: options.reconnectLabel ?? `Reconnect ${options.providerName}`,
						...(options.accountHint ? { accountHint: options.accountHint } : {}),
					},
					actions: {
						connect: {
							type: 'handler',
							handler: 'oauth-connect',
							params: { scopes: scopes.map((scope) => scope.id) },
						},
					},
					children: [],
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'oauth'),
		},
	);
}

/** Shape 3: Cloud key pair (access key, secret, region, bucket/endpoint). */
export function createCloudKeyPairIntegrationDocument(options: CloudKeyPairIntegrationDocumentOptions): UIDocument {
	const accessKey = options.accessKey ?? {};
	const secretKey = options.secretKey ?? {};
	const region = options.region ?? {};
	const accessKeyName = accessKey.name ?? 'accessKeyId';
	const secretKeyName = secretKey.name ?? 'secretAccessKey';
	const regionName = region.name ?? 'region';

	const children: UINode[] = [
		inputNode(accessKeyName, accessKeyName, accessKey.label ?? 'Access key ID', {
			inputType: 'text',
			required: accessKey.required ?? true,
			...(accessKey.placeholder ? { placeholder: accessKey.placeholder } : {}),
			...(accessKey.description ? { description: accessKey.description } : {}),
		}),
		inputNode(secretKeyName, secretKeyName, secretKey.label ?? 'Secret access key', {
			inputType: 'password',
			required: secretKey.required ?? true,
			...(secretKey.placeholder ? { placeholder: secretKey.placeholder } : {}),
			...(secretKey.description ? { description: secretKey.description } : {}),
		}),
		inputNode(regionName, regionName, region.label ?? 'Region', {
			inputType: 'text',
			required: region.required ?? true,
			placeholder: region.placeholder ?? 'us-east-1',
			...(region.defaultValue ? { defaultValue: region.defaultValue } : {}),
			...(region.description ? { description: region.description } : {}),
		}),
	];

	if (options.bucket !== false) {
		const bucket = options.bucket === true || options.bucket === undefined ? {} : options.bucket;
		const bucketName = bucket.name ?? 'bucket';
		children.push(
			inputNode(bucketName, bucketName, bucket.label ?? 'Bucket name', {
				inputType: 'text',
				required: bucket.required ?? true,
				...(bucket.placeholder ? { placeholder: bucket.placeholder } : {}),
				...(bucket.description ? { description: bucket.description } : {}),
			}),
		);
	}

	if (options.endpoint) {
		const endpoint = options.endpoint === true ? {} : options.endpoint;
		const endpointName = endpoint.name ?? 'endpoint';
		children.push(
			inputNode(endpointName, endpointName, endpoint.label ?? 'Endpoint URL', {
				inputType: 'url',
				required: endpoint.required ?? false,
				...(endpoint.placeholder ? { placeholder: endpoint.placeholder } : {}),
				...(endpoint.description ? { description: endpoint.description } : {}),
			}),
		);
	}

	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children,
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'cloud-key-pair'),
		},
	);
}

/** Shape 4: Host and credentials (host, port, optional database, username, password, TLS toggle). */
export function createHostCredentialsIntegrationDocument(
	options: HostCredentialsIntegrationDocumentOptions,
): UIDocument {
	const host = options.host ?? {};
	const port = options.port ?? {};
	const username = options.username ?? {};
	const password = options.password ?? {};
	const tls = options.tls ?? {};

	const hostName = host.name ?? 'host';
	const portName = port.name ?? 'port';
	const usernameName = username.name ?? 'username';
	const passwordName = password.name ?? 'password';
	const tlsName = tls.name ?? 'tls';

	const children: UINode[] = [
		{
			type: 'Grid',
			key: 'host-port-row',
			props: { columns: 3 },
			children: [
				{
					type: 'GridColumn',
					key: 'host-col',
					props: { span: 2 },
					children: [
						inputNode(hostName, hostName, host.label ?? 'Host', {
							inputType: 'text',
							required: host.required ?? true,
							placeholder: host.placeholder ?? 'db.example.com',
							...(host.defaultValue ? { defaultValue: host.defaultValue } : {}),
						}),
					],
				},
				{
					type: 'GridColumn',
					key: 'port-col',
					props: { span: 1 },
					children: [
						{
							type: 'NumberInput',
							key: portName,
							props: {
								name: portName,
								label: port.label ?? 'Port',
								required: port.required ?? true,
								placeholder: port.placeholder ?? String(port.defaultValue ?? 5432),
								step: 1,
								constraints: { minValue: 1, maxValue: 65535 },
								...(port.defaultValue !== undefined ? { defaultValue: port.defaultValue } : {}),
							},
							children: [],
						},
					],
				},
			],
		},
	];

	if (options.database) {
		const database = options.database === true ? {} : options.database;
		const databaseName = database.name ?? 'database';
		children.push(
			inputNode(databaseName, databaseName, database.label ?? 'Database', {
				inputType: 'text',
				required: database.required ?? false,
				...(database.placeholder ? { placeholder: database.placeholder } : {}),
				...(database.defaultValue ? { defaultValue: database.defaultValue } : {}),
			}),
		);
	}

	children.push(
		inputNode(usernameName, usernameName, username.label ?? 'Username', {
			inputType: 'text',
			required: username.required ?? true,
			...(username.placeholder ? { placeholder: username.placeholder } : {}),
			...(username.defaultValue ? { defaultValue: username.defaultValue } : {}),
		}),
		inputNode(passwordName, passwordName, password.label ?? 'Password', {
			inputType: 'password',
			required: password.required ?? true,
			...(password.placeholder ? { placeholder: password.placeholder } : {}),
		}),
		{
			type: 'Switch',
			key: tlsName,
			props: {
				name: tlsName,
				label: tls.label ?? 'Require TLS',
				description: tls.description ?? 'Encrypt traffic to this host using TLS/SSL.',
				defaultValue: tls.defaultValue ?? true,
			},
			children: [],
		},
	);

	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children,
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'host-credentials'),
		},
	);
}

/** Shape 5: Webhook (read-only copyable callback URL, signing secret, event toggles). */
export function createWebhookIntegrationDocument(options: WebhookIntegrationDocumentOptions): UIDocument {
	const children: UINode[] = [];

	if (options.callbackUrl !== false) {
		children.push(
			inputNode('callbackUrl', 'callbackUrl', options.callbackUrlLabel ?? 'Callback URL', {
				inputType: 'url',
				readOnly: true,
				copyable: true,
				...(typeof options.callbackUrl === 'string'
					? { defaultValue: options.callbackUrl }
					: { placeholder: 'Supplied by your workspace host' }),
				description:
					options.callbackUrlDescription ??
					'Paste this endpoint into the provider dashboard to receive events.',
			}),
		);
	}

	if (options.webhookUrlField) {
		const url = options.webhookUrlField === true ? {} : options.webhookUrlField;
		const urlName = url.name ?? 'webhookUrl';
		children.push(
			inputNode(urlName, urlName, url.label ?? 'Webhook URL', {
				inputType: 'password',
				required: url.required ?? false,
				...(url.placeholder ? { placeholder: url.placeholder } : {}),
				...(url.description ? { description: url.description } : {}),
			}),
		);
	}

	if (options.signingSecret !== false) {
		const secret =
			options.signingSecret === true || options.signingSecret === undefined ? {} : options.signingSecret;
		const secretName = secret.name ?? 'signingSecret';
		children.push(
			inputNode(secretName, secretName, secret.label ?? 'Signing secret', {
				inputType: 'password',
				required: secret.required ?? true,
				...(secret.placeholder ? { placeholder: secret.placeholder } : {}),
				...(secret.description ? { description: secret.description } : {}),
			}),
		);
	}

	if (options.events?.length) {
		children.push({
			type: 'WebhookEvents',
			key: 'events',
			props: {
				name: 'events',
				label: options.eventsLabel ?? 'Subscribed events',
				events: options.events,
			},
			children: [],
		});
	}

	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children,
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'webhook'),
		},
	);
}

/** Shape 6: Custom block (named interactive component such as Google Fonts). */
export function createCustomBlockIntegrationDocument(options: CustomBlockIntegrationDocumentOptions): UIDocument {
	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Custom',
					key: `custom-${options.block}`,
					props: {
						block: options.block,
						...options.blockProps,
					},
					children: [],
				},
			],
		},
		{
			id: `integration-${options.id}`,
			meta: buildMeta(options, 'custom'),
		},
	);
}

/**
 * In integration config cards, plain short strings (e.g. `region`, `bucket`, `orgId`)
 * should render as single-line inputs unless the schema explicitly asks for a textarea
 * or specifies a large `maxLength`.
 */
const integrationJsonSchemaRules: WidgetRule[] = [
	{
		name: 'integration-short-string',
		match: (ctx) =>
			ctx.dataType === 'string' &&
			!ctx.hints.widget &&
			!ctx.enumValues?.length &&
			!ctx.format &&
			(ctx.constraints?.maxLength == null || ctx.constraints.maxLength < 256),
		node: 'Input',
	},
];

/** Lower a JSON Schema into a canonical `blocks-schema` UI document for an integration card. */
export function createIntegrationDocumentFromJsonSchema(
	provider: Pick<IntegrationProvider, 'id' | 'name' | 'description' | 'icon'>,
	schema: JSONSchema,
): UIDocument {
	const lowered = schemaToDocument(schema, {
		id: `integration-${provider.id}`,
		rules: integrationJsonSchemaRules,
	});
	return {
		...lowered,
		meta: {
			...lowered.meta,
			title: lowered.meta?.title ?? provider.name,
			description: lowered.meta?.description ?? provider.description,
			icon: provider.icon ?? provider.id,
		},
	};
}

/** Lower legacy `IntegrationConfigField[]` descriptors into a canonical `UIDocument`. */
export function createIntegrationDocumentFromFields(
	provider: Pick<IntegrationProvider, 'id' | 'name' | 'description' | 'icon'>,
	fields: readonly IntegrationConfigField[],
): UIDocument {
	return createDocument(
		{
			type: 'Page',
			key: 'page',
			props: {},
			children: [
				{
					type: 'Form',
					key: 'form',
					props: {},
					children: fields.map((field) =>
						inputNode(field.id, field.id, field.label, {
							inputType: field.type ?? 'text',
							required: Boolean(field.required),
							...(field.placeholder ? { placeholder: field.placeholder } : {}),
						}),
					),
				},
			],
		},
		{
			id: `integration-${provider.id}`,
			meta: buildMeta(
				{
					id: provider.id,
					title: provider.name,
					description: provider.description,
					icon: provider.icon ?? provider.id,
				},
				'api-key',
			),
		},
	);
}

/** Resolve any `IntegrationProvider` into a canonical `blocks-schema` UI document. */
export function resolveIntegrationDocument(provider: IntegrationProvider): UIDocument {
	if (provider.uiDocument) {
		return provider.uiDocument;
	}
	if (provider.jsonSchema) {
		return createIntegrationDocumentFromJsonSchema(provider, provider.jsonSchema);
	}
	return createIntegrationDocumentFromFields(provider, provider.fields ?? []);
}

export function getIntegrationCardShape(document: UIDocument): IntegrationCardShape | undefined {
	const shape = document.meta?.integrationShape;
	if (
		shape === 'api-key' ||
		shape === 'oauth' ||
		shape === 'cloud-key-pair' ||
		shape === 'host-credentials' ||
		shape === 'webhook' ||
		shape === 'custom'
	) {
		return shape;
	}
	for (const node of walkNodes(document.page)) {
		if (node.type === 'Custom') return 'custom';
		if (node.type === 'OAuthConnect') return 'oauth';
		if (node.type === 'WebhookEvents') return 'webhook';
	}
	return undefined;
}

export function isCustomBlockDocument(document: UIDocument): boolean {
	for (const node of walkNodes(document.page)) {
		if (node.type === 'Custom') return true;
	}
	return false;
}

export function isOAuthDocument(document: UIDocument): boolean {
	for (const node of walkNodes(document.page)) {
		if (node.type === 'OAuthConnect') return true;
	}
	return false;
}

function relaxConnectedSecrets(node: UINode): UINode {
	const isSecret =
		(node.type === 'Input' && node.props.inputType === 'password') ||
		(node.type === 'Textarea' && Boolean(node.props.secret));
	const nextProps = isSecret && node.props.required ? { ...node.props, required: false } : node.props;
	const nextChildren = node.children.map(relaxConnectedSecrets);
	if (nextProps === node.props && nextChildren.every((child, index) => child === node.children[index])) {
		return node;
	}
	return {
		...node,
		props: nextProps,
		children: nextChildren,
	};
}

/**
 * When an integration is already connected, secret password fields become optional
 * so users can update non-secret settings without re-entering credentials.
 */
export function prepareDocumentForConnectionState(document: UIDocument, connected: boolean): UIDocument {
	if (!connected) return document;
	const nextPage = relaxConnectedSecrets(document.page);
	return nextPage === document.page ? document : { ...document, page: nextPage };
}
