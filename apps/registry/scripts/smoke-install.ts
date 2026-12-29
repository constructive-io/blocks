#!/usr/bin/env -S tsx

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = path.resolve(appDirectory, '..', '..');
const publicDirectory = path.join(appDirectory, 'public');
const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'constructive-registry-smoke-'));

type SmokeCase = {
	name: string;
	assertExactPackages?: boolean;
	assertExactSource?: boolean;
	consumer?: string;
	customAliases?: boolean;
	expected: string[];
	expectedCss?: string[];
	expectedPackages?: string[];
	expectedServerFiles?: string[];
	forbidden?: string[];
	forbiddenPackages?: string[];
	items?: string[];
	strictNullChecks?: boolean;
};

const overlayItems = [
	'alert-dialog',
	'dialog',
	'drawer',
	'dropdown-menu',
	'popover',
	'select',
	'sheet',
	'tooltip',
] as const;

const aiFiles = [
	'agent-draft-card.tsx',
	'agent-loader.tsx',
	'agent-status.tsx',
	'approval-card.tsx',
	'approval-options.tsx',
	'approval-split-button.tsx',
	'ask-card.tsx',
	'chat-container.tsx',
	'code-block.tsx',
	'code-language.ts',
	'connect-prompt.tsx',
	'context-card.tsx',
	'context-ring.tsx',
	'diff-table.tsx',
	'feedback-bar.tsx',
	'file-upload.tsx',
	'format-duration.ts',
	'image.tsx',
	'index.ts',
	'inline-diff.tsx',
	'json-highlight.ts',
	'line-diff.ts',
	'mark-tile.tsx',
	'markdown.tsx',
	'message.tsx',
	'model-selector.tsx',
	'plan-tracker.tsx',
	'prompt-input-attachment.tsx',
	'prompt-input-tray.tsx',
	'prompt-input.tsx',
	'prompt-suggestion.tsx',
	'reasoning.tsx',
	'recommendation-card.tsx',
	'response-stream.tsx',
	'scroll-button.tsx',
	'source.tsx',
	'steps.tsx',
	'streaming-text.tsx',
	'system-message.tsx',
	'task-row.tsx',
	'text-shimmer.tsx',
	'thinking-status.tsx',
	'thinking-trace.tsx',
	'tool-trace.tsx',
	'tool.tsx',
	'types.ts',
	'usage-notice.tsx',
	'use-armed.ts',
	'use-image-failed.ts',
	'use-pin-to-bottom.ts',
	'use-throttled-text.ts',
] as const;

const aiCssFragments = [
	'@keyframes ai-shimmer-text',
	'@keyframes ai-pixel-on',
	'@keyframes ai-fade-up',
	'.animate-ai-shimmer-text',
	'.animate-ai-pixel-on',
	'.animate-ai-fade-up',
] as const;

const featurePackIds = [
	'data',
	'auth',
	'users',
	'organizations',
	'storage',
	'billing',
	'notifications',
] as const;

type FeaturePackId = (typeof featurePackIds)[number];

const consoleCoreFiles = [
	'src/blocks/console-runtime/capabilities.ts',
	'src/blocks/console-runtime/endpoints.ts',
	'src/blocks/console-runtime/feature-adapter.ts',
	'src/blocks/console-runtime/index.ts',
	'src/blocks/console-runtime/session.ts',
	'src/blocks/console-runtime/standalone-session.ts',
	'src/blocks/console-runtime/transport.ts',
	'src/feature-packs/capabilities.ts',
	'src/feature-packs/catalog.ts',
	'src/feature-packs/catalog-validation.ts',
	'src/feature-packs/index.ts',
	'src/feature-packs/manifest.ts',
	'src/blocks/console-kit/feature-module.ts',
	'src/blocks/console-kit/console-kit-contracts.ts',
	'src/blocks/console-kit/console-connection-menu.tsx',
	'src/blocks/console-kit/console-shell.tsx',
	'src/blocks/console-kit/console-kit-runtime.tsx',
	'src/blocks/console-kit/use-latest-callback.ts',
	'src/blocks/console-kit/console-kit-core.tsx',
	'src/blocks/console-kit/console-kit.tsx',
	'src/blocks/console-kit/constructive/constructive-adapter-utils.ts',
	'src/blocks/console-kit/constructive/constructive-capabilities.ts',
	'src/blocks/console-kit/constructive/constructive-console-kit.tsx',
	'src/blocks/console-kit/constructive/constructive-graphql.ts',
	'src/blocks/console-kit/constructive/constructive-meta-utils.ts',
	'src/blocks/console-kit/store/adapter-slice.ts',
	'src/blocks/console-kit/store/context-slice.ts',
	'src/blocks/console-kit/store/endpoint-capability-slice.ts',
	'src/blocks/console-kit/store/navigation-slice.ts',
	'src/blocks/console-kit/store/runtime-slice.ts',
	'src/blocks/console-kit/store/session-slice.ts',
	'src/blocks/console-kit/store/console-kit-store.tsx',
	'src/blocks/console-kit/store/index.ts',
] as const;

const featurePackViewFiles: Record<FeaturePackId, readonly string[]> = {
	data: [
		'src/blocks/feature-packs/data/data-feature-pack.tsx',
	],
	auth: [
		'src/blocks/feature-packs/auth/auth-contracts.ts',
		'src/blocks/feature-packs/auth/auth-entry-panel.tsx',
		'src/blocks/feature-packs/auth/auth-challenge-panel.tsx',
		'src/blocks/feature-packs/auth/auth-account-view.tsx',
		'src/blocks/feature-packs/auth/auth-feature-pack.tsx',
	],
	users: [
		'src/blocks/feature-packs/users/users-feature-pack.tsx',
	],
	organizations: [
		'src/blocks/feature-packs/organizations/organizations-feature-pack.tsx',
	],
	storage: [
		'src/blocks/feature-packs/storage/storage-feature-pack.tsx',
	],
	billing: [
		'src/blocks/feature-packs/billing/billing-feature-pack.tsx',
	],
	notifications: [
		'src/blocks/feature-packs/notifications/notifications-feature-pack.tsx',
	],
};

const consoleModuleFiles: Record<FeaturePackId, readonly string[]> = {
	data: [
		'src/blocks/feature-packs/data/data-console-module.tsx',
	],
	auth: [
		'src/blocks/feature-packs/auth/auth-console-module.tsx',
		'src/blocks/console-kit/constructive/auth-adapter.ts',
	],
	users: [
		'src/blocks/feature-packs/users/users-console-module.tsx',
		'src/blocks/console-kit/constructive/users-adapter.ts',
	],
	organizations: [
		'src/blocks/feature-packs/organizations/organizations-console-module.tsx',
		'src/blocks/feature-packs/organizations/organizations-meta-contract.ts',
		'src/blocks/console-kit/constructive/organizations-adapter.ts',
		'src/blocks/console-kit/constructive/organization-profiles-client.ts',
	],
	storage: [
		'src/blocks/feature-packs/storage/storage-console-module.tsx',
		'src/blocks/feature-packs/storage/storage-console-slice.ts',
		'src/blocks/feature-packs/storage/storage-meta-contract.ts',
		'src/blocks/console-kit/constructive/storage-adapter.ts',
	],
	billing: [
		'src/blocks/feature-packs/billing/billing-console-module.tsx',
		'src/blocks/console-kit/constructive/billing-adapter.ts',
	],
	notifications: [
		'src/blocks/feature-packs/notifications/notifications-console-module.tsx',
		'src/blocks/console-kit/constructive/notifications-adapter.ts',
		'src/blocks/console-kit/constructive/notifications-client.ts',
	],
};

