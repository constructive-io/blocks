import type { IntegrationConfigField, IntegrationProvider } from './types';

const apiKey = { id: 'apiKey', label: 'API key', type: 'password', required: true } as const satisfies IntegrationConfigField;
const accessToken = { id: 'accessToken', label: 'Access token', type: 'password', required: true } as const satisfies IntegrationConfigField;

export const DEFAULT_INTEGRATIONS = [
	{ id: 'vimeo', name: 'Vimeo', description: 'Embed and manage your Vimeo videos.', category: 'Video', fields: [accessToken] },
	{ id: 'youtube', name: 'YouTube', description: 'Bring videos and playlists to your site.', category: 'Video', fields: [apiKey] },
	{ id: 'stripe', name: 'Stripe', description: 'Accept payments and manage subscriptions.', category: 'Payments', fields: [apiKey] },
	{ id: 'google', name: 'Google', description: 'Connect Google services to your site.', category: 'Productivity', fields: [apiKey] },
	{ id: 'github', name: 'GitHub', description: 'Connect repositories to your workflow.', category: 'Developer tools', fields: [accessToken] },
	{ id: 'aws-s3', name: 'AWS S3', description: 'Store and serve files from an S3 bucket.', category: 'Storage', fields: [
		{ id: 'bucket', label: 'Bucket name', required: true },
		{ id: 'region', label: 'Region', placeholder: 'us-east-1', required: true },
	] },
	{ id: 'openai', name: 'OpenAI', description: 'Add OpenAI models to your workflows.', category: 'AI', fields: [apiKey] },
	{ id: 'anthropic', name: 'Anthropic', description: 'Connect Claude to your workflows.', category: 'AI', fields: [apiKey] },
	{ id: 'slack', name: 'Slack', description: 'Send activity updates to a Slack channel.', category: 'Messaging', fields: [
		{ id: 'webhookUrl', label: 'Webhook URL', type: 'password', required: true },
	] },
	{ id: 'notion', name: 'Notion', description: 'Use Notion content in your site.', category: 'Productivity', fields: [accessToken] },
	{ id: 'discord', name: 'Discord', description: 'Send activity updates to your community.', category: 'Messaging', fields: [
		{ id: 'webhookUrl', label: 'Webhook URL', type: 'password', required: true },
	] },
] as const satisfies readonly IntegrationProvider[];
