'use client';

import { pageContext } from '@constructive-io/data/page-context';
import { Button } from '@constructive-io/ui/button';
import { PANEL_CLIP_STYLE, PANEL_SEPARATOR, useCollapsiblePanel } from '@constructive-io/ui/collapsible-panel';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@constructive-io/ui/resizable';
import { SidebarMorph } from '@constructive-io/ui/sidebar-morph';
import { TooltipProvider } from '@constructive-io/ui/tooltip';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder';
import { durations, easings, springs } from '@/blocks/schema/schema-builder-core/lib/motion/motion-config';
import type { FieldDefinition, TableDefinition } from '@/blocks/schema/schema-builder-core/lib/schema';
import { FIELD_TYPE_CATEGORIES } from '@/blocks/schema/schema-builder-core/lib/schema';
import { cn } from '@/lib/utils';
import { useSetTypesLibraryExpanded, useTypesLibraryExpanded } from '@/blocks/schema/schema-builder-core/store/app-store';

import { DraggableFieldType } from './draggable-field-type';
import { DraggableFieldTypeIcon } from './draggable-field-type-icon';
import { FieldsSection } from './fields-section';
import { NoTableSelectedView } from '@/blocks/schema/schema-builder-tables/components/table-editor/no-table-selected-view';
import { TableMetadataSection } from '@/blocks/schema/schema-builder-tables/components/table-editor/table-metadata-section';
import { TypesLibrary } from './types-library';
import { TypesLibraryRail } from './types-library-rail';
import { DEFAULT_DROP_ANIMATION, useFieldDnD } from './use-field-dnd';

// Constants for panel widths
const PANEL_WIDTH_EXPANDED = 380;
const PANEL_WIDTH_MIN = 240;
const PANEL_WIDTH_MAX = 480;
const PANEL_WIDTH_COLLAPSED = 56;

// Get total count of available field types
const totalTypesCount = FIELD_TYPE_CATEGORIES.reduce((sum, cat) => sum + cat.types.length, 0);

interface TypesLibraryHeaderProps {
	isExpanded: boolean;
	onToggle: () => void;
}

function TypesLibraryHeader({ isExpanded, onToggle }: TypesLibraryHeaderProps) {
	return (
		<div className='flex h-12 shrink-0 items-center justify-between px-3'>
			<h3 className='text-foreground text-[13px] font-medium'>
				Types library
				<span className='text-subtle-foreground ml-1.5 font-normal tabular-nums'>{totalTypesCount}</span>
			</h3>
			<Button
				variant='ghost'
				size='sm'
				onClick={onToggle}
				className='h-7 w-7 p-0'
				aria-label={isExpanded ? 'Collapse panel' : 'Expand panel'}
			>
				{isExpanded ? <ChevronRight className='h-4 w-4' /> : <ChevronLeft className='h-4 w-4' />}
			</Button>
		</div>
	);
}

interface CollapsedHeaderProps {
	onToggle: () => void;
}

function CollapsedHeader({ onToggle }: CollapsedHeaderProps) {
	return (
		<div className='flex h-12 shrink-0 items-center justify-center'>
			<Button variant='ghost' size='sm' onClick={onToggle} className='h-7 w-7 p-0' aria-label='Expand panel'>
				<ChevronLeft className='h-4 w-4' />
			</Button>
		</div>
	);
}

interface TableEditorWithTypesProps {
	tableId: string;
	tableName: string;
	onAddFieldRef: (fn: (field: FieldDefinition) => void) => void;
}