const featurePackManifest = (id: FeaturePackId): string =>
	`.constructive/feature-packs/${id}.json`;

const presetManifest = (id: string): string =>
	`.constructive/feature-packs/${id}.json`;

function featurePackClosure(ids: readonly FeaturePackId[]): string[] {
	return ids.flatMap((id) => [...featurePackViewFiles[id], featurePackManifest(id)]);
}

function consoleModuleClosure(ids: readonly FeaturePackId[]): string[] {
	return [
		...consoleCoreFiles,
		...ids.flatMap((id) => [
			...featurePackViewFiles[id],
			...consoleModuleFiles[id],
			featurePackManifest(id),
		]),
	];
}

function forbiddenFeaturePacks(ids: readonly FeaturePackId[]): string[] {
	const selected = new Set(ids);
	return featurePackIds
		.filter((id) => !selected.has(id))
		.map(featurePackManifest);
}

const standaloneFeaturePackCases: SmokeCase[] = featurePackIds.map((id) => ({
	name: `feature-pack-${id}`,
	expectedPackages: id === 'data'
		? ['@constructive-io/data', 'zustand']
		: [],
	forbiddenPackages: [
		...(id === 'data' ? [] : ['zustand']),
		'@constructive-io/sheets',
		...(id === 'data' ? [] : ['@constructive-io/data']),
	],
	expected: featurePackClosure([id]),
	forbidden: [
		...consoleCoreFiles,
		...featurePackIds.flatMap((featureId) => consoleModuleFiles[featureId]),
		...forbiddenFeaturePacks([id]),
		presetManifest('blank'),
		presetManifest('auth-hardened'),
		presetManifest('b2b-storage'),
		presetManifest('full'),
	],
}));

const sdkConsoleModules: readonly FeaturePackId[] = ['users', 'organizations', 'storage', 'billing'];

const consoleModuleCases: SmokeCase[] = featurePackIds.map((id) => ({
	name: `console-module-${id}`,
	expectedPackages: [
		'@constructive-io/data',
		'zustand',
		...(sdkConsoleModules.includes(id) ? ['@constructive-io/sdk'] : []),
	],
	forbiddenPackages: ['@constructive-io/sheets'],
	expected: consoleModuleClosure([id]),
	forbidden: [
		...featurePackIds
			.filter((featureId) => featureId !== id)
			.flatMap((featureId) => consoleModuleFiles[featureId]),
		...forbiddenFeaturePacks([id]),
		presetManifest('blank'),
		presetManifest('auth-hardened'),
		presetManifest('b2b-storage'),
		presetManifest('full'),
	],
}));

const presetCases: SmokeCase[] = [
	{
		id: 'auth-hardened',
		packs: ['data', 'auth', 'users'],
	},
	{
		id: 'b2b-storage',
		packs: ['data', 'auth', 'users', 'organizations', 'storage'],
	},
	{
		id: 'full',
		packs: [...featurePackIds],
	},
].map(({ id, packs }) => ({
	name: `preset-${id}`,
	expectedPackages: [
		'@constructive-io/data',
		'zustand',
		...(sdkConsoleModules.some((pack) => packs.includes(pack)) ? ['@constructive-io/sdk'] : []),
	],
	forbiddenPackages: ['@constructive-io/sheets'],
	expected: [
		...consoleModuleClosure(packs as readonly FeaturePackId[]),
		`src/blocks/presets/${id}-console-kit.tsx`,
		presetManifest(id),
	],
	forbidden: [
		...forbiddenFeaturePacks(packs as readonly FeaturePackId[]),
		presetManifest('blank'),
		...['auth-hardened', 'b2b-storage', 'full']
			.filter((presetId) => presetId !== id)
			.map(presetManifest),
	],
}));

