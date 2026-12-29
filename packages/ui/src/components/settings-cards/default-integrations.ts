import { icons, type IconDefinition } from '@constructive-io/integration-icons/catalog';
import type { UIDocument } from 'blocks-schema';

import {
	createApiKeyIntegrationDocument,
	createCloudKeyPairIntegrationDocument,
	createCustomBlockIntegrationDocument,
	createHostCredentialsIntegrationDocument,
	createOAuthIntegrationDocument,
	createWebhookIntegrationDocument,
	getIntegrationCardShape,
} from './integration-schemas';
import type { IntegrationProvider, IntegrationWebhookEvent } from './types';

type CuratedOverride = Partial<
	Pick<IntegrationProvider, 'name' | 'description' | 'category' | 'docsUrl' | 'fields' | 'uiDocument' | 'jsonSchema' | 'cardShape'>
>;

const CATEGORY_LABELS: Record<string, string> = {
	'Bonus: brands already in the company logo sets': 'Popular integrations',
	'Fallback monograms': 'Additional integrations',
};

const DEFAULT_WEBHOOK_EVENTS: readonly IntegrationWebhookEvent[] = [
	{
		id: 'record.created',
		label: 'Record created',
		description: 'Notify when a new row is inserted.',
		defaultEnabled: true,
	},
	{
		id: 'record.updated',
		label: 'Record updated',
		description: 'Notify when an existing row changes.',
		defaultEnabled: true,
	},
	{
		id: 'record.deleted',
		label: 'Record deleted',
		description: 'Notify when a row is removed.',
		defaultEnabled: false,
	},
	{
		id: 'deployment.succeeded',
		label: 'Deployment succeeded',
		description: 'Notify when a workspace deployment completes.',
		defaultEnabled: true,
	},
];

