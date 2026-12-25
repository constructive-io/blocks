'use client';

import { ResponsiveDiagram } from '@constructive-io/ui/responsive-diagram';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';

import type { MergedPolicyType } from '@/blocks/schema/schema-builder-core/components/policies/policy-types';
import { SchemaBuilderDataProvider } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder/use-schema-builder-selectors';
import { SchemaBuilderProvider } from '../../../../core/context';
import { createNoopSchemaBuilderAdapter } from '../../../../core/noop-adapter';
import { DEFAULT_SCHEMA_BUILDER_PREFERENCES, type SchemaBuilderColorMode } from '../../../../types';
import { PolicyDiagramByKey } from './policy-diagram';

const PREVIEW_ADAPTER = createNoopSchemaBuilderAdapter();
const PREVIEW_SCOPE = { orgId: '', databaseId: '' };
const PREVIEW_QUERY_CLIENT = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
const noop = () => {};

export interface PolicyMentionPreviewProps {
	policyType: MergedPolicyType;
	onLearnMore: () => void;
	colorMode?: SchemaBuilderColorMode;
}

export function PolicyMentionPreview({ policyType, onLearnMore, colorMode = 'light' }: PolicyMentionPreviewProps) {
	const Icon = policyType.icon;

	return (
		<div className='flex w-72 max-w-full flex-col gap-3'>
			<div className='flex items-start gap-3'>
				<div className='bg-primary/10 flex size-8 shrink-0 items-center justify-center rounded-md'>
					<Icon className='text-primary size-4' aria-hidden='true' />
				</div>
				<div className='min-w-0 flex-1'>
					<p className='text-sm font-medium leading-tight'>{policyType.title}</p>
					<p className='text-muted-foreground mt-1 line-clamp-2 text-xs leading-snug'>{policyType.description}</p>
				</div>
			</div>

			<div className='flex h-32 items-center justify-center'>
				<ResponsiveDiagram className='h-full w-full'>
					<QueryClientProvider client={PREVIEW_QUERY_CLIENT}>
						<SchemaBuilderProvider
							activeTab='security'
							adapter={PREVIEW_ADAPTER}
							colorMode={colorMode}
							onActiveTabChange={noop}
							onPreferencesChange={noop}
							preferences={DEFAULT_SCHEMA_BUILDER_PREFERENCES}
							scope={PREVIEW_SCOPE}
						>
							<SchemaBuilderDataProvider>
								<PolicyDiagramByKey diagramKey={policyType.diagramKey} tableName='table' />
							</SchemaBuilderDataProvider>
						</SchemaBuilderProvider>
					</QueryClientProvider>
				</ResponsiveDiagram>
			</div>

			<button
				type='button'
				onClick={onLearnMore}
				className='text-primary inline-flex items-center gap-1 self-start rounded-sm text-xs hover:underline focus-visible:outline-2'
			>
				Know More <ArrowRight className='size-3' aria-hidden='true' />
			</button>
		</div>
	);
}
