'use client';

import { pageContext } from '@constructive-io/data/page-context';
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { PANEL_CLIP_STYLE, PANEL_SEPARATOR, useCollapsiblePanel } from '@constructive-io/ui/collapsible-panel';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@constructive-io/ui/resizable';
import { SidebarMorph } from '@constructive-io/ui/sidebar-morph';
import { TooltipProvider } from '@constructive-io/ui/tooltip';

import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder';
import { partitionSchemaTables } from '@/blocks/schema/schema-builder-core/lib/table-partition';
import { NoDatabasesEmptyState } from '@/blocks/schema/schema-builder-core/components/databases';
import { ContentFadeIn, SchemaBuilderSkeleton } from '@/blocks/schema/schema-builder-core/components/skeletons';
import { TableEditor } from '@/blocks/schema/schema-builder-fields/components/table-editor/table-editor';
import { RelationshipsView } from '@/blocks/schema/schema-builder-relationships/components/table-editor/relationships';
import { IndexesView } from '@/blocks/schema/schema-builder-indexes/components/table-editor/indexes';
import { PoliciesView } from '@/blocks/schema/schema-builder-policies/components/table-editor/policies';
import { SchemaBuilderHeader } from '../schema-builder-header';

import { ClientOnly } from '../client-only';
import {
	SchemaBuilderMobileNavigation,
	SchemaBuilderSidebar,
} from '@/blocks/schema/schema-builder-tables/components/schemas/schema-builder-sidebar';
import { SchemaStateDisplay } from '@/blocks/schema/schema-builder-core/components/schemas/schema-state-display';
import {
	useSchemaBuilderRuntime,
	useSchemaBuilderRuntimeStore,
	type SchemaBuilderColorMode,
	type SchemaBuilderScope,
	type SchemaBuilderTab,
} from '@/blocks/schema/schema-builder-core/context/block-config';
import { cn } from '@/lib/utils';

const TABLES_SIDEBAR_DEFAULT_PX = 256;
const TABLES_SIDEBAR_MIN_PX = 160;
const TABLES_SIDEBAR_MAX_PX = 420;

interface SchemasWorkspaceProps {
	activeTab: string;
	setActiveTab: (tab: string) => void;
	showSystemTablesInSidebar: boolean;
	setShowSystemTablesInSidebar: (show: boolean) => void;
	hasSystemTablesInCurrentSchema: boolean;
	tabs: readonly SchemaBuilderTab[];
	extensionTab: SchemaBuilderTab | undefined;
	scope: SchemaBuilderScope;
	colorMode: SchemaBuilderColorMode;
	selectedTableId: string | null;
}

function SchemasWorkspace({
	activeTab,
	setActiveTab,
	showSystemTablesInSidebar,
	setShowSystemTablesInSidebar,
	hasSystemTablesInCurrentSchema,
	tabs,
	extensionTab,
	scope,
	colorMode,
	selectedTableId,
}: SchemasWorkspaceProps) {
	const leftSidebarPanel = useCollapsiblePanel({ initialCollapsed: false });
	const leftPanelVisible = !leftSidebarPanel.collapsed;

	return (
		<ContentFadeIn className='flex min-h-0 min-w-0 flex-1'>
			<ResizablePanelGroup
				orientation='horizontal'
				disableCursor
				data-panel-no-transition={leftSidebarPanel.initializing ? '' : undefined}
				className='flex min-h-0 min-w-0 flex-1'
			>
				<ResizablePanel
					id='schemas-tables'
					panelRef={leftSidebarPanel.panelRef}
					defaultSize={`${TABLES_SIDEBAR_DEFAULT_PX}px`}
					minSize={`${TABLES_SIDEBAR_MIN_PX}px`}
					maxSize={`${TABLES_SIDEBAR_MAX_PX}px`}
					collapsible
					collapsedSize='0px'
					groupResizeBehavior='preserve-pixel-size'
					onResize={leftSidebarPanel.onResize}
					className='hidden overflow-hidden sm:block'
					style={PANEL_CLIP_STYLE}
				>
					<SidebarMorph
						collapsed={leftSidebarPanel.collapsed}
						side='left'
						minExpandedWidth={TABLES_SIDEBAR_MIN_PX}
						expandedWidth={TABLES_SIDEBAR_DEFAULT_PX}
						expanded={
							<SchemaBuilderSidebar
								onHide={() => leftSidebarPanel.setCollapsed(true)}
								showSystemTables={showSystemTablesInSidebar}
								systemTableIds={scope.systemTableIds}
							/>
						}
					/>
				</ResizablePanel>
				<ResizableHandle
					aria-label='Resize tables sidebar'
					className={cn(
						'hidden sm:flex',
						PANEL_SEPARATOR,
						leftPanelVisible ? 'bg-sidebar-border' : 'bg-transparent',
					)}
				/>
				<ResizablePanel
					id='schemas-main'
					minSize='80px'
					className='flex min-h-0 min-w-0 flex-col overflow-hidden'
					style={PANEL_CLIP_STYLE}
				>
					<SchemaBuilderMobileNavigation
						hasSystemTables={hasSystemTablesInCurrentSchema}
						onShowSystemTablesChange={setShowSystemTablesInSidebar}
						showSystemTables={showSystemTablesInSidebar}
						systemTableIds={scope.systemTableIds}
					/>
					<SchemaBuilderHeader
						leftPanelVisible={leftPanelVisible}
						setLeftPanelVisible={(visible) => leftSidebarPanel.setCollapsed(!visible)}
						activeTab={activeTab}
						setActiveTab={setActiveTab}
						showSystemTablesInSidebar={showSystemTablesInSidebar}
						setShowSystemTablesInSidebar={setShowSystemTablesInSidebar}
						hasSystemTablesInCurrentSchema={hasSystemTablesInCurrentSchema}
						tabs={tabs}
					/>

					<div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
						{activeTab === 'editor' && <TableEditor />}

						{activeTab === 'relationships' && <RelationshipsView />}

						{activeTab === 'indexes' && <IndexesView />}

						{activeTab === 'security' && <PoliciesView />}

						{extensionTab?.render({ scope, colorMode, selectedTableId })}
					</div>
				</ResizablePanel>
			</ResizablePanelGroup>
		</ContentFadeIn>
	);
}

