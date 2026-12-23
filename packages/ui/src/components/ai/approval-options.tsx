'use client';

import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../../lib/utils';
import type { ApprovalOption, ApprovalQuestion } from './approval-card';

export type ApprovalOptionsProps = {
	question: ApprovalQuestion;
	selected: readonly string[];
	onToggle: (optionId: string) => void;
	destructive?: boolean;
	disabled?: boolean;
	className?: string;
};

const TEXT_WRAP = '[overflow-wrap:anywhere]';

/** One question's options as toggle rows: a mark, the label, and a line under it. */
export function ApprovalOptions({
	question,
	selected,
	onToggle,
	destructive = false,
	disabled = false,
	className,
}: ApprovalOptionsProps) {
	return (
		<div data-slot='approval-options' className={cn('flex min-w-0 flex-col', className)}>
			<div
				role='group'
				aria-label={typeof question.prompt === 'string' ? question.prompt : undefined}
				className={cn('flex flex-col gap-0.5')}
			>
				{question.options.map((option: ApprovalOption) => {
					const on = selected.includes(option.id);
					const square = question.type === 'multiple';
					return (
						<button
							key={option.id}
							type='button'
							aria-pressed={on}
							disabled={disabled}
							onClick={() => onToggle(option.id)}
							className={cn(
								'-ml-1.5 flex min-h-10 items-start gap-2 rounded-md px-1.5 py-1.5 text-start text-[13px]',
								'transition-colors duration-150 hover:bg-accent disabled:pointer-events-none disabled:opacity-60',
								'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
								on && 'bg-accent',
							)}
						>
							<span
								className={cn(
									'mt-0.5 flex size-4 shrink-0 items-center justify-center border',
									square ? 'rounded-[4px]' : 'rounded-full',
									!on && 'border-border',
									on && !destructive && 'border-primary bg-primary text-primary-foreground',
									on && destructive && 'border-destructive bg-destructive text-white',
								)}
							>
								{on ? <Check className={cn('size-2.5')} strokeWidth={3} /> : null}
							</span>
							<span className={cn('min-w-0')}>
								<span className={cn('font-medium text-foreground', TEXT_WRAP)}>{option.label}</span>
								{option.description ? (
									<span className={cn('mt-0.5 block text-xs text-muted-foreground', TEXT_WRAP)}>
										{option.description}
									</span>
								) : null}
							</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