const cases: SmokeCase[] = [
	{
		name: 'button',
		expected: ['src/components/ui/button.tsx'],
	},
	{
		name: 'resizable',
		expected: ['src/components/ui/resizable.tsx'],
	},
	{
		name: 'overlays-default',
		items: [...overlayItems],
		expected: [
			...overlayItems.map((item) => `src/components/ui/${item}.tsx`),
			'src/components/ui/portal.tsx',
		],
	},
	{
		name: 'overlays-custom',
		customAliases: true,
		items: [...overlayItems],
		expected: [
			...overlayItems.map((item) => `src/design-system/primitives/${item}.tsx`),
			'src/design-system/primitives/portal.tsx',
		],
	},
	{
		name: 'ai',
		assertExactPackages: true,
		assertExactSource: true,
		consumer: `'use client';

import { Message, MessageContent, PromptInput, Tool } from '~/design-system/primitives/ai';

export function AiRegistrySmokeConsumer() {
	return (
		<PromptInput onSubmit={() => undefined}>
			<Message from="assistant">
				<MessageContent>Installed from the Constructive registry.</MessageContent>
			</Message>
			<Tool name="registry-smoke" status="completed" />
		</PromptInput>
	);
}
`,
		customAliases: true,
		expected: [
			...aiFiles.map((file) => `src/design-system/primitives/ai/${file}`),
			'src/design-system/primitives/alert.tsx',
			'src/design-system/primitives/avatar.tsx',
			'src/design-system/primitives/badge.tsx',
			'src/design-system/primitives/button.tsx',
			'src/design-system/primitives/collapsible.tsx',
			'src/design-system/primitives/command.tsx',
			'src/design-system/primitives/dropdown-menu.tsx',
			'src/design-system/primitives/kbd.tsx',
			'src/design-system/primitives/popover.tsx',
			'src/design-system/primitives/portal.tsx',
			'src/design-system/primitives/spinner.tsx',
			'src/design-system/primitives/tooltip.tsx',
			'src/shared/compose-refs.ts',
			'src/shared/motion/fluid-highlight.tsx',
			'src/shared/motion/tuning.ts',
			'src/shared/slot.tsx',
			'src/shared/text-runs.tsx',
			'src/shared/utils.ts',
		],
		expectedCss: [...aiCssFragments],
		expectedPackages: [
			'@base-ui/react',
			'class-variance-authority',
			'cmdk',
			'clsx',
			'lucide-react',
			'motion',
			'sugar-high',
			'tailwind-merge',
		],
		expectedServerFiles: [
			'src/design-system/primitives/ai/format-duration.ts',
			'src/design-system/primitives/ai/index.ts',
			'src/design-system/primitives/ai/types.ts',
		],
		strictNullChecks: true,
	},
	{
		name: 'stack',
		customAliases: true,
		expected: [
			'src/design-system/primitives/stack/index.ts',
			'src/design-system/primitives/stack/deferred-card-content.tsx',
			'src/design-system/primitives/stack/stack-card.tsx',
		],
	},
	{
		name: 'workspace-kit',
		expected: ['src/components/ui/workspace-kit/shell.tsx', 'src/components/ui/workspace-kit/nav.tsx'],
	},
	{
		name: 'org-chart',
		expected: [
			'src/components/ui/org-chart/index.ts',
			'src/components/ui/org-chart/org-chart.tsx',
			'src/components/ui/org-chart/org-chart-node.tsx',
			'src/components/ui/org-chart/org-chart-details.tsx',
			'src/components/ui/org-chart/org-chart-move-dialog.tsx',
			'src/components/ui/org-chart/org-chart-states.tsx',
			'src/components/ui/workspace-kit/canvas.tsx',
			'src/components/ui/org-chart/layout.ts',
			'src/components/ui/org-chart/org-chart-utils.ts',
			'src/components/ui/org-chart/org-chart.types.ts',
		],
	},
	{
		name: 'storage-browser',
		expected: [
			'src/components/ui/storage/index.ts',
			'src/components/ui/storage/types.ts',
			'src/components/ui/storage/utils.ts',
			'src/components/ui/storage/file-type-icon.tsx',
			'src/components/ui/storage/visibility-badge.tsx',
			'src/components/ui/storage/storage-breadcrumb.tsx',
			'src/components/ui/storage/object-toolbar.tsx',
			'src/components/ui/storage/bucket-rail.tsx',
			'src/components/ui/storage/object-table.tsx',
			'src/components/ui/storage/upload-dropzone.tsx',
			'src/components/ui/storage/object-detail-sheet.tsx',
			'src/components/ui/storage/bucket-config-sheet.tsx',
			'src/components/ui/storage/storage-empty-state.tsx',
			'src/components/ui/storage/storage-browser.tsx',
		],
	},
	{
		name: 'agents-builder',
		expected: [
			'src/components/ui/agents-builder/agent-canvas.tsx',
			'src/components/ui/agents-builder/agent-run-panel.tsx',
			'src/components/ui/agents-builder/agent-view.tsx',
			'src/components/ui/agents-builder/agents-builder-context.tsx',
			'src/components/ui/agents-builder/agents-builder.tsx',
			'src/components/ui/agents-builder/app-picker.tsx',
			'src/components/ui/agents-builder/canvas-nodes.tsx',
			'src/components/ui/agents-builder/canvas-wires.tsx',
			'src/components/ui/agents-builder/chat-thread.tsx',
			'src/components/ui/agents-builder/chat-view.tsx',
			'src/components/ui/agents-builder/composer.tsx',
			'src/components/ui/agents-builder/connect-integration-dialog.tsx',
			'src/components/ui/agents-builder/demo-conversations.ts',
			'src/components/ui/agents-builder/demo-inbox.ts',
			'src/components/ui/agents-builder/demo-integrations.ts',
			'src/components/ui/agents-builder/demo-schedules.ts',
			'src/components/ui/agents-builder/fixtures.ts',
			'src/components/ui/agents-builder/index.ts',
			'src/components/ui/agents-builder/integration-mark.tsx',
			'src/components/ui/agents-builder/integration-sections.ts',
			'src/components/ui/agents-builder/inbox-view.tsx',
			'src/components/ui/agents-builder/integrations-view.tsx',
			'src/components/ui/agents-builder/mascot.tsx',
			'src/components/ui/agents-builder/playback.ts',
			'src/components/ui/agents-builder/reveal-text.tsx',
			'src/components/ui/agents-builder/schedules-view.tsx',
			'src/components/ui/agents-builder/sidebar.tsx',
			'src/components/ui/agents-builder/skills-view.tsx',
			'src/components/ui/agents-builder/types.ts',
			'src/components/ui/agents-builder/use-agent-run.ts',
			'src/components/ui/workspace-kit/canvas.tsx',
			'src/components/ui/agents-builder/use-scripted-conversation.ts',
			'src/components/ui/agents-builder/workspace-menu.tsx',
			'src/components/ui/workspace-kit/primitives.tsx',
			'src/components/ui/workspace-kit/view-transition.tsx',
			'src/components/ui/ai/ask-card.tsx',
			'src/components/ui/ai/mark-tile.tsx',
			'src/components/ui/ai/tool-trace.tsx',
			'src/components/ui/command.tsx',
			'src/components/ui/spinner.tsx',
			'src/components/ui/switch.tsx',
		],
		strictNullChecks: true,
	},
	{
		name: 'coding-agent',
		expected: [
			'src/components/ui/coding-agent/browser-panel.tsx',
			'src/components/ui/coding-agent/cards.ts',
			'src/components/ui/coding-agent/code-surface-theme.ts',
			'src/components/ui/coding-agent/coding-agent-context.tsx',
			'src/components/ui/coding-agent/coding-agent.tsx',
			'src/components/ui/coding-agent/command-menu.tsx',
			'src/components/ui/coding-agent/demo.ts',
			'src/components/ui/coding-agent/home-view.tsx',
			'src/components/ui/coding-agent/index.ts',
			'src/components/ui/coding-agent/new-session.tsx',
			'src/components/ui/coding-agent/review-panel.tsx',
			'src/components/ui/coding-agent/session-composer.tsx',
			'src/components/ui/coding-agent/session-glyph.tsx',
			'src/components/ui/coding-agent/session-sidebar.tsx',
			'src/components/ui/coding-agent/session-tabs.tsx',
			'src/components/ui/coding-agent/session-timeline.tsx',
			'src/components/ui/coding-agent/session-view.tsx',
			'src/components/ui/coding-agent/shortcuts.ts',
			'src/components/ui/coding-agent/side-panel.tsx',
			'src/components/ui/coding-agent/terminal-panel.tsx',
			'src/components/ui/coding-agent/types.ts',
			'src/components/ui/coding-agent/use-harness.ts',
			'src/components/ui/coding-agent/harness.ts',
			'src/components/ui/coding-agent/harness-store.ts',
			'src/components/ui/coding-agent/agents-panel.tsx',
			'src/components/ui/coding-agent/worktree-picker.tsx',
			'src/components/ui/coding-agent/turn-rail.tsx',
			'src/components/ui/coding-agent/demo-invitations.ts',
			'src/components/ui/coding-agent/demo-security.ts',
			'src/components/ui/coding-agent/demo-long.ts',
			'src/components/ui/coding-agent/demo-browser.tsx',
			'src/components/ui/coding-agent/demo-shell.ts',
			'src/components/ui/coding-agent/file-picker-dialog.tsx',
			'src/components/ui/coding-agent/request-dock.tsx',
			'src/components/ui/coding-agent/run-presentation.tsx',
			'src/components/ui/coding-agent/session-header.tsx',
			'src/components/ui/coding-agent/session-layout.tsx',
			'src/components/ui/coding-agent/tab-strip.ts',
			'src/components/ui/coding-agent/use-draft-context.ts',
			'src/components/ui/coding-agent/use-panel-tabs.ts',
			'src/components/ui/coding-agent/session-surface.ts',
			'src/components/ui/coding-agent/workspace-tree.tsx',
			'src/components/ui/coding-agent/diff-viewer.tsx',
			'src/components/ui/coding-agent/tool-confirm-inline.tsx',
			'src/components/ui/coding-agent/csv-import-types.ts',
			'src/components/ui/coding-agent/csv-import-parts.tsx',
			'src/components/ui/coding-agent/csv-import-proposal.tsx',
			'src/components/ui/coding-agent/csv-import-workbook.tsx',
			'src/components/ui/select.tsx',
			'src/components/ui/ai/agent-status.tsx',
			'src/components/ui/agents-builder/mascot.tsx',
			'src/components/ui/agents-builder/playback.ts',
			'src/components/ui/ai/ask-card.tsx',
			'src/components/ui/ai/model-selector.tsx',
			'src/components/ui/workspace-kit/shell.tsx',
			'src/components/ui/workspace-kit/primitives.tsx',
			'src/components/ui/command.tsx',
			'src/components/ui/resizable.tsx',
		],
		expectedPackages: ['@pierre/diffs', '@pierre/trees', '@constructive-io/tabular-import'],
		strictNullChecks: true,
	},
	{
		name: 'data-rooms',
		expected: [
			'src/components/ui/data-rooms/access-end.tsx',
			'src/components/ui/data-rooms/access-map-view.tsx',
			'src/components/ui/data-rooms/access-trace-sheet.tsx',
			'src/components/ui/data-rooms/access.ts',
			'src/components/ui/data-rooms/activity-view.tsx',
			'src/components/ui/data-rooms/agreement-gate.tsx',
			'src/components/ui/data-rooms/assistant.ts',
			'src/components/ui/data-rooms/commands.ts',
			'src/components/ui/data-rooms/data-rooms-context.tsx',
			'src/components/ui/data-rooms/data-rooms.tsx',
			'src/components/ui/data-rooms/demo-documents.ts',
			'src/components/ui/data-rooms/demo-org.ts',
			'src/components/ui/data-rooms/demo-questions.ts',
			'src/components/ui/data-rooms/document-sheet.tsx',
			'src/components/ui/data-rooms/documents-tab.tsx',
			'src/components/ui/data-rooms/fixtures.ts',
			'src/components/ui/data-rooms/folder-tree.tsx',
			'src/components/ui/data-rooms/format.ts',
			'src/components/ui/data-rooms/home-view.tsx',
			'src/components/ui/data-rooms/index.ts',
			'src/components/ui/data-rooms/insights-tab.tsx',
			'src/components/ui/data-rooms/invite-dialog.tsx',
			'src/components/ui/data-rooms/new-room-dialog.tsx',
			'src/components/ui/data-rooms/org-menu.tsx',
			'src/components/ui/data-rooms/parts.tsx',
			'src/components/ui/data-rooms/people-tab.tsx',
			'src/components/ui/data-rooms/preview-as-menu.tsx',
			'src/components/ui/data-rooms/questions-tab.tsx',
			'src/components/ui/data-rooms/room-assistant.tsx',
			'src/components/ui/data-rooms/room-view.tsx',
			'src/components/ui/data-rooms/settings-tab.tsx',
			'src/components/ui/data-rooms/share-dialog.tsx',
			'src/components/ui/data-rooms/sidebar.tsx',
			'src/components/ui/data-rooms/types.ts',
			'src/components/ui/data-rooms/use-command.ts',
			'src/components/ui/workspace-kit/canvas.tsx',
			'src/components/ui/workspace-kit/shell.tsx',
			'src/components/ui/ai/prompt-input.tsx',
			'src/components/ui/sheet.tsx',
			'src/components/ui/switch.tsx',
			'src/components/ui/checkbox.tsx',
		],
		forbiddenPackages: ['@constructive-io/data'],
		strictNullChecks: true,
	},
	{
		name: 'resource-kit',
		consumer: `'use client';

import { Users } from 'lucide-react';

import {
	createMemorySource,
	defineResource,
	RecordDetail,
	ResourceKitProvider,
	ResourcePage,
	type ResourceRouter
} from '@/components/ui/resource-kit';

type Contact = { id: string; name: string; companyId: string | null; stage: string };

const contacts = defineResource<Contact>({
	name: 'contacts',
	label: 'Contacts',
	singular: 'Contact',
	icon: 'users',
	primaryKey: 'id',
	titleField: 'name',
	columns: ['name', 'stage'],
	formFields: ['name', 'stage'],
	fields: {
		id: { name: 'id', label: 'ID', input: 'uuid', hidden: true },
		name: { name: 'name', label: 'Name', input: 'text', required: true },
		companyId: { name: 'companyId', label: 'Company', input: 'relation', relation: { resource: 'contacts' } },
		stage: { name: 'stage', label: 'Stage', input: 'select', options: [{ value: 'lead', label: 'Lead', tone: 'info' }] }
	},
	source: createMemorySource<Contact>([])
});

export function ResourceKitSmokeConsumer({ router, id }: { router: ResourceRouter; id?: string }) {
	return (
		<ResourceKitProvider router={router} resources={[contacts]} icons={{ users: Users }}>
			{id ? <RecordDetail resource="contacts" id={id} /> : <ResourcePage resource={contacts} />}
		</ResourceKitProvider>
	);
}
`,
		expected: [
			'src/components/ui/resource-kit/index.ts',
			'src/components/ui/resource-kit/types.ts',
			'src/components/ui/resource-kit/context.tsx',
			'src/components/ui/resource-kit/queries.ts',
			'src/components/ui/resource-kit/resource-page.tsx',
			'src/components/ui/resource-kit/data-table.tsx',
			'src/components/ui/resource-kit/entity-form-sheet.tsx',
			'src/components/ui/resource-kit/relation-picker.tsx',
			'src/components/ui/resource-kit/record-detail.tsx',
			'src/components/ui/resource-kit/delete-dialog.tsx',
			'src/components/ui/resource-kit/memory-source.ts',
			'src/components/ui/workspace-kit/surface.tsx',
			'src/components/ui/combobox.tsx',
			'src/components/ui/sheet.tsx',
			'src/components/ui/alert-dialog.tsx',
		],
		expectedPackages: ['@tanstack/react-query', 'lucide-react'],
		forbiddenPackages: ['@constructive-io/data'],
		strictNullChecks: true,
	},
	{
		name: 'auth-pages',
		consumer: `'use client';

import { AuthLayout, SignInPanel, type AuthLinkComponent } from '@/components/ui/auth-pages';

export function AuthPagesSmokeConsumer({ link }: { link: AuthLinkComponent }) {
	return (
		<AuthLayout brand={{ name: 'Acme' }} linkComponent={link}>
			<SignInPanel
				links={{ signUp: '/sign-up', forgotPassword: '/forgot-password' }}
				onSubmit={async ({ email }) => (email ? { ok: true } : { ok: false, message: 'Enter an email address.' })}
			/>
		</AuthLayout>
	);
}
`,
		expected: [
			'src/components/ui/auth-pages/index.ts',
			'src/components/ui/auth-pages/auth-layout.tsx',
			'src/components/ui/auth-pages/sign-in-panel.tsx',
			'src/components/ui/auth-pages/sign-up-panel.tsx',
			'src/components/ui/auth-pages/check-email-panel.tsx',
			'src/components/ui/auth-pages/verify-email-panel.tsx',
			'src/components/ui/auth-pages/forgot-password-panel.tsx',
			'src/components/ui/auth-pages/reset-password-panel.tsx',
			'src/components/ui/card.tsx',
			'src/components/ui/field.tsx',
		],
		strictNullChecks: true,
	},
	{
		name: 'dashboard-tiles',
		consumer: `'use client';

import { DashboardGrid, RecentRecords, ResourceCountTile, StatTile } from '@/components/ui/dashboard-tiles';

export function DashboardTilesSmokeConsumer() {
	return (
		<DashboardGrid>
			<ResourceCountTile resource="deals" label="Open deals" filters={{ status: 'open' }} />
			<StatTile label="Revenue" value="$48,210" hint="This month" href="/invoices" />
			<RecentRecords resource="contacts" limit={5} />
		</DashboardGrid>
	);
}
`,
		expected: [
			'src/components/ui/dashboard-tiles/index.ts',
			'src/components/ui/dashboard-tiles/stat-tile.tsx',
			'src/components/ui/dashboard-tiles/recent-records.tsx',
			'src/components/ui/dashboard-tiles/dashboard-grid.tsx',
			'src/components/ui/resource-kit/queries.ts',
		],
		expectedPackages: ['@tanstack/react-query'],
		forbiddenPackages: ['@constructive-io/data'],
		strictNullChecks: true,
	},
	{
		name: 'sheets',
		expectedPackages: ['@constructive-io/data'],
		forbiddenPackages: ['@constructive-io/sheets'],
		expected: [
			'src/components/ui/sheets/index.ts',
			'src/components/ui/sheets/context/sheets-provider.tsx',
			'src/components/ui/sheets/grid/sheets.tsx',
		],
	},
	{
		name: 'schema-builder',
		customAliases: true,
		expectedPackages: ['@constructive-io/data'],
		forbiddenPackages: ['@constructive-io/sheets'],
		expected: [
			'src/components/schema-builder/index.ts',
			'src/components/schema-builder/components/schema-builder.tsx',
			'src/components/schema-builder/core/context.tsx',
		],
	},
	{
		name: 'command-palette',
		expectedPackages: ['@constructive-io/command-palette'],
		expected: [
			'src/blocks/command-palette/command-palette.tsx',
			'src/blocks/command-palette/kbd-shortcut.tsx',
			'src/blocks/command-palette/multi-step/multi-step-view.tsx',
			'src/blocks/command-palette/multi-step/step-indicator.tsx',
			'src/blocks/command-palette/background/background-task-stack.tsx',
			'src/blocks/command-palette/background/inline-task-bar.tsx',
			'src/blocks/command-palette/background/task-card.tsx',
			'src/blocks/command-palette/background/task-icons.tsx',
			'src/components/ui/badge.tsx',
			'src/components/ui/button.tsx',
			'src/components/ui/command.tsx',
			'src/components/ui/portal.tsx',
			'src/components/ui/separator.tsx',
			'src/lib/utils.ts',
		],
	},
	{
		name: 'console-kit-core',
		expectedPackages: ['@constructive-io/data', 'zustand'],
		forbiddenPackages: ['@constructive-io/sheets'],
		expected: [...consoleCoreFiles],
		forbidden: [
			...featurePackIds.map(featurePackManifest),
			presetManifest('blank'),
			presetManifest('auth-hardened'),
			presetManifest('b2b-storage'),
			presetManifest('full'),
		],
	},
	...standaloneFeaturePackCases,
	...consoleModuleCases,
	...presetCases,
	{
		name: 'console-kit-nextjs',
		expectedPackages: [
			'@constructive-io/data',
			'@constructive-io/sdk',
			'zustand',
		],
		forbiddenPackages: ['@constructive-io/sheets'],
		expected: [
			...consoleModuleClosure(featurePackIds),
			'src/blocks/presets/full-console-kit.tsx',
			presetManifest('full'),
			'src/blocks/console-kit/constructive/index.ts',
		],
		forbidden: [
			presetManifest('blank'),
			presetManifest('auth-hardened'),
			presetManifest('b2b-storage'),
		],
	},
	{
		name: 'billing-account',
		expected: [
			'src/components/ui/billing-account/account-banner.tsx',
			'src/components/ui/billing-account/account-menu.tsx',
			'src/components/ui/billing-account/activity-view.tsx',
			'src/components/ui/billing-account/billing-account-context.tsx',
			'src/components/ui/billing-account/billing-account.tsx',
			'src/components/ui/billing-account/credits-view.tsx',
			'src/components/ui/billing-account/fixtures.ts',
			'src/components/ui/billing-account/index.ts',
			'src/components/ui/billing-account/invoices-view.tsx',
			'src/components/ui/billing-account/overview-view.tsx',
			'src/components/ui/billing-account/plans-view.tsx',
			'src/components/ui/billing-account/redemption.ts',
			'src/components/ui/billing-account/sidebar.tsx',
			'src/components/ui/billing-account/types.ts',
			'src/components/ui/billing-account/usage-view.tsx',
			'src/components/ui/billing-kit/allowance.tsx',
			'src/components/ui/billing-kit/catalog.tsx',
			'src/components/ui/billing-kit/code-admin.tsx',
			'src/components/ui/billing-kit/codes.tsx',
			'src/components/ui/billing-kit/context.tsx',
			'src/components/ui/billing-kit/credits.tsx',
			'src/components/ui/billing-kit/customers.tsx',
			'src/components/ui/billing-kit/demo.ts',
			'src/components/ui/billing-kit/entitlements.tsx',
			'src/components/ui/billing-kit/format.ts',
			'src/components/ui/billing-kit/index.ts',
			'src/components/ui/billing-kit/invoices.tsx',
			'src/components/ui/billing-kit/ledger.tsx',
			'src/components/ui/billing-kit/plan-change-dialog.tsx',
			'src/components/ui/billing-kit/plan.tsx',
			'src/components/ui/billing-kit/provider.tsx',
			'src/components/ui/billing-kit/providers.ts',
			'src/components/ui/billing-kit/standing.tsx',
			'src/components/ui/billing-kit/status.tsx',
			'src/components/ui/billing-kit/surface.tsx',
			'src/components/ui/billing-kit/types.ts',
			'src/components/ui/billing-kit/usage.tsx',
			'src/components/ui/workspace-kit/index.ts',
			'src/components/ui/workspace-kit/menu.tsx',
			'src/components/ui/workspace-kit/nav.tsx',
			'src/components/ui/workspace-kit/primitives.tsx',
			'src/components/ui/workspace-kit/reduced-motion.ts',
			'src/components/ui/workspace-kit/shell.tsx',
			'src/components/ui/workspace-kit/use-latest.ts',
			'src/components/ui/workspace-kit/view-transition.tsx',
			'src/components/ui/ai/text-shimmer.tsx',
			'src/components/ui/dropdown-menu.tsx',
			'src/components/ui/dialog.tsx',
			'src/components/ui/sheet.tsx',
			'src/components/ui/switch.tsx',
		],
		forbiddenPackages: ['@constructive-io/data'],
		strictNullChecks: true,
	},
	{
		name: 'billing-console',
		expected: [
			'src/components/ui/billing-console/billing-console-context.tsx',
			'src/components/ui/billing-console/billing-console.tsx',
			'src/components/ui/billing-console/catalog-view.tsx',
			'src/components/ui/billing-console/codes-tab.tsx',
			'src/components/ui/billing-console/customers-view.tsx',
			'src/components/ui/billing-console/fixtures.ts',
			'src/components/ui/billing-console/index.ts',
			'src/components/ui/billing-console/overview-view.tsx',
			'src/components/ui/billing-console/provider-view.tsx',
			'src/components/ui/billing-console/sidebar.tsx',
			'src/components/ui/billing-console/standing-view.tsx',
			'src/components/ui/billing-console/types.ts',
			'src/components/ui/billing-kit/allowance.tsx',
			'src/components/ui/billing-kit/catalog.tsx',
			'src/components/ui/billing-kit/code-admin.tsx',
			'src/components/ui/billing-kit/codes.tsx',
			'src/components/ui/billing-kit/context.tsx',
			'src/components/ui/billing-kit/credits.tsx',
			'src/components/ui/billing-kit/customers.tsx',
			'src/components/ui/billing-kit/demo.ts',
			'src/components/ui/billing-kit/entitlements.tsx',
			'src/components/ui/billing-kit/format.ts',
			'src/components/ui/billing-kit/index.ts',
			'src/components/ui/billing-kit/invoices.tsx',
			'src/components/ui/billing-kit/ledger.tsx',
			'src/components/ui/billing-kit/plan-change-dialog.tsx',
			'src/components/ui/billing-kit/plan.tsx',
			'src/components/ui/billing-kit/provider.tsx',
			'src/components/ui/billing-kit/providers.ts',
			'src/components/ui/billing-kit/standing.tsx',
			'src/components/ui/billing-kit/status.tsx',
			'src/components/ui/billing-kit/surface.tsx',
			'src/components/ui/billing-kit/types.ts',
			'src/components/ui/billing-kit/usage.tsx',
			'src/components/ui/workspace-kit/index.ts',
			'src/components/ui/workspace-kit/menu.tsx',
			'src/components/ui/workspace-kit/nav.tsx',
			'src/components/ui/workspace-kit/primitives.tsx',
			'src/components/ui/workspace-kit/reduced-motion.ts',
			'src/components/ui/workspace-kit/shell.tsx',
			'src/components/ui/workspace-kit/use-latest.ts',
			'src/components/ui/workspace-kit/view-transition.tsx',
		],
		forbiddenPackages: ['@constructive-io/data'],
		strictNullChecks: true,
	},
	{
		name: 'account-phone-numbers',
		expectedPackages: ['react-phone-number-input'],
		expected: [
			'src/blocks/account/account-phone-numbers/account-phone-numbers.tsx',
			'src/blocks/account/account-phone-numbers/account-phone-numbers-view.tsx',
			'src/blocks/account/account-phone-numbers/use-account-phone-numbers.ts',
			'src/blocks/account/account-phone-numbers/account-phone-numbers-contracts.ts',
			'src/blocks/account/account-phone-numbers/messages.ts',
			'src/components/ui/phone-input.tsx',
			'src/components/ui/input-otp.tsx',
			'src/components/ui/combobox.tsx',
			'src/components/ui/input-group.tsx',
			'src/components/ui/card.tsx',
			'src/lib/utils.ts',
		],
	},
];
const requestedCases = process.env.SMOKE_CASE?.split(',').map((value) => value.trim()).filter(Boolean);
const selectedCases = requestedCases
	? cases.filter((testCase) => requestedCases.includes(testCase.name))
	: cases;
