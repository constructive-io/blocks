'use client';

import type { ReactFormFieldRegistry } from 'blocks-renderer';
import {
	FIELD_WIDTHS,
	getFieldBindings,
	isWidgetNode,
	type FieldWidth,
	type UIDocument,
	type UINode,
} from 'blocks-schema';
import type { MetaTable } from 'meta-to-blocks';
import { useState, type DragEvent } from 'react';

import { getOrdinaryLabel } from './catalog';
import {
	ArrowDownIcon,
	ArrowUpIcon,
	CopyIcon,
	GripIcon,
	PlusIcon,
	SparkleRuleIcon,
	TrashIcon,
} from './icons';
import {
	canAcceptChildren,
	findFormNode,
	formatPgType,
	hasAnyRules,
	inferNodeColumnMeta,
} from './operations';

export interface FormBuilderCanvasProps {
	document: UIDocument;
	selectedKey: string | null;
	boundTable?: MetaTable | null;
	pluginRegistry?: ReactFormFieldRegistry;
	onSelect: (key: string) => void;
	onRemove: (key: string) => void;
	onDuplicate: (key: string) => void;
	onReorder: (key: string, direction: 'up' | 'down') => void;
	onChangeWidth: (key: string, width: FieldWidth) => void;
	onDropPaletteItem: (type: string, parentKey: string, index?: number) => void;
	onMoveNode: (sourceKey: string, parentKey: string, index?: number) => void;
	onQuickAddField: () => void;
	onQuickAddSection: () => void;
}

function widthFlexClass(width: FieldWidth | undefined): string {
	switch (width) {
		case 'small':
			return 'min-w-[140px] flex-[1_1_160px]';
		case 'full':
			return 'w-full basis-full';
		case 'medium':
		default:
			return 'min-w-[200px] flex-[1_1_240px]';
	}
}

function fieldPreviewControl(node: UINode): string {
	if (typeof node.props.placeholder === 'string' && node.props.placeholder) {
		return node.props.placeholder;
	}
	switch (node.type) {
		case 'Textarea':
		case 'MarkdownEditor':
		case 'RichTextEditor':
		case 'CodeEditor':
			return 'Multi-line input';
		case 'Select':
		case 'MultiSelect':
			return 'Choose an option';
		case 'DatePicker':
			return 'YYYY-MM-DD';
		case 'TimePicker':
			return 'HH:MM';
		case 'DateTimePicker':
			return 'YYYY-MM-DD HH:MM';
		case 'Checkbox':
		case 'Switch':
			return 'Off';
		case 'FileUpload':
		case 'ImageUpload':
			return 'Drop file or click to upload';
		default:
			return 'Empty value';
	}
}

interface NodeCardProps {
	node: UINode;
	parentKey: string;
	index: number;
	siblingCount: number;
	inRow: boolean;
	selectedKey: string | null;
	boundTable?: MetaTable | null;
	pluginRegistry?: ReactFormFieldRegistry;
	dragOverKey: string | null;
	setDragOverKey: (key: string | null) => void;
	onSelect: (key: string) => void;
	onRemove: (key: string) => void;
	onDuplicate: (key: string) => void;
	onReorder: (key: string, direction: 'up' | 'down') => void;
	onChangeWidth: (key: string, width: FieldWidth) => void;
	onDropPaletteItem: (type: string, parentKey: string, index?: number) => void;
	onMoveNode: (sourceKey: string, parentKey: string, index?: number) => void;
}