export function SchemasRoute({ emptyState }: { emptyState?: ReactNode } = {}) {
	const activeTab = useSchemaBuilderRuntimeStore((state) => state.activeTab);
	const showSystemTablesInSidebar = useSchemaBuilderRuntimeStore(
		(state) => state.preferences.showSystemTablesInSidebar,
	);
	const { colorMode, scope, tabs = [], setActiveTab, setPreferences } = useSchemaBuilderRuntime();
	const systemTableIds = scope.systemTableIds;
	const setShowSystemTablesInSidebar = (show: boolean) =>
		setPreferences((preferences) => ({ ...preferences, showSystemTablesInSidebar: show }));

	const {
		availableSchemas,
		currentSchema,
		currentTable,
		selectTable,
		isLoading,
		error: remoteSchemasError,
		refetch,
	} = useSchemaBuilderSelectors();

	const { appTables, systemTables, hasCategoryData } = useMemo(
		() => partitionSchemaTables(currentSchema?.tables ?? [], systemTableIds, currentSchema?.name),
		[currentSchema?.tables, systemTableIds, currentSchema?.name],
	);

	const hasSystemTablesInCurrentSchema = hasCategoryData && systemTables.length > 0;

	const selectTableRef = useRef(selectTable);
	selectTableRef.current = selectTable;

	useEffect(() => {
		if (!currentSchema || currentTable) return;

		const firstAppTable = appTables[0];
		if (firstAppTable) {
			selectTableRef.current(firstAppTable.id, firstAppTable.name);
		}
	}, [currentSchema, currentTable, appTables]);

	const databaseSchemas = availableSchemas.filter((s) => s.source === 'database');
	const hasDatabases = databaseSchemas.length > 0;
	const showSkeleton = isLoading && !hasDatabases;
	const extensionTab = tabs.find((tab) => tab.id === activeTab);

	const loadingFallback = (
		<div className='bg-background text-foreground flex h-full flex-col overflow-hidden'>
			<SchemaBuilderSkeleton />
		</div>
	);

	return (
		<ClientOnly fallback={loadingFallback}>
			<TooltipProvider>
				<div
					{...pageContext.view({ view: 'schemas-route', extra: { 'active-tab': activeTab } })}
					className='bg-background text-foreground flex h-full flex-col overflow-hidden'
				>
					{remoteSchemasError && (
						<SchemaStateDisplay
							config={{
								type: 'error',
								message: remoteSchemasError.message,
								error: remoteSchemasError,
								onRetry: refetch,
							}}
						/>
					)}

					{showSkeleton && !remoteSchemasError && <SchemaBuilderSkeleton />}

					{!remoteSchemasError && !showSkeleton && !hasDatabases && (emptyState ?? <NoDatabasesEmptyState />)}

					{!remoteSchemasError && !showSkeleton && hasDatabases && (
						<SchemasWorkspace
							activeTab={activeTab}
							setActiveTab={setActiveTab}
							showSystemTablesInSidebar={showSystemTablesInSidebar}
							setShowSystemTablesInSidebar={setShowSystemTablesInSidebar}
							hasSystemTablesInCurrentSchema={hasSystemTablesInCurrentSchema}
							tabs={tabs}
							extensionTab={extensionTab}
							scope={scope}
							colorMode={colorMode}
							selectedTableId={currentTable?.id ?? null}
						/>
					)}
				</div>
			</TooltipProvider>
		</ClientOnly>
	);
}