function TableEditorWithTypes({ tableId, tableName, onAddFieldRef }: TableEditorWithTypesProps) {
	const storedExpanded = useTypesLibraryExpanded();
	const setStoredExpanded = useSetTypesLibraryExpanded();

	const typesPanel = useCollapsiblePanel({
		initialCollapsed: !storedExpanded,
		onCollapsedChange: (collapsed) => setStoredExpanded(!collapsed),
	});
	const panelExpanded = !typesPanel.collapsed;

	return (
		<ResizablePanelGroup
			orientation='horizontal'
			disableCursor
			{...pageContext.view({ view: 'table-editor', label: tableName })}
			data-panel-no-transition={typesPanel.initializing ? '' : undefined}
			className='relative flex min-h-0 min-w-0 flex-1 overflow-hidden'
		>
			<ResizablePanel
				id='table-editor-fields'
				minSize='120px'
				className='flex min-h-0 min-w-0 flex-col'
				style={PANEL_CLIP_STYLE}
			>
				<div className='scrollbar-neutral-thin relative min-h-0 w-full min-w-0 flex-1 overflow-auto'>
					<div
						{...pageContext.record({ entity: 'table', id: tableId, label: tableName, state: ['active'] })}
						className='mx-auto flex min-h-full w-full max-w-4xl min-w-0 flex-col gap-5 px-3 py-5 pb-10 sm:px-6'
					>
						<TableMetadataSection />
						<FieldsSection onAddFieldRef={onAddFieldRef} />
					</div>
				</div>
			</ResizablePanel>

			<ResizableHandle
				aria-label='Resize types library'
				className={cn('hidden sm:flex', PANEL_SEPARATOR, 'bg-sidebar-border')}
			/>

			<ResizablePanel
				id='table-editor-types'
				panelRef={typesPanel.panelRef}
				defaultSize={`${PANEL_WIDTH_EXPANDED}px`}
				minSize={`${PANEL_WIDTH_MIN}px`}
				maxSize={`${PANEL_WIDTH_MAX}px`}
				collapsible
				collapsedSize={`${PANEL_WIDTH_COLLAPSED}px`}
				groupResizeBehavior='preserve-pixel-size'
				onResize={typesPanel.onResize}
				className='hidden overflow-hidden sm:block'
				style={PANEL_CLIP_STYLE}
			>
				<SidebarMorph
					collapsed={typesPanel.collapsed}
					side='right'
					expandedWidth={PANEL_WIDTH_EXPANDED}
					minExpandedWidth={PANEL_WIDTH_MIN}
					className='bg-sidebar'
					expanded={
						<div className='flex h-full flex-col overflow-hidden'>
							<TypesLibraryHeader isExpanded={panelExpanded} onToggle={typesPanel.toggle} />
							<div className='min-h-0 flex-1 overflow-hidden'>
								<TypesLibrary />
							</div>
						</div>
					}
					rail={
						<div className='flex h-full flex-col'>
							<CollapsedHeader onToggle={typesPanel.toggle} />
							<TypesLibraryRail className='min-h-0 flex-1 py-2' />
						</div>
					}
				/>
			</ResizablePanel>
		</ResizablePanelGroup>
	);
}

export function TableEditor() {
	const { currentTable } = useSchemaBuilderSelectors();

	// Drag and drop state
	const {
		sensors,
		customCollisionDetection,
		handleDragStart,
		handleDragEnd,
		handleDragCancel,
		handleAddFieldRef,
		activeId,
		draggedType,
		dragSource,
	} = useFieldDnD(currentTable as TableDefinition | null);

	return (
		<TooltipProvider delayDuration={300}>
			<DndContext
				sensors={sensors}
				collisionDetection={customCollisionDetection}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
				onDragCancel={handleDragCancel}
			>
				{currentTable ? (
					<TableEditorWithTypes tableId={currentTable.id} tableName={currentTable.name} onAddFieldRef={handleAddFieldRef} />
				) : (
					<div
						{...pageContext.view({ view: 'table-editor' })}
						className='scrollbar-neutral-thin relative flex min-h-0 min-w-0 flex-1 overflow-auto'
					>
						<div className='flex min-h-full min-w-full items-start justify-center p-6 pb-12'>
							<NoTableSelectedView className='mt-20' />
						</div>
					</div>
				)}

				{/* Drag Overlay */}
				<DragOverlay dropAnimation={DEFAULT_DROP_ANIMATION}>
					<AnimatePresence initial={false}>
						{activeId && draggedType && (
							<motion.div
								key={activeId}
								className='rotate-3 transform'
								initial={{ opacity: 0, scale: 0.9, y: 4 }}
								animate={{ opacity: 1, scale: 1, y: 0 }}
								exit={{ opacity: 0 }}
								transition={{
									...springs.stiff,
									opacity: { duration: durations.instant, ease: easings.easeOut },
								}}
							>
								{dragSource === 'rail' ? (
									<DraggableFieldTypeIcon
										typeInfo={draggedType}
										isDragging
										className='border-primary/50 bg-background border-2 shadow-2xl'
									/>
								) : (
									<DraggableFieldType
										typeInfo={draggedType}
										isDragging
										className='border-primary/50 bg-background border-2 shadow-2xl'
									/>
								)}
							</motion.div>
						)}
					</AnimatePresence>
				</DragOverlay>
			</DndContext>
		</TooltipProvider>
	);
}