const shadcnRunnerArguments = process.env.SMOKE_SHADCN_LATEST === '1'
	? ['dlx', 'shadcn@latest']
	: ['exec', 'shadcn'];
const minimumReleaseAge = execFileSync(
	'pnpm',
	['config', 'get', 'minimumReleaseAge', '--json'],
	{ cwd: repositoryRoot, encoding: 'utf8' },
).trim();
const minimumReleaseAgeExclude = JSON.parse(
	execFileSync('pnpm', ['config', 'get', 'minimumReleaseAgeExclude', '--json'], {
		cwd: repositoryRoot,
		encoding: 'utf8',
	}).trim() || '[]',
) as string[];
if (requestedCases && selectedCases.length !== new Set(requestedCases).size) {
	const knownCases = new Set(cases.map((testCase) => testCase.name));
	const unknownCases = requestedCases.filter((name) => !knownCases.has(name));
	throw new Error(`Unknown SMOKE_CASE: ${unknownCases.join(', ')}`);
}

function write(root: string, relativePath: string, contents: string): void {
	const target = path.join(root, relativePath);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, contents);
}

function prepareConsumer(
	root: string,
	origin: string,
	testCase: SmokeCase,
	packageRegistryOrigin?: string,
): void {
	const packageJson = {
		name: `registry-smoke-${testCase.name}`,
		private: true,
		version: '0.0.0',
		packageManager: 'pnpm@10.28.0',
		dependencies: {
			react: '19.2.0',
			'react-dom': '19.2.0',
		},
		devDependencies: {
			'@tailwindcss/postcss': '4.1.18',
			'@types/node': '^24.10.1',
			'@types/react': '^19.2.0',
			'@types/react-dom': '^19.2.0',
			postcss: '^8.5.6',
			tailwindcss: '4.1.18',
			typescript: '^5.9.3',
		},
	};
	write(root, 'package.json', `${JSON.stringify(packageJson, null, 2)}\n`);
	write(root, 'pnpm-lock.yaml', 'lockfileVersion: 9.0\n');
	if (minimumReleaseAge) {
		const exclusions = [...new Set([...minimumReleaseAgeExclude, '@constructive-io/*'])];
		write(
			root,
			'pnpm-workspace.yaml',
			`# Keep the repository quarantine while allowing the local tarballs under test.
minimumReleaseAge: ${minimumReleaseAge}
minimumReleaseAgeExclude: ${JSON.stringify(exclusions)}
`,
		);
	}
	if (packageRegistryOrigin) {
		write(
			root,
			'.npmrc',
			`@constructive-io:registry=${packageRegistryOrigin}\nauto-install-peers=true\n`,
		);
	}

	const pathAliases = testCase.customAliases
		? { '~/*': ['./src/*'] }
		: { '@/*': ['./src/*'] };
	write(
		root,
		'tsconfig.json',
		`${JSON.stringify(
			{
				compilerOptions: {
					allowSyntheticDefaultImports: true,
					baseUrl: '.',
					esModuleInterop: true,
					isolatedModules: true,
					jsx: 'react-jsx',
					lib: ['ES2022', 'DOM', 'DOM.Iterable'],
					module: 'ESNext',
					moduleResolution: 'Bundler',
					noEmit: true,
					paths: pathAliases,
					resolveJsonModule: true,
					skipLibCheck: true,
					strict: true,
					strictNullChecks: testCase.strictNullChecks ?? false,
					target: 'ES2022',
				},
				include: ['src/**/*.ts', 'src/**/*.tsx'],
			},
			null,
			2,
		)}\n`,
	);
	write(root, 'src/app/globals.css', '@import "tailwindcss";\n');
	if (testCase.consumer) write(root, 'src/registry-smoke-consumer.tsx', testCase.consumer);

	const aliases = testCase.customAliases
		? {
			components: '~/components',
			utils: '~/shared/utils',
			ui: '~/design-system/primitives',
			lib: '~/shared',
			hooks: '~/react',
		}
		: {
			components: '@/components',
			utils: '@/lib/utils',
			ui: '@/components/ui',
			lib: '@/lib',
			hooks: '@/hooks',
		};
	write(
		root,
		'components.json',
		`${JSON.stringify(
			{
				$schema: 'https://ui.shadcn.com/schema.json',
				style: 'base-nova',
				rsc: true,
				tsx: true,
				tailwind: {
					config: '',
					css: 'src/app/globals.css',
					baseColor: 'neutral',
					cssVariables: true,
					prefix: '',
				},
				aliases,
				registries: { '@constructive': `${origin}/r/{name}.json` },
			},
			null,
			2,
		)}\n`,
	);
}

