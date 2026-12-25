'use client';

import { ArrowUp, Check, X } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { Button } from '../button';
import { ApprovalSplitButton, type ApprovalConfirmOption } from './approval-split-button';
import { useArmed } from './use-armed';

type ApprovalOption = {
	id: string;
	label: React.ReactNode;
	description?: React.ReactNode;
};

type ApprovalQuestion = {
	id: string;
	prompt: React.ReactNode;
	type?: 'single' | 'multiple';
	options: ApprovalOption[];
};

type ApprovalCardProps = {
	/** Single-shot confirm (desktop tool-confirm style). */
	title?: React.ReactNode;
	description?: React.ReactNode;
	/** Multi-step questions (Beautiful approval). */
	questions?: ApprovalQuestion[];
	confirmLabel?: string;
	skipLabel?: string;
	variant?: 'card' | 'inline';
	rule?: boolean;
	skipVariant?: 'secondary' | 'ghost' | 'outline';
	confirmOptions?: ApprovalConfirmOption[];
	armDelayMs?: number;
	disabled?: boolean;
	confirmDisabled?: boolean;
	footer?: React.ReactNode;
	settledView?: boolean;
	destructive?: boolean;
	/** Preview node under the title (tables, diffs, etc.). */
	preview?: React.ReactNode;
	/** A small line above the title in single-confirm mode, e.g. why the run paused. */
	eyebrow?: React.ReactNode;
	onConfirm?: (payload: { answers?: Record<string, string[]>; optionId?: string }) => void;
	onSkip?: () => void;
	onDismiss?: () => void;
	className?: string;
	/** Controlled sent state for demos. */
	defaultSent?: boolean;
};

/**
 * Human-in-the-loop approval: simple confirm/skip or multi-question flow.
 */
