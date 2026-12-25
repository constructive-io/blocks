'use client';

import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from '@constructive-io/ui/command';
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
	popoverSurfaceClass,
} from '@constructive-io/ui/popover';
import { Switch } from '@constructive-io/ui/switch';
import { Check, ChevronDown, Table2 } from 'lucide-react';
import { useState } from 'react';

import { cn } from '../utils/cn';
import { useShowSystemTables, visibleTables } from './system-tables';

export interface SheetsTablePickerItem {
	/** Table key passed to `onSelect` and matched against `selected`. */
	name: string;
	/** Display label shown in the trigger and menu. Defaults to `name`. */
	label?: string;
	/** Whether this table is a platform/system table hidden until "Show system tables" is enabled. */
	system?: boolean;
}

export interface SheetsTablePickerProps {
	tables: readonly SheetsTablePickerItem[];
	selected: string;
	onSelect: (table: string) => void;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	ownGroupHeading?: string;
	systemGroupHeading?: string;
	className?: string;
	'data-testid'?: string;
}

/**
 * Compact popover table picker with search, "Your tables" / "System tables"
 * grouping, and a shared "Show system tables" switch synced with `useShowSystemTables`.
 */
export function SheetsTablePicker({
	tables,
	selected,
	onSelect,
	placeholder = 'Select a table',
	searchPlaceholder = 'Search tables…',
	emptyLabel = 'No matching tables',
	ownGroupHeading = 'Your tables',
	systemGroupHeading = 'System tables',
	className,
	'data-testid': dataTestId = 'sheets-table-picker',
}: SheetsTablePickerProps) {
	const [open, setOpen] = useState(false);
	const [showSystem, setShowSystem] = useShowSystemTables();

	const systemCount = tables.filter((table) => Boolean(table.system)).length;
	const listed = visibleTables(tables, showSystem, (table) => table.name === selected);
	const ownTables = listed.filter((table) => !table.system);
	const systemTables = listed.filter((table) => Boolean(table.system));

	const groups: Array<{ key: string; heading: string; tables: SheetsTablePickerItem[] }> = [];
	if (ownTables.length > 0) {
		groups.push({ key: 'app', heading: ownGroupHeading, tables: ownTables });
	}
	if (systemTables.length > 0) {
		groups.push({ key: 'system', heading: systemGroupHeading, tables: systemTables });
	}

	const activeItem = tables.find((table) => table.name === selected);
	const label = activeItem?.label ?? activeItem?.name ?? (selected || placeholder);

	const choose = (tableName: string) => {
		onSelect(tableName);
		setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				data-testid={dataTestId}
				title={label}
				className={cn(
					'flex min-w-0 max-w-[50%] shrink-0 items-center gap-1.5 rounded px-2 py-1 text-[13px] text-foreground hover:bg-accent/50',
					className,
				)}
			>
				<Table2 className='size-3.5 shrink-0 text-muted-foreground/70' />
				<span className='min-w-0 truncate'>{label}</span>
				<ChevronDown className='size-3 shrink-0 opacity-60' />
			</PopoverTrigger>
			<PopoverContent
				align='start'
				sideOffset={6}
				className={cn(popoverSurfaceClass, 'w-auto min-w-64 max-w-80 p-0')}
			>
				<Command>
					<CommandInput placeholder={searchPlaceholder} />
					<CommandList density='compact'>
						<CommandEmpty className='py-4 text-center text-xs text-muted-foreground'>
							{emptyLabel}
						</CommandEmpty>
						{groups.map((group) => (
							<CommandGroup
								key={group.key}
								heading={groups.length > 1 ? group.heading : undefined}
							>
								{group.tables.map((table) => {
									const itemLabel = table.label ?? table.name;
									const active = table.name === selected;
									return (
										<CommandItem
											key={table.name}
											value={`${itemLabel} ${table.name}`}
											onSelect={() => choose(table.name)}
											className={cn('gap-2', active && 'bg-muted/60')}
										>
											<span
												title={itemLabel}
												className={cn('min-w-0 flex-1 truncate', active && 'font-medium')}
											>
												{itemLabel}
											</span>
											<Check
												className={cn(
													'size-3.5 shrink-0 text-primary',
													active ? 'opacity-100' : 'opacity-0',
												)}
											/>
										</CommandItem>
									);
								})}
							</CommandGroup>
						))}
					</CommandList>
				</Command>
				{systemCount > 0 && (
					<label
						data-testid='sheets-system-tables-toggle'
						className='flex items-center justify-between gap-3 border-t border-border px-3 py-2 text-xs text-muted-foreground'
					>
						<span>
							Show system tables <span className='tabular-nums'>({systemCount})</span>
						</span>
						<Switch checked={showSystem} onCheckedChange={(checked) => setShowSystem(checked)} />
					</label>
				)}
			</PopoverContent>
		</Popover>
	);
}
