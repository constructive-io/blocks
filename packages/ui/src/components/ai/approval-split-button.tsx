'use client';

import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from '../dropdown-menu';

export type ApprovalConfirmOption = {
	id: string;
	label: ReactNode;
	description?: ReactNode;
	/** One plain line under the option, such as a caveat of the rule it saves. */
	note?: ReactNode;
};

export type ApprovalSplitButtonProps = {
	label: ReactNode;
	options: ApprovalConfirmOption[];
	destructive?: boolean;
	disabled?: boolean;
	/** No id: the primary half was pressed. */
	onConfirm: (optionId?: string) => void;
};

export function ApprovalSplitButton({
	label,
	options,
	destructive = false,
	disabled = false,
	onConfirm,
}: ApprovalSplitButtonProps) {
	const variant = destructive ? 'destructive' : 'default';
	return (
		<div data-slot='approval-split-button' className={cn('inline-flex items-stretch')}>
			<Button
				type='button'
				size='xs'
				variant={variant}
				disabled={disabled}
				className={cn('rounded-r-none')}
				onClick={() => onConfirm()}
			>
				{label}
			</Button>
			<DropdownMenu>
				<DropdownMenuTrigger asChild disabled={disabled}>
					<Button
						type='button'
						size='icon-xs'
						variant={variant}
						disabled={disabled}
						aria-label='More ways to allow'
						className={cn('w-6 rounded-l-none border-l border-l-primary-foreground/20')}
					>
						<ChevronDown className={cn('size-3.5')} />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end' sideOffset={6} className={cn('min-w-52 max-w-80')}>
					{options.map((option) => (
						<DropdownMenuItem
							key={option.id}
							onClick={() => onConfirm(option.id)}
							className={cn('flex-col items-start gap-0.5')}
						>
							<span
								title={typeof option.label === 'string' ? option.label : undefined}
								className={cn('max-w-full truncate text-sm')}
							>
								{option.label}
							</span>
							{option.description ? (
								<span className={cn('font-mono text-2xs text-muted-foreground [overflow-wrap:anywhere]')}>
									{option.description}
								</span>
							) : null}
							{option.note ? (
								<span className={cn('text-2xs text-muted-foreground')}>{option.note}</span>
							) : null}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}