function ApprovalCard({
	title,
	description,
	questions,
	confirmLabel = 'Confirm',
	skipLabel = 'Skip',
	variant = 'card',
	rule = variant === 'inline',
	skipVariant = variant === 'inline' ? 'ghost' : 'secondary',
	confirmOptions,
	armDelayMs = 0,
	disabled = false,
	confirmDisabled = false,
	footer,
	settledView = variant === 'card',
	destructive = false,
	preview,
	eyebrow,
	onConfirm,
	onSkip,
	onDismiss,
	className,
	defaultSent = false,
}: ApprovalCardProps) {
	const multi = Boolean(questions?.length);
	const [qi, setQi] = React.useState(0);
	const [answers, setAnswers] = React.useState<Record<string, string[]>>({});
	const [sent, setSent] = React.useState(defaultSent);
	const armed = useArmed(armDelayMs);
	const confirmLocked = disabled || confirmDisabled || !armed;
	const inline = variant === 'inline';
	const inlineFrame = rule && 'my-1 ml-1.5 border-l border-border/60 py-1 pl-3';

	const confirm = (optionId?: string) => {
		if (settledView) setSent(true);
		onConfirm?.(optionId === undefined ? {} : { optionId });
	};

	const question = multi ? questions![qi] : null;
	const selected = question ? (answers[question.id] ?? []) : [];
	const last = multi ? qi === questions!.length - 1 : true;

	const toggleOption = (optionId: string) => {
		if (!question) return;
		const type = question.type ?? 'single';
		setAnswers((prev) => {
			const current = prev[question.id] ?? [];
			const next =
				type === 'single'
					? [optionId]
					: current.includes(optionId)
						? current.filter((id) => id !== optionId)
						: [...current, optionId];
			return { ...prev, [question.id]: next };
		});
		if ((question.type ?? 'single') === 'single') {
			window.setTimeout(() => {
				if (last) {
					setSent(true);
					onConfirm?.({
						answers: {
							...answers,
							[question.id]: [optionId],
						},
					});
				} else {
					setQi((i) => i + 1);
				}
			}, 280);
		}
	};

	const submitMulti = () => {
		if (!question) return;
		if (last) {
			setSent(true);
			onConfirm?.({ answers });
		} else {
			setQi((i) => i + 1);
		}
	};

	if (sent && (multi || settledView)) {
		return (
			<div
				data-slot="approval-card"
				className={cn(
					'flex min-h-28 w-full max-w-sm flex-col items-center justify-center gap-2 rounded-lg bg-card p-4 shadow-card',
					className,
				)}
			>
				<span className="flex size-6 items-center justify-center rounded-full bg-success text-white animate-[ai-fade-up_300ms_cubic-bezier(0.23,1,0.32,1)_both]">
					<Check className="size-3.5" strokeWidth={3} />
				</span>
				<span className="text-[0.8125rem] font-medium text-foreground">Approved</span>
			</div>
		);
	}

	// Simple confirm (desktop tool-confirm)
	if (!multi) {
		return (
			<div
				data-slot="approval-card"
				data-destructive={destructive ? 'true' : 'false'}
				className={cn(
					inline
						? 'flex min-w-0 flex-col gap-2 text-sm text-muted-foreground'
						: 'w-full max-w-md overflow-hidden rounded-lg bg-card shadow-card',
					inline ? inlineFrame : destructive ? 'border-destructive/35' : 'border-border',
					className,
				)}
			>
				{!inline || title || description || eyebrow || onDismiss ? (
					<div className={cn('flex items-start justify-between gap-2', !inline && 'px-3 pt-3')}>
						<div className={cn('min-w-0', inline ? 'space-y-0.5' : 'space-y-1')}>
							{eyebrow ? (
								<div className="mb-1.5 flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">{eyebrow}</div>
							) : null}
							{title ? (
								<div className={cn('font-medium text-pretty text-foreground [overflow-wrap:anywhere]', !inline && 'text-[0.8125rem]')}>{title}</div>
							) : null}
							{description ? (
								<div className="text-xs text-pretty text-muted-foreground [overflow-wrap:anywhere]">{description}</div>
							) : null}
						</div>
						{onDismiss ? (
							<Button
								type="button"
								variant="ghost"
								size="icon-xs"
								aria-label="Dismiss"
								disabled={disabled}
								onClick={onDismiss}
							>
								<X className="size-3.5" />
							</Button>
						) : null}
					</div>
				) : null}
				{preview ? <div className={cn('min-w-0 overflow-x-auto [overflow-wrap:anywhere]', !inline && 'px-3 pt-2')}>{preview}</div> : null}
				<div className={cn('flex flex-wrap items-center justify-end gap-1.5', !inline && 'p-3')}>
					{footer != null ? <div className="me-auto min-w-0">{footer}</div> : null}
					{onSkip ? (
						<Button type="button" variant={skipVariant} size={inline ? 'xs' : 'sm'} wrap disabled={disabled} onClick={onSkip}>
							{skipLabel}
						</Button>
					) : null}
					{confirmOptions?.length ? (
						<ApprovalSplitButton
							label={confirmLabel}
							options={confirmOptions}
							destructive={destructive}
							disabled={confirmLocked}
							onConfirm={confirm}
						/>
					) : (
						<Button
							type="button"
							size={inline ? 'xs' : 'sm'}
							wrap
							variant={destructive ? 'destructive' : 'default'}
							disabled={confirmLocked}
							onClick={() => confirm()}
						>
							{confirmLabel}
						</Button>
					)}
				</div>
			</div>
		);
	}

	// Multi-question flow
	const progress = questions!.map((_, i) => i <= qi);
	const canAdvance = selected.length > 0;

	return (
		<div
			data-slot="approval-card"
			className={cn(
				'w-full max-w-sm overflow-hidden rounded-lg shadow-card',
				className,
			)}
		>
			<div
				key={question!.id}
				className="p-3 animate-[ai-fade-up_300ms_cubic-bezier(0.23,1,0.32,1)_both] motion-reduce:animate-none"
			>
				<div className="flex items-start justify-between gap-2">
					<div className="min-w-0 text-[0.8125rem] font-medium text-pretty text-foreground [overflow-wrap:anywhere]">{question!.prompt}</div>
					<div className="flex shrink-0 items-center gap-1">
						{/* Progress pills, only when there is progress to show. */}
						<div className={cn('flex items-center gap-0.5', progress.length < 2 && 'hidden')} aria-hidden>
							{progress.map((on, i) => (
								<span
									key={i}
									className={cn(
										'h-1 rounded-full transition-[width,background-color] duration-(--duration-slow)',
										on ? 'w-3 bg-primary' : 'w-1.5 bg-border',
									)}
								/>
							))}
						</div>
						{onDismiss ? (
							<Button type="button" variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={onDismiss}>
								<X className="size-3.5" />
							</Button>
						) : null}
					</div>
				</div>
				<div className="mt-2 flex flex-col gap-0.5">
					{question!.options.map((option) => {
						const on = selected.includes(option.id);
						return (
							<button
								key={option.id}
								type="button"
								aria-pressed={on}
								onClick={() => toggleOption(option.id)}
								className={cn(
									// card rounded-lg + p-3 → option rows use rounded-md (concentric)
									'-mx-1.5 flex min-h-10 gap-2 rounded-md px-1.5 py-1.5 text-start text-[0.8125rem]',
									option.description ? 'items-start' : 'items-center',
									'transition-[box-shadow] duration-(--duration-moderate) hover:bg-accent',
									'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
									on && 'bg-accent',
								)}
							>
								<span
									className={cn(
										'flex size-4 shrink-0 items-center justify-center rounded-full border',
										option.description && 'mt-0.5',
										on ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
									)}
								>
									{on ? <Check className="size-2.5" strokeWidth={3} /> : null}
								</span>
								<span className="min-w-0">
									<span className="font-medium text-foreground [overflow-wrap:anywhere]">{option.label}</span>
									{option.description ? (
										<span className="mt-0.5 block text-xs text-muted-foreground [overflow-wrap:anywhere]">{option.description}</span>
									) : null}
								</span>
							</button>
						);
					})}
				</div>
				{(question!.type === 'multiple' || !last) && (
					<div className="mt-2 flex justify-end">
						<Button
							type="button"
							size="icon-sm"
							aria-label={last ? confirmLabel : 'Next'}
							disabled={!canAdvance}
							onClick={submitMulti}
						>
							<ArrowUp className="size-4" />
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}

export { ApprovalCard };
export type { ApprovalCardProps, ApprovalQuestion, ApprovalOption };