async function run(
	command: string,
	arguments_: string[],
	cwd: string,
	description: string,
	environment: NodeJS.ProcessEnv = process.env,
): Promise<void> {
	const exitCode = await new Promise<number>((resolve, reject) => {
		const child = spawn(command, arguments_, { cwd, env: environment, stdio: 'inherit' });
		child.on('error', reject);
		child.on('exit', (code) => resolve(code ?? 1));
	});
	if (exitCode !== 0) throw new Error(`${description} exited with code ${exitCode}.`);
}

async function capture(
	command: string,
	arguments_: string[],
	cwd: string,
	description: string,
): Promise<string> {
	const result = await new Promise<{
		exitCode: number;
		stderr: string;
		stdout: string;
	}>((resolve, reject) => {
		const child = spawn(command, arguments_, {
			cwd,
			env: process.env,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		let stderr = '';
		let stdout = '';
		child.stdout.on('data', (chunk: Buffer) => {
			stdout += chunk.toString();
		});
		child.stderr.on('data', (chunk: Buffer) => {
			stderr += chunk.toString();
		});
		child.on('error', reject);
		child.on('exit', (code) =>
			resolve({ exitCode: code ?? 1, stderr, stdout }),
		);
	});

	if (result.exitCode !== 0) {
		throw new Error(
			`${description} exited with code ${result.exitCode}.\n${result.stderr}${result.stdout}`,
		);
	}
	return result.stdout;
}

function shadcnArguments(arguments_: readonly string[]): string[] {
	return [...shadcnRunnerArguments, ...arguments_];
}

async function startPackageRegistry(): Promise<{
	origin: string;
	close: () => Promise<void>;
}> {
	const artifacts = path.join(repositoryRoot, '.artifacts', 'npm');
	fs.mkdirSync(artifacts, { recursive: true });
	const packageDirectories = ['packages/data', 'packages/command-palette'] as const;
	if (process.env.SMOKE_REUSE_PACKED_ARTIFACTS === '1') {
		for (const packageDirectory of packageDirectories) {
			const manifest = JSON.parse(
				fs.readFileSync(path.join(repositoryRoot, packageDirectory, 'package.json'), 'utf8'),
			) as { name: string; version: string };
			const tarballName = `${manifest.name.slice(1).replace('/', '-')}-${manifest.version}.tgz`;
			if (!fs.existsSync(path.join(artifacts, tarballName))) {
				throw new Error(`Missing verified package artifact ${tarballName}; run pnpm pack:check first.`);
			}
		}
	} else {
		for (const packageDirectory of packageDirectories) {
			const manifest = JSON.parse(
				fs.readFileSync(path.join(repositoryRoot, packageDirectory, 'package.json'), 'utf8'),
			) as { name: string };
			await run(
				'pnpm',
				['--filter', manifest.name, 'build'],
				repositoryRoot,
				`${manifest.name} local registry build`,
			);
			await run(
				'pnpm',
				['--filter', manifest.name, 'pack', '--pack-destination', artifacts],
				repositoryRoot,
				`${manifest.name} local registry pack`,
				{ ...process.env, npm_config_ignore_scripts: 'true' },
			);
		}
	}

	const child = spawn(
		process.execPath,
		['--import', 'tsx', path.join(repositoryRoot, 'scripts', 'serve-local-registry.ts')],
		{
			cwd: repositoryRoot,
			env: {
				...process.env,
				LOCAL_NPM_REGISTRY_PORT: '0',
				LOCAL_NPM_REGISTRY_PACKAGE_DIRECTORIES:
					packageDirectories.join(','),
			},
			stdio: ['ignore', 'pipe', 'pipe'],
		},
	);
	child.stderr.pipe(process.stderr);
	const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
	let output = '';
	let ready = false;
	const origin = await new Promise<string>((resolve, reject) => {
		child.once('error', reject);
		child.once('exit', (code) => {
			if (!ready) reject(new Error(`Local package registry exited before startup with code ${code}.`));
		});
		child.stdout.on('data', (chunk: Buffer) => {
			const text = chunk.toString();
			process.stdout.write(text);
			output += text;
			const match = output.match(/Local package registry listening on (http:\/\/[^\s]+)/);
			if (match?.[1] && !ready) {
				ready = true;
				resolve(match[1]);
			}
		});
	});

	return {
		origin,
		close: async () => {
			if (child.exitCode === null) child.kill('SIGTERM');
			await exited;
		},
	};
}

async function install(root: string, itemNames: readonly string[]): Promise<void> {
	await run(
		'pnpm',
		shadcnArguments([
			'add',
			...itemNames.map((itemName) => `@constructive/${itemName}`),
			'--cwd',
			root,
			'--yes',
		]),
		appDirectory,
		`pnpm dlx shadcn@latest add ${itemNames.map((itemName) => `@constructive/${itemName}`).join(' ')}`,
	);
}

async function verifyAgentDiscovery(root: string): Promise<void> {
	const searchSource = await capture(
		'pnpm',
		shadcnArguments([
			'search',
			'@constructive',
			'--query',
			'AI chat',
			'--limit',
			'5',
			'--json',
			'--cwd',
			root,
		]),
		appDirectory,
		'shadcn live registry search',
	);
	const search = JSON.parse(searchSource) as {
		items?: Array<{ name?: string; registry?: string }>;
	};
	if (!search.items?.some(({ name, registry }) => name === 'ai' && registry === '@constructive')) {
		throw new Error('shadcn search did not discover @constructive/ai.');
	}

	const viewSource = await capture(
		'pnpm',
		shadcnArguments([
			'view',
			'@constructive/command-palette',
			'--cwd',
			root,
		]),
		appDirectory,
		'shadcn live registry view',
	);
	const viewed = JSON.parse(viewSource) as Array<{
		dependencies?: string[];
		docs?: string;
		files?: Array<{ target?: string }>;
		name?: string;
	}>;
	const commandPalette = viewed[0];
	if (commandPalette?.name !== 'command-palette' || !commandPalette.docs) {
		throw new Error('shadcn view did not return current command-palette docs.');
	}
	if (
		!commandPalette.dependencies?.some((dependency) =>
			dependency.startsWith('@constructive-io/command-palette@'),
		) ||
		!commandPalette.files?.some(
			({ target }) => target === 'src/blocks/command-palette/command-palette.tsx',
		)
	) {
		throw new Error(
			'command-palette no longer exposes the expected headless-package and installed-source split.',
		);
	}

	await run(
		'pnpm',
		shadcnArguments([
			'add',
			'@constructive/button',
			'--cwd',
			root,
			'--yes',
			'--dry-run',
		]),
		appDirectory,
		'shadcn registry dry run',
	);
	console.log('Agent discovery passed: search, view, and dry-run against the current shadcn CLI.');
}

async function typecheck(root: string, itemName: string): Promise<void> {
	await run('pnpm', ['exec', 'tsc', '--pretty', 'false', '-p', 'tsconfig.json'], root, `${itemName} typecheck`);
}

async function compileTailwind(root: string, testCase: SmokeCase): Promise<void> {
	const hasSheetsSource = testCase.expected.some((file) => file.includes('/sheets/')) ||
		testCase.name === 'feature-pack-data' ||
		testCase.name === 'console-module-data' ||
		testCase.name.startsWith('preset-') ||
		testCase.name === 'console-kit-nextjs';
	const expected = [
		'.shadow-card-lg',
		'.scrollbar-hide',
		'.animate-shimmer',
		'@keyframes shimmer',
		'@media (prefers-reduced-motion: reduce)',
		...(hasSheetsSource
			? ['.min-w-\\[320px\\]'] // the small editor width preset (sheets overlay-presets.ts)
			: []),
		...(testCase.expectedCss ?? []),
	];
	const program = [
		"const fs = require('node:fs')",
		"const postcss = require('postcss')",
		"const tailwind = require('@tailwindcss/postcss')",
		"const css = fs.readFileSync('src/app/globals.css', 'utf8')",
		`const expected = ${JSON.stringify(expected)}`,
		"postcss([tailwind()]).process(css, { from: 'src/app/globals.css' }).then((result) => { for (const fragment of expected) { if (!result.css.includes(fragment)) throw new Error('Compiled Tailwind CSS is missing ' + fragment) } }).catch((error) => { console.error(error); process.exitCode = 1 })",
	].join(';');
	await run('node', ['-e', program], root, `${testCase.name} Tailwind compilation`);
}

function walk(root: string): string[] {
	if (!fs.existsSync(root)) return [];
	return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
		const target = path.join(root, entry.name);
		return entry.isDirectory() ? walk(target) : [target];
	});
}

