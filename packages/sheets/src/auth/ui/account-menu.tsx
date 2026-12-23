'use client';

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '@constructive-io/ui/dropdown-menu';
import { ChevronDown } from 'lucide-react';

import { cn } from '../../utils/cn';

export interface SheetsAccountMenuProps {
	/** Display label for the signed-in account (e.g. email or truncated user ID). */
	label: string;
	/** Called when the user selects Sign out. */
	onSignOut: () => void | Promise<void>;
	signOutLabel?: string;
	className?: string;
}

/**
 * Compact account chip dropdown for a Sheets header bar showing the signed-in
 * database account and a sign-out action.
 */
export function SheetsAccountMenu({
	label,
	onSignOut,
	signOutLabel = 'Sign out',
	className,
}: SheetsAccountMenuProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				data-testid='sheets-account-chip'
				className={cn(
					'flex items-center gap-1.5 rounded-full border border-border bg-muted/70',
					'px-2.5 py-1 text-xs text-foreground/80',
					'hover:bg-accent/50 hover:text-foreground',
					className,
				)}
			>
				<span className='max-w-[180px] truncate'>{label}</span>
				<ChevronDown className='size-3 opacity-60' />
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end' sideOffset={6} className='min-w-40'>
				<DropdownMenuItem onClick={() => void onSignOut()} className='text-muted-foreground'>
					{signOutLabel}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
