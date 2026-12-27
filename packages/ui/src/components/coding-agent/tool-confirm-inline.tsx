'use client';

import type * as React from 'react';

import { ApprovalCard } from '../ai/approval-card';
import type { ApprovalConfirmOption } from '../ai/approval-split-button';

export type ToolConfirmAnswer = { approved: boolean; optionId?: string };

export type ToolConfirmInlineProps = {
	title?: React.ReactNode;
	/** What is about to happen: a command, a diff, the records a delete would remove. */
	preview?: React.ReactNode;
	/** Defaults to "Run", or "Delete" when destructive. */
	confirmLabel?: string;
	skipLabel?: string;
	/** Other ways to allow, such as "always for this project", beside the confirm button. */
	confirmOptions?: ApprovalConfirmOption[];
	destructive?: boolean;
	/** Locks both answers, e.g. while one is in flight. */
	disabled?: boolean;
	/** The confirm stays disabled this long, so a keypress or click already on its way can't approve. */
	armDelayMs?: number;
	onAnswer: (answer: ToolConfirmAnswer) => void;
	className?: string;
};

/** A tool call that waits for the person, set under its tool row in the transcript. */
export function ToolConfirmInline({
	title,
	preview,
	destructive = false,
	confirmLabel = destructive ? 'Delete' : 'Run',
	skipLabel = 'Skip',
	confirmOptions,
	disabled,
	armDelayMs = 500,
	onAnswer,
	className,
}: ToolConfirmInlineProps) {
	return (
		<ApprovalCard
			variant="inline"
			title={title}
			preview={preview}
			confirmLabel={confirmLabel}
			skipLabel={skipLabel}
			// With a choice of ways to allow, refusing matters as much as the confirm.
			skipVariant={confirmOptions?.length ? 'outline' : 'ghost'}
			confirmOptions={confirmOptions}
			destructive={destructive}
			disabled={disabled}
			armDelayMs={armDelayMs}
			className={className}
			onSkip={() => onAnswer({ approved: false })}
			onConfirm={({ optionId }) => onAnswer({ approved: true, ...(optionId ? { optionId } : {}) })}
		/>
	);
}