const CURATED_OVERRIDES: Record<string, CuratedOverride> = {
	// --- Shape 2: OAuth sign-in ---
	google: {
		description: 'Sign in with Google and connect Google services.',
		docsUrl: 'https://console.cloud.google.com/apis/credentials',
		uiDocument: createOAuthIntegrationDocument({
			id: 'google',
			title: 'Google',
			icon: 'google',
			providerName: 'Google',
			scopes: [
				{ id: 'openid', label: 'OpenID Connect', description: 'Verify user identity on sign-in.' },
				{ id: 'email', label: 'Email address', description: 'Read the primary verified email address.' },
				{ id: 'profile', label: 'Basic profile', description: 'Read display name and avatar.' },
			],
		}),
	},
	github: {
		description: 'Sign in with GitHub and connect repositories to your workflow.',
		docsUrl: 'https://docs.github.com/en/apps/oauth-apps',
		uiDocument: createOAuthIntegrationDocument({
			id: 'github',
			title: 'GitHub',
			icon: 'github',
			providerName: 'GitHub',
			scopes: [
				{ id: 'read:user', label: 'Read profile', description: 'Access username and profile metadata.' },
				{ id: 'user:email', label: 'Email addresses', description: 'Read verified email addresses.' },
				{ id: 'repo', label: 'Repositories', description: 'Sync repositories and trigger deployments.' },
			],
		}),
	},
	'microsoft-entra': {
		description: 'Enable single sign-on with Microsoft Entra ID.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'microsoft-entra',
			title: 'Microsoft Entra ID',
			icon: 'microsoft-entra',
			providerName: 'Microsoft Entra ID',
			scopes: [
				{ id: 'openid', label: 'OpenID Connect', description: 'Sign in with enterprise Microsoft accounts.' },
				{ id: 'email', label: 'Email address', description: 'Read user email claims.' },
				{ id: 'User.Read', label: 'Directory profile', description: 'Read basic Microsoft Graph profile.' },
			],
		}),
	},
	gitlab: {
		description: 'Sign in with GitLab and connect repositories.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'gitlab',
			title: 'GitLab',
			icon: 'gitlab',
			providerName: 'GitLab',
			scopes: [
				{ id: 'read_user', label: 'Read user', description: 'Read user identity and email.' },
				{ id: 'api', label: 'API access', description: 'Connect projects and CI pipelines.' },
			],
		}),
	},
	apple: {
		description: 'Let users sign in with Apple.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'apple',
			title: 'Apple',
			icon: 'apple',
			providerName: 'Apple',
			scopes: [
				{ id: 'name', label: 'Name', description: 'Receive display name on first sign-in.' },
				{ id: 'email', label: 'Email', description: 'Receive verified or relay email address.' },
			],
		}),
	},
	facebook: {
		description: 'Enable Facebook Login on your site.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'facebook',
			title: 'Facebook',
			icon: 'facebook',
			providerName: 'Facebook',
			scopes: [
				{ id: 'public_profile', label: 'Public profile', description: 'Read display name and avatar.' },
				{ id: 'email', label: 'Email', description: 'Read primary account email.' },
			],
		}),
	},
	linkedin: {
		description: 'Let users sign in with LinkedIn.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'linkedin',
			title: 'LinkedIn',
			icon: 'linkedin',
			providerName: 'LinkedIn',
			scopes: [
				{ id: 'openid', label: 'OpenID Connect', description: 'Authenticate with LinkedIn.' },
				{ id: 'profile', label: 'Profile', description: 'Read basic profile details.' },
				{ id: 'email', label: 'Email', description: 'Read primary email address.' },
			],
		}),
	},
	notion: {
		description: 'Use Notion content in your site.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'notion',
			title: 'Notion',
			icon: 'notion',
			providerName: 'Notion',
			scopes: [
				{ id: 'read_content', label: 'Read pages', description: 'Read pages and databases shared with Constructive.' },
				{ id: 'update_content', label: 'Update pages', description: 'Sync records back to Notion databases.' },
			],
		}),
	},
	salesforce: {
		description: 'Send leads from site forms into Salesforce.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'salesforce',
			title: 'Salesforce',
			icon: 'salesforce',
			providerName: 'Salesforce',
			scopes: [
				{ id: 'api', label: 'REST API', description: 'Create and update CRM leads and contacts.' },
				{ id: 'refresh_token', label: 'Offline access', description: 'Keep background sync authorized.' },
			],
		}),
	},
	hubspot: {
		description: 'Connect site activity to your CRM and marketing tools.',
		uiDocument: createOAuthIntegrationDocument({
			id: 'hubspot',
			title: 'HubSpot',
			icon: 'hubspot',
			providerName: 'HubSpot',
			scopes: [
				{ id: 'crm.objects.contacts.read', label: 'Read contacts', description: 'Lookup existing CRM contacts.' },
				{ id: 'crm.objects.contacts.write', label: 'Write contacts', description: 'Upsert contacts from form submissions.' },
			],
		}),
	},

	// --- Shape 3: Cloud key pair ---
	'amazon-s3': {
		description: 'Store and serve files from an S3 bucket.',
		docsUrl: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'amazon-s3',
			title: 'Amazon S3',
			icon: 'amazon-s3',
			accessKey: { placeholder: 'AKIAIOSFODNN7EXAMPLE' },
			region: { placeholder: 'us-east-1' },
			bucket: { placeholder: 'my-workspace-assets' },
		}),
	},
	'cloudflare-r2': {
		description: 'Store files in Cloudflare’s S3-compatible object storage.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'cloudflare-r2',
			title: 'Cloudflare R2',
			icon: 'cloudflare-r2',
			region: { placeholder: 'auto', defaultValue: 'auto' },
			bucket: { placeholder: 'workspace-assets' },
			endpoint: { placeholder: 'https://<account-id>.r2.cloudflarestorage.com', required: true },
		}),
	},
	digitalocean: {
		description: 'Store objects and run infrastructure on DigitalOcean.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'digitalocean',
			title: 'DigitalOcean Spaces',
			icon: 'digitalocean',
			region: { placeholder: 'nyc3' },
			bucket: { label: 'Space name', placeholder: 'workspace-space' },
			endpoint: { placeholder: 'https://nyc3.digitaloceanspaces.com' },
		}),
	},
	'google-cloud-storage': {
		description: 'Read and write objects in Google Cloud buckets.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'google-cloud-storage',
			title: 'Google Cloud Storage',
			icon: 'google-cloud-storage',
			region: { placeholder: 'us-central1' },
			bucket: { placeholder: 'workspace-gcs-bucket' },
		}),
	},
	minio: {
		description: 'Connect to self-hosted S3-compatible object storage.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'minio',
			title: 'MinIO',
			icon: 'minio',
			region: { placeholder: 'us-east-1', defaultValue: 'us-east-1' },
			bucket: { placeholder: 'workspace-files' },
			endpoint: { placeholder: 'https://minio.example.com', required: true },
		}),
	},
	rustfs: {
		description: 'Connect to RustFS S3-compatible object storage.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'rustfs',
			title: 'RustFS',
			icon: 'rustfs',
			region: { placeholder: 'us-east-1', defaultValue: 'us-east-1' },
			bucket: { placeholder: 'workspace-files' },
			endpoint: { placeholder: 'https://rustfs.example.com', required: true },
		}),
	},
	'aws-bedrock': {
		description: 'Use foundation models hosted by AWS.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'aws-bedrock',
			title: 'AWS Bedrock',
			icon: 'aws-bedrock',
			region: { placeholder: 'us-east-1' },
			bucket: false,
		}),
	},
	'amazon-ses': {
		description: 'Send transactional email with Amazon Simple Email Service.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'amazon-ses',
			title: 'Amazon SES',
			icon: 'amazon-ses',
			region: { placeholder: 'us-east-1' },
			bucket: false,
		}),
	},
	'google-vertex-ai': {
		description: 'Use models and AI services hosted by Google Cloud.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'google-vertex-ai',
			title: 'Google Vertex AI',
			icon: 'google-vertex-ai',
			accessKey: { label: 'Project ID', name: 'projectId', placeholder: 'my-gcp-project' },
			secretKey: { label: 'Service account key', name: 'serviceAccountKey' },
			region: { placeholder: 'us-central1' },
			bucket: false,
		}),
	},
	azure: {
		description: 'Connect Microsoft Azure services and model deployments.',
		uiDocument: createCloudKeyPairIntegrationDocument({
			id: 'azure',
			title: 'Microsoft Azure',
			icon: 'azure',
			accessKey: { label: 'Client ID', name: 'clientId' },
			secretKey: { label: 'Client secret', name: 'clientSecret' },
			region: { placeholder: 'eastus' },
			bucket: false,
			endpoint: { placeholder: 'https://<resource>.openai.azure.com' },
		}),
	},

	// --- Shape 4: Host and credentials ---
	postgresql: {
		description: 'Connect to a PostgreSQL database.',
		docsUrl: 'https://www.postgresql.org/docs/current/libpq-connect.html',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'postgresql',
			title: 'PostgreSQL',
			icon: 'postgresql',
			host: { placeholder: 'db.example.com' },
			port: { defaultValue: 5432 },
			database: { placeholder: 'app_production', required: true },
			username: { placeholder: 'postgres' },
			tls: { defaultValue: true },
		}),
	},
	postgis: {
		description: 'Add spatial queries and geographic data to PostgreSQL.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'postgis',
			title: 'PostGIS',
			icon: 'postgis',
			host: { placeholder: 'geo-db.example.com' },
			port: { defaultValue: 5432 },
			database: { placeholder: 'gis', required: true },
			username: { placeholder: 'postgres' },
			tls: { defaultValue: true },
		}),
	},
	pgvector: {
		description: 'Store and search vector embeddings in PostgreSQL.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'pgvector',
			title: 'pgvector',
			icon: 'pgvector',
			host: { placeholder: 'vectors.example.com' },
			port: { defaultValue: 5432 },
			database: { placeholder: 'embeddings', required: true },
			username: { placeholder: 'postgres' },
			tls: { defaultValue: true },
		}),
	},
	supabase: {
		description: 'Connect to a Supabase project.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'supabase',
			title: 'Supabase',
			icon: 'supabase',
			host: { placeholder: 'db.<project-ref>.supabase.co' },
			port: { defaultValue: 5432 },
			database: { placeholder: 'postgres', defaultValue: 'postgres' },
			username: { placeholder: 'postgres', defaultValue: 'postgres' },
			tls: { defaultValue: true },
		}),
	},
	ollama: {
		description: 'Run language models locally.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'ollama',
			title: 'Ollama',
			icon: 'ollama',
			host: { placeholder: 'localhost', defaultValue: 'localhost' },
			port: { defaultValue: 11434 },
			username: { required: false, placeholder: 'Optional' },
			password: { required: false },
			tls: { defaultValue: false },
		}),
	},
	prometheus: {
		description: 'Collect and query operational metrics.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'prometheus',
			title: 'Prometheus',
			icon: 'prometheus',
			host: { placeholder: 'prometheus.internal' },
			port: { defaultValue: 9090 },
			username: { required: false },
			password: { required: false },
			tls: { defaultValue: true },
		}),
	},
	grafana: {
		description: 'Visualize metrics and monitor your services.',
		uiDocument: createHostCredentialsIntegrationDocument({
			id: 'grafana',
			title: 'Grafana',
			icon: 'grafana',
			host: { placeholder: 'grafana.example.com' },
			port: { defaultValue: 3000 },
			username: { placeholder: 'admin' },
			tls: { defaultValue: true },
		}),
	},

	// --- Shape 5: Webhook ---
	slack: {
		description: 'Send activity updates and receive events from Slack.',
		docsUrl: 'https://api.slack.com/messaging/webhooks',
		uiDocument: createWebhookIntegrationDocument({
			id: 'slack',
			title: 'Slack',
			icon: 'slack',
			callbackUrl: 'https://api.constructive.io/webhooks/slack',
			webhookUrlField: {
				label: 'Incoming webhook URL',
				placeholder: 'https://hooks.slack.com/services/...',
				required: false,
			},
			signingSecret: {
				label: 'Signing secret',
				placeholder: 'Enter Slack signing secret',
				required: true,
			},
			events: DEFAULT_WEBHOOK_EVENTS,
		}),
	},
	discord: {
		description: 'Send activity updates to your community.',
		docsUrl: 'https://discord.com/developers/docs/resources/webhook',
		uiDocument: createWebhookIntegrationDocument({
			id: 'discord',
			title: 'Discord',
			icon: 'discord',
			callbackUrl: 'https://api.constructive.io/webhooks/discord',
			webhookUrlField: {
				label: 'Channel webhook URL',
				placeholder: 'https://discord.com/api/webhooks/...',
				required: false,
			},
			signingSecret: {
				label: 'Public key / signing secret',
				required: true,
			},
			events: DEFAULT_WEBHOOK_EVENTS,
		}),
	},

	// --- Shape 1: API key / token ---
	openai: {
		description: 'Add OpenAI models to your workflows.',
		docsUrl: 'https://platform.openai.com/api-keys',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'openai',
			title: 'OpenAI',
			icon: 'openai',
			secretField: { name: 'apiKey', label: 'API key', placeholder: 'sk-...' },
			orgIdField: { name: 'orgId', label: 'Organization ID', placeholder: 'org-...' },
			baseUrlField: { name: 'baseUrl', label: 'Base URL', placeholder: 'https://api.openai.com/v1' },
		}),
	},
	anthropic: {
		description: 'Connect Claude to your workflows.',
		docsUrl: 'https://console.anthropic.com/settings/keys',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'anthropic',
			title: 'Anthropic',
			icon: 'anthropic',
			secretField: { name: 'apiKey', label: 'API key', placeholder: 'sk-ant-...' },
			baseUrlField: { name: 'baseUrl', label: 'Base URL', placeholder: 'https://api.anthropic.com' },
		}),
	},
	stripe: {
		description: 'Accept payments and manage subscriptions.',
		docsUrl: 'https://dashboard.stripe.com/apikeys',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'stripe',
			title: 'Stripe',
			icon: 'stripe',
			secretField: { name: 'apiKey', label: 'Secret key', placeholder: 'sk_live_...' },
		}),
	},
	vimeo: {
		description: 'Embed and manage your Vimeo videos.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'vimeo',
			title: 'Vimeo',
			icon: 'vimeo',
			secretField: { name: 'accessToken', label: 'Access token' },
		}),
	},
	youtube: {
		description: 'Bring videos and playlists to your site.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'youtube',
			title: 'YouTube',
			icon: 'youtube',
			secretField: { name: 'apiKey', label: 'API key' },
		}),
	},
	mailgun: {
		description: 'Send transactional email through Mailgun.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'mailgun',
			title: 'Mailgun',
			icon: 'mailgun',
			secretField: { name: 'apiKey', label: 'API key' },
			baseUrlField: { name: 'baseUrl', label: 'API region URL', placeholder: 'https://api.mailgun.net/v3' },
		}),
	},
	twilio: {
		description: 'Send SMS messages and verification codes.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'twilio',
			title: 'Twilio',
			icon: 'twilio',
			secretField: { name: 'authToken', label: 'Auth token' },
			orgIdField: { name: 'accountSid', label: 'Account SID', placeholder: 'AC...', required: true },
		}),
	},
	firebase: {
		description: 'Deliver push notifications and connect Firebase services.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'firebase',
			title: 'Firebase',
			icon: 'firebase',
			secretField: { name: 'serverKey', label: 'Server key' },
			orgIdField: { name: 'projectId', label: 'Project ID', required: true },
		}),
	},
	'apple-apns': {
		description: 'Deliver push notifications to Apple devices.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'apple-apns',
			title: 'Apple APNs',
			icon: 'apple-apns',
			secretField: { name: 'signingKey', label: 'APNs signing key (.p8)' },
			orgIdField: { name: 'teamId', label: 'Team ID', required: true },
		}),
	},
	'google-gemini': {
		description: 'Use Google’s Gemini models in your workflows.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'google-gemini',
			title: 'Google Gemini',
			icon: 'google-gemini',
			secretField: { name: 'apiKey', label: 'API key' },
		}),
	},
	deepseek: {
		description: 'Connect DeepSeek models to your workflows.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'deepseek',
			title: 'DeepSeek',
			icon: 'deepseek',
			secretField: { name: 'apiKey', label: 'API key' },
			baseUrlField: { name: 'baseUrl', label: 'Base URL', placeholder: 'https://api.deepseek.com' },
		}),
	},
	openrouter: {
		description: 'Access models from multiple providers through one API.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'openrouter',
			title: 'OpenRouter',
			icon: 'openrouter',
			secretField: { name: 'apiKey', label: 'API key', placeholder: 'sk-or-...' },
		}),
	},
	vercel: {
		description: 'Deploy sites and route requests through Vercel.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'vercel',
			title: 'Vercel',
			icon: 'vercel',
			secretField: { name: 'accessToken', label: 'Access token' },
			orgIdField: { name: 'teamId', label: 'Team ID', placeholder: 'team_...' },
		}),
	},
	'hugging-face': {
		description: 'Access models from the Hugging Face Hub.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'hugging-face',
			title: 'Hugging Face',
			icon: 'hugging-face',
			secretField: { name: 'apiKey', label: 'Access token', placeholder: 'hf_...' },
		}),
	},
	openstreetmap: {
		description: 'Search for places and geocode addresses using OpenStreetMap data.',
	},
	'google-analytics': {
		description: 'Measure site traffic and visitor activity.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'google-analytics',
			title: 'Google Analytics',
			icon: 'google-analytics',
			secretField: { name: 'measurementId', label: 'Measurement ID', placeholder: 'G-XXXXXXXXXX' },
		}),
	},
	'cloudflare-turnstile': {
		description: 'Protect forms from automated submissions.',
		uiDocument: createApiKeyIntegrationDocument({
			id: 'cloudflare-turnstile',
			title: 'Cloudflare Turnstile',
			icon: 'cloudflare-turnstile',
			secretField: { name: 'secretKey', label: 'Secret key' },
			orgIdField: { name: 'siteKey', label: 'Site key', required: true },
		}),
	},
};

