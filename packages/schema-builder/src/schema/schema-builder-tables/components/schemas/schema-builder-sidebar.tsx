'use client';

import { pageContext } from '@constructive-io/data/page-context';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@constructive-io/ui/button';
import { Collapsible, CollapsibleTrigger } from '@constructive-io/ui/collapsible';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@constructive-io/ui/dropdown-menu';
import { ProgressiveBlur } from '@constructive-io/ui/progressive-blur';
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@constructive-io/ui/select';
import { useCardStack } from '@constructive-io/ui/stack';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@constructive-io/ui/tooltip';
import { focusRingClass, TooltipIconButton } from '@constructive-io/ui/workspace-kit';
import { ChevronDown, ChevronRight, Database, Eye, EyeOff, MoreHorizontal, PanelLeft, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { useSchemaBuilderSelectors } from '@/blocks/schema/schema-builder-core/lib/gql/hooks/schema-builder';
import { partitionSchemaTables, type TableGroup } from '@/blocks/schema/schema-builder-core/lib/table-partition';
import { durations, easings, springs } from '@/blocks/schema/schema-builder-core/lib/motion/motion-config';
import type { TableDefinition } from '@/blocks/schema/schema-builder-core/lib/schema';
import { CARD_WIDTHS } from '@/blocks/schema/schema-builder-core/lib/stack/card-widths';
import { handleActivationKeyDown } from '@/blocks/schema/schema-builder-core/lib/keyboard-activation';
import { cn } from '@/lib/utils';
import { useSidebarSectionActions, useSidebarSections } from '@/blocks/schema/schema-builder-core/store/app-store';
import { CreateTableCard, DeleteTableDialog } from '../tables';

// Height of each table row plus its gap, in pixels (for height calculations)
const TABLE_ITEM_HEIGHT = 34;
// Height of section header (collapsible trigger)
const SECTION_HEADER_HEIGHT = 28;
// Gap between sections
const SECTION_GAP = 12;
// Empty state height
const EMPTY_STATE_HEIGHT = 72;

const OVERFLOW_TOLERANCE_PX = 1;
const SCROLL_AFFORDANCE_THRESHOLD_PX = 8;

function isTableNameOverflowing(clientWidth: number, scrollWidth: number): boolean {
	return clientWidth > 0 && scrollWidth - clientWidth > OVERFLOW_TOLERANCE_PX;
}

export function getScrollAffordanceState({
	scrollTop,
	scrollHeight,
	clientHeight,
	threshold = SCROLL_AFFORDANCE_THRESHOLD_PX,
}: {
	scrollTop: number;
	scrollHeight: number;
	clientHeight: number;
	threshold?: number;
}): { hasOverflow: boolean; showTopBlur: boolean; showBottomBlur: boolean } {
	const hasOverflow = scrollHeight - clientHeight > threshold;
	if (!hasOverflow) {
		return { hasOverflow: false, showTopBlur: false, showBottomBlur: false };
	}

	return {
		hasOverflow: true,
		showTopBlur: scrollTop > threshold,
		showBottomBlur: scrollTop + clientHeight < scrollHeight - threshold,
	};
}

interface SchemaBuilderSidebarProps {
	onTableSelect?: (tableId: string) => void;
	showSystemTables?: boolean;
	systemTableIds?: readonly string[];
	/** Hides the sidebar; shown as a control in the sidebar header when set. */
	onHide?: () => void;
}

type CreatedTable = { id: string; name: string };

function openCreateTableCard(
	stack: ReturnType<typeof useCardStack>,
	onTableCreated: (table: CreatedTable) => void,
) {
	stack.push({
		id: 'create-table-select-model',
		title: 'Create Table',
		description: 'Securely create a new table based on its access model',
		Component: CreateTableCard,
		props: { onTableCreated },
		width: CARD_WIDTHS.extraWide,
	});
}

export function SchemaBuilderMobileNavigation({
	hasSystemTables = false,
	onShowSystemTablesChange,
	showSystemTables = false,
	systemTableIds,
}: Pick<SchemaBuilderSidebarProps, 'showSystemTables' | 'systemTableIds'> & {
	hasSystemTables?: boolean;
	onShowSystemTablesChange: (show: boolean) => void;
}) {
	const stack = useCardStack();
	const { currentSchema, selectedTableId, selectTable } = useSchemaBuilderSelectors();
	const tables = currentSchema?.tables ?? [];
	const selectedTable = tables.find((table) => table.id === selectedTableId) ?? null;
	const { appGroups, systemGroups } = useMemo(
		() => partitionSchemaTables(tables, systemTableIds, currentSchema?.name),
		[tables, systemTableIds, currentSchema?.name],
	);
	const tableOptions = useMemo(() => {
		const groupsToRender = showSystemTables ? [...appGroups, ...systemGroups] : appGroups;
		const options = groupsToRender.flatMap((group) => [
			{
				label: group.table.label ?? group.table.name,
				value: group.table.id,
			},
			...group.derivatives.map((derivative) => ({
				label: `↳ ${derivative.label ?? derivative.name}`,
				value: derivative.id,
			})),
		]);
		if (!showSystemTables && selectedTable && !options.some((option) => option.value === selectedTable.id)) {
			options.push({
				label: selectedTable.label ?? selectedTable.name,
				value: selectedTable.id,
			});
		}
		return options;
	}, [appGroups, systemGroups, showSystemTables, selectedTable]);

	function handleTableSelect(tableId: string) {
		const table = tables.find((candidate) => candidate.id === tableId);
		if (table) selectTable(table.id, table.name);
	}

	function handleCreateTable() {
		openCreateTableCard(stack, (table) => {
			selectTable(table.id, table.name);
		});
	}

	return (
		<div
			className='flex items-center gap-1.5 border-b border-dashed border-foreground/10 px-3 py-2 sm:hidden'
			{...pageContext.view({ view: 'schema-builder-mobile-navigation', label: selectedTable?.name })}
		>
			<Select items={tableOptions} onValueChange={handleTableSelect} value={selectedTableId ?? ''}>
				<SelectTrigger aria-label='Select table' className='min-w-0 flex-1' size='sm'>
					<SelectValue placeholder='Select a table'>
						{selectedTable ? selectedTable.label ?? selectedTable.name : 'Select a table'}
					</SelectValue>
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{tableOptions.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
			<Button aria-label='Create table' onClick={handleCreateTable} size='icon-sm' variant='outline'>
				<Plus aria-hidden />
			</Button>
			{hasSystemTables && (
				<Button
					aria-label={showSystemTables ? 'Hide system tables' : 'Show system tables'}
					aria-pressed={showSystemTables}
					onClick={() => onShowSystemTablesChange(!showSystemTables)}
					size='icon-sm'
					variant='ghost'
				>
					{showSystemTables ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
				</Button>
			)}
		</div>
	);
}

export function SchemaBuilderSidebar({
	onTableSelect,
	showSystemTables = false,
	systemTableIds,
	onHide,
}: SchemaBuilderSidebarProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [containerHeight, setContainerHeight] = useState(0);

	const stack = useCardStack();

	// Delete confirmation dialog state
	const [deleteDialog, setDeleteDialog] = useState<{
		isOpen: boolean;
		tableId: string | null;
		tableName: string | null;
	}>({
		isOpen: false,
		tableId: null,
		tableName: null,
	});

	// Use selectors - currentSchema replaces dbLightSchema, selectedTableId replaces selectedTable
	const { currentSchema, selectedTableId, selectTable } = useSchemaBuilderSelectors();

	// Sidebar section expand/collapse state (persisted)
	const sidebarSections = useSidebarSections();
	const { toggleSidebarSection } = useSidebarSectionActions();

	const tables = useMemo(() => currentSchema?.tables || [], [currentSchema?.tables]);

	const { appGroups, systemGroups, systemTables, parentByTableId, hasCategoryData } = useMemo(
		() => partitionSchemaTables(tables, systemTableIds, currentSchema?.name),
		[tables, systemTableIds, currentSchema?.name],
	);

	// Parent tables whose derivative twiddle-down is currently expanded (collapsed by default)
	const [expandedParentIds, setExpandedParentIds] = useState<ReadonlySet<string>>(() => new Set());

	useEffect(() => {
		if (!selectedTableId) return;
		const parent = parentByTableId.get(selectedTableId);
		if (!parent) return;
		setExpandedParentIds((prev) => {
			if (prev.has(parent.id)) return prev;
			const next = new Set(prev);
			next.add(parent.id);
			return next;
		});
	}, [selectedTableId, parentByTableId]);

	const handleToggleParent = useCallback((parentId: string) => {
		setExpandedParentIds((prev) => {
			const next = new Set(prev);
			if (next.has(parentId)) {
				next.delete(parentId);
			} else {
				next.add(parentId);
			}
			return next;
		});
	}, []);

	const topVisibleRowCount = useMemo(
		() =>
			appGroups.reduce(
				(count, group) => count + 1 + (expandedParentIds.has(group.table.id) ? group.derivatives.length : 0),
				0,
			),
		[appGroups, expandedParentIds],
	);

	const bottomVisibleRowCount = useMemo(
		() =>
			systemGroups.reduce(
				(count, group) => count + 1 + (expandedParentIds.has(group.table.id) ? group.derivatives.length : 0),
				0,
			),
		[systemGroups, expandedParentIds],
	);

	// Measure container height on mount and resize
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const updateHeight = () => {
			setContainerHeight(container.clientHeight);
		};

		updateHeight();

		const resizeObserver = new ResizeObserver(updateHeight);
		resizeObserver.observe(container);

		return () => resizeObserver.disconnect();
	}, []);

	// Reveal system tables only on explicit user action
	const hasSystemTables = systemTables.length > 0 && hasCategoryData;
	const showSystemSection = hasSystemTables && showSystemTables;

	// Calculate dynamic heights for sections
	const { topMaxHeight, bottomMaxHeight } = useMemo(() => {
		if (containerHeight === 0) {
			return { topMaxHeight: undefined, bottomMaxHeight: undefined };
		}

		// Available height = container - section headers - gaps
		const headersHeight = SECTION_HEADER_HEIGHT + (showSystemSection ? SECTION_HEADER_HEIGHT + SECTION_GAP : 0);
		const availableHeight = containerHeight - headersHeight;
		const halfAvailable = availableHeight / 2;

		// Calculate natural content heights (including any expanded derivative rows)
		const topContentHeight = topVisibleRowCount > 0 ? topVisibleRowCount * TABLE_ITEM_HEIGHT : EMPTY_STATE_HEIGHT;
		const bottomContentHeight = showSystemSection
			? bottomVisibleRowCount > 0
				? bottomVisibleRowCount * TABLE_ITEM_HEIGHT
				: EMPTY_STATE_HEIGHT
			: 0;

		// Rule: Top list never exceeds 50% of available space
		// Rule: If top is short, bottom takes remaining space
		// Rule: If top is long, it's capped at 50%, bottom gets rest

		let topMax: number;
		let bottomMax: number;

		if (!showSystemSection) {
			// Only top section - it takes all available space
			topMax = availableHeight;
			bottomMax = 0;
		} else if (!sidebarSections.system) {
			// System section is collapsed - top takes all space
			topMax = availableHeight;
			bottomMax = 0;
		} else if (!sidebarSections.app) {
			// App section is collapsed - bottom takes all space
			topMax = 0;
			bottomMax = availableHeight;
		} else {
			// Both sections expanded
			if (topContentHeight <= halfAvailable && bottomContentHeight <= halfAvailable) {
				// Both fit in their half - use natural heights
				topMax = topContentHeight;
				bottomMax = bottomContentHeight;
			} else if (topContentHeight <= halfAvailable) {
				// Top is short, bottom is long - top uses natural, bottom gets rest
				topMax = topContentHeight;
				bottomMax = availableHeight - topContentHeight;
			} else {
				// Top is long - cap at 50%, bottom gets the other 50%
				topMax = halfAvailable;
				bottomMax = halfAvailable;
			}
		}

		return {
			topMaxHeight: Math.max(topMax, 0),
			bottomMaxHeight: Math.max(bottomMax, 0),
		};
	}, [
		containerHeight,
		topVisibleRowCount,
		bottomVisibleRowCount,
		showSystemSection,
		sidebarSections.app,
		sidebarSections.system,
	]);

	const handleTableSelect = (tableId: string) => {
		// Find table by ID to get its name for URL
		const table = tables.find((t) => t.id === tableId);
		if (table) {
			selectTable(table.id, table.name);
		}
		onTableSelect?.(tableId);
	};

	const handleCreateTable = () => {
		openCreateTableCard(stack, (table) => {
			handleTableSelect(table.id);
		});
	};

	const handleDeleteTable = (tableId: string, tableName: string) => {
		setDeleteDialog({
			isOpen: true,
			tableId,
			tableName,
		});
	};

	const handleTableDeleted = (_tableId: string) => {
		setDeleteDialog({
			isOpen: false,
			tableId: null,
			tableName: null,
		});
	};

	// NOTE: No need to manually load schema - currentSchema is derived automatically
	// from selectedSchemaKey via useSchemaBuilderSelectors

	return (
		<TooltipProvider delayDuration={150}>
			<div
				{...pageContext.collection({
					entity: 'table', count: tables.length, extra: { 'table-count': tables.length },
				})}
				className='bg-sidebar flex h-full w-full shrink-0 flex-col overflow-hidden'
			>
				<h1 className='sr-only'>Schema Builder</h1>

				{/* Schema name, with the hide control */}
				<div className='flex h-12 shrink-0 items-center gap-2 px-2.5'>
					<span aria-hidden='true' className='bg-foreground text-background grid size-5 shrink-0 place-items-center rounded-md'>
						<Database className='size-3' strokeWidth={2.25} />
					</span>
					<span className='text-foreground min-w-0 flex-1 truncate text-sm font-medium'>{currentSchema?.name ?? 'Schema'}</span>
					{onHide ? (
						<TooltipIconButton label='Hide table sidebar' onClick={onHide}>
							<PanelLeft aria-hidden='true' className='size-3.5' />
						</TooltipIconButton>
					) : null}
				</div>

				{/* Scrollable sections container - takes remaining space */}
				<div ref={containerRef} className='flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-2.5 pb-3'>
					{/* Your Tables Section - APP tables, expanded by default */}
					<TableListByCategory
						title='Your Tables'
						groups={appGroups}
						expandedParentIds={expandedParentIds}
						onToggleParent={handleToggleParent}
						selectedTableId={selectedTableId}
						isExpanded={sidebarSections.app}
						onToggleExpand={() => toggleSidebarSection('app')}
						onTableSelect={handleTableSelect}
						onTableDelete={handleDeleteTable}
						emptyMessage='No tables yet'
						maxContentHeight={topMaxHeight}
						onCreate={handleCreateTable}
					/>

					{/* System Tables Section - CORE + MODULE tables, collapsed by default */}
					{showSystemSection && (
						<TableListByCategory
							title='System Tables'
							groups={systemGroups}
							expandedParentIds={expandedParentIds}
							onToggleParent={handleToggleParent}
							selectedTableId={selectedTableId}
							isExpanded={sidebarSections.system}
							onToggleExpand={() => toggleSidebarSection('system')}
							onTableSelect={handleTableSelect}
							onTableDelete={handleDeleteTable}
							emptyMessage='No system tables'
							maxContentHeight={bottomMaxHeight}
						/>
					)}
				</div>

				<DeleteTableDialog
					isOpen={deleteDialog.isOpen}
					onOpenChange={(open) => !open && setDeleteDialog({ isOpen: false, tableId: null, tableName: null })}
					tableId={deleteDialog.tableId}
					tableName={deleteDialog.tableName}
					onTableDeleted={handleTableDeleted}
				/>
			</div>
		</TooltipProvider>
	);
}

interface TableListByCategoryProps {
	title: string;
	groups: TableGroup<TableDefinition>[];
	expandedParentIds: ReadonlySet<string>;
	onToggleParent: (parentId: string) => void;
	selectedTableId: string | null;
	isExpanded: boolean;
	onToggleExpand: () => void;
	onTableSelect: (tableId: string) => void;
	onTableDelete: (tableId: string, tableName: string) => void;
	emptyMessage?: string;
	maxContentHeight?: number;
	/** Adds a create control beside the section heading. */
	onCreate?: () => void;
}

function TableListByCategory({
	title,
	groups,
	expandedParentIds,
	onToggleParent,
	selectedTableId,
	isExpanded,
	onToggleExpand,
	onTableSelect,
	onTableDelete,
	emptyMessage = 'No tables',
	maxContentHeight,
	onCreate,
}: TableListByCategoryProps) {
	// Check if this section contains the selected item (parent or nested derivative)
	const hasSelectedItem = selectedTableId
		? groups.some(
				(group) =>
					group.table.id === selectedTableId ||
					group.derivatives.some((derivative) => derivative.id === selectedTableId),
			)
		: false;
	const scrollViewportRef = useRef<HTMLDivElement>(null);
	const [affordanceState, setAffordanceState] = useState({
		hasOverflow: false,
		showTopBlur: false,
		showBottomBlur: false,
	});

	const scrollViewportStyle = maxContentHeight !== undefined ? { maxHeight: `${maxContentHeight}px` } : undefined;

	const recomputeAffordanceState = useCallback(() => {
		const viewport = scrollViewportRef.current;
		if (!viewport) return;

		const nextState = getScrollAffordanceState({
			scrollTop: viewport.scrollTop,
			scrollHeight: viewport.scrollHeight,
			clientHeight: viewport.clientHeight,
		});
		setAffordanceState((prevState) =>
			prevState.hasOverflow === nextState.hasOverflow &&
			prevState.showTopBlur === nextState.showTopBlur &&
			prevState.showBottomBlur === nextState.showBottomBlur
				? prevState
				: nextState,
		);
	}, []);

	useEffect(() => {
		if (!isExpanded || groups.length === 0) return;

		const viewport = scrollViewportRef.current;
		if (!viewport) return;

		const handleScroll = () => {
			recomputeAffordanceState();
		};

		viewport.addEventListener('scroll', handleScroll, { passive: true });
		const resizeObserver =
			typeof ResizeObserver !== 'undefined'
				? new ResizeObserver(() => {
						recomputeAffordanceState();
					})
				: null;
		resizeObserver?.observe(viewport);

		const rafId = requestAnimationFrame(() => {
			recomputeAffordanceState();
		});
		const timeoutId = window.setTimeout(() => {
			recomputeAffordanceState();
		}, 220);

		return () => {
			viewport.removeEventListener('scroll', handleScroll);
			resizeObserver?.disconnect();
			cancelAnimationFrame(rafId);
			window.clearTimeout(timeoutId);
		};
	}, [isExpanded, groups.length, expandedParentIds, maxContentHeight, recomputeAffordanceState]);

	return (
		<Collapsible open={isExpanded} onOpenChange={onToggleExpand} className='flex min-h-0 shrink-0 flex-col'>
			<div className='flex h-7 items-center gap-1'>
				<CollapsibleTrigger
					className={cn(
						'group text-muted-foreground hover:text-foreground flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs transition-colors duration-(--duration-fast)',
						focusRingClass,
					)}
				>
					<motion.div
						animate={{ rotate: isExpanded ? 90 : 0 }}
						transition={{ type: 'spring', stiffness: 400, damping: 25 }}
						className='flex shrink-0 items-center justify-center'
					>
						<ChevronRight className='size-3 opacity-70' />
					</motion.div>
					<span className='truncate'>{title}</span>
					<span className='text-subtle-foreground ml-auto flex items-center gap-1.5 tabular-nums'>
						{/* When collapsed over the selected table, the heading carries the selection. */}
						{!isExpanded && hasSelectedItem ? <span className='sr-only'>Contains the selected table</span> : null}
						<span className={cn(!isExpanded && hasSelectedItem && 'text-foreground font-medium')}>{groups.length}</span>
					</span>
				</CollapsibleTrigger>
				{onCreate ? (
					<TooltipIconButton extendHitArea={false} label='Create table' onClick={onCreate} size='sm'>
						<Plus aria-hidden='true' className='size-3.5' />
					</TooltipIconButton>
				) : null}
			</div>

			<AnimatePresence initial={false}>
				{isExpanded && (
					<motion.div
						data-testid={`collapsible-content-${title}`}
						initial={{ opacity: 0, y: -4 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: -4 }}
						transition={{
							...springs.stiff,
							opacity: { duration: durations.fast, ease: easings.easeOut },
						}}
						className='min-h-0 overflow-hidden'
					>
						{groups.length > 0 ? (
							<div className='relative mt-0.5 min-h-0'>
								<div
									ref={scrollViewportRef}
									style={scrollViewportStyle}
									className='scrollbar-neutral-thin min-h-0 overflow-x-hidden overflow-y-auto'
								>
									{/* One guide line down the list; the current table is a blue segment on it. */}
									<div className='border-sidebar-border ml-[11px] flex flex-col gap-0.5 border-l py-0.5 pl-1.5'>
										{groups.map((group) => {
											const isParentExpanded = expandedParentIds.has(group.table.id);
											return (
												<div key={group.table.id} className='flex flex-col gap-0.5'>
													<TableItem
														table={group.table}
														isSelected={selectedTableId === group.table.id}
														derivativeCount={group.derivatives.length}
														isDerivativesExpanded={isParentExpanded}
														onToggleDerivatives={() => onToggleParent(group.table.id)}
														onSelect={onTableSelect}
														onDelete={onTableDelete}
													/>
													<AnimatePresence initial={false}>
														{group.derivatives.length > 0 && isParentExpanded && (
															<motion.div
																data-testid={`derivative-tables-${group.table.name}`}
																initial={{ opacity: 0, height: 0 }}
																animate={{ opacity: 1, height: 'auto' }}
																exit={{ opacity: 0, height: 0 }}
																transition={{
																	duration: durations.fast,
																	ease: easings.easeOut,
																}}
																className='overflow-hidden'
															>
																<div className='border-sidebar-border ml-3 flex flex-col gap-0.5 border-l py-0.5 pl-2'>
																	{group.derivatives.map((derivative) => (
																		<TableItem
																			key={derivative.id}
																			table={derivative}
																			isSelected={selectedTableId === derivative.id}
																			isDerivative
																			onSelect={onTableSelect}
																			onDelete={onTableDelete}
																		/>
																	))}
																</div>
															</motion.div>
														)}
													</AnimatePresence>
												</div>
											);
										})}
									</div>
								</div>
								{affordanceState.showTopBlur && (
									<ProgressiveBlur position='top' height='14%' blurPx={4} surface='sidebar' intensity={0.1} />
								)}
								{affordanceState.showBottomBlur && (
									<ProgressiveBlur position='bottom' height='16%' blurPx={4} surface='sidebar' intensity={0.12} />
								)}
							</div>
						) : (
							<div className='flex flex-col items-start gap-1.5 px-2 py-3'>
								<p className='text-muted-foreground text-xs'>{emptyMessage}</p>
								{onCreate ? (
									<button
										className={cn('text-primary cursor-pointer rounded text-xs font-medium hover:underline', focusRingClass)}
										onClick={onCreate}
										type='button'
									>
										Create a table
									</button>
								) : null}
							</div>
						)}
					</motion.div>
				)}
			</AnimatePresence>
		</Collapsible>
	);
}

interface TableItemProps {
	table: TableDefinition;
	isSelected: boolean;
	isDerivative?: boolean;
	derivativeCount?: number;
	isDerivativesExpanded?: boolean;
	onToggleDerivatives?: () => void;
	onSelect: (tableId: string) => void;
	onDelete: (tableId: string, tableName: string) => void;
}

function TableItem({
	table,
	isSelected,
	isDerivative = false,
	derivativeCount = 0,
	isDerivativesExpanded = false,
	onToggleDerivatives,
	onSelect,
	onDelete,
}: TableItemProps) {
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const fieldCount = table.fields.length;
	const hasDerivatives = derivativeCount > 0;

	return (
		<div
			data-testid='table-item'
			{...pageContext.record({ entity: 'table', id: table.id, label: table.name })}
			data-derivative={isDerivative ? 'true' : undefined}
			role='button'
			tabIndex={0}
			aria-current={isSelected ? 'page' : undefined}
			aria-label={table.name}
			className={cn(
				'group relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md pr-1 pl-2 text-[13px] pointer-coarse:h-10',
				'transition-[background-color,color] duration-(--duration-fast)',
				focusRingClass,
				isSelected
					? 'bg-sidebar-accent text-foreground font-medium'
					: isDerivative
						? 'text-muted-foreground hover:text-foreground hover:bg-overlay-hover'
						: 'text-sidebar-foreground hover:bg-overlay-hover',
			)}
			onClick={() => onSelect(table.id)}
			onKeyDown={(event) => {
				handleActivationKeyDown(event, () => onSelect(table.id));
			}}
		>
			<span
				aria-hidden='true'
				className={cn(
					'absolute inset-y-1.5 w-0.5 rounded-full',
					isDerivative ? '-left-[9.5px]' : '-left-[7.5px]',
					isSelected ? 'bg-primary' : 'bg-transparent',
				)}
			/>
			<div className='flex min-w-0 flex-1 items-center'>
				<OverflowAwareTableName name={table.name} />
			</div>
			{/* Ordinary tables show field count at rest; parents with derivatives show the twiddle-down count pill. */}
			{!hasDerivatives && (
				<span
					aria-hidden='true'
					className={cn(
						'text-subtle-foreground shrink-0 pr-1.5 text-xs tabular-nums',
						'group-hover:hidden group-focus-within:hidden pointer-coarse:hidden',
						isMenuOpen && 'hidden',
					)}
				>
					{fieldCount}
				</span>
			)}
			<DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
				<DropdownMenuTrigger asChild>
					<Button
						variant='ghost'
						size='sm'
						aria-label={`Actions for ${table.name}`}
						className={cn(
							'text-muted-foreground hover:text-foreground hover:bg-overlay-hover size-6 shrink-0 rounded-md p-0',
							'hidden group-hover:inline-flex group-focus-within:inline-flex pointer-coarse:inline-flex',
							isMenuOpen && 'bg-overlay-hover inline-flex',
						)}
						onClick={(e) => e.stopPropagation()}
					>
						<MoreHorizontal className='size-3.5' />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align='start' className='w-40'>
					<DropdownMenuItem
						className='text-destructive hover:bg-destructive/10 focus:bg-destructive/10 hover:text-destructive
							focus:text-destructive data-[disabled=true]:text-muted-foreground gap-2 [&_svg]:size-3.5'
						onClick={(e) => {
							e.stopPropagation();
							onDelete(table.id, table.name);
						}}
					>
						<Trash2 />
						Delete table
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			{hasDerivatives && (
				<button
					type='button'
					data-testid='derivative-toggle'
					aria-expanded={isDerivativesExpanded}
					aria-label={`${isDerivativesExpanded ? 'Collapse' : 'Expand'} ${derivativeCount} derived ${derivativeCount === 1 ? 'table' : 'tables'} for ${table.name}`}
					onClick={(e) => {
						e.stopPropagation();
						onToggleDerivatives?.();
					}}
					onKeyDown={(e) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.stopPropagation();
						}
					}}
					className={cn(
						'inline-flex h-5 shrink-0 cursor-pointer items-center gap-0.5 rounded-full px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-(--duration-fast)',
						focusRingClass,
						isDerivativesExpanded
							? 'bg-primary/12 text-primary hover:bg-primary/18'
							: 'bg-foreground/[0.06] text-muted-foreground hover:bg-foreground/[0.1] hover:text-foreground',
					)}
				>
					{isDerivativesExpanded ? (
						<ChevronDown aria-hidden='true' className='size-3' />
					) : (
						<ChevronRight aria-hidden='true' className='size-3' />
					)}
					<span>{isDerivativesExpanded ? derivativeCount : `+${derivativeCount}`}</span>
				</button>
			)}
		</div>
	);
}