function CanvasNodeCard({
	node,
	parentKey,
	index,
	siblingCount,
	inRow,
	selectedKey,
	boundTable,
	pluginRegistry,
	dragOverKey,
	setDragOverKey,
	onSelect,
	onRemove,
	onDuplicate,
	onReorder,
	onChangeWidth,
	onDropPaletteItem,
	onMoveNode,
}: NodeCardProps) {
	const isSelected = selectedKey === node.key;
	const isField = isWidgetNode(node, pluginRegistry);
	const isContainer = canAcceptChildren(node, pluginRegistry);
	const isRow = node.type === 'Row';
	const meta = isField ? inferNodeColumnMeta(node, boundTable, pluginRegistry) : null;
	const pgLabel = formatPgType(meta);
	const bindings = isField ? getFieldBindings(node.props) : null;
	const columnDisplay = bindings
		? Object.values(bindings).join(', ')
		: typeof node.props.name === 'string'
			? node.props.name
			: '';
	const currentWidth = (node.props.width as FieldWidth | undefined) ?? 'medium';
	const ordinaryType = getOrdinaryLabel(node.type, pluginRegistry);
	const displayTitle =
		typeof node.props.label === 'string' && node.props.label.trim()
			? node.props.label.trim()
			: typeof node.props.title === 'string' && node.props.title.trim()
				? node.props.title.trim()
				: ordinaryType;
	const hasRules = hasAnyRules(node);
	const isDragTarget = dragOverKey === node.key;

	function handleDragStart(event: DragEvent<HTMLDivElement>) {
		event.stopPropagation();
		event.dataTransfer.setData('application/x-blocks-node', node.key);
		event.dataTransfer.effectAllowed = 'move';
	}

	function handleDragOver(event: DragEvent<HTMLDivElement>) {
		event.preventDefault();
		event.stopPropagation();
		if (dragOverKey !== node.key) setDragOverKey(node.key);
	}

	function handleDrop(event: DragEvent<HTMLDivElement>) {
		event.preventDefault();
		event.stopPropagation();
		setDragOverKey(null);
		const paletteType = event.dataTransfer.getData('application/x-blocks-palette');
		const movedKey = event.dataTransfer.getData('application/x-blocks-node');

		if (isContainer) {
			if (paletteType) onDropPaletteItem(paletteType, node.key);
			else if (movedKey && movedKey !== node.key) onMoveNode(movedKey, node.key);
		} else {
			if (paletteType) onDropPaletteItem(paletteType, parentKey, index + 1);
			else if (movedKey && movedKey !== node.key) onMoveNode(movedKey, parentKey, index + 1);
		}
	}

	return (
		<div
			className={`group relative rounded-lg border transition-colors ${
				inRow ? widthFlexClass(currentWidth) : 'w-full'
			} ${
				isSelected
					? 'border-foreground bg-card ring-1 ring-foreground/20'
					: isDragTarget
						? 'border-foreground/60 bg-muted/50'
						: isContainer
							? 'border-dashed border-border bg-muted/20 hover:border-foreground/30'
							: 'border-border bg-card hover:border-foreground/30'
			}`}
			data-node-key={node.key}
			draggable
			onClick={(event) => {
				event.stopPropagation();
				onSelect(node.key);
			}}
			onDragEnd={() => setDragOverKey(null)}
			onDragOver={handleDragOver}
			onDragStart={handleDragStart}
			onDrop={handleDrop}
		>
			{/* Header bar */}
			<div className="flex items-center justify-between gap-2 px-3 py-2">
				<div className="flex min-w-0 items-center gap-2">
					<span className="cursor-grab text-muted-foreground/60 group-hover:text-muted-foreground">
						<GripIcon size={13} />
					</span>
					<span className="truncate text-xs font-medium text-foreground">{displayTitle}</span>
					{Boolean(node.props.required) && (
						<span aria-label="Required" className="text-xs font-semibold text-foreground">
							*
						</span>
					)}
					<span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
						{ordinaryType}
					</span>
					{isField ? (
						<span
							className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground"
							title={columnDisplay ? `Column: ${columnDisplay}` : undefined}
						>
							{pgLabel}
						</span>
					) : (
						<span className="rounded border border-dashed border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
							unbound
						</span>
					)}
					{hasRules && (
						<span
							className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground"
							title="Has cross-field rules"
						>
							<SparkleRuleIcon size={10} />
							Rules
						</span>
					)}
				</div>

				{/* Quick actions */}
				<div
					className={`flex shrink-0 items-center gap-1 transition-opacity ${
						isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
					}`}
				>
					{isField && (
						<div
							aria-label="Field width"
							className="mr-1 hidden items-center rounded border border-border bg-background p-0.5 sm:inline-flex"
						>
							{FIELD_WIDTHS.map((w) => (
								<button
									aria-label={`Set width ${w}`}
									className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
										currentWidth === w
											? 'bg-foreground text-background'
											: 'text-muted-foreground hover:text-foreground'
									}`}
									key={w}
									onClick={(event) => {
										event.stopPropagation();
										onChangeWidth(node.key, w);
									}}
									type="button"
								>
									{w === 'small' ? 'S' : w === 'medium' ? 'M' : 'Full'}
								</button>
							))}
						</div>
					)}
					<button
						aria-label={`Move ${displayTitle} up`}
						className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
						disabled={index === 0}
						onClick={(event) => {
							event.stopPropagation();
							onReorder(node.key, 'up');
						}}
						type="button"
					>
						<ArrowUpIcon size={12} />
					</button>
					<button
						aria-label={`Move ${displayTitle} down`}
						className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
						disabled={index === siblingCount - 1}
						onClick={(event) => {
							event.stopPropagation();
							onReorder(node.key, 'down');
						}}
						type="button"
					>
						<ArrowDownIcon size={12} />
					</button>
					<button
						aria-label={`Duplicate ${displayTitle}`}
						className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
						onClick={(event) => {
							event.stopPropagation();
							onDuplicate(node.key);
						}}
						type="button"
					>
						<CopyIcon size={12} />
					</button>
					<button
						aria-label={`Remove ${displayTitle}`}
						className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
						onClick={(event) => {
							event.stopPropagation();
							onRemove(node.key);
						}}
						type="button"
					>
						<TrashIcon size={12} />
					</button>
				</div>
			</div>

			{/* Body */}
			{isContainer ? (
				<div className="border-t border-border/60 p-3">
					{node.children.length === 0 ? (
						<div className="flex items-center justify-center rounded-md border border-dashed border-border py-5 text-xs text-muted-foreground">
							Drop fields here or select this {ordinaryType.toLowerCase()} and click an item in the palette.
						</div>
					) : (
						<div className={isRow ? 'flex flex-wrap items-start gap-2.5' : 'space-y-2.5'}>
							{node.children.map((child, childIndex) => (
								<CanvasNodeCard
									boundTable={boundTable}
									dragOverKey={dragOverKey}
									inRow={isRow}
									index={childIndex}
									key={child.key}
									node={child}
									onChangeWidth={onChangeWidth}
									onDropPaletteItem={onDropPaletteItem}
									onDuplicate={onDuplicate}
									onMoveNode={onMoveNode}
									onRemove={onRemove}
									onReorder={onReorder}
									onSelect={onSelect}
									parentKey={node.key}
									pluginRegistry={pluginRegistry}
									selectedKey={selectedKey}
									setDragOverKey={setDragOverKey}
									siblingCount={node.children.length}
								/>
							))}
						</div>
					)}
				</div>
			) : isField ? (
				<div className="border-t border-border/50 px-3 pt-2 pb-2.5">
					<div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
						<span className="truncate font-mono">{columnDisplay || 'unnamed_column'}</span>
						{typeof node.props.description === 'string' && node.props.description && (
							<span className="truncate">{node.props.description}</span>
						)}
					</div>
					<div className="mt-1.5 flex h-8 items-center rounded-md border border-input bg-background/80 px-2.5 text-xs text-muted-foreground">
						{fieldPreviewControl(node)}
					</div>
				</div>
			) : (
				<div className="border-t border-border/50 px-3 py-2 text-xs text-muted-foreground">
					{node.type === 'FormTitle' && (
						<p className="font-semibold text-foreground">
							{typeof node.props.title === 'string' && node.props.title ? node.props.title : 'Untitled heading'}
						</p>
					)}
					{node.type === 'StaticText' && (
						<p className="truncate">
							{typeof node.props.content === 'string' && node.props.content ? node.props.content : 'Static note text'}
						</p>
					)}
					{node.type === 'FormDivider' && (
						<div className="flex items-center gap-2 py-1">
							<span className="h-px flex-1 bg-border" />
							{typeof node.props.label === 'string' && node.props.label && (
								<span className="text-[11px]">{node.props.label}</span>
							)}
							<span className="h-px flex-1 bg-border" />
						</div>
					)}
					{node.type === 'FormSpacer' && (
						<span className="font-mono text-[11px]">Spacer ({String(node.props.size ?? 'md')})</span>
					)}
					{(node.type === 'StaticImage' || node.type === 'StaticVideo') && (
						<span className="font-mono text-[11px]">
							{ordinaryType} ({String(node.props.aspectRatio ?? 'auto')})
						</span>
					)}
				</div>
			)}
		</div>
	);
}

export function FormBuilderCanvas({
	document,
	selectedKey,
	boundTable,
	pluginRegistry,
	onSelect,
	onRemove,
	onDuplicate,
	onReorder,
	onChangeWidth,
	onDropPaletteItem,
	onMoveNode,
	onQuickAddField,
	onQuickAddSection,
}: FormBuilderCanvasProps) {
	const [dragOverKey, setDragOverKey] = useState<string | null>(null);
	const formNode = findFormNode(document);
	const isFormSelected = selectedKey === formNode.key;

	function handleRootDragOver(event: DragEvent<HTMLDivElement>) {
		event.preventDefault();
		if (dragOverKey !== formNode.key) setDragOverKey(formNode.key);
	}

	function handleRootDrop(event: DragEvent<HTMLDivElement>) {
		event.preventDefault();
		setDragOverKey(null);
		const paletteType = event.dataTransfer.getData('application/x-blocks-palette');
		const movedKey = event.dataTransfer.getData('application/x-blocks-node');
		if (paletteType) onDropPaletteItem(paletteType, formNode.key);
		else if (movedKey) onMoveNode(movedKey, formNode.key);
	}

	return (
		<div
			aria-label="Form canvas"
			className="min-h-[360px] flex-1 overflow-y-auto bg-muted/25 p-4 sm:p-6 lg:min-h-0"
			onClick={() => onSelect(formNode.key)}
			onDragOver={handleRootDragOver}
			onDrop={handleRootDrop}
		>
			<div
				className={`mx-auto w-full max-w-3xl rounded-xl border bg-background p-4 shadow-xs transition-colors sm:p-6 ${
					isFormSelected
						? 'border-foreground ring-1 ring-foreground/15'
						: dragOverKey === formNode.key
							? 'border-foreground/50'
							: 'border-border'
				}`}
			>
				<div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
					<div className="min-w-0">
						<h2 className="truncate text-sm font-semibold text-foreground">
							{typeof document.page.props.title === 'string' && document.page.props.title
								? document.page.props.title
								: 'Untitled Form'}
						</h2>
						<p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
							table: {typeof formNode.props.name === 'string' && formNode.props.name ? formNode.props.name : 'form_entries'}
						</p>
					</div>
					<span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
						{formNode.children.length} {formNode.children.length === 1 ? 'item' : 'items'}
					</span>
				</div>

				{formNode.children.length === 0 ? (
					<div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-12 text-center">
						<p className="text-sm font-medium text-foreground">Start building your form</p>
						<p className="mt-1 max-w-sm text-xs text-muted-foreground">
							Add column-bound Table Fields from the left palette to generate database columns, or organize with unbound Layout &amp; Decorative elements.
						</p>
						<div className="mt-4 flex flex-wrap items-center justify-center gap-2">
							<button
								className="inline-flex h-8 items-center gap-1.5 rounded-md bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90"
								onClick={(event) => {
									event.stopPropagation();
									onQuickAddField();
								}}
								type="button"
							>
								<PlusIcon size={13} />
								Add Input Field
							</button>
							<button
								className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
								onClick={(event) => {
									event.stopPropagation();
									onQuickAddSection();
								}}
								type="button"
							>
								<PlusIcon size={13} />
								Add Section
							</button>
						</div>
					</div>
				) : (
					<div className="space-y-2.5">
						{formNode.children.map((child, index) => (
							<CanvasNodeCard
								boundTable={boundTable}
								dragOverKey={dragOverKey}
								inRow={false}
								index={index}
								key={child.key}
								node={child}
								onChangeWidth={onChangeWidth}
								onDropPaletteItem={onDropPaletteItem}
								onDuplicate={onDuplicate}
								onMoveNode={onMoveNode}
								onRemove={onRemove}
								onReorder={onReorder}
								onSelect={onSelect}
								parentKey={formNode.key}
								pluginRegistry={pluginRegistry}
								selectedKey={selectedKey}
								setDragOverKey={setDragOverKey}
								siblingCount={formNode.children.length}
							/>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