// --- Shape 6: Custom block ---
const EXTRA_INTEGRATIONS: readonly IntegrationProvider[] = [
	{
		id: 'google-fonts',
		name: 'Google Fonts',
		description: 'Free fonts library',
		category: 'Popular integrations',
		icon: 'google-fonts',
		docsUrl: 'https://fonts.google.com',
		cardShape: 'custom',
		uiDocument: createCustomBlockIntegrationDocument({
			id: 'google-fonts',
			title: 'Google Fonts',
			description: 'Free fonts library',
			icon: 'google-fonts',
			block: 'google-fonts',
		}),
	},
];

function formatCategory(raw: string): string {
	return CATEGORY_LABELS[raw] ?? raw;
}

const GENERIC_CATEGORIES = new Set([
	'Popular integrations',
	'Core integrations',
	'Additional integrations',
]);

function buildDescription(icon: IconDefinition, category: string): string {
	if (GENERIC_CATEGORIES.has(category)) {
		return `Connect ${icon.name} to your workspace.`;
	}
	return `Connect ${icon.name} for ${category.toLowerCase()}.`;
}

function buildDefaultUiDocument(icon: IconDefinition, description: string): UIDocument | undefined {
	if (!icon.envVar) return undefined;
	return createApiKeyIntegrationDocument({
		id: icon.slug,
		title: icon.name,
		description,
		icon: icon.slug,
		secretField: {
			name: icon.envVar,
			label: icon.envVar,
			required: true,
		},
	});
}

