import type { IntegrationConfigField, IntegrationProvider } from './types';

const apiKey = { id: 'apiKey', label: 'API key', type: 'password', required: true } as const satisfies IntegrationConfigField;
const accessToken = { id: 'accessToken', label: 'Access token', type: 'password', required: true } as const satisfies IntegrationConfigField;

const webhookUrl = { id: 'webhookUrl', label: 'Webhook URL', type: 'password', required: true } as const satisfies IntegrationConfigField;
const bucketFields = [
	{ id: 'bucket', label: 'Bucket name', required: true },
	{ id: 'region', label: 'Region', placeholder: 'us-east-1', required: true },
] as const satisfies readonly IntegrationConfigField[];

export const DEFAULT_INTEGRATIONS = [
	{ id: 'google', name: 'Google', description: 'Sign in with Google and connect Google services.', category: 'Auth & OAuth', docsUrl: 'https://console.cloud.google.com/apis/credentials', fields: [apiKey] },
	{ id: 'github', name: 'GitHub', description: 'Sign in with GitHub and connect repositories to your workflow.', category: 'Auth & OAuth', docsUrl: 'https://docs.github.com/en/apps/oauth-apps', fields: [accessToken] },
	{ id: 'microsoft-entra', name: 'Microsoft Entra', description: 'Enable single sign-on with Microsoft Entra ID.', category: 'Auth & OAuth' },
	{ id: 'gitlab', name: 'GitLab', description: 'Sign in with GitLab.', category: 'Auth & OAuth' },
	{ id: 'apple', name: 'Apple', description: 'Let users sign in with Apple.', category: 'Auth & OAuth' },
	{ id: 'facebook', name: 'Facebook', description: 'Enable Facebook Login on your site.', category: 'Auth & OAuth' },
	{ id: 'linkedin', name: 'LinkedIn', description: 'Let users sign in with LinkedIn.', category: 'Auth & OAuth' },

	{ id: 'aws-s3', name: 'AWS S3', description: 'Store and serve files from an S3 bucket.', category: 'Storage & Media', fields: bucketFields },
	{ id: 'cloudflare-r2', name: 'Cloudflare R2', description: 'Store files in Cloudflare’s S3-compatible object storage.', category: 'Storage & Media' },
	{ id: 'digitalocean-spaces', name: 'DigitalOcean Spaces', description: 'Store objects and deliver them through a CDN.', category: 'Storage & Media' },
	{ id: 'google-cloud-storage', name: 'Google Cloud Storage', description: 'Read and write objects in Google Cloud buckets.', category: 'Storage & Media', icon: 'google' },
	{ id: 'minio', name: 'MinIO', description: 'Connect to self-hosted S3-compatible object storage.', category: 'Storage & Media' },
	{ id: 'rustfs', name: 'RustFS', description: 'Connect to RustFS S3-compatible object storage.', category: 'Storage & Media' },
	{ id: 'vimeo', name: 'Vimeo', description: 'Embed and manage your Vimeo videos.', category: 'Storage & Media', fields: [accessToken] },
	{ id: 'youtube', name: 'YouTube', description: 'Bring videos and playlists to your site.', category: 'Storage & Media', fields: [apiKey] },

	{ id: 'stripe', name: 'Stripe', description: 'Accept payments and manage subscriptions.', category: 'Billing', fields: [apiKey] },

	{ id: 'mailgun', name: 'Mailgun', description: 'Send transactional email through Mailgun.', category: 'Email & Messaging' },
	{ id: 'amazon-ses', name: 'Amazon SES', description: 'Send transactional email with Amazon Simple Email Service.', category: 'Email & Messaging', icon: 'aws-s3' },
	{ id: 'twilio', name: 'Twilio', description: 'Send SMS messages and verification codes.', category: 'Email & Messaging' },
	{ id: 'firebase-cloud-messaging', name: 'Firebase Cloud Messaging', description: 'Deliver push notifications to web and mobile clients.', category: 'Email & Messaging' },
	{ id: 'apns', name: 'Apple Push Notifications (APNs)', description: 'Deliver push notifications to Apple devices.', category: 'Email & Messaging', icon: 'apple' },
	{ id: 'slack', name: 'Slack', description: 'Send activity updates to a Slack channel.', category: 'Email & Messaging', fields: [webhookUrl] },
	{ id: 'discord', name: 'Discord', description: 'Send activity updates to your community.', category: 'Email & Messaging', fields: [webhookUrl] },

	{ id: 'openai', name: 'OpenAI', description: 'Add OpenAI models to your workflows.', category: 'AI & LLM', fields: [apiKey] },
	{ id: 'anthropic', name: 'Anthropic', description: 'Connect Claude to your workflows.', category: 'AI & LLM', fields: [apiKey] },
	{ id: 'google-gemini', name: 'Google Gemini', description: 'Use Google’s Gemini models in your workflows.', category: 'AI & LLM' },
	{ id: 'deepseek', name: 'DeepSeek', description: 'Connect DeepSeek models to your workflows.', category: 'AI & LLM' },
	{ id: 'ollama', name: 'Ollama', description: 'Run language models locally.', category: 'AI & LLM' },
	{ id: 'openrouter', name: 'OpenRouter', description: 'Access models from multiple providers through one API.', category: 'AI & LLM' },
	{ id: 'aws-bedrock', name: 'AWS Bedrock', description: 'Use foundation models hosted by AWS.', category: 'AI & LLM', icon: 'aws-s3' },
	{ id: 'vertex-ai', name: 'Vertex AI', description: 'Use models and AI services hosted by Google Cloud.', category: 'AI & LLM', icon: 'google' },
	{ id: 'azure-openai', name: 'Azure OpenAI', description: 'Use OpenAI model deployments hosted by Azure.', category: 'AI & LLM', icon: 'microsoft-entra' },
	{ id: 'vercel-ai-gateway', name: 'Vercel AI Gateway', description: 'Route model requests through Vercel’s unified gateway.', category: 'AI & LLM' },
	{ id: 'hugging-face', name: 'Hugging Face', description: 'Access models from the Hugging Face Hub.', category: 'AI & LLM' },

	{ id: 'openstreetmap-nominatim', name: 'OpenStreetMap / Nominatim', description: 'Search for places and geocode addresses using OpenStreetMap data.', category: 'Maps, Search & Data' },
	{ id: 'postgis', name: 'PostGIS', description: 'Add spatial queries and geographic data to PostgreSQL.', category: 'Maps, Search & Data' },
	{ id: 'pgvector', name: 'pgvector', description: 'Store and search vector embeddings in PostgreSQL.', category: 'Maps, Search & Data' },
	{ id: 'supabase', name: 'Supabase', description: 'Connect to a Supabase project.', category: 'Maps, Search & Data' },
	{ id: 'postgresql', name: 'PostgreSQL', description: 'Connect to a PostgreSQL database.', category: 'Maps, Search & Data' },
	{ id: 'notion', name: 'Notion', description: 'Use Notion content in your site.', category: 'Maps, Search & Data', fields: [accessToken] },

	{ id: 'google-analytics', name: 'Google Analytics', description: 'Measure site traffic and visitor activity.', category: 'Analytics & Site' },
	{ id: 'google-tag-manager', name: 'Google Tag Manager', description: 'Manage site tags and tracking scripts.', category: 'Analytics & Site' },
	{ id: 'google-search-console', name: 'Google Search Console', description: 'Monitor your site’s visibility in Google Search.', category: 'Analytics & Site', icon: 'google' },
	{ id: 'google-fonts', name: 'Google Fonts', description: 'Free fonts library', category: 'Analytics & Site', docsUrl: 'https://fonts.google.com' },
	{ id: 'prometheus', name: 'Prometheus', description: 'Collect and query operational metrics.', category: 'Analytics & Site' },
	{ id: 'grafana', name: 'Grafana', description: 'Visualize metrics and monitor your services.', category: 'Analytics & Site' },
	{ id: 'cloudflare-turnstile', name: 'Cloudflare Turnstile', description: 'Protect forms from automated submissions.', category: 'Analytics & Site' },

	{ id: 'salesforce', name: 'Salesforce', description: 'Send leads from site forms into Salesforce.', category: 'CRM & Marketing' },
	{ id: 'marketo', name: 'Marketo', description: 'Track campaigns and capture leads with Marketo.', category: 'CRM & Marketing' },
	{ id: 'hubspot', name: 'HubSpot', description: 'Connect site activity to your CRM and marketing tools.', category: 'CRM & Marketing' },
	{ id: 'optimizely', name: 'Optimizely', description: 'Run experiments and measure site changes.', category: 'CRM & Marketing' },
	{ id: 'adroll', name: 'AdRoll', description: 'Connect your site to advertising and retargeting campaigns.', category: 'CRM & Marketing' },
] as const satisfies readonly IntegrationProvider[];