interface OverflowAwareTableNameProps {
	name: string;
}

function OverflowAwareTableName({ name }: OverflowAwareTableNameProps) {
	const textRef = useRef<HTMLSpanElement>(null);
	const [isOverflowing, setIsOverflowing] = useState(false);

	const recompute = useCallback(() => {
		const element = textRef.current;
		if (!element) return;

		const nextOverflowing = isTableNameOverflowing(element.clientWidth, element.scrollWidth);
		setIsOverflowing((prev) => (prev === nextOverflowing ? prev : nextOverflowing));
	}, []);

	useLayoutEffect(() => {
		recompute();
	}, [recompute, name]);

	useEffect(() => {
		const element = textRef.current;
		if (!element || typeof ResizeObserver === 'undefined') return;

		const observer = new ResizeObserver(() => {
			recompute();
		});
		observer.observe(element);

		return () => observer.disconnect();
	}, [recompute, isOverflowing]);

	const triggerLabel = (
		<span ref={textRef} className='block w-full min-w-0 truncate'>
			{name}
		</span>
	);

	if (!isOverflowing) {
		return triggerLabel;
	}

	return (
		<Tooltip>
			<TooltipTrigger render={triggerLabel} />
			<TooltipContent side='right' align='start'>
				<span className='text-xs font-medium'>{name}</span>
			</TooltipContent>
		</Tooltip>
	);
}
