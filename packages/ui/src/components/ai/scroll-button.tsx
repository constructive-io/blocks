'use client';

import { ArrowDown } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../lib/utils';
import { useOptionalChatContainer } from './chat-container';

type ScrollButtonProps = Omit<React.ComponentProps<'button'>, 'children'> & {
	/** Override visibility; defaults to !isAtBottom from ChatContainer. */
	visible?: boolean;
	/** Accessible name when no badge text is shown. */
	label?: string;
	onJump?: () => void;
	badgeLabel?: React.ReactNode;
	tone?: 'default' | 'warning';
};

/**
 * Floating jump-to-latest control. Appears when the transcript is scrolled up.
 * Uses ChatContainer by default or a host-owned onJump callback.
 *
 * Visual: single soft ring + ambient shadow — not the outline Button chrome
 * (which stacks border + inset pseudo and reads as a double border).
 */
function ScrollButton({
	className,
	visible,
	label = 'Scroll to latest',
	onJump,
	badgeLabel,
	tone = 'default',
	onClick,
	type = 'button',
	...props
}: ScrollButtonProps) {
	const chat = useOptionalChatContainer();
	const show = visible ?? (chat ? !chat.isAtBottom : Boolean(onJump));
	const hasBadge = badgeLabel != null && badgeLabel !== false && badgeLabel !== '';
	const accessibleLabel = typeof badgeLabel === 'string' && badgeLabel
		? `${badgeLabel}. ${label}`
		: label;

	if (!show) return null;

	return (
		<button
			type={type}
			aria-label={accessibleLabel}
			data-slot="scroll-button"
			className={cn(
				'absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center justify-center',
				hasBadge ? 'h-8 gap-1.5 whitespace-nowrap px-3 text-xs font-medium' : 'size-9',
				// Single ring — no pseudo inset, no outline Button double-edge
				'rounded-full border border-border bg-background/95 text-muted-foreground',
				'shadow-lg backdrop-blur-md',
				'dark:border-border dark:bg-card/90 dark:shadow-black/40',
				// Interaction
				'outline-none transition-[transform,box-shadow] duration-(--duration-moderate) ease-out',
				'hover:border-border hover:bg-accent hover:text-foreground hover:shadow-lg',
				'focus-visible:ring-[3px] focus-visible:ring-ring/50',
				'motion-safe:active:scale-[0.96]',
				// Enter
				'animate-[fade-in_150ms_ease-out] motion-reduce:animate-none',
				tone === 'warning' && 'border-warning/50 text-warning hover:border-warning/50 hover:text-warning dark:border-warning/50',
				className,
			)}
			onClick={(event) => {
				if (onJump) onJump();
				else chat?.scrollToBottom('smooth');
				onClick?.(event);
			}}
			{...props}
		>
			{hasBadge ? <span>{badgeLabel}</span> : null}
			<ArrowDown className={cn('shrink-0 opacity-90', hasBadge ? 'size-3.5' : 'size-4')} aria-hidden />
		</button>
	);
}

export { ScrollButton };
export type { ScrollButtonProps };