function assertInstalled(root: string, testCase: SmokeCase): void {
	const packageJsonPath = path.join(root, 'package.json');
	const packageJsonSource = fs.readFileSync(packageJsonPath, 'utf8');
	const packageJson = JSON.parse(packageJsonSource) as {
		dependencies?: Record<string, string>;
		devDependencies?: Record<string, string>;
	};
	if (packageJsonSource.includes('@constructive-io/ui')) {
		throw new Error(`@constructive/${testCase.name} installed @constructive-io/ui.`);
	}
	if (packageJsonSource.includes('@constructive-io/sheets')) {
		throw new Error(`@constructive/${testCase.name} installed @constructive-io/sheets.`);
	}
	if (packageJsonSource.includes('tw-animate-css')) {
		throw new Error(`@constructive/${testCase.name} installed tw-animate-css.`);
	}
	for (const packageName of testCase.expectedPackages ?? []) {
		if (!packageJson.dependencies?.[packageName] && !packageJson.devDependencies?.[packageName]) {
			throw new Error(`@constructive/${testCase.name} did not install ${packageName}.`);
		}
	}
	for (const packageName of testCase.forbiddenPackages ?? []) {
		if (packageJson.dependencies?.[packageName] || packageJson.devDependencies?.[packageName]) {
			throw new Error(`@constructive/${testCase.name} unexpectedly installed ${packageName}.`);
		}
	}
	if (testCase.assertExactPackages) {
		const actualPackages = new Set(
			Object.keys(packageJson.dependencies ?? {}).filter(
				(packageName) => packageName !== 'react' && packageName !== 'react-dom',
			),
		);
		const expectedPackages = new Set(testCase.expectedPackages ?? []);
		const missing = [...expectedPackages].filter((packageName) => !actualPackages.has(packageName));
		const unexpected = [...actualPackages].filter((packageName) => !expectedPackages.has(packageName));
		if (missing.length > 0 || unexpected.length > 0) {
			throw new Error(
				`@constructive/${testCase.name} dependency closure drifted. Missing: ${missing.join(', ') || 'none'}. Unexpected: ${unexpected.join(', ') || 'none'}.`,
			);
		}
	}

	for (const relativePath of testCase.expected) {
		if (!fs.existsSync(path.join(root, relativePath))) {
			throw new Error(`@constructive/${testCase.name} did not create ${relativePath}.`);
		}
	}
	for (const relativePath of testCase.expectedServerFiles ?? []) {
		const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
		if (/^\s*['"]use client['"];?/.test(source)) {
			throw new Error(`@constructive/${testCase.name} made pure module ${relativePath} client-only.`);
		}
	}
	for (const relativePath of testCase.forbidden ?? []) {
		if (fs.existsSync(path.join(root, relativePath))) {
			throw new Error(`@constructive/${testCase.name} unexpectedly created ${relativePath}.`);
		}
	}
	if (testCase.assertExactSource) {
		const expectedSource = new Set([
			...testCase.expected.filter((relativePath) => relativePath.startsWith('src/')),
			'src/app/globals.css',
			...(testCase.consumer ? ['src/registry-smoke-consumer.tsx'] : []),
		]);
		const actualSource = new Set(
			walk(path.join(root, 'src')).map((file) => path.relative(root, file)),
		);
		const missing = [...expectedSource].filter((file) => !actualSource.has(file));
		const unexpected = [...actualSource].filter((file) => !expectedSource.has(file));
		if (missing.length > 0 || unexpected.length > 0) {
			throw new Error(
				`@constructive/${testCase.name} source closure drifted. Missing: ${missing.join(', ') || 'none'}. Unexpected: ${unexpected.join(', ') || 'none'}.`,
			);
		}
	}
	if (fs.existsSync(path.join(root, 'src', '.constructive'))) {
		throw new Error(`@constructive/${testCase.name} installed Constructive metadata under src/.constructive.`);
	}
	const requirementsFiles = walk(path.join(root, '.constructive')).filter((file) =>
		file.endsWith('.requires.json'),
	);
	if (requirementsFiles.length > 0) {
		throw new Error(
			`@constructive/${testCase.name} installed obsolete generated-SDK sidecars: ${requirementsFiles
				.map((file) => path.relative(root, file))
				.join(', ')}.`,
		);
	}

	const inspectedFiles = [
		...walk(path.join(root, 'src')).filter((entry) => /\.[cm]?[jt]sx?$/.test(entry)),
		path.join(root, 'src/app/globals.css'),
	];
	for (const file of inspectedFiles) {
		const source = fs.readFileSync(file, 'utf8');
		if (source.includes('@constructive-io/ui')) {
			throw new Error(`@constructive/${testCase.name} left @constructive-io/ui in ${file}.`);
		}
		if (source.includes('tw-animate-css')) {
			throw new Error(`@constructive/${testCase.name} left tw-animate-css in ${file}.`);
		}
		if (source.includes('registry/constructive')) {
			throw new Error(`@constructive/${testCase.name} left a registry-internal path in ${file}.`);
		}
		if (/['"]@schema-builder\//.test(source)) {
			throw new Error(`@constructive/${testCase.name} left an unshipped @schema-builder alias in ${file}.`);
		}
	}

	const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
	if (!css.includes('--background')) {
		throw new Error(`@constructive/${testCase.name} did not install Constructive theme variables.`);
	}
	for (const fragment of [
		'@layer base {',
		'@layer utilities {',
		'@keyframes shimmer {',
		'.shadow-card-lg {',
		'.scrollbar-hide {',
		'@media (prefers-reduced-motion: reduce) {',
		...(testCase.expectedCss ?? []),
	]) {
		if (!css.includes(fragment)) {
			throw new Error(`@constructive/${testCase.name} installed an incomplete theme missing ${fragment}.`);
		}
	}
	if (/@(?:layer\s+(?:base|utilities)|keyframes\s+[\w-]+)\s*;/.test(css)) {
		throw new Error(`@constructive/${testCase.name} installed an empty theme at-rule.`);
	}
}

const server = http.createServer((request, response) => {
	const requestPath = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
	const filePath = path.resolve(publicDirectory, `.${requestPath}`);
	if (!filePath.startsWith(`${publicDirectory}${path.sep}`) || !fs.existsSync(filePath)) {
		response.writeHead(404).end('Not found');
		return;
	}
	response.setHeader('content-type', 'application/json');
	fs.createReadStream(filePath).pipe(response);
});

const packageRegistry = selectedCases.some((testCase) =>
	testCase.expectedPackages?.some((packageName) => packageName.startsWith('@constructive-io/')),
)
	? await startPackageRegistry()
	: undefined;
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Unable to start registry smoke server.');
const origin = `http://127.0.0.1:${address.port}`;

try {
	if (process.env.SMOKE_DISCOVERY === '1') {
		const discoveryRoot = path.join(temporaryRoot, 'agent-discovery');
		prepareConsumer(
			discoveryRoot,
			origin,
			{ name: 'agent-discovery', expected: [], customAliases: true },
			packageRegistry?.origin,
		);
		await verifyAgentDiscovery(discoveryRoot);
	}
	for (const testCase of selectedCases) {
		const root = path.join(temporaryRoot, testCase.name);
		const itemNames = testCase.items ?? [testCase.name];
		prepareConsumer(root, origin, testCase, packageRegistry?.origin);
		await install(root, itemNames);
		assertInstalled(root, testCase);
		await typecheck(root, testCase.name);
		await compileTailwind(root, testCase);
		const installKind = testCase.expectedPackages?.length ? 'package-backed' : 'package-free';
		console.log(`Clean ${installKind} install passed: ${itemNames.map((itemName) => `@constructive/${itemName}`).join(', ')}.`);
	}
} finally {
	await new Promise<void>((resolve) => server.close(() => resolve()));
	await packageRegistry?.close();
	fs.rmSync(temporaryRoot, { recursive: true, force: true });
}
