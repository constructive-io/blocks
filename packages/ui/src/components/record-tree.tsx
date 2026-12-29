'use client';

import * as React from 'react';
import { ChevronDown, ChevronRight, FileText, Folder } from 'lucide-react';

import { useControllableState } from '../lib/use-controllable-state';
import { cn } from '../lib/utils';
import { Checkbox } from './checkbox';

export interface RecordTreeNode {
	id: string;
	label: string;
	kind?: 'folder' | 'record';
	children?: RecordTreeNode[];
}

export interface RecordTreeProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
	nodes?: RecordTreeNode[];
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
	defaultExpanded?: string[];
	disabled?: boolean;
}

const DEFAULT_NODES: RecordTreeNode[] = [];

function collectFolderIds(nodes: readonly RecordTreeNode[]): string[] {
	const ids: string[] = [];
	const walk = (list: readonly RecordTreeNode[]) => {
		for (const node of list) {
			if (node.children && node.children.length > 0) {
				ids.push(node.id);
				walk(node.children);
			}
		}
	};
	walk(nodes);
	return ids;
}

export function RecordTree({
	nodes = DEFAULT_NODES,
	value,
	defaultValue = [],
	onChange,
	defaultExpanded,
	disabled = false,
	className,
	...props
}: RecordTreeProps) {
	const [selected, setSelected] = useControllableState<string[]>({
		prop: value,
		defaultProp: defaultValue,
		onChange,
	});
	const [expanded, setExpanded] = React.useState<Set<string>>(
		() => new Set(defaultExpanded ?? collectFolderIds(nodes)),
	);

	const selectedSet = React.useMemo(() => new Set(selected), [selected]);

	const toggleExpand = (id: string) => {
		setExpanded((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const toggleSelect = (id: string, checked: boolean) => {
		if (disabled) return;
		const next = new Set(selectedSet);
		if (checked) next.add(id);
		else next.delete(id);
		setSelected(Array.from(next));
	};

	const renderNodes = (list: readonly RecordTreeNode[], depth: number) =>
		list.map((node) => {
			const isFolder = node.kind === 'folder' || (node.children && node.children.length > 0);
			const isExpanded = expanded.has(node.id);
			const isChecked = selectedSet.has(node.id);

			return (
				<div key={node.id} role="treeitem" aria-expanded={isFolder ? isExpanded : undefined}>
					<div
						style={{ paddingInlineStart: `${depth * 1.125}rem` }}
						className={cn(
							'flex h-9 items-center justify-between gap-2 rounded-lg pe-2.5 text-sm transition-colors',
							!isFolder && isChecked && 'bg-primary/10',
							!isFolder && !isChecked && 'hover:bg-accent/60',
						)}
					>
						{isFolder ? (
							<button
								type="button"
								onClick={() => toggleExpand(node.id)}
								className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 py-1 text-left font-medium text-foreground outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/25"
							>
								{isExpanded ? (
									<ChevronDown className="size-4 shrink-0 text-muted-foreground" />
								) : (
									<ChevronRight className="size-4 shrink-0 text-muted-foreground" />
								)}
								<Folder className="size-4 shrink-0 text-primary" />
								<span className="truncate">{node.label}</span>
							</button>
						) : (
							<>
								<div className="flex min-w-0 flex-1 items-center gap-2 ps-5">
									<FileText className="size-4 shrink-0 text-muted-foreground" />
									<span className="truncate font-medium text-foreground">{node.label}</span>
								</div>
								<Checkbox
									aria-label={`Select ${node.label}`}
									checked={isChecked}
									disabled={disabled}
									onCheckedChange={(next) => toggleSelect(node.id, Boolean(next))}
								/>
							</>
						)}
					</div>

					{isFolder && isExpanded && node.children && node.children.length > 0 && (
						<div role="group" className="ms-3.5 border-s border-border/70 ps-1">
							{renderNodes(node.children, depth + 1)}
						</div>
					)}
				</div>
			);
		});

	return (
		<div
			role="tree"
			aria-label="Record tree"
			data-slot="record-tree"
			data-disabled={disabled ? '' : undefined}
			className={cn(
				'w-full rounded-lg border border-border bg-background p-2 dark:bg-card/40',
				disabled && 'opacity-64',
				className,
			)}
			{...props}
		>
			{renderNodes(nodes, 0)}
		</div>
	);
}
