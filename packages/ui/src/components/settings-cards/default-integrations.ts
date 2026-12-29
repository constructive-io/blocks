import { icons, type IconDefinition } from '@constructive-io/integration-icons/catalog';

import type { IntegrationConfigField, IntegrationProvider } from './types';

const apiKey = { id: 'apiKey', label: 'API key', type: 'password', required: true } as const satisfies IntegrationConfigField;
const accessToken = { id: 'accessToken', label: 'Access token', type: 'password', required: true } as const satisfies IntegrationConfigField;
const webhookUrl = { id: 'webhookUrl', label: 'Webhook URL', type: 'password', required: true } as const satisfies IntegrationConfigField;
const bucketFields = [
	{ id: 'bucket', label: 'Bucket name', required: true },
	{ id: 'region', label: 'Region', placeholder: 'us-east-1', required: true },
] as const satisfies readonly IntegrationConfigField[];

type CuratedOverride = Partial<Pick<IntegrationProvider, 'name' | 'description' | 'category' | 'docsUrl' | 'fields'>>;

const CATEGORY_LABELS: Record<string, string> = {
	'Bonus: brands already in the company logo sets': 'Popular integrations',
	'Fallback monograms': 'Additional integrations',
};

const CURATED_OVERRIDES: Record<string, CuratedOverride> = {
	google: {
		description: 'Sign in with Google and connect Google services.',
		docsUrl: 'https://console.cloud.google.com/apis/credentials',
		fields: [apiKey],
	},
	github: {
		description: 'Sign in with GitHub and connect repositories to your workflow.',
		docsUrl: 'https://docs.github.com/en/apps/oauth-apps',
		fields: [accessToken],
	},
	'microsoft-entra': { description: 'Enable single sign-on with Microsoft Entra ID.' },
	gitlab: { description: 'Sign in with GitLab and connect repositories.' },
	apple: { description: 'Let users sign in with Apple.' },
	facebook: { description: 'Enable Facebook Login on your site.' },
	linkedin: { description: 'Let users sign in with LinkedIn.' },
	'amazon-s3': { description: 'Store and serve files from an S3 bucket.', fields: bucketFields },
	'cloudflare-r2': { description: 'Store files in Cloudflare’s S3-compatible object storage.' },
	digitalocean: { description: 'Store objects and run infrastructure on DigitalOcean.' },
	'google-cloud-storage': { description: 'Read and write objects in Google Cloud buckets.' },
	minio: { description: 'Connect to self-hosted S3-compatible object storage.' },
	rustfs: { description: 'Connect to RustFS S3-compatible object storage.' },
	vimeo: { description: 'Embed and manage your Vimeo videos.', fields: [accessToken] },
	youtube: { description: 'Bring videos and playlists to your site.', fields: [apiKey] },
	stripe: { description: 'Accept payments and manage subscriptions.', fields: [apiKey] },
	mailgun: { description: 'Send transactional email through Mailgun.' },
	'amazon-ses': { description: 'Send transactional email with Amazon Simple Email Service.' },
	twilio: { description: 'Send SMS messages and verification codes.' },
	firebase: { description: 'Deliver push notifications and connect Firebase services.' },
	'apple-apns': { description: 'Deliver push notifications to Apple devices.' },
	slack: { description: 'Send activity updates to a Slack channel.', fields: [webhookUrl] },
	discord: { description: 'Send activity updates to your community.', fields: [webhookUrl] },
	openai: { description: 'Add OpenAI models to your workflows.', fields: [apiKey] },
	anthropic: { description: 'Connect Claude to your workflows.', fields: [apiKey] },
	'google-gemini': { description: 'Use Google’s Gemini models in your workflows.' },
	deepseek: { description: 'Connect DeepSeek models to your workflows.' },
	ollama: { description: 'Run language models locally.' },
	openrouter: { description: 'Access models from multiple providers through one API.' },
	'aws-bedrock': { description: 'Use foundation models hosted by AWS.' },
	'google-vertex-ai': { description: 'Use models and AI services hosted by Google Cloud.' },
	azure: { description: 'Connect Microsoft Azure services and model deployments.' },
	vercel: { description: 'Deploy sites and route requests through Vercel.' },
	'hugging-face': { description: 'Access models from the Hugging Face Hub.' },
	openstreetmap: { description: 'Search for places and geocode addresses using OpenStreetMap data.' },
	postgis: { description: 'Add spatial queries and geographic data to PostgreSQL.' },
	pgvector: { description: 'Store and search vector embeddings in PostgreSQL.' },
	supabase: { description: 'Connect to a Supabase project.' },
	postgresql: { description: 'Connect to a PostgreSQL database.' },
	notion: { description: 'Use Notion content in your site.', fields: [accessToken] },
	'google-analytics': { description: 'Measure site traffic and visitor activity.' },
	prometheus: { description: 'Collect and query operational metrics.' },
	grafana: { description: 'Visualize metrics and monitor your services.' },
	'cloudflare-turnstile': { description: 'Protect forms from automated submissions.' },
	salesforce: { description: 'Send leads from site forms into Salesforce.' },
	hubspot: { description: 'Connect site activity to your CRM and marketing tools.' },
};

const EXTRA_INTEGRATIONS: readonly IntegrationProvider[] = [
	{
		id: 'google-fonts',
		name: 'Google Fonts',
		description: 'Free fonts library',
		category: 'Popular integrations',
		docsUrl: 'https://fonts.google.com',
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

function buildDefaultFields(icon: IconDefinition): readonly IntegrationConfigField[] | undefined {
	if (!icon.envVar) return undefined;
	return [{ id: icon.envVar, label: icon.envVar, type: 'password', required: true }];
}

function buildDefaultIntegrations(): readonly IntegrationProvider[] {
	const mapped: IntegrationProvider[] = (icons as readonly IconDefinition[]).map((icon) => {
		const override = CURATED_OVERRIDES[icon.slug];
		const category = override?.category ?? formatCategory(icon.category);
		return {
			id: icon.slug,
			name: override?.name ?? icon.name,
			description: override?.description ?? buildDescription(icon, category),
			category,
			icon: icon.slug,
			...(override?.docsUrl ? { docsUrl: override.docsUrl } : {}),
			...(override?.fields
				? { fields: override.fields }
				: icon.envVar
					? { fields: buildDefaultFields(icon) }
					: {}),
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