function buildDefaultIntegrations(): readonly IntegrationProvider[] {
	const mapped: IntegrationProvider[] = (icons as readonly IconDefinition[]).map((icon) => {
		const override = CURATED_OVERRIDES[icon.slug];
		const category = override?.category ?? formatCategory(icon.category);
		const description = override?.description ?? buildDescription(icon, category);
		const uiDocument = override?.uiDocument ?? (override?.fields || override?.jsonSchema ? undefined : buildDefaultUiDocument(icon, description));
		const cardShape = override?.cardShape ?? (uiDocument ? getIntegrationCardShape(uiDocument) : undefined);

		return {
			id: icon.slug,
			name: override?.name ?? icon.name,
			description,
			category,
			icon: icon.slug,
			...(override?.docsUrl ? { docsUrl: override.docsUrl } : {}),
			...(uiDocument ? { uiDocument } : {}),
			...(override?.jsonSchema ? { jsonSchema: override.jsonSchema } : {}),
			...(cardShape ? { cardShape } : {}),
			...(override?.fields ? { fields: override.fields } : {}),
		};
	});

	const all = [...EXTRA_INTEGRATIONS, ...mapped];

	// Place Popular integrations and Core integrations first, then remaining categories in order.
	const priorityOrder = new Map<string, number>([
		['Popular integrations', 0],
		['Core integrations', 1],
	]);

	const categoryRank = new Map<string, number>();
	let nextRank = priorityOrder.size;
	for (const item of all) {
		const cat = item.category ?? 'Other';
		if (categoryRank.has(cat)) continue;
		const fixed = priorityOrder.get(cat);
		categoryRank.set(cat, fixed !== undefined ? fixed : nextRank++);
	}

	return all.sort((a, b) => {
		const rankDiff = (categoryRank.get(a.category ?? 'Other') ?? 999) - (categoryRank.get(b.category ?? 'Other') ?? 999);
		if (rankDiff !== 0) return rankDiff;
		return a.name.localeCompare(b.name);
	});
}

export const DEFAULT_INTEGRATIONS: readonly IntegrationProvider[] = buildDefaultIntegrations();
