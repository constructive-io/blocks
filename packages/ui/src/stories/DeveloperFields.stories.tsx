import type { Meta, StoryObj } from '@storybook/react-vite';
import * as React from 'react';

import { ConstructiveIcon } from '../components/constructive-icon';
import {
	BranchPickerField,
	CronScheduleField,
	EnvVarsField,
	JsonSchemaField,
	ReleaseRolloutField,
	RetryPolicyField,
	SecretRefField,
	WebhookField,
	type BranchOption,
	type CronScheduleValue,
	type EnvVarEntry,
	type JsonSchemaProperty,
	type ReleaseRolloutValue,
	type RetryPolicyValue,
	type SecretRefValue,
	type SecretVaultOption,
	type WebhookValue,
} from '../components/developer-fields';

const SHOWCASE_BRANCHES: BranchOption[] = [
	{ name: 'main', sha: 'a1b2c3', tone: 'info' },
	{ name: 'staging', sha: 'd4e5f6', tone: 'violet' },
	{ name: 'feature/ui', sha: 'f7g8h9', tone: 'warning' },
];

const SHOWCASE_SECRET_OPTIONS: SecretVaultOption[] = [
	{ path: ['Vault', 'Stripe', 'API key'], versions: ['Latest', 'v4', 'v3', 'v2', 'v1'] },
	{ path: ['Vault', 'Stripe', 'Webhook secret'], versions: ['Latest', 'v2', 'v1'] },
	{ path: ['Vault', 'GitHub', 'Deploy token'], versions: ['Latest', 'v3', 'v2', 'v1'] },
	{ path: ['Vault', 'Database', 'Primary URL'], versions: ['Latest', 'v2', 'v1'] },
];

function ShowcaseCard({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xs">
			<h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
			<div className="min-w-0">{children}</div>
		</section>
	);
}

function DeveloperFieldsShowcase() {
	const [cron, setCron] = React.useState<CronScheduleValue>({
		expression: '0 9 * * 1-5',
		timezone: 'UTC',
	});
	const [envVars, setEnvVars] = React.useState<EnvVarEntry[]>([
		{ id: 'env-1', key: 'NODE_ENV', value: 'production', secret: false },
		{ id: 'env-2', key: 'PORT', value: '3000', secret: false },
		{ id: 'env-3', key: 'API_KEY', value: 'sk_live_98f2a1c4d7e0', secret: true },
	]);
	const [schemaProps, setSchemaProps] = React.useState<JsonSchemaProperty[]>([
		{ id: 'prop-1', name: 'title', type: 'string', required: true },
		{ id: 'prop-2', name: 'count', type: 'integer', required: false },
		{
			id: 'prop-3',
			name: 'metadata',
			type: 'object',
			required: false,
			properties: [{ id: 'prop-4', name: 'source', type: 'string', required: false }],
		},
	]);
	const [webhook, setWebhook] = React.useState<WebhookValue>({
		method: 'POST',
		url: 'https://example.org/hook',
		events: ['order.created', 'order.paid'],
	});
	const [branch, setBranch] = React.useState('staging');
	const [secretRef, setSecretRef] = React.useState<SecretRefValue>({
		path: ['Vault', 'Stripe', 'API key'],
		version: 'Latest',
	});
	const [retryPolicy, setRetryPolicy] = React.useState<RetryPolicyValue>({
		strategy: 'exponential',
		attempts: 4,
		baseDelaySeconds: 1,
	});
	const [rollout, setRollout] = React.useState<ReleaseRolloutValue>({
		percentage: 25,
		strategy: 'canary',
	});

	return (
		<div className="mx-auto max-w-[54rem] rounded-2xl border border-border bg-background p-6 text-foreground shadow-sm sm:p-7">
			<header className="mb-6 flex flex-col gap-3">
				<div className="flex items-center justify-between gap-4">
					<div className="flex items-center gap-2">
						<ConstructiveIcon className="size-5 text-info" />
						<span className="text-sm font-semibold tracking-tight text-foreground">Constructive</span>
					</div>
					<span className="text-xs font-medium text-muted-foreground">07 / Fields</span>
				</div>
				<h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
					Developer infrastructure
				</h1>
			</header>

			<div className="grid gap-4 md:grid-cols-2">
				<ShowcaseCard title="Cron schedule">
					<CronScheduleField value={cron} onChange={setCron} />
				</ShowcaseCard>

				<ShowcaseCard title="Environment variables">
					<EnvVarsField value={envVars} onChange={setEnvVars} />
				</ShowcaseCard>

				<ShowcaseCard title="JSON Schema">
					<JsonSchemaField value={schemaProps} onChange={setSchemaProps} />
				</ShowcaseCard>

				<ShowcaseCard title="Webhook">
					<WebhookField value={webhook} onChange={setWebhook} />
				</ShowcaseCard>

				<ShowcaseCard title="Branch picker">
					<BranchPickerField value={branch} onChange={setBranch} branches={SHOWCASE_BRANCHES} />
				</ShowcaseCard>

				<ShowcaseCard title="Secret reference">
					<SecretRefField value={secretRef} onChange={setSecretRef} options={SHOWCASE_SECRET_OPTIONS} />
				</ShowcaseCard>

				<ShowcaseCard title="Retry policy">
					<RetryPolicyField value={retryPolicy} onChange={setRetryPolicy} />
				</ShowcaseCard>

				<ShowcaseCard title="Release rollout">
					<ReleaseRolloutField value={rollout} onChange={setRollout} />
				</ShowcaseCard>
			</div>
		</div>
	);
}

const meta: Meta<typeof DeveloperFieldsShowcase> = {
	title: 'Fields/Developer Infrastructure',
	component: DeveloperFieldsShowcase,
	parameters: {
		layout: 'padded',
	},
};

export default meta;
type Story = StoryObj<typeof DeveloperFieldsShowcase>;

export const Showcase: Story = {
	render: () => <DeveloperFieldsShowcase />,
};

export const DarkShowcase: Story = {
	render: () => (
		<div className="dark rounded-2xl bg-background p-4 text-foreground">
			<DeveloperFieldsShowcase />
		</div>
	),
};
